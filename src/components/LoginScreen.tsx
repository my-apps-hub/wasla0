import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Loader2,
  TrendingUp,
  Truck,
  CheckCircle2,
  ShieldCheck,
  UserCheck,
  AlertCircle,
  MailCheck,
  KeyRound,
} from 'lucide-react';
import {
  getMultiFactorResolver,
  MultiFactorError,
  MultiFactorInfo,
  MultiFactorResolver,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  TotpMultiFactorGenerator,
  User,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import {
  getEmailOtpStatus,
  hasPasswordProvider,
  sendEmailOtpCode,
  verifyEmailOtpCode,
} from '../lib/authSecurity';
import {
  ensureUserProfile,
  getLocalOnboarding,
  UserProfileResult,
} from '../lib/orderService';
import { AuthUser } from '../types';
import { WaslaLogo, GoogleLogoIcon, FAST_EASE } from './ui/SharedUI';
import { GEORGE_AVATAR } from '../data/orders';

interface LoginScreenProps {
  onBackToLanding: () => void;
  onOpenSignup: () => void;
  onLoginSuccess: (user: AuthUser) => void;
}

type LoginChallengeState =
  | {
      type: 'totp';
      resolver: MultiFactorResolver;
      hint: MultiFactorInfo;
    }
  | {
      type: 'email-otp';
      authPayload: AuthUser;
      challengeToken: string;
      maskedEmail: string;
    }
  | null;

export const DEMO_GEORGE: AuthUser = {
  name: 'George',
  email: 'george@wasla.eg',
  role: 'Operations Lead',
  storeName: 'Wasla Flagship',
  avatar: GEORGE_AVATAR,
  isDemo: true,
};

function formatSignInError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Invalid email or password. Try again, sign up for a new account, or use George Demo Login.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment or use George Demo Login.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing.';
    case 'auth/popup-blocked':
      return 'Browser blocked the Google sign-in popup. Allow popups or use email login.';
    case 'auth/unauthorized-domain':
      return 'Google sign-in is not authorized on this preview domain yet. Use email & password or George Demo Login.';
    case 'auth/invalid-verification-code':
      return 'Invalid 6-digit verification code. Please check your authenticator app and try again.';
    default:
      return err instanceof Error
        ? err.message
        : 'Unable to sign in. Please check your credentials.';
  }
}

