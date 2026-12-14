import {
  EmailAuthProvider,
  linkWithCredential,
  multiFactor,
  MultiFactorInfo,
  reauthenticateWithPopup,
  TotpMultiFactorGenerator,
  TotpSecret,
  updatePassword,
  User,
} from 'firebase/auth';
import QRCode from 'qrcode';
import { auth, googleProvider } from './firebase';

export function hasPasswordProvider(user: User | null | undefined): boolean {
  if (!user) return false;
  return user.providerData.some((p) => p.providerId === 'password');
}

export function getLinkedProviderIds(user: User | null | undefined): string[] {
  if (!user) return [];
  return Array.from(
    new Set(user.providerData.map((p) => p.providerId).filter(Boolean))
  );
}

export function getEnrolledTotpFactors(
  user: User | null | undefined
): MultiFactorInfo[] {
  if (!user) return [];
  try {
    return multiFactor(user).enrolledFactors.filter(
      (f) => f.factorId === TotpMultiFactorGenerator.FACTOR_ID
    );
  } catch {
    return [];
  }
}

export async function linkOrSetAccountPassword(newPassword: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('No active authenticated user email found.');
  }
  if (newPassword.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }

  const credential = EmailAuthProvider.credential(user.email, newPassword);
  const alreadyHasPassword = hasPasswordProvider(user);

  try {
    if (alreadyHasPassword) {
      await updatePassword(user, newPassword);
    } else {
      await linkWithCredential(user, credential);
    }
    await user.reload();
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';

    if (code === 'auth/provider-already-linked') {
      await updatePassword(user, newPassword);
      await user.reload();
      return;
    }

    if (code === 'auth/requires-recent-login') {
      await reauthenticateWithPopup(user, googleProvider);
      if (hasPasswordProvider(user)) {
        await updatePassword(user, newPassword);
      } else {
        await linkWithCredential(user, credential);
      }
      await user.reload();
      return;
    }

    if (code === 'auth/operation-not-allowed') {
      throw new Error(
        'Email/Password sign-in provider is disabled in Firebase Console. Enable Email/Password under Authentication > Sign-in method.'
      );
    }

    throw err;
  }
}

export interface TotpEnrollmentStart {
  secret: TotpSecret;
  secretKey: string;
  qrDataUrl: string;
}

export async function beginTotpEnrollment(): Promise<TotpEnrollmentStart> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first.');
  }

  try {
    const session = await multiFactor(user).getSession();
    const secret = await TotpMultiFactorGenerator.generateSecret(session);
    const otpAuthUri = secret.generateQrCodeUrl(
      user.email || user.uid,
      'Wasla'
    );
    const qrDataUrl = await QRCode.toDataURL(otpAuthUri, {
      width: 220,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    });
    return {
      secret,
      secretKey: secret.secretKey,
      qrDataUrl,
    };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'auth/requires-recent-login') {
      await reauthenticateWithPopup(user, googleProvider);
      return beginTotpEnrollment();
    }
    if (
      code === 'auth/operation-not-allowed' ||
      code === 'auth/unsupported-first-factor'
    ) {
      throw new Error(
        'Authenticator 2FA (TOTP) is not enabled in Firebase Console yet. Enable Multi-factor authentication (TOTP) in Firebase Console > Authentication > Settings.'
      );
    }
    throw err;
  }
}

export async function completeTotpEnrollment(
  secret: TotpSecret,
  verificationCode: string,
  displayName = 'Authenticator App'
): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first.');
  }
  const cleanCode = verificationCode.trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    throw new Error('Enter the 6-digit code from your authenticator app.');
  }
  const assertion = TotpMultiFactorGenerator.assertionForEnrollment(
    secret,
    cleanCode
  );
  await multiFactor(user).enroll(assertion, displayName);
  await user.reload();
}

export async function unenrollTotpFactor(factorUid: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first.');
  }
  try {
    await multiFactor(user).unenroll(factorUid);
    await user.reload();
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'auth/requires-recent-login') {
      await reauthenticateWithPopup(user, googleProvider);
      await multiFactor(user).unenroll(factorUid);
      await user.reload();
      return;
    }
    throw err;
  }
}

export async function getEmailOtpStatus(): Promise<{
  emailDeliveryConfigured: boolean;
  provider: 'resend' | 'smtp' | 'none';
}> {
  try {
    const resp = await fetch('/api/auth/email-otp/status');
    if (!resp.ok) {
      return { emailDeliveryConfigured: false, provider: 'none' };
    }
    return (await resp.json()) as {
      emailDeliveryConfigured: boolean;
      provider: 'resend' | 'smtp' | 'none';
    };
  } catch {
    return { emailDeliveryConfigured: false, provider: 'none' };
  }
}

export async function sendEmailOtpCode(): Promise<{
  challengeToken: string;
  expiresInSeconds: number;
  maskedEmail: string;
}> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first.');
  }
  const idToken = await user.getIdToken();
  const resp = await fetch('/api/auth/email-otp/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({}),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    challengeToken?: string;
    expiresInSeconds?: number;
    maskedEmail?: string;
    error?: string;
  };
  if (!resp.ok || !data.challengeToken) {
    throw new Error(data.error || 'Could not send email verification code.');
  }
  return {
    challengeToken: data.challengeToken,
    expiresInSeconds: data.expiresInSeconds || 600,
    maskedEmail: data.maskedEmail || user.email || '',
  };
}

export async function verifyEmailOtpCode(
  challengeToken: string,
  code: string
): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first.');
  }
  const idToken = await user.getIdToken();
  const resp = await fetch('/api/auth/email-otp/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ challengeToken, code: code.trim() }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    verified?: boolean;
    error?: string;
  };
  if (!resp.ok || !data.verified) {
    throw new Error(data.error || 'Invalid verification code.');
  }
  return true;
}
