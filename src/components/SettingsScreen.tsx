import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Globe,
  Store,
  Truck,
  Bell,
  Phone,
  ShieldCheck,
  Lock,
  KeyRound,
  MailCheck,
  Copy,
  AlertCircle,
  Loader2,
  QrCode,
  Eye,
  EyeOff,
} from 'lucide-react';
import { sendEmailVerification, TotpSecret } from 'firebase/auth';
import { auth } from '../lib/firebase';
import {
  beginTotpEnrollment,
  completeTotpEnrollment,
  getEmailOtpStatus,
  getEnrolledTotpFactors,
  getLinkedProviderIds,
  linkOrSetAccountPassword,
  sendEmailOtpCode,
  unenrollTotpFactor,
  verifyEmailOtpCode,
} from '../lib/authSecurity';
import { updateUserEmail2faSetting } from '../lib/orderService';
import { AuthUser, StoreSettings } from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import { FAST_EASE } from './ui/SharedUI';

interface SettingsScreenProps {
  settings: StoreSettings;
  currentUser?: AuthUser;
  isFirebaseMode?: boolean;
  onSaveSettings: (next: StoreSettings) => void;
  onSecurityUpdated?: (patch: Partial<AuthUser>) => void;
}

const CITIES = ['Cairo', 'Giza', 'Alexandria', 'Mansoura', 'Tanta', 'Asyut', 'Port Said', 'Suez'];

