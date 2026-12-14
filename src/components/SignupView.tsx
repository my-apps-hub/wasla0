import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  ShieldCheck,
  Store,
  AlertCircle,
  Truck,
  MailCheck,
  KeyRound,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  getMultiFactorResolver,
  MultiFactorError,
  MultiFactorInfo,
  MultiFactorResolver,
  sendEmailVerification,
  signInWithPopup,
  signOut,
  TotpMultiFactorGenerator,
  updateProfile,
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
} from '../lib/orderService';
import { AuthUser } from '../types';
import { WaslaLogo, GoogleLogoIcon, FAST_EASE } from './ui/SharedUI';

interface SignupViewProps {
  onBackToLanding: () => void;
  onOpenLogin: () => void;
  onAuthSuccess: (user: AuthUser) => void;
}

type SignupChallengeState =
  | {
      type: 'email-otp';
      pendingUser: AuthUser;
      challengeToken: string;
      maskedEmail: string;
    }
  | {
      type: 'totp';
      resolver: MultiFactorResolver;
      hint: MultiFactorInfo;
    }
  | null;

function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid merchant email address.';
    case 'auth/weak-password':
      return 'Password must be at least 8 characters long.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-up window was closed before completing authentication.';
    case 'auth/popup-blocked':
      return 'Browser blocked the Google sign-up popup. Please allow popups and try again.';
    case 'auth/unauthorized-domain':
      return 'Google sign-up is not authorized on this domain yet. Use email & password or the George demo account.';
    case 'auth/invalid-verification-code':
      return 'Invalid 6-digit authenticator code. Please try again.';
    default:
      return err instanceof Error
        ? err.message
        : 'Unable to create your Wasla account. Please try again.';
  }
}

