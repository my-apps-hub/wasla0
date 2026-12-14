import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const OTP_SIGNING_SECRET =
  process.env.OTP_SIGNING_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 45 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const otpCooldownByUid = new Map<string, number>();
const usedOtpNonces = new Map<string, number>();
const failedOtpAttemptsByNonce = new Map<string, number>();

function loadFirebaseWebApiKey(): string {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return '';
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
      apiKey?: unknown;
    };
    return typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
  } catch {
    return '';
  }
}

const FIREBASE_WEB_API_KEY = loadFirebaseWebApiKey();

function getEmailDeliveryMode(): 'resend' | 'smtp' | 'none' {
  if (process.env.RESEND_API_KEY?.trim()) return 'resend';
  if (
    process.env.SMTP_HOST?.trim() &&
    process.env.SMTP_USER?.trim() &&
    process.env.SMTP_PASS?.trim()
  ) {
    return 'smtp';
  }
  return 'none';
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(2, local.length - 2))}@${domain}`;
}

function pruneOtpState(now: number): void {
  for (const [nonce, exp] of usedOtpNonces.entries()) {
    if (exp <= now) {
      usedOtpNonces.delete(nonce);
      failedOtpAttemptsByNonce.delete(nonce);
    }
  }
  for (const [uid, until] of otpCooldownByUid.entries()) {
    if (until <= now) otpCooldownByUid.delete(uid);
  }
}

function signHmac(input: string): string {
  return crypto.createHmac('sha256', OTP_SIGNING_SECRET).update(input).digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

async function verifyFirebaseBearerToken(
  req: Request
): Promise<{ uid: string; email: string } | null> {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = match?.[1]?.trim();
  if (!idToken || idToken.length > 4096 || !FIREBASE_WEB_API_KEY) {
    return null;
  }

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        FIREBASE_WEB_API_KEY
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: unknown; email?: unknown }>;
    };
    const user = data.users?.[0];
    if (
      !user ||
      typeof user.localId !== 'string' ||
      typeof user.email !== 'string' ||
      !user.email.includes('@')
    ) {
      return null;
    }
    return { uid: user.localId, email: user.email.trim().toLowerCase() };
  } catch {
    return null;
  }
}

async function dispatchOtpEmail(toEmail: string, code: string): Promise<void> {
  const mode = getEmailDeliveryMode();
  const subject = 'Wasla Verification Code / رمز التحقق من وصلة';
  const textBody = `Your Wasla verification code is: ${code}\nThis code expires in 10 minutes. Do not share it with anyone.\n\nرمز التحقق الخاص بحسابك في وصلة: ${code}\nصالح لمدة 10 دقائق.`;
  const htmlBody = `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #E2E8F0;border-radius:12px;background:#FFFFFF;color:#0F172A;">
      <h2 style="margin:0 0 12px;font-size:18px;color:#1D63ED;">Wasla Account Security</h2>
      <p style="margin:0 0 16px;font-size:14px;color:#475569;">Use this 6-digit verification code to confirm your sign-in:</p>
      <div style="font-family:monospace;font-size:28px;font-weight:700;letter-spacing:6px;padding:14px 18px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;text-align:center;color:#0F172A;">${code}</div>
      <p style="margin:16px 0 0;font-size:12px;color:#64748B;">Expires in 10 minutes. If you did not request this code, change your password immediately.</p>
    </div>
  `;

  if (mode === 'resend') {
    const resendKey = process.env.RESEND_API_KEY!.trim();
    const from =
      process.env.RESEND_FROM_EMAIL?.trim() || 'Wasla Security <onboarding@resend.dev>';
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [toEmail],
        subject,
        text: textBody,
        html: htmlBody,
      }),
    });
    if (!resp.ok) {
      const errBody = await resp.text().catch(() => '');
      throw new Error(`Email service returned ${resp.status}: ${errBody.slice(0, 180)}`);
    }
    return;
  }

  if (mode === 'smtp') {
    const port = Number(process.env.SMTP_PORT) || 587;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST!.trim(),
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER!.trim(),
        pass: process.env.SMTP_PASS!.trim(),
      },
    });
    const from = process.env.SMTP_FROM?.trim() || process.env.SMTP_USER!.trim();
    await transporter.sendMail({
      from,
      to: toEmail,
      subject,
      text: textBody,
      html: htmlBody,
    });
    return;
  }

  throw new Error('Email delivery provider is not configured.');
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'wasla-api' });
  });

  app.get('/api/auth/email-otp/status', (_req: Request, res: Response) => {
    const provider = getEmailDeliveryMode();
    res.json({
      emailDeliveryConfigured: provider !== 'none',
      provider,
    });
  });

  app.post('/api/auth/email-otp/send', async (req: Request, res: Response) => {
    const verified = await verifyFirebaseBearerToken(req);
    if (!verified) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const provider = getEmailDeliveryMode();
    if (provider === 'none') {
      res.status(503).json({
        emailDeliveryConfigured: false,
        error:
          'Email code delivery is not configured on the server yet. Add RESEND_API_KEY or SMTP credentials in Settings > Secrets.',
      });
      return;
    }

    const now = Date.now();
    pruneOtpState(now);
    const cooldownUntil = otpCooldownByUid.get(verified.uid) || 0;
    if (cooldownUntil > now) {
      const waitSec = Math.ceil((cooldownUntil - now) / 1000);
      res.status(429).json({
        error: `Please wait ${waitSec}s before requesting another verification code.`,
      });
      return;
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const nonce = crypto.randomBytes(16).toString('hex');
    const exp = now + OTP_TTL_MS;
    const digest = signHmac(`${verified.uid}|${verified.email}|${code}|${exp}|${nonce}`);
    const envelopeSig = signHmac(
      `${verified.uid}|${verified.email}|${exp}|${nonce}|${digest}`
    );
    const challengeToken = Buffer.from(
      JSON.stringify({
        u: verified.uid,
        e: verified.email,
        x: exp,
        n: nonce,
        d: digest,
        s: envelopeSig,
      }),
      'utf8'
    ).toString('base64url');

    try {
      await dispatchOtpEmail(verified.email, code);
      otpCooldownByUid.set(verified.uid, now + OTP_RESEND_COOLDOWN_MS);
      res.json({
        challengeToken,
        expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
        maskedEmail: maskEmail(verified.email),
      });
    } catch (err) {
      console.error('Email OTP send error:', err);
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : 'Could not deliver verification email.',
      });
    }
  });

  app.post('/api/auth/email-otp/verify', async (req: Request, res: Response) => {
    const verified = await verifyFirebaseBearerToken(req);
    if (!verified) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const rawToken =
      typeof req.body?.challengeToken === 'string' ? req.body.challengeToken : '';
    const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

    if (!rawToken || rawToken.length > 2048 || !/^\d{6}$/.test(rawCode)) {
      res.status(400).json({ error: 'Enter a valid 6-digit verification code.' });
      return;
    }

    let parsed: {
      u?: unknown;
      e?: unknown;
      x?: unknown;
      n?: unknown;
      d?: unknown;
      s?: unknown;
    };
    try {
      parsed = JSON.parse(Buffer.from(rawToken, 'base64url').toString('utf8'));
    } catch {
      res.status(400).json({ error: 'Invalid verification challenge.' });
      return;
    }

    if (
      typeof parsed.u !== 'string' ||
      typeof parsed.e !== 'string' ||
      typeof parsed.x !== 'number' ||
      typeof parsed.n !== 'string' ||
      typeof parsed.d !== 'string' ||
      typeof parsed.s !== 'string'
    ) {
      res.status(400).json({ error: 'Malformed verification challenge.' });
      return;
    }

    const expectedEnvelopeSig = signHmac(
      `${parsed.u}|${parsed.e}|${parsed.x}|${parsed.n}|${parsed.d}`
    );
    if (!timingSafeHexEqual(parsed.s, expectedEnvelopeSig)) {
      res.status(400).json({ error: 'Invalid verification challenge signature.' });
      return;
    }

    if (parsed.u !== verified.uid || parsed.e !== verified.email) {
      res.status(403).json({ error: 'Verification challenge does not match signed-in account.' });
      return;
    }

    const now = Date.now();
    pruneOtpState(now);
    if (now > parsed.x) {
      res.status(400).json({ error: 'Verification code expired. Request a new code.' });
      return;
    }

    if (usedOtpNonces.has(parsed.n)) {
      res.status(400).json({ error: 'This code was already used. Request a new code.' });
      return;
    }

    const attempts = failedOtpAttemptsByNonce.get(parsed.n) || 0;
    if (attempts >= MAX_OTP_ATTEMPTS) {
      res.status(429).json({
        error: 'Too many incorrect attempts. Please request a new code.',
      });
      return;
    }

    const expectedCodeDigest = signHmac(
      `${verified.uid}|${verified.email}|${rawCode}|${parsed.x}|${parsed.n}`
    );
    if (!timingSafeHexEqual(parsed.d, expectedCodeDigest)) {
      failedOtpAttemptsByNonce.set(parsed.n, attempts + 1);
      res.status(400).json({ error: 'Incorrect 6-digit verification code.' });
      return;
    }

    usedOtpNonces.set(parsed.n, parsed.x);
    failedOtpAttemptsByNonce.delete(parsed.n);
    res.json({ verified: true });
  });

  app.post('/api/extract-order', async (req: Request, res: Response) => {
    const rawMessage =
      typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const catalogTitles = Array.isArray(req.body?.catalogTitles)
      ? req.body.catalogTitles
          .filter((item: unknown): item is string => typeof item === 'string')
          .slice(0, 30)
      : [];

    if (!rawMessage) {
      res.status(400).json({ error: 'Please paste a customer message to analyze.' });
      return;
    }

    if (rawMessage.length > 4000) {
      res.status(400).json({
        error: 'Message is too long (maximum 4,000 characters).',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const catalogContext =
        catalogTitles.length > 0
          ? `Store catalog products: ${catalogTitles.join(', ')}.`
          : '';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Extract structured order details from this customer message (which may be in Arabic, English, or mixed Franco-Arabic/Egyptian dialect). ${catalogContext}\n\nCustomer message:\n"""\n${rawMessage}\n"""`,
        config: {
          systemInstruction:
            'You are an accurate order extraction assistant for Wasla, an Egyptian e-commerce order workspace. Extract ONLY facts explicitly stated in the customer message. Never invent or guess a missing name, phone number, address, or city—return an empty string "" for any missing text field, and 1 only if quantity is omitted while a product is mentioned (or 0 if no product is mentioned). Match productName to the closest store catalog item if clearly referenced, otherwise return the exact item phrase from the message. List any missing fields that the seller must verify in missingFields.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              customerName: {
                type: Type.STRING,
                description: 'Customer full or first name explicitly mentioned, or empty string.',
              },
              phoneNumber: {
                type: Type.STRING,
                description: 'Phone number formatted as written in the message, or empty string.',
              },
              productName: {
                type: Type.STRING,
                description: 'Product name mentioned or matched from catalog, or empty string.',
              },
              quantity: {
                type: Type.INTEGER,
                description: 'Requested item quantity (integer >= 0).',
              },
              variant: {
                type: Type.STRING,
                description: 'Size, color, or variant if mentioned, or empty string.',
              },
              deliveryAddress: {
                type: Type.STRING,
                description: 'Street, district, or delivery address mentioned, or empty string.',
              },
              city: {
                type: Type.STRING,
                description: 'Delivery city if mentioned, or empty string.',
              },
              missingFields: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'List of important order fields missing from the message.',
              },
            },
            required: [
              'customerName',
              'phoneNumber',
              'productName',
              'quantity',
              'variant',
              'deliveryAddress',
              'city',
              'missingFields',
            ],
          },
        },
      });

      const jsonStr = (response.text ?? '{}').trim();
      const parsed = JSON.parse(jsonStr);
      res.json({ extracted: parsed });
    } catch (err) {
      console.error('Gemini extract-order error:', err);
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to analyze message with Gemini.';
      res.status(502).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Wasla server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