export function SettingsScreen({
  settings,
  currentUser,
  onSaveSettings,
  onSecurityUpdated,
}: SettingsScreenProps) {
  const { lang, setLang, t, isRTL } = useLanguage();
  const [storeName, setStoreName] = useState(settings.storeName);
  const [ownerName, setOwnerName] = useState(settings.ownerName);
  const [phone, setPhone] = useState(settings.phone || '');
  const [defaultCity, setDefaultCity] = useState(settings.defaultCity);
  const [defaultShipping, setDefaultShipping] = useState(
    String(settings.defaultShipping)
  );
  const [lowStockThreshold, setLowStockThreshold] = useState(
    String(settings.lowStockThreshold)
  );
  const [savedFlag, setSavedFlag] = useState(false);

  // Account security states
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [passLoading, setPassLoading] = useState(false);
  const [securityMsg, setSecurityMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [linkedProviders, setLinkedProviders] = useState<string[]>(() =>
    getLinkedProviderIds(auth.currentUser)
  );
  const [totpFactors, setTotpFactors] = useState(() =>
    getEnrolledTotpFactors(auth.currentUser)
  );
  const [totpSetup, setTotpSetup] = useState<{
    secret: TotpSecret;
    secretKey: string;
    qrDataUrl: string;
  } | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [totpLoading, setTotpLoading] = useState(false);

  const [emailOtpConfigured, setEmailOtpConfigured] = useState(false);
  const [emailOtpChallenge, setEmailOtpChallenge] = useState<{
    challengeToken: string;
    maskedEmail: string;
  } | null>(null);
  const [emailOtpCode, setEmailOtpCode] = useState('');
  const [email2faLoading, setEmail2faLoading] = useState(false);

  useEffect(() => {
    setStoreName(settings.storeName);
    setOwnerName(settings.ownerName);
    setPhone(settings.phone || '');
    setDefaultCity(settings.defaultCity);
    setDefaultShipping(String(settings.defaultShipping));
    setLowStockThreshold(String(settings.lowStockThreshold));
  }, [settings]);

  useEffect(() => {
    setLinkedProviders(getLinkedProviderIds(auth.currentUser));
    setTotpFactors(getEnrolledTotpFactors(auth.currentUser));
    let active = true;
    getEmailOtpStatus().then((status) => {
      if (active) {
        setEmailOtpConfigured(status.emailDeliveryConfigured);
      }
    });
    return () => {
      active = false;
    };
  }, [currentUser?.uid, currentUser?.hasPassword, currentUser?.email2faEnabled]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      storeName: storeName.trim() || settings.storeName,
      ownerName: ownerName.trim() || settings.ownerName,
      phone: phone.trim(),
      defaultCity,
      defaultShipping: Math.max(0, Number(defaultShipping) || 0),
      lowStockThreshold: Math.max(1, Number(lowStockThreshold) || 5),
      currency: 'EGP',
    });
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 2200);
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecurityMsg(null);
    if (newPassword.length < 8) {
      setSecurityMsg({
        type: 'error',
        text: isRTL
          ? 'يجب أن تكون كلمة المرور 8 أحرف على الأقل.'
          : 'Password must be at least 8 characters long.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setSecurityMsg({
        type: 'error',
        text: isRTL
          ? 'كلمتا المرور غير متطابقتين.'
          : 'Passwords do not match.',
      });
      return;
    }

    setPassLoading(true);
    try {
      await linkOrSetAccountPassword(newPassword);
      setLinkedProviders(getLinkedProviderIds(auth.currentUser));
      onSecurityUpdated?.({ hasPassword: true });
      setNewPassword('');
      setConfirmPassword('');
      setSecurityMsg({
        type: 'success',
        text: isRTL
          ? 'تم تعيين / تحديث كلمة المرور بنجاح.'
          : 'Account password updated and linked to your profile.',
      });
    } catch (err) {
      setSecurityMsg({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Could not update account password.',
      });
    } finally {
      setPassLoading(false);
    }
  };

  const handleStartTotp = async () => {
    setSecurityMsg(null);
    setTotpLoading(true);
    try {
      const setup = await beginTotpEnrollment();
      setTotpSetup(setup);
      setTotpCode('');
    } catch (err) {
      setSecurityMsg({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Could not start Authenticator 2FA enrollment.',
      });
    } finally {
      setTotpLoading(false);
    }
  };

  const handleCompleteTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!totpSetup) return;
    setSecurityMsg(null);
    setTotpLoading(true);
    try {
      await completeTotpEnrollment(
        totpSetup.secret,
        totpCode,
        'Wasla Authenticator'
      );
      setTotpFactors(getEnrolledTotpFactors(auth.currentUser));
      setTotpSetup(null);
      setTotpCode('');
      setSecurityMsg({
        type: 'success',
        text: isRTL
          ? 'تم تفعيل المصادقة الثنائية (Authenticator 2FA) بنجاح.'
          : 'Authenticator App 2FA is now active on your account.',
      });
    } catch (err) {
      setSecurityMsg({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Invalid 6-digit code. Please try again.',
      });
    } finally {
      setTotpLoading(false);
    }
  };

  const handleDisableTotp = async (factorUid: string) => {
    setSecurityMsg(null);
    setTotpLoading(true);
    try {
      await unenrollTotpFactor(factorUid);
      setTotpFactors(getEnrolledTotpFactors(auth.currentUser));
      setSecurityMsg({
        type: 'success',
        text: isRTL
          ? 'تم إيقاف تطبيق المصادقة 2FA.'
          : 'Authenticator App 2FA was disabled.',
      });
    } catch (err) {
      setSecurityMsg({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Could not remove Authenticator 2FA.',
      });
    } finally {
      setTotpLoading(false);
    }
  };

  const handleToggleEmail2fa = async () => {
    if (!currentUser?.uid) return;
    setSecurityMsg(null);

    if (currentUser.email2faEnabled) {
      setEmail2faLoading(true);
      try {
        await updateUserEmail2faSetting(currentUser.uid, false);
        onSecurityUpdated?.({ email2faEnabled: false });
        setEmailOtpChallenge(null);
        setSecurityMsg({
          type: 'success',
          text: isRTL
            ? 'تم إيقاف التحقق برمز البريد الإلكتروني عند الدخول.'
            : 'Email 6-digit 2FA was turned off.',
        });
      } catch (err) {
        setSecurityMsg({
          type: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Could not update email 2FA preference.',
        });
      } finally {
        setEmail2faLoading(false);
      }
      return;
    }

    if (!emailOtpConfigured) {
      setSecurityMsg({
        type: 'error',
        text: isRTL
          ? 'خدمة إرسال رموز البريد غير مفعّلة على الخادم حالياً.'
          : 'Server email delivery is not configured yet.',
      });
      return;
    }

    setEmail2faLoading(true);
    try {
      const sent = await sendEmailOtpCode();
      setEmailOtpCode('');
      setEmailOtpChallenge({
        challengeToken: sent.challengeToken,
        maskedEmail: sent.maskedEmail,
      });
    } catch (err) {
      setSecurityMsg({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Could not send email verification code.',
      });
    } finally {
      setEmail2faLoading(false);
    }
  };

  const handleConfirmEnableEmail2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailOtpChallenge || !currentUser?.uid) return;
    setSecurityMsg(null);
    setEmail2faLoading(true);
    try {
      await verifyEmailOtpCode(emailOtpChallenge.challengeToken, emailOtpCode);
      await updateUserEmail2faSetting(currentUser.uid, true);
      sessionStorage.setItem(`wasla_email_otp_ok_${currentUser.uid}`, '1');
      onSecurityUpdated?.({ email2faEnabled: true });
      setEmailOtpChallenge(null);
      setEmailOtpCode('');
      setSecurityMsg({
        type: 'success',
        text: isRTL
          ? 'تم تفعيل رمز التحقق عبر البريد الإلكتروني (6 أرقام) لكل تسجيل دخول.'
          : '6-digit email verification code is now required on every login.',
      });
    } catch (err) {
      setSecurityMsg({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Invalid verification code.',
      });
    } finally {
      setEmail2faLoading(false);
    }
  };

  const handleResendFirebaseEmailVerify = async () => {
    if (!auth.currentUser) return;
    setSecurityMsg(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setSecurityMsg({
        type: 'success',
        text: isRTL
          ? 'تم إرسال رابط تأكيد البريد الإلكتروني. افتح بريدك ثم أعد تحميل الصفحة.'
          : 'Verification email sent. Confirm your inbox link then refresh.',
      });
    } catch (err) {
      setSecurityMsg({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Could not send verification email right now.',
      });
    }
  };

  const isDemo = Boolean(currentUser?.isDemo);
  const hasGoogle = linkedProviders.includes('google.com');
  const hasPassword =
    Boolean(currentUser?.hasPassword) || linkedProviders.includes('password');

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.28, ease: FAST_EASE }}
      className="space-y-6 max-w-4xl"
    >
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          {t('settings.title')}
        </h1>
        <p className="text-sm text-slate-500 mt-1">{t('settings.subtitle')}</p>
      </div>

      {/* Language & Direction Switcher Card */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1D63ED] flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              {isRTL ? 'لغة الواجهة واتجاه العرض' : 'Workspace Language & Layout Direction'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isRTL
                ? 'التبديل الفوري بين العربية (RTL) والإنجليزية (LTR).'
                : 'Switch instantly between English (LTR) and Arabic (RTL).'}
            </p>
          </div>
        </div>

        <div className="inline-flex items-center p-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              lang === 'en'
                ? 'bg-[#1D63ED] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            English (LTR)
          </button>
          <button
            type="button"
            onClick={() => setLang('ar')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              lang === 'ar'
                ? 'bg-[#1D63ED] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            العربية (RTL)
          </button>
        </div>
      </div>

      {/* Store Operations Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-5"
      >
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
          <Store className="w-5 h-5 text-[#1D63ED]" />
          <h2 className="font-display text-base font-semibold text-slate-900">
            {isRTL ? 'بيانات المتجر والعمليات' : 'Store & Operations Configuration'}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {isRTL ? 'اسم المتجر' : 'Store Name'}
            </label>
            <input
              type="text"
              required
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:border-[#1D63ED]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {isRTL ? 'اسم المسؤول' : 'Merchant Lead Name'}
            </label>
            <input
              type="text"
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:border-[#1D63ED]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <span>{isRTL ? 'رقم هاتف المتجر' : 'Store Phone Number'}</span>
              </span>
            </label>
            <input
              type="tel"
              dir="ltr"
              maxLength={40}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+20 10 0000 0000"
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:border-[#1D63ED]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-slate-400" />
                <span>{isRTL ? 'رسوم الشحن الافتراضية (ج.م)' : 'Default Shipping (EGP)'}</span>
              </span>
            </label>
            <input
              type="number"
              min={0}
              value={defaultShipping}
              onChange={(e) => setDefaultShipping(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:border-[#1D63ED]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-slate-400" />
                <span>{isRTL ? 'حد تنبيه انخفاض المخزون' : 'Low-Stock Alert Threshold'}</span>
              </span>
            </label>
            <input
              type="number"
              min={1}
              value={lowStockThreshold}
              onChange={(e) => setLowStockThreshold(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:border-[#1D63ED]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {isRTL ? 'المدينة الافتراضية' : 'Default Dispatch City'}
            </label>
            <select
              value={defaultCity}
              onChange={(e) => setDefaultCity(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:border-[#1D63ED]"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {isRTL ? 'العملة المعتمدة' : 'Store Currency'}
            </label>
            <input
              type="text"
              readOnly
              value="EGP (Egyptian Pound)"
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-100 border border-[#E2E8F0] rounded-xl text-slate-500"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
          {savedFlag ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              <span>{isRTL ? 'تم حفظ الإعدادات بنجاح' : 'Settings saved'}</span>
            </span>
          ) : (
            <span className="text-xs text-slate-400">Wasla — Your Business, All Connected</span>
          )}

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#1D63ED] hover:bg-[#1552CC] text-white text-xs font-semibold shadow-sm shadow-[#1D63ED]/25 cursor-pointer"
          >
            {isRTL ? 'حفظ التغييرات' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Account Security & 2FA Section */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#1D63ED]" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                {isRTL ? 'أمان الحساب والمصادقة الثنائية (2FA)' : 'Account Security & Two-Factor Authentication'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isRTL
                  ? 'إدارة كلمة المرور، تطبيق المصادقة 2FA، ورموز التحقق عبر البريد الإلكتروني.'
                  : 'Manage your password, Authenticator App 2FA, and 6-digit email verification codes.'}
              </p>
            </div>
          </div>

          {!isDemo && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`px-2.5 py-1 rounded-lg font-medium border ${
                  hasPassword
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                {hasPassword
                  ? isRTL
                    ? 'كلمة المرور مفعّلة'
                    : 'Password Linked'
                  : isRTL
                  ? 'بدون كلمة مرور'
                  : 'Password Needed'}
              </span>
              {hasGoogle && (
                <span className="px-2.5 py-1 rounded-lg font-medium bg-slate-50 text-slate-700 border border-[#E2E8F0]">
                  Google
                </span>
              )}
            </div>
          )}
        </div>

        {isDemo ? (
          <div className="p-4 rounded-xl bg-slate-50 border border-[#E2E8F0] text-xs text-slate-600">
            {isRTL
              ? 'إعدادات كلمة المرور والمصادقة الثنائية (2FA) متاحة لحسابات التجار المسجلين فقط وليست نشطة على حساب العرض التجريبي (George).'
              : 'Password management and 2FA protection apply to registered merchant accounts and are disabled in the public George Demo preview.'}
          </div>
        ) : (
          <div className="space-y-6">
            {securityMsg && (
              <div
                className={`p-3.5 rounded-xl border text-xs flex items-start gap-2 ${
                  securityMsg.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {securityMsg.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <span>{securityMsg.text}</span>
              </div>
            )}

            {!currentUser?.emailVerified && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-amber-900">
                  <p className="font-semibold">
                    {isRTL ? 'البريد الإلكتروني غير مؤكد بعد' : 'Email address not verified yet'}
                  </p>
                  <p className="text-amber-700 mt-0.5">
                    {isRTL
                      ? 'أكد بريدك الإلكتروني لتتمكن من تفعيل تطبيق المصادقة 2FA وحماية متجرك بالكامل.'
                      : 'Verify your email inbox to unlock Authenticator App 2FA enrollment.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResendFirebaseEmailVerify}
                  className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  {isRTL ? 'إعادة إرسال رابط التأكيد' : 'Resend Verification Link'}
                </button>
              </div>
            )}

            {/* 1. Account Password Link / Change */}
            <form
              onSubmit={handlePasswordSubmit}
              className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-4"
            >
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#1D63ED]" />
                <h3 className="text-sm font-semibold text-slate-900">
                  {hasPassword
                    ? isRTL
                      ? 'تغيير كلمة المرور'
                      : 'Change Account Password'
                    : isRTL
                    ? 'تعيين كلمة مرور للحساب'
                    : 'Set Account Password'}
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {isRTL ? 'كلمة المرور الجديدة (8 أحرف+)' : 'New Password (min 8 chars)'}
                  </label>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      minLength={8}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-3.5 pr-10 py-2 text-sm bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#1D63ED]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showPass ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {isRTL ? 'تأكيد كلمة المرور' : 'Confirm Password'}
                  </label>
                  <input
                    type={showPass ? 'text' : 'password'}
                    minLength={8}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#1D63ED]"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={passLoading}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-70"
                >
                  {passLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {hasPassword
                      ? isRTL
                        ? 'تحديث كلمة المرور'
                        : 'Update Password'
                      : isRTL
                      ? 'ربط كلمة المرور بالحساب'
                      : 'Set Password'}
                  </span>
                </button>
              </div>
            </form>

            {/* 2. Authenticator App (TOTP 2FA) */}
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <KeyRound className="w-4 h-4 text-[#1D63ED] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {isRTL
                        ? 'المصادقة الثنائية عبر تطبيق Authenticator (2FA)'
                        : 'Authenticator App 2FA (TOTP)'}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {isRTL
                        ? 'استخدم Google Authenticator أو Authy لإصدار رمز من 6 أرقام عند كل تسجيل دخول.'
                        : 'Protect sign-ins with Google Authenticator, Authy, or 1Password 6-digit codes.'}
                    </p>
                  </div>
                </div>

                {totpFactors.length === 0 && !totpSetup && (
                  <button
                    type="button"
                    disabled={totpLoading}
                    onClick={handleStartTotp}
                    className="px-4 py-2 rounded-xl bg-[#1D63ED] hover:bg-[#1552CC] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-70"
                  >
                    {totpLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <QrCode className="w-3.5 h-3.5" />
                    )}
                    <span>{isRTL ? 'تفعيل Authenticator 2FA' : 'Enable Authenticator 2FA'}</span>
                  </button>
                )}
              </div>

              {totpFactors.length > 0 && (
                <div className="space-y-2">
                  {totpFactors.map((factor) => (
                    <div
                      key={factor.uid}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-emerald-200"
                    >
                      <div className="flex items-center gap-2 text-xs">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <div>
                          <p className="font-semibold text-slate-900">
                            {factor.displayName || 'Authenticator App'}
                          </p>
                          <p className="text-emerald-700">
                            {isRTL ? 'مفعّل ويحمي حسابك' : 'Active & protecting sign-in'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={totpLoading}
                        onClick={() => handleDisableTotp(factor.uid)}
                        className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {isRTL ? 'إيقاف' : 'Disable'}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {totpSetup && (
                <form
                  onSubmit={handleCompleteTotp}
                  className="p-4 rounded-xl bg-white border border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-12 gap-4 items-center"
                >
                  <div className="sm:col-span-4 flex flex-col items-center justify-center p-2 bg-white border border-slate-100 rounded-xl">
                    <img
                      src={totpSetup.qrDataUrl}
                      alt="Authenticator QR Code"
                      className="w-40 h-40 object-contain"
                    />
                  </div>
                  <div className="sm:col-span-8 space-y-3">
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {isRTL
                        ? '1. امسح رمز QR باستخدام تطبيق المصادقة، أو انسخ المفتاح يدوياً، ثم أدخل الرمز المكوّن من 6 أرقام.'
                        : '1. Scan the QR code with your authenticator app or copy the manual secret key, then enter the 6-digit code.'}
                    </p>
                    <div className="flex items-center gap-2">
                      <code
                        dir="ltr"
                        className="flex-1 px-3 py-1.5 rounded-lg bg-slate-50 border border-[#E2E8F0] text-xs font-mono text-slate-800 break-all"
                      >
                        {totpSetup.secretKey}
                      </code>
                      <button
                        type="button"
                        onClick={() =>
                          navigator.clipboard?.writeText(totpSetup.secretKey)
                        }
                        className="p-2 rounded-lg border border-[#E2E8F0] hover:bg-slate-50 text-slate-600 cursor-pointer"
                        title="Copy key"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        dir="ltr"
                        value={totpCode}
                        onChange={(e) =>
                          setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        placeholder="000000"
                        className="w-36 px-3 py-2 text-center font-mono text-sm tracking-widest border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#1D63ED]"
                      />
                      <button
                        type="submit"
                        disabled={totpLoading}
                        className="px-4 py-2 rounded-xl bg-[#1D63ED] hover:bg-[#1552CC] text-white text-xs font-semibold cursor-pointer disabled:opacity-70"
                      >
                        {totpLoading
                          ? isRTL
                            ? 'جاري التفعيل...'
                            : 'Confirming...'
                          : isRTL
                          ? 'تأكيد وتفعيل'
                          : 'Verify & Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTotpSetup(null)}
                        className="px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {isRTL ? 'إلغاء' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>

            {/* 3. Email 6-Digit Code 2FA */}
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <MailCheck className="w-4 h-4 text-[#1D63ED] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {isRTL
                        ? 'رمز التحقق عبر البريد الإلكتروني (6 أرقام)'
                        : 'Email 6-Digit Verification Code (2FA)'}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {emailOtpConfigured
                        ? isRTL
                          ? 'إرسال كود من 6 أرقام على بريدك الإلكتروني عند كل عملية تسجيل دخول.'
                          : 'Sends a 6-digit one-time code to your email every time you sign in.'
                        : isRTL
                        ? 'يتطلب إعداد موفّر رسائل البريد الإلكتروني على الخادم لتفعيل إرسال الأكواد.'
                        : 'Requires server email delivery credentials to send one-time verification codes.'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={
                    email2faLoading ||
                    (!currentUser?.email2faEnabled && !emailOtpConfigured)
                  }
                  onClick={handleToggleEmail2fa}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-50 ${
                    currentUser?.email2faEnabled
                      ? 'border border-rose-200 bg-white text-rose-600 hover:bg-rose-50'
                      : 'bg-[#1D63ED] hover:bg-[#1552CC] text-white'
                  }`}
                >
                  {email2faLoading
                    ? isRTL
                      ? 'جاري التنفيذ...'
                      : 'Working...'
                    : currentUser?.email2faEnabled
                    ? isRTL
                      ? 'إيقاف كود الإيميل'
                      : 'Disable Email 2FA'
                    : isRTL
                    ? 'تفعيل كود الإيميل'
                    : 'Enable Email 2FA'}
                </button>
              </div>

              {emailOtpChallenge && (
                <form
                  onSubmit={handleConfirmEnableEmail2fa}
                  className="p-3.5 rounded-xl bg-white border border-blue-200 flex flex-wrap items-center gap-3"
                >
                  <span className="text-xs text-slate-600">
                    {isRTL
                      ? `أدخل الكود المرسل إلى ${emailOtpChallenge.maskedEmail}:`
                      : `Enter the 6-digit code sent to ${emailOtpChallenge.maskedEmail}:`}
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    dir="ltr"
                    value={emailOtpCode}
                    onChange={(e) =>
                      setEmailOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="000000"
                    className="w-32 px-3 py-1.5 text-center font-mono text-sm tracking-widest border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D63ED]"
                  />
                  <button
                    type="submit"
                    disabled={email2faLoading}
                    className="px-3.5 py-1.5 rounded-lg bg-[#1D63ED] text-white text-xs font-semibold cursor-pointer"
                  >
                    {isRTL ? 'تأكيد' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmailOtpChallenge(null)}
                    className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {isRTL ? 'إلغاء' : 'Cancel'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
