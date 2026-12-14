import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Store,
  Phone,
  ArrowRight,
  Loader2,
  ShieldCheck,
  AlertCircle,
  LogOut,
  Languages,
  CheckCircle2,
  Lock,
  Eye,
  EyeOff,
  MailCheck,
} from 'lucide-react';
import { AuthUser } from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import {
  getEmailOtpStatus,
  linkOrSetAccountPassword,
} from '../lib/authSecurity';
import { updateUserEmail2faSetting } from '../lib/orderService';
import { WaslaLogo, FAST_EASE } from './ui/SharedUI';

interface StoreOnboardingScreenProps {
  user: AuthUser;
  onComplete: (details: {
    storeName: string;
    phone: string;
    hasPassword?: boolean;
    email2faEnabled?: boolean;
  }) => Promise<void> | void;
  onLogout: () => void;
}

export function StoreOnboardingScreen({
  user,
  onComplete,
  onLogout,
}: StoreOnboardingScreenProps) {
  const { lang, isRTL, toggleLang } = useLanguage();
  const needsPasswordSetup = !user.hasPassword;
  const initialStore =
    user.storeName && user.storeName !== 'Wasla Storefront' ? user.storeName : '';
  const [storeName, setStoreName] = useState(initialStore);
  const [phone, setPhone] = useState(user.phone || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailDeliveryAvailable, setEmailDeliveryAvailable] = useState(false);
  const [enableEmail2fa, setEnableEmail2fa] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    getEmailOtpStatus().then((status) => {
      if (active) {
        setEmailDeliveryAvailable(status.emailDeliveryConfigured);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanStore = storeName.trim();
    const cleanPhone = phone.trim();
    const digitsCount = cleanPhone.replace(/[^\d]/g, '').length;

    if (cleanStore.length < 2 || cleanStore.length > 120) {
      setErrorMsg(
        isRTL
          ? 'يرجى إدخال اسم المتجر (حرفان على الأقل).'
          : 'Please enter your store name (at least 2 characters).'
      );
      return;
    }

    if (digitsCount < 7 || cleanPhone.length < 4 || cleanPhone.length > 40) {
      setErrorMsg(
        isRTL
          ? 'يرجى إدخال رقم هاتف صحيح للتواصل وإدارة الطلبات.'
          : 'Please enter a valid phone number (at least 7 digits).'
      );
      return;
    }

    if (needsPasswordSetup) {
      if (password.length < 8) {
        setErrorMsg(
          isRTL
            ? 'يرجى إنشاء كلمة مرور قوية لا تقل عن 8 أحرف لحماية حسابك.'
            : 'Please create an account password of at least 8 characters.'
        );
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg(
          isRTL
            ? 'كلمتا المرور غير متطابقتين. يرجى التأكد وإعادة المحاولة.'
            : 'Passwords do not match. Please re-enter them.'
        );
        return;
      }
    }

    setIsSaving(true);
    try {
      if (needsPasswordSetup) {
        await linkOrSetAccountPassword(password);
      }

      if (enableEmail2fa && emailDeliveryAvailable && user.uid) {
        await updateUserEmail2faSetting(user.uid, true).catch(() => {
          // Non-fatal if user is still unverified; can be toggled in Settings
        });
      }

      await onComplete({
        storeName: cleanStore,
        phone: cleanPhone,
        hasPassword: true,
        email2faEnabled:
          enableEmail2fa && emailDeliveryAvailable
            ? true
            : user.email2faEnabled,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isRTL
          ? 'تعذر حفظ بيانات المتجر. حاول مرة أخرى.'
          : 'Could not save your store details. Please try again.'
      );
      setIsSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.32, ease: FAST_EASE }}
      className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-[#F8FAFC]"
    >
      {/* Left Column: Store Setup & Password Form */}
      <div className="lg:col-span-5 flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-14 bg-white border-b lg:border-b-0 lg:border-e border-[#E2E8F0]">
        <div className="flex items-center justify-between gap-4">
          <WaslaLogo size="md" />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-[#1D63ED]" />
              <span>{lang === 'en' ? 'عربي' : 'EN'}</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg text-xs font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50/70 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{isRTL ? 'خروج' : 'Sign out'}</span>
            </button>
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-blue-50 text-[#1D63ED] border border-blue-200/70 text-xs font-semibold mb-4">
            <span>
              {needsPasswordSetup
                ? isRTL
                  ? 'إعداد المتجر وتأمين الحساب'
                  : 'Step 2 · Store & Account Security'
                : isRTL
                ? 'إعداد المتجر الجديد'
                : 'Step 2 · Store Setup'}
            </span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {needsPasswordSetup
              ? isRTL
                ? 'أكمل بيانات متجرك وأنشئ كلمة مرور'
                : 'Complete your store & set a password'
              : isRTL
              ? 'أكمل بيانات متجرك'
              : 'Tell us about your store'}
          </h1>
          <p className="mt-2 text-sm text-slate-500 leading-relaxed">
            {needsPasswordSetup
              ? isRTL
                ? `مرحباً ${user.name.split(' ')[0]}! حتى عند التسجيل بجوجل، يلزم تعيين كلمة مرور لحسابك مع اسم المتجر ورقم الهاتف للبدء من الصفر بأمان.`
                : `Welcome, ${user.name.split(' ')[0]}! Even with Google sign-in, please set an account password alongside your store name and phone to launch your secure workspace.`
              : isRTL
              ? `مرحباً ${user.name.split(' ')[0]}! أدخل اسم متجرك ورقم الهاتف للبدء من الصفر بمساحة عمل نظيفة تماماً.`
              : `Welcome, ${user.name.split(' ')[0]}! Enter your store name and phone number to launch your clean, zero-data workspace.`}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="onboarding-store"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                {isRTL ? 'اسم المتجر *' : 'Store Name *'}
              </label>
              <div className="relative">
                <Store
                  className={`w-4 h-4 text-slate-400 absolute ${
                    isRTL ? 'right-3.5' : 'left-3.5'
                  } top-1/2 -translate-y-1/2 pointer-events-none`}
                />
                <input
                  id="onboarding-store"
                  type="text"
                  required
                  maxLength={120}
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder={isRTL ? 'مثال: متجر النيل للقهوة' : 'e.g. Nile Roastery & Home'}
                  className={`w-full ${
                    isRTL ? 'pr-10 pl-3.5' : 'pl-10 pr-3.5'
                  } py-2.5 text-sm bg-white border border-[#E2E8F0] rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED] transition-all`}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="onboarding-phone"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                {isRTL ? 'رقم الهاتف / الواتساب *' : 'Store Phone Number *'}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="onboarding-phone"
                  type="tel"
                  required
                  dir="ltr"
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+20 10 0000 0000"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono bg-white border border-[#E2E8F0] rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED] transition-all"
                />
              </div>
            </div>

            {needsPasswordSetup && (
              <div className="p-4 rounded-xl bg-slate-50 border border-[#E2E8F0] space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <Lock className="w-3.5 h-3.5 text-[#1D63ED]" />
                  <span>
                    {isRTL
                      ? 'تعيين كلمة مرور لحساب التاجر (مطلوب) *'
                      : 'Set Merchant Account Password (Required) *'}
                  </span>
                </div>

                <div>
                  <label
                    htmlFor="onboarding-password"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    {isRTL ? 'كلمة المرور (8 أحرف على الأقل)' : 'Password (min 8 characters)'}
                  </label>
                  <div className="relative">
                    <input
                      id="onboarding-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-3.5 pr-10 py-2 text-sm bg-white border border-[#E2E8F0] rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="onboarding-confirm-password"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    {isRTL ? 'تأكيد كلمة المرور' : 'Confirm Password'}
                  </label>
                  <input
                    id="onboarding-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#E2E8F0] rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED]"
                  />
                </div>
              </div>
            )}

            {emailDeliveryAvailable && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-blue-50/60 border border-blue-200/70 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableEmail2fa}
                  onChange={(e) => setEnableEmail2fa(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#1D63ED] focus:ring-[#1D63ED]"
                />
                <span>
                  <span className="font-semibold text-slate-900 inline-flex items-center gap-1">
                    <MailCheck className="w-3.5 h-3.5 text-[#1D63ED]" />
                    {isRTL
                      ? 'تفعيل التحقق برمز البريد (2FA) عند تسجيل الدخول'
                      : 'Require 6-digit email verification code (2FA) on sign-in'}
                  </span>
                  <span className="block text-slate-500 mt-0.5">
                    {isRTL
                      ? 'يمكنك أيضاً تفعيل تطبيق المصادقة 2FA من إعدادات الأمان في لوحة التحكم.'
                      : 'You can also enable Authenticator App 2FA anytime in Settings.'}
                  </span>
                </span>
              </label>
            )}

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
                disabled={isSaving}
                className="w-full py-3 px-4 rounded-xl bg-[#1D63ED] hover:bg-[#1552CC] text-white font-semibold text-sm shadow-md shadow-[#1D63ED]/25 flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-75"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isRTL ? 'جاري تأمين وتهيئة متجرك...' : 'Securing & setting up store...'}</span>
                  </>
                ) : (
                  <>
                    <span>{isRTL ? 'حفظ والبدء في إدارة المتجر' : 'Save & Launch Clean Workspace'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </motion.button>
            </div>
          </form>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>{user.email}</span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
            <span>Wasla Security Protected</span>
          </span>
        </div>
      </div>

      {/* Right Column: Royal Blue Preview Card */}
      <div className="lg:col-span-7 relative overflow-hidden bg-gradient-to-br from-[#1D63ED] via-[#1346B5] to-[#0F172A] p-8 sm:p-12 lg:p-16 flex flex-col justify-between min-h-[380px]">
        <div className="relative z-10 max-w-xl">
          <p className="text-xs font-medium tracking-wide text-blue-100/90 mb-3">
            {isRTL ? 'بداية نظيفة ١٠٠٪' : 'Fresh Store Start'}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight leading-[1.15] text-balance">
            {isRTL
              ? 'متجرك يبدأ من الصفر ببياناتك الحقيقية فقط.'
              : 'Your store starts at zero with only your real data.'}
          </h2>
          <p className="mt-4 text-sm text-blue-100/80 leading-relaxed max-w-md">
            {isRTL
              ? 'لا توجد طلبات أو منتجات وهمية. أضف منتجاتك الأولى واستقبل طلباتك الفعلية بكل وضوح.'
              : 'No sample orders or fake numbers. Add your first products and record real customer orders from scratch.'}
          </p>
        </div>

        <div className="relative z-10 my-10 max-w-md">
          <div className="bg-white/95 backdrop-blur-md rounded-2xl p-5 shadow-2xl border border-white/60 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  {isRTL ? 'معاينة المتجر' : 'Store Preview'}
                </p>
                <p className="font-display text-lg font-bold text-slate-900 mt-0.5 truncate">
                  {storeName.trim() || (isRTL ? 'اسم متجرك' : 'Your Store Name')}
                </p>
                <p className="font-mono text-xs text-slate-500 mt-0.5" dir="ltr">
                  {phone.trim() || '+20 1X XXXX XXXX'}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-xs">
              <div>
                <p className="text-slate-400">{isRTL ? 'الطلبات' : 'Orders'}</p>
                <p className="font-mono font-semibold text-slate-900 mt-0.5">0</p>
              </div>
              <div>
                <p className="text-slate-400">{isRTL ? 'المنتجات' : 'Products'}</p>
                <p className="font-mono font-semibold text-slate-900 mt-0.5">0</p>
              </div>
              <div>
                <p className="text-slate-400">{isRTL ? 'المبيعات' : 'Sales'}</p>
                <p className="font-mono font-semibold text-[#1D63ED] mt-0.5">EGP 0</p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 text-xs text-blue-100/80 border-t border-white/15 pt-5">
          <span>Wasla — Your Business, All Connected</span>
          <span className="font-mono">Currency: EGP</span>
        </div>
      </div>
    </motion.div>
  );
}