export function SignupView({
  onBackToLanding,
  onOpenLogin,
  onAuthSuccess,
}: SignupViewProps) {
  const [storeName, setStoreName] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState<
    'signup' | 'google' | 'verify-code' | 'resend-code' | null
  >(null);
  const [challenge, setChallenge] = useState<SignupChallengeState>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const checks = useMemo(() => {
    const validStore = storeName.trim().length >= 2;
    const validName = fullName.trim().length >= 2;
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    const validLength = password.length >= 8;
    const hasNumberOrSymbol = /[\d!@#$%^&*(),.?":{}|<>_\-]/.test(password);
    return {
      validStore,
      validName,
      validEmail,
      validLength,
      hasNumberOrSymbol,
      canSubmit: validStore && validName && validEmail && validLength,
    };
  }, [storeName, fullName, email, password]);

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!checks.validStore) {
      setErrorMsg('Please enter your store name (at least 2 characters).');
      return;
    }
    if (!checks.validName) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!checks.validEmail) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!checks.validLength) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (!isFirebaseConfigured) {
      setErrorMsg('Authentication service is not configured.');
      return;
    }

    setIsSubmitting('signup');
    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        email.trim().toLowerCase(),
        password
      );
      await updateProfile(cred.user, { displayName: fullName.trim() });

      let profile = {
        name: fullName.trim(),
        storeName: storeName.trim(),
        phone: '',
        onboardingCompleted: false,
        email2faEnabled: false,
      };

      if (cred.user.emailVerified) {
        profile = await ensureUserProfile({
          uid: cred.user.uid,
          name: profile.name,
          email: cred.user.email || email.trim().toLowerCase(),
          storeName: profile.storeName,
          phone: '',
          onboardingCompleted: false,
          preferCustomStore: true,
        });
      } else {
        await sendEmailVerification(cred.user).catch(() => {
          // Ignore verification email throttling
        });
      }

      const authPayload: AuthUser = {
        uid: cred.user.uid,
        name: profile.name,
        email: cred.user.email || email.trim().toLowerCase(),
        role: 'Merchant Owner',
        storeName: profile.storeName,
        phone: profile.phone,
        needsOnboarding: true,
        hasPassword: true,
        email2faEnabled: profile.email2faEnabled,
        isDemo: false,
        emailVerified: cred.user.emailVerified,
      };

      const otpStatus = await getEmailOtpStatus();
      if (otpStatus.emailDeliveryConfigured) {
        const sent = await sendEmailOtpCode();
        setVerificationCode('');
        setChallenge({
          type: 'email-otp',
          pendingUser: authPayload,
          challengeToken: sent.challengeToken,
          maskedEmail: sent.maskedEmail,
        });
        setInfoMsg(`We sent a 6-digit verification code to ${sent.maskedEmail}.`);
        return;
      }

      onAuthSuccess(authPayload);
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setIsSubmitting(null);
    }
  };

  const finishGoogleAuthUser = async (user: NonNullable<typeof auth.currentUser>) => {
    const customStore = storeName.trim();
    const profile = await ensureUserProfile({
      uid: user.uid,
      name: user.displayName || 'Merchant',
      email: user.email || '',
      storeName: customStore || 'Wasla Storefront',
      preferCustomStore: Boolean(customStore),
    });

    const localOnb = getLocalOnboarding(user.uid);
    const isCompleted =
      (profile.onboardingCompleted && profile.phone.trim().length >= 4) ||
      Boolean(localOnb?.onboardingCompleted && localOnb.phone.trim().length >= 4);
    const passwordLinked = hasPasswordProvider(user);

    onAuthSuccess({
      uid: user.uid,
      name: profile.name,
      email: user.email || '',
      role: 'Merchant Owner',
      storeName:
        localOnb?.storeName ||
        (customStore ? customStore : profile.storeName),
      phone: profile.phone || localOnb?.phone || '',
      needsOnboarding: !isCompleted || !passwordLinked,
      hasPassword: passwordLinked,
      email2faEnabled: profile.email2faEnabled,
      avatar: user.photoURL || undefined,
      isDemo: false,
      emailVerified: user.emailVerified,
    });
  };

  const handleGoogleSignup = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!isFirebaseConfigured) {
      setErrorMsg('Google authentication is not configured.');
      return;
    }

    setIsSubmitting('google');
    try {
      const result = await signInWithPopup(auth, googleProvider);
      await finishGoogleAuthUser(result.user);
    } catch (err) {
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
            setChallenge({ type: 'totp', resolver, hint });
            return;
          }
        } catch (mfaErr) {
          setErrorMsg(formatFirebaseAuthError(mfaErr));
          return;
        }
      }
      setErrorMsg(formatFirebaseAuthError(err));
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
      if (challenge.type === 'email-otp') {
        await verifyEmailOtpCode(challenge.challengeToken, code);
        if (challenge.pendingUser.uid) {
          sessionStorage.setItem(`wasla_email_otp_ok_${challenge.pendingUser.uid}`, '1');
        }
        onAuthSuccess(challenge.pendingUser);
      } else {
        const assertion = TotpMultiFactorGenerator.assertionForSignIn(
          challenge.hint.uid,
          code
        );
        const cred = await challenge.resolver.resolveSignIn(assertion);
        await finishGoogleAuthUser(cred.user);
      }
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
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
      setErrorMsg(formatFirebaseAuthError(err));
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
      {/* Left Column: Merchant Registration Card */}
      <div className="lg:col-span-5 flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-14 bg-white border-b lg:border-b-0 lg:border-r border-[#E2E8F0]">
        <div className="space-y-4">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#1D63ED] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Landing</span>
          </button>

          <div className="flex items-center justify-between gap-4">
            <WaslaLogo size="md" />
            <button
              type="button"
              onClick={onOpenLogin}
              className="text-xs font-semibold text-[#1D63ED] hover:text-[#1552CC] cursor-pointer whitespace-nowrap"
            >
              Already have an account? Sign in
            </button>
          </div>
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
                    ? 'Email Code Verification'
                    : '2FA Authenticator Check'}
                </span>
              </div>

              <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
                {challenge.type === 'email-otp'
                  ? 'Enter your 6-digit email code'
                  : 'Enter your 6-digit authenticator code'}
              </h1>
              <p className="text-sm text-slate-500 leading-relaxed">
                {challenge.type === 'email-otp'
                  ? `We emailed a verification code to ${challenge.maskedEmail} to confirm your email before launching your store.`
                  : `Enter the 6-digit code from ${challenge.hint.displayName || 'your authenticator app'}.`}
              </p>

              {infoMsg && (
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-[#1D63ED] font-medium">
                  {infoMsg}
                </div>
              )}

              <div>
                <label
                  htmlFor="signup-otp-code"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  6-Digit Code
                </label>
                <input
                  id="signup-otp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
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
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <span>Verify &amp; Continue</span>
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
                  Cancel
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
                  Create your Wasla store
                </h1>
                <p className="mt-2 text-sm text-slate-500 leading-relaxed">
                  Register your store in seconds to start managing orders, live social drops, and EGP fulfillment.
                </p>
              </motion.div>

              {/* Google Sign-Up Button */}
              <div className="mt-6">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.015 }}
                  whileTap={{ scale: 0.98 }}
                  disabled={isSubmitting !== null}
                  onClick={handleGoogleSignup}
                  className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-[#E2E8F0] text-sm font-semibold text-slate-800 shadow-2xs transition-colors cursor-pointer disabled:opacity-70"
                >
                  {isSubmitting === 'google' ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#1D63ED]" />
                  ) : (
                    <GoogleLogoIcon className="w-4 h-4" />
                  )}
                  <span>Sign up with Google</span>
                </motion.button>
              </div>

              <div className="relative my-5 flex items-center">
                <div className="flex-grow border-t border-[#E2E8F0]" />
                <span className="mx-3 text-xs font-medium text-slate-400">
                  or register with email
                </span>
                <div className="flex-grow border-t border-[#E2E8F0]" />
              </div>

              <form onSubmit={handleSignupSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="signup-store"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Store Name
                  </label>
                  <div className="relative">
                    <Store className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="signup-store"
                      type="text"
                      required
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      placeholder="e.g. Nile Roastery & Home"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-[#E2E8F0] rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED] transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="signup-name"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Your Full Name
                  </label>
                  <input
                    id="signup-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Karim El-Masry"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2E8F0] rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED] transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="signup-email"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Work Email
                  </label>
                  <input
                    id="signup-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="founder@yourstore.eg"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2E8F0] rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED] transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="signup-password"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password (min 8 chars)"
                      className="w-full pl-3.5 pr-11 py-2.5 text-sm bg-white border border-[#E2E8F0] rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED] transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {/* Real-Time Validation Indicators */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    <span
                      className={`inline-flex items-center gap-1 ${
                        checks.validStore ? 'text-emerald-700 font-medium' : 'text-slate-400'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Store name
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        checks.validEmail ? 'text-emerald-700 font-medium' : 'text-slate-400'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Valid email
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        checks.validLength ? 'text-emerald-700 font-medium' : 'text-slate-400'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      8+ characters
                    </span>
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="pt-2">
                  <motion.button
                    type="submit"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                    disabled={isSubmitting !== null}
                    className="w-full py-3 px-4 rounded-xl bg-[#1D63ED] hover:bg-[#1552CC] text-white font-semibold text-sm shadow-md shadow-[#1D63ED]/25 flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-75"
                  >
                    {isSubmitting === 'signup' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Creating workspace...</span>
                      </>
                    ) : (
                      <>
                        <span>Create Store &amp; Enter Workspace</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </motion.button>
                </div>
              </form>
            </>
          )}
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Wasla Commerce Operations</span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
            <span>Encrypted Cloud Workspace</span>
          </span>
        </div>
      </div>

      {/* Right Column: Royal Blue Brand Showcase */}
      <div className="lg:col-span-7 relative overflow-hidden bg-gradient-to-br from-[#1D63ED] via-[#1346B5] to-[#0F172A] p-8 sm:p-12 lg:p-16 flex flex-col justify-between min-h-[420px]">
        <div className="relative z-10 max-w-xl">
          <p className="text-xs font-medium tracking-wide text-blue-100/90 mb-3">
            Merchant Onboarding
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight leading-[1.15] text-balance">
            Launch your store command center in under a minute.
          </h2>
          <p className="mt-4 text-sm text-blue-100/80 leading-relaxed max-w-md">
            Your new workspace automatically provisions live EGP analytics, social live shop order capture, and a full order timeline.
          </p>
        </div>

        <div className="relative z-10 my-10 max-w-md">
          <div className="bg-white/95 backdrop-blur-md rounded-2xl p-5 shadow-2xl border border-white/60 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">New Store Preview</p>
                <p className="font-display text-lg font-bold text-slate-900 mt-0.5 truncate">
                  {storeName.trim() || 'Your Store Name'}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1D63ED] flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-xs">
              <div>
                <p className="text-slate-400">Currency</p>
                <p className="font-mono font-semibold text-slate-900 mt-0.5">EGP</p>
              </div>
              <div>
                <p className="text-slate-400">Live Shop</p>
                <p className="font-semibold text-emerald-700 mt-0.5">Included</p>
              </div>
              <div>
                <p className="text-slate-400">Cloud Sync</p>
                <p className="font-semibold text-[#1D63ED] mt-0.5">Active</p>
              </div>
            </div>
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