export function LoginScreen({
  onBackToLanding,
  onOpenSignup,
  onLoginSuccess,
}: LoginScreenProps) {
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState<
    'login' | 'demo' | 'google' | 'verify-code' | 'resend-code' | null
  >(null);
  const [challenge, setChallenge] = useState<LoginChallengeState>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const enterDemoGeorge = () => {
    setErrorMsg('');
    setIsSubmitting('demo');
    setTimeout(() => {
      setIsSubmitting(null);
      onLoginSuccess(DEMO_GEORGE);
    }, 280);
  };

  const completeVerifiedSignIn = async (user: User, fallbackEmail?: string) => {
    let profile: UserProfileResult = {
      name: user.displayName || fallbackEmail?.split('@')[0] || 'Merchant',
      storeName: 'Wasla Storefront',
      phone: '',
      onboardingCompleted: false,
      email2faEnabled: false,
    };

    if (user.emailVerified) {
      profile = await ensureUserProfile({
        uid: user.uid,
        name: profile.name,
        email: user.email || fallbackEmail || '',
        storeName: profile.storeName,
      });
    }

    const localOnb = getLocalOnboarding(user.uid);
    const isCompleted =
      (profile.onboardingCompleted && profile.phone.trim().length >= 4) ||
      Boolean(localOnb?.onboardingCompleted && localOnb.phone.trim().length >= 4);
    const passwordLinked = hasPasswordProvider(user);

    const authPayload: AuthUser = {
      uid: user.uid,
      name: profile.name,
      email: user.email || fallbackEmail || '',
      role: 'Merchant Owner',
      storeName: localOnb?.storeName || profile.storeName,
      phone: profile.phone || localOnb?.phone || '',
      needsOnboarding: !isCompleted || !passwordLinked,
      hasPassword: passwordLinked,
      email2faEnabled: profile.email2faEnabled,
      avatar: user.photoURL || undefined,
      isDemo: false,
      emailVerified: user.emailVerified,
    };

    if (profile.email2faEnabled) {
      const otpStatus = await getEmailOtpStatus();
      if (!otpStatus.emailDeliveryConfigured) {
        await signOut(auth).catch(() => {});
        throw new Error(
          'Email 2FA is enabled on this account, but server email delivery is unavailable right now.'
        );
      }
      const sent = await sendEmailOtpCode();
      setVerificationCode('');
      setChallenge({
        type: 'email-otp',
        authPayload,
        challengeToken: sent.challengeToken,
        maskedEmail: sent.maskedEmail,
      });
      setInfoMsg(`A 6-digit verification code was sent to ${sent.maskedEmail}.`);
      return;
    }

    onLoginSuccess(authPayload);
  };

  const handleAuthException = (err: unknown): boolean => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'auth/multi-factor-auth-required') {
      try {
        const resolver = getMultiFactorResolver(auth, err as MultiFactorError);
        const hint =
          resolver.hints.find(
            (h) => h.factorId === TotpMultiFactorGenerator.FACTOR_ID
          ) || resolver.hints[0];
        if (hint) {
          setVerificationCode('');
          setInfoMsg('');
          setChallenge({ type: 'totp', resolver, hint });
          return true;
        }
      } catch (mfaErr) {
        setErrorMsg(formatSignInError(mfaErr));
        return true;
      }
    }
    setErrorMsg(formatSignInError(err));
    return false;
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!isFirebaseConfigured) {
      setErrorMsg('Google authentication is not configured.');
      return;
    }

    setIsSubmitting('google');
    try {
      const result = await signInWithPopup(auth, googleProvider);
      await completeVerifiedSignIn(result.user);
    } catch (err) {
      handleAuthException(err);
    } finally {
      setIsSubmitting(null);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const cleanEmail = loginEmail.trim().toLowerCase();
    if (!cleanEmail || !loginPassword) {
      setErrorMsg('Please enter your email and password.');
      return;
    }

    // Single demo account shortcut if typed manually
    if (cleanEmail === DEMO_GEORGE.email) {
      enterDemoGeorge();
      return;
    }

    if (!isFirebaseConfigured) {
      setErrorMsg('Account authentication is unavailable. Use George Demo Login.');
      return;
    }

    setIsSubmitting('login');
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, loginPassword);
      await completeVerifiedSignIn(cred.user, cleanEmail);
    } catch (err) {
      handleAuthException(err);
    } finally {
      setIsSubmitting(null);
    }
  };

  const handleVerifyChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setErrorMsg('');

    const code = verificationCode.trim();
    if (!/^\d{6}$/.test(code)) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }

    setIsSubmitting('verify-code');
    try {
      if (challenge.type === 'totp') {
        const assertion = TotpMultiFactorGenerator.assertionForSignIn(
          challenge.hint.uid,
          code
        );
        const cred = await challenge.resolver.resolveSignIn(assertion);
        setChallenge(null);
        await completeVerifiedSignIn(cred.user);
      } else {
        await verifyEmailOtpCode(challenge.challengeToken, code);
        if (challenge.authPayload.uid) {
          sessionStorage.setItem(
            `wasla_email_otp_ok_${challenge.authPayload.uid}`,
            '1'
          );
        }
        const payload = challenge.authPayload;
        setChallenge(null);
        onLoginSuccess(payload);
      }
    } catch (err) {
      setErrorMsg(formatSignInError(err));
    } finally {
      setIsSubmitting(null);
    }
  };

  const handleResendEmailOtp = async () => {
    if (challenge?.type !== 'email-otp') return;
    setErrorMsg('');
    setInfoMsg('');
    setIsSubmitting('resend-code');
    try {
      const sent = await sendEmailOtpCode();
      setChallenge({
        ...challenge,
        challengeToken: sent.challengeToken,
        maskedEmail: sent.maskedEmail,
      });
      setInfoMsg(`A new 6-digit code was sent to ${sent.maskedEmail}.`);
    } catch (err) {
      setErrorMsg(formatSignInError(err));
    } finally {
      setIsSubmitting(null);
    }
  };

  const handleCancelChallenge = async () => {
    setChallenge(null);
    setVerificationCode('');
    setErrorMsg('');
    setInfoMsg('');
    await signOut(auth).catch(() => {});
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.32, ease: FAST_EASE }}
      className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-[#F8FAFC]"
    >
      {/* Left Column: Real Accounts + Single Demo Account */}
      <div className="lg:col-span-5 xl:col-span-5 flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-14 bg-white border-b lg:border-b-0 lg:border-r border-[#E2E8F0]">
        <div className="space-y-4">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#1D63ED] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Landing</span>
          </button>

          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: FAST_EASE }}
            className="flex items-center justify-between gap-4"
          >
            <WaslaLogo size="md" />
            <button
              type="button"
              onClick={onOpenSignup}
              className="text-xs font-semibold text-[#1D63ED] hover:text-[#1552CC] cursor-pointer whitespace-nowrap"
            >
              Create account
            </button>
          </motion.div>
        </div>

        <div className="w-full max-w-md mx-auto my-8">
          {challenge ? (
            <form onSubmit={handleVerifyChallenge} className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-blue-50 text-[#1D63ED] border border-blue-200/70 text-xs font-semibold">
                {challenge.type === 'email-otp' ? (
                  <MailCheck className="w-3.5 h-3.5" />
                ) : (
                  <KeyRound className="w-3.5 h-3.5" />
                )}
                <span>
                  {challenge.type === 'email-otp'
                    ? 'Email Verification Code (2FA)'
                    : 'Authenticator App (2FA)'}
                </span>
              </div>

              <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
                {challenge.type === 'email-otp'
                  ? 'Verify your email sign-in code'
                  : 'Two-factor authentication'}
              </h1>
              <p className="text-sm text-slate-500 leading-relaxed">
                {challenge.type === 'email-otp'
                  ? `Enter the 6-digit security code emailed to ${challenge.maskedEmail} to unlock your store dashboard.`
                  : `Open ${challenge.hint.displayName || 'your authenticator app'} and enter the current 6-digit verification code.`}
              </p>

              {infoMsg && (
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-[#1D63ED] font-medium">
                  {infoMsg}
                </div>
              )}

              <div>
                <label
                  htmlFor="login-2fa-code"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  6-Digit Security Code
                </label>
                <input
                  id="login-2fa-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={verificationCode}
                  onChange={(e) =>
                    setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="000000"
                  className="w-full px-4 py-3 text-center text-lg font-mono tracking-[0.35em] bg-white border border-[#E2E8F0] rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED]"
                />
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting !== null}
                className="w-full py-3 px-4 rounded-xl bg-[#1D63ED] hover:bg-[#1552CC] text-white font-semibold text-sm shadow-md shadow-[#1D63ED]/25 flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-75"
              >
                {isSubmitting === 'verify-code' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying code...</span>
                  </>
                ) : (
                  <>
                    <span>Verify &amp; Sign In</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="flex items-center justify-between pt-1 text-xs">
                {challenge.type === 'email-otp' ? (
                  <button
                    type="button"
                    disabled={isSubmitting !== null}
                    onClick={handleResendEmailOtp}
                    className="font-semibold text-[#1D63ED] hover:text-[#1552CC] cursor-pointer disabled:opacity-50"
                  >
                    {isSubmitting === 'resend-code' ? 'Sending...' : 'Resend 6-digit code'}
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={handleCancelChallenge}
                  className="font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel &amp; go back
                </button>
              </div>
            </form>
          ) : (
            <>
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, ease: FAST_EASE }}
              >
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  Sign in to Wasla
                </h1>
                <p className="mt-2 text-sm text-slate-500 leading-relaxed">
                  Sign in with your merchant account, Google, or test instantly with the George demo workspace.
                </p>
              </motion.div>

              {/* Single One-Click Demo Account Card (ONLY George) */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, delay: 0.06, ease: FAST_EASE }}
                className="mt-6 space-y-2.5"
              >
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.015 }}
                  whileTap={{ scale: 0.98 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                  disabled={isSubmitting !== null}
                  onClick={enterDemoGeorge}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-blue-50/80 hover:bg-blue-50 border border-[#1D63ED]/25 text-left transition-colors group cursor-pointer disabled:opacity-70"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={GEORGE_AVATAR}
                      alt="George"
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover border border-[#1D63ED]/20 shrink-0 bg-slate-200"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        One-Click Demo Login (George)
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {DEMO_GEORGE.email} · {DEMO_GEORGE.role}
                      </p>
                    </div>
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-[#1D63ED] text-white flex items-center justify-center shrink-0 shadow-sm group-hover:bg-[#1552CC] transition-colors">
                    {isSubmitting === 'demo' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <UserCheck className="w-4 h-4" />
                    )}
                  </div>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.015 }}
                  whileTap={{ scale: 0.98 }}
                  disabled={isSubmitting !== null}
                  onClick={handleGoogleSignIn}
                  className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-[#E2E8F0] text-sm font-semibold text-slate-800 shadow-2xs transition-colors cursor-pointer disabled:opacity-70"
                >
                  {isSubmitting === 'google' ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#1D63ED]" />
                  ) : (
                    <GoogleLogoIcon className="w-4 h-4" />
                  )}
                  <span>Continue with Google</span>
                </motion.button>
              </motion.div>

              <div className="relative my-5 flex items-center">
                <div className="flex-grow border-t border-[#E2E8F0]" />
                <span className="mx-3 text-xs font-medium text-slate-400">
                  or sign in with email
                </span>
                <div className="flex-grow border-t border-[#E2E8F0]" />
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, delay: 0.12, ease: FAST_EASE }}
                >
                  <label
                    htmlFor="login-email"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Email address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="merchant@yourstore.eg"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2E8F0] rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED] transition-all"
                  />
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, delay: 0.18, ease: FAST_EASE }}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={onOpenSignup}
                      className="text-xs font-medium text-[#1D63ED] hover:text-[#1552CC] transition-colors cursor-pointer"
                    >
                      Need a store account?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-3.5 pr-11 py-2.5 text-sm bg-white border border-[#E2E8F0] rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED] transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      {showLoginPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, delay: 0.24, ease: FAST_EASE }}
                  className="flex items-center justify-between pt-1"
                >
                  <label className="inline-flex items-center gap-2 text-sm text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-[#1D63ED] focus:ring-[#1D63ED]"
                    />
                    <span>Remember me</span>
                  </label>

                  <button
                    type="button"
                    onClick={onOpenSignup}
                    className="text-xs font-semibold text-slate-600 hover:text-[#1D63ED] cursor-pointer"
                  >
                    Sign up →
                  </button>
                </motion.div>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, delay: 0.3, ease: FAST_EASE }}
                  className="pt-2"
                >
                  <motion.button
                    type="submit"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                    disabled={isSubmitting !== null}
                    className="w-full py-3 px-4 rounded-xl bg-[#1D63ED] hover:bg-[#1552CC] text-white font-semibold text-sm shadow-md shadow-[#1D63ED]/25 flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-75"
                  >
                    {isSubmitting === 'login' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Signing in...</span>
                      </>
                    ) : (
                      <>
                        <span>Sign In</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </motion.button>
                </motion.div>
              </form>
            </>
          )}
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Wasla Commerce Operations</span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
            <span>Encrypted Session</span>
          </span>
        </div>
      </div>

      {/* Right Column: Royal Blue Dynamic Visual Showcase */}
      <div className="lg:col-span-7 xl:col-span-7 relative overflow-hidden bg-gradient-to-br from-[#1D63ED] via-[#1346B5] to-[#0F172A] p-8 sm:p-12 lg:p-16 flex flex-col justify-between min-h-[480px]">
        <div className="absolute inset-0 pointer-events-none opacity-25">
          <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern
                id="wasla-grid"
                width="48"
                height="48"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 48 0 L 0 0 0 48"
                  fill="none"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#wasla-grid)" />
          </svg>
        </div>

        <motion.div
          animate={{ scale: [1, 1.12, 1], opacity: [0.35, 0.5, 0.35] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-sky-400/30 blur-3xl pointer-events-none"
        />
        <motion.div
          animate={{ scale: [1, 1.15, 1], opacity: [0.25, 0.4, 0.25] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut', delay: 1.5 }}
          className="absolute -bottom-28 -left-20 w-[26rem] h-[26rem] rounded-full bg-indigo-500/30 blur-3xl pointer-events-none"
        />

        <div className="relative z-10 max-w-xl">
          <p className="text-xs font-medium tracking-wide text-blue-100/90 mb-3">
            Order & Fulfillment Command Center
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight leading-[1.15] text-balance">
            Every order, live shop drop, and EGP settlement in one view.
          </h2>
        </div>

        <div className="relative z-10 my-10 flex flex-col items-center justify-center">
          <div className="w-full max-w-lg relative h-[320px] sm:h-[340px]">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: [0, -8, 0] }}
              transition={{
                opacity: { duration: 0.5, delay: 0.2, ease: FAST_EASE },
                y: { duration: 6, repeat: Infinity, ease: 'easeInOut', delay: 0.5 },
              }}
              className="w-full max-w-sm bg-white/95 backdrop-blur-md rounded-2xl p-5 shadow-2xl shadow-slate-950/30 border border-white/60"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Store Order Overview
                  </p>
                  <p className="font-display text-2xl font-bold text-slate-900 mt-0.5 tabular-nums">
                    Wasla Flagship
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200/70">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Live
                </span>
              </div>

              <div className="mt-4 h-24 w-full">
                <svg
                  viewBox="0 0 320 90"
                  className="w-full h-full overflow-visible"
                  fill="none"
                >
                  <defs>
                    <linearGradient id="loginSparkFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1D63ED" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#1D63ED" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 0 72 C 42 64, 64 46, 102 52 C 138 58, 162 28, 206 32 C 248 36, 276 14, 320 10 L 320 90 L 0 90 Z"
                    fill="url(#loginSparkFill)"
                  />
                  <motion.path
                    d="M 0 72 C 42 64, 64 46, 102 52 C 138 58, 162 28, 206 32 C 248 36, 276 14, 320 10"
                    stroke="#1D63ED"
                    strokeWidth="2.75"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1.1, delay: 0.35, ease: FAST_EASE }}
                  />
                  <motion.circle
                    cx="320"
                    cy="10"
                    r="4.5"
                    fill="#1D63ED"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 1.3, duration: 0.25 }}
                  />
                </svg>
              </div>

              <div className="mt-2 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Cloud Firestore &amp; Demo Ready</span>
                <span className="font-mono font-medium text-slate-700">EGP</span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20, y: 20 }}
              animate={{ opacity: 1, y: [0, 7, 0] }}
              transition={{
                opacity: { duration: 0.5, delay: 0.38, ease: FAST_EASE },
                y: { duration: 5.2, repeat: Infinity, ease: 'easeInOut', delay: 1.1 },
              }}
              className="absolute right-0 bottom-6 sm:bottom-2 bg-white rounded-xl px-4 py-3.5 shadow-xl shadow-slate-950/30 border border-white/80 flex items-center gap-3.5"
            >
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-600" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-slate-900">
                    #WSL-4082
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="text-xs font-semibold text-indigo-700">
                    Shipped
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Nourhan Adel · EGP 440
                </p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, y: [0, -5, 0] }}
              transition={{
                opacity: { duration: 0.45, delay: 0.5, ease: FAST_EASE },
                y: { duration: 6.8, repeat: Infinity, ease: 'easeInOut', delay: 0.2 },
              }}
              className="hidden sm:flex absolute -left-4 bottom-0 bg-slate-900/90 backdrop-blur-md text-white rounded-xl px-3.5 py-2.5 shadow-lg border border-white/15 items-center gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-medium tabular-nums">
                Multi-step Order Audit Trail
              </span>
            </motion.div>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 text-xs text-blue-100/80 border-t border-white/15 pt-5">
          <span>Cairo · Alexandria · Giza · Mansoura</span>
          <span className="font-mono">Currency: EGP</span>
        </div>
      </div>
    </motion.div>
  );
}
