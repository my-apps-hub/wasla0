import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock,
  Languages,
  Layers,
  Menu,
  MessageCircle,
  Package,
  PackageCheck,
  Search,
  Sparkles,
  Store,
  Truck,
  Users,
  X,
  AlertTriangle,
} from 'lucide-react';
import { AuthUser, OrderStatus, ScreenRoute } from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import {
  FAST_EASE,
  OrderStatusBadge,
  WaslaLogo,
  formatEGP,
} from './ui/SharedUI';

interface LandingScreenProps {
  authenticatedUser?: AuthUser | null;
  onOpenLogin: () => void;
  onOpenSignup: () => void;
  onResumeDashboard?: () => void;
  onEnterWorkspace: (targetScreen: ScreenRoute, orderId?: string) => void;
}

type PreviewTab = 'dashboard' | 'tracking' | 'ai-extract';

const PREVIEW_ORDERS: {
  id: string;
  customer: string;
  city: string;
  itemsCount: number;
  total: number;
  status: OrderStatus;
}[] = [
  {
    id: '#WSL-1042',
    customer: 'Nourhan Adel',
    city: 'Cairo',
    itemsCount: 2,
    total: 440,
    status: 'Confirmed',
  },
  {
    id: '#WSL-1041',
    customer: 'Omar El-Sharif',
    city: 'Alexandria',
    itemsCount: 1,
    total: 310,
    status: 'Processing',
  },
  {
    id: '#WSL-1040',
    customer: 'Salma Hassan',
    city: 'Giza',
    itemsCount: 3,
    total: 675,
    status: 'Delivered',
  },
];

const TIMELINE_STEPS: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
];

export function LandingScreen({
  authenticatedUser,
  onOpenLogin,
  onOpenSignup,
  onResumeDashboard,
  onEnterWorkspace,
}: LandingScreenProps) {
  const { lang, isRTL, toggleLang } = useLanguage();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [previewTab, setPreviewTab] = useState<PreviewTab>('dashboard');
  const [previewStatus, setPreviewStatus] = useState<OrderStatus>('Processing');

  const DirectionalArrow = isRTL ? ArrowLeft : ArrowRight;

  const scrollToSection = (id: string) => {
    setMobileNavOpen(false);
    if (id === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const navLinks = [
    { id: 'home', label: isRTL ? 'الرئيسية' : 'Home' },
    { id: 'features', label: isRTL ? 'المميزات' : 'Features' },
    { id: 'how-it-works', label: isRTL ? 'كيف يعمل' : 'How It Works' },
    { id: 'about', label: isRTL ? 'عن وصلة' : 'About' },
  ];

  const problemItems = isRTL
    ? [
        {
          num: '01.',
          title: 'الطلبات مبعثرة بين واتساب وإنستغرام وفيسبوك',
          desc: 'التنقل بين عشرات المحادثات يومياً يجعل متابعة الطلبات الجديدة أمراً مرهقاً.',
        },
        {
          num: '02.',
          title: 'صعوبة تنظيم بيانات العملاء وعناوين التوصيل',
          desc: 'أرقام الموبايل والعناوين تضيع وسط الرسائل وتضطر للبحث عنها عند كل طلب جديد.',
        },
        {
          num: '03.',
          title: 'تتبع حالة كل طلب يدوياً يستهلك وقتك',
          desc: 'معرفة أي طلب بانتظار التأكيد أو التجهيز أو الشحن يحتاج وقتاً طويلاً في الدفاتر أو الجداول.',
        },
        {
          num: '04.',
          title: 'إدارة المنتجات والمخزون تصبح مربكة مع زيادة الطلب',
          desc: 'البيع بدون متابعة الكمية المتوفرة قد يؤدي لبيع منتجات نفدت بالفعل.',
        },
        {
          num: '05.',
          title: 'صعوبة فهم أداء المبيعات الحقيقي',
          desc: 'بدون سجل منظم للطلبات والمبالغ، يصعب معرفة إجمالي المبيعات أو المنتجات الأكثر طلباً.',
        },
      ]
    : [
        {
          num: '01.',
          title: 'Orders are scattered across WhatsApp, Instagram, and Facebook',
          desc: 'Switching between dozens of chat threads every day makes it easy to miss incoming orders.',
        },
        {
          num: '02.',
          title: 'Customer details are difficult to keep organized',
          desc: 'Names, phone numbers, and delivery addresses stay buried inside DMs instead of a searchable list.',
        },
        {
          num: '03.',
          title: 'Tracking order status manually takes too much time',
          desc: 'Checking which orders are pending, confirmed, packed, or delivered becomes slow and error-prone.',
        },
        {
          num: '04.',
          title: 'Managing products and inventory becomes confusing',
          desc: 'Without live stock counts tied to confirmed orders, it is easy to oversell unavailable items.',
        },
        {
          num: '05.',
          title: 'Understanding sales performance is hard without organized data',
          desc: 'When records live in chat screenshots and spreadsheets, real revenue and top products remain unclear.',
        },
      ];

  const howItWorksSteps = isRTL
    ? [
        {
          num: '01.',
          title: 'رتّب بيانات متجرك ومنتجاتك',
          desc: 'أنشئ حساب متجرك في دقائق وأضف اسم المتجر ورقم التواصل وقائمة منتجاتك بالأسعار والكميات المتاحة.',
          icon: Store,
        },
        {
          num: '02.',
          title: 'أدر الطلبات والعملاء والمخزون',
          desc: 'سجّل الطلبات يدوياً أو الصق رسالة العميل للاستخراج الذكي، راجع البيانات، حدّث حالة الطلب وتواصل عبر واتساب.',
          icon: ClipboardList,
        },
        {
          num: '03.',
          title: 'راقب الأداء وطوّر مبيعاتك',
          desc: 'تابع إجمالي المبيعات، الطلبات المكتملة والملغاة، تنبيهات انخفاض المخزون، والمنتجات الأكثر مبيعاً من مكان واحد.',
          icon: BarChart3,
        },
      ]
    : [
        {
          num: '01.',
          title: 'Organize your business information',
          desc: 'Set up your store profile with your shop name, contact number, and product catalog with unit prices and stock counts.',
          icon: Store,
        },
        {
          num: '02.',
          title: 'Manage orders, customers, and products',
          desc: 'Create orders manually or paste a customer chat for AI extraction, verify the form, track fulfillment statuses, and message buyers on WhatsApp.',
          icon: ClipboardList,
        },
        {
          num: '03.',
          title: 'Monitor your performance and grow',
          desc: 'Review stored order revenue, completion progress, low-stock alerts, and best-selling items from your dashboard and analytics.',
          icon: BarChart3,
        },
      ];

  const whyWaslaPoints = isRTL
    ? [
        {
          title: 'كل شيء منظم في مكان واحد',
          desc: 'الطلبات والعملاء والمنتجات والتقارير داخل مساحة عمل مركزية واحدة مخصصة لمتجرك.',
        },
        {
          title: 'إدخال يدوي أقل يومياً',
          desc: 'استخراج بيانات الطلب من رسائل العملاء وتعبئة بيانات العملاء المتكررين يوفر دقائق في كل طلب.',
        },
        {
          title: 'تتبع أوضح لحالة الطلبات',
          desc: 'سجل زمني واضح لكل طلب من الانتظار والتأكيد والتجهيز وحتى الشحن والتسليم.',
        },
        {
          title: 'إدارة أسهل للعملاء والمتابعة',
          desc: 'قاعدة عملاء تحفظ سجل طلباتهم مع رسائل جاهزة وفتح محادثة واتساب مباشرة.',
        },
        {
          title: 'رؤية مالية حقيقية بدون تخمين',
          desc: 'جميع الأرقام والإيرادات تُحسب تلقائياً من الطلبات الفعلية المسجلة في متجرك.',
        },
        {
          title: 'ذكاء اصطناعي تحت إشرافك الكامل',
          desc: 'الذكاء الاصطناعي يستخرج الحقول فقط ويعرضها في نموذج قابل للتعديل، ولا يُنشئ أي طلب إلا بعد تأكيدك.',
        },
      ]
    : [
        {
          title: 'Everything organized in one place',
          desc: 'Orders, customer profiles, product stock, and sales reports live inside a single focused workspace for your store.',
        },
        {
          title: 'Less repetitive manual data entry',
          desc: 'Paste customer DMs into the AI extractor or pick returning customers instead of retyping addresses every time.',
        },
        {
          title: 'Clearer order tracking from start to finish',
          desc: 'Follow every order across Pending, Confirmed, Processing, Shipped, Delivered, or Cancelled with a full timeline.',
        },
        {
          title: 'Easier customer management and follow-up',
          desc: 'Keep customer phone numbers, addresses, and order history handy alongside ready-made WhatsApp confirmation templates.',
        },
        {
          title: 'Reliable insights from real store data',
          desc: 'Revenue, cancelled totals, and best-selling items are calculated directly from your saved orders—never guesswork.',
        },
        {
          title: 'AI-assisted workflows you stay in control of',
          desc: 'AI parses customer messages into an editable review form and highlights missing details so nothing is assumed silently.',
        },
      ];

  const previewStepIndex = TIMELINE_STEPS.indexOf(previewStatus);

  return (
    <motion.div
      dir={isRTL ? 'rtl' : 'ltr'}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.24, ease: FAST_EASE }}
      className="min-h-screen bg-[#F8FAFC] text-slate-900"
    >
      {/* Navigation Bar — Clean 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand */}
          <button
            type="button"
            onClick={() => scrollToSection('home')}
            className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D63ED] rounded-lg"
          >
            <WaslaLogo size="md" />
          </button>

          {/* Zone 2: Clean Single-Line Text Navigation Links */}
          <nav
            aria-label={isRTL ? 'التنقل الرئيسي' : 'Primary navigation'}
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            {navLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => scrollToSection(link.id)}
                className="hover:text-[#1D63ED] transition-colors cursor-pointer whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-[#1D63ED]"
              >
                {link.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Language Toggle + Auth Actions */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              aria-label={isRTL ? 'Switch to English' : 'التبديل إلى العربية'}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Languages className="w-3.5 h-3.5 text-slate-500" />
              <span>{lang === 'en' ? 'العربية' : 'EN'}</span>
            </button>

            {authenticatedUser && onResumeDashboard ? (
              <>
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="px-3 py-2 rounded-lg text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isRTL ? 'تبديل الحساب' : 'Login'}
                </button>
                <button
                  type="button"
                  onClick={onResumeDashboard}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[#1D63ED] hover:bg-[#1552CC] shadow-sm shadow-[#1D63ED]/20 transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                >
                  <span>{isRTL ? 'لوحة التحكم' : 'Dashboard'}</span>
                  <DirectionalArrow className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isRTL ? 'تسجيل الدخول' : 'Login'}
                </button>
                <button
                  type="button"
                  onClick={onOpenSignup}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[#1D63ED] hover:bg-[#1552CC] shadow-sm shadow-[#1D63ED]/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isRTL ? 'ابدأ الآن' : 'Get Started'}
                </button>
              </>
            )}
          </div>

          {/* Mobile Compact Controls */}
          <div className="flex md:hidden items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              aria-label={isRTL ? 'Switch to English' : 'التبديل إلى العربية'}
              className="px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 cursor-pointer whitespace-nowrap"
            >
              {lang === 'en' ? 'AR' : 'EN'}
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label={isRTL ? 'القائمة' : 'Toggle menu'}
              className="p-2 rounded-xl border border-[#E2E8F0] text-slate-700 bg-white cursor-pointer"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileNavOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: FAST_EASE }}
              className="md:hidden border-t border-[#E2E8F0] bg-white px-4 py-4 space-y-3 overflow-hidden"
            >
              <div className="grid grid-cols-2 gap-2 text-sm font-medium text-slate-700">
                {navLinks.map((link) => (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => scrollToSection(link.id)}
                    className="px-3 py-2.5 rounded-lg bg-[#F8FAFC] text-start hover:text-[#1D63ED] cursor-pointer"
                  >
                    {link.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    onOpenLogin();
                  }}
                  className="flex-1 py-2.5 rounded-xl border border-[#E2E8F0] text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  {isRTL ? 'تسجيل الدخول' : 'Login'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    if (authenticatedUser && onResumeDashboard) {
                      onResumeDashboard();
                    } else {
                      onOpenSignup();
                    }
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-[#1D63ED] text-white text-sm font-semibold cursor-pointer"
                >
                  {authenticatedUser && onResumeDashboard
                    ? isRTL
                      ? 'لوحة التحكم'
                      : 'Dashboard'
                    : isRTL
                      ? 'ابدأ الآن'
                      : 'Get Started'}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Section 1: Hero Section */}
      <section
        id="home"
        className="pt-12 sm:pt-16 lg:pt-20 pb-16 sm:pb-20 px-4 sm:px-6 lg:px-8 max-w-[1200px] mx-auto"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Hero Copy */}
          <div className="lg:col-span-5 space-y-6">
            <p className="text-xs font-semibold tracking-wide text-[#1D63ED]">
              {isRTL
                ? 'منصة إدارة متاجر السوشيال ميديا · إنستغرام · فيسبوك · واتساب'
                : 'For Instagram, Facebook & WhatsApp Sellers'}
            </p>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[3.1rem] font-bold text-slate-900 tracking-tight leading-[1.12] text-balance">
              {isRTL
                ? 'تجارتك الإلكترونية، متصلة في مكان واحد.'
                : 'Your Online Business, All Connected.'}
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              {isRTL
                ? 'أدر طلباتك وعملاءك ومنتجاتك من مكان واحد. اقضِ وقتاً أقل في التنظيم ووقتاً أكبر في تنمية متجرك.'
                : 'Manage your orders, customers, and products from one place. Spend less time organizing your business and more time growing it.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.15 }}
                onClick={onOpenSignup}
                className="px-6 py-3 rounded-xl bg-[#1D63ED] hover:bg-[#1552CC] text-white text-sm font-semibold shadow-sm shadow-[#1D63ED]/25 inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{isRTL ? 'ابدأ الآن' : 'Get Started'}</span>
                <DirectionalArrow className="w-4 h-4" />
              </motion.button>

              <button
                type="button"
                onClick={() => scrollToSection('features')}
                className="px-6 py-3 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-[#E2E8F0] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {isRTL ? 'استكشف المميزات' : 'Explore Features'}
              </button>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
              {authenticatedUser && onResumeDashboard && (
                <button
                  type="button"
                  onClick={onResumeDashboard}
                  className="font-semibold text-[#1D63ED] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>
                    {isRTL
                      ? `متابعة إلى لوحة تحكم ${authenticatedUser.storeName}`
                      : `Open ${authenticatedUser.storeName} Dashboard`}
                  </span>
                  <DirectionalArrow className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onEnterWorkspace('dashboard')}
                className="font-medium text-slate-600 hover:text-[#1D63ED] transition-colors inline-flex items-center gap-1 cursor-pointer"
              >
                <span>
                  {isRTL ? 'معاينة مساحة العمل التجريبية' : 'Preview interactive demo'}
                </span>
                <DirectionalArrow className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Right Hero Visual: Interactive Wasla Workspace Preview */}
          <div className="lg:col-span-7">
            <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-[0_20px_50px_-24px_rgba(15,23,42,0.14)] overflow-hidden">
              {/* Preview App Header */}
              <div className="px-4 sm:px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC]/70 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <WaslaLogo size="sm" />
                  <span className="text-xs text-slate-400 hidden sm:inline">/</span>
                  <span className="text-xs font-medium text-slate-500 hidden sm:inline">
                    {isRTL ? 'مساحة العمل المركزية' : 'Merchant Workspace'}
                  </span>
                </div>

                {/* Interactive Preview Switcher */}
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      {
                        id: 'dashboard',
                        label: isRTL ? 'لوحة التحكم' : 'Dashboard',
                      },
                      {
                        id: 'tracking',
                        label: isRTL ? 'تتبع الطلب' : 'Order Tracking',
                      },
                      {
                        id: 'ai-extract',
                        label: isRTL ? 'استخراج بالذكاء الاصطناعي' : 'AI Extract',
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPreviewTab(tab.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        previewTab === tab.id
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Preview Body */}
              <div className="p-4 sm:p-6 min-h-[370px] flex flex-col justify-between">
                <AnimatePresence mode="wait">
                  {previewTab === 'dashboard' && (
                    <motion.div
                      key="preview-dashboard"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18, ease: FAST_EASE }}
                      className="space-y-5"
                    >
                      {/* KPI Strip inside preview */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {[
                          {
                            label: isRTL ? 'إجمالي المبيعات' : 'Total Sales',
                            val: 'EGP 14,820',
                          },
                          {
                            label: isRTL ? 'إجمالي الطلبات' : 'Total Orders',
                            val: '42',
                          },
                          {
                            label: isRTL ? 'قيد الانتظار' : 'Pending',
                            val: '6',
                          },
                          {
                            label: isRTL ? 'مكتملة' : 'Completed',
                            val: '31',
                          },
                        ].map((kpi) => (
                          <div
                            key={kpi.label}
                            className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]"
                          >
                            <p className="text-[11px] text-slate-500">{kpi.label}</p>
                            <p className="font-display text-base sm:text-lg font-bold text-slate-900 mt-1 tabular-nums">
                              {kpi.val}
                            </p>
                          </div>
                        ))}
                      </div>

                      {/* Mini Recent Orders Table */}
                      <div className="border border-[#E2E8F0] rounded-xl overflow-hidden">
                        <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-700">
                            {isRTL ? 'أحدث الطلبات' : 'Recent Orders'}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">
                            EGP
                          </span>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {PREVIEW_ORDERS.map((row) => (
                            <div
                              key={row.id}
                              className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="font-mono font-semibold text-[#1D63ED] shrink-0">
                                  {row.id}
                                </span>
                                <div className="min-w-0">
                                  <p className="font-medium text-slate-900 truncate">
                                    {row.customer}
                                  </p>
                                  <p className="text-[11px] text-slate-400">
                                    {row.city} · {row.itemsCount}{' '}
                                    {isRTL ? 'منتجات' : 'items'}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
                                <span className="font-mono font-semibold text-slate-900 tabular-nums hidden sm:inline">
                                  {formatEGP(row.total)}
                                </span>
                                <OrderStatusBadge status={row.status} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {previewTab === 'tracking' && (
                    <motion.div
                      key="preview-tracking"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18, ease: FAST_EASE }}
                      className="space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                        <div>
                          <p className="font-mono text-sm font-bold text-slate-900">
                            #WSL-1042 · Nourhan Adel
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            +20 10 8429 1042 · Maadi, Cairo
                          </p>
                        </div>
                        <OrderStatusBadge status={previewStatus} />
                      </div>

                      <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700">
                            {isRTL
                              ? 'جرّب تحديث حالة الطلب:'
                              : 'Try updating order status:'}
                          </span>
                          <span className="text-slate-500 tabular-nums">
                            {previewStepIndex + 1} / {TIMELINE_STEPS.length}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {TIMELINE_STEPS.map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setPreviewStatus(st)}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                previewStatus === st
                                  ? 'bg-[#1D63ED] text-white'
                                  : 'bg-white border border-[#E2E8F0] text-slate-600 hover:border-slate-300'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className="h-full bg-[#1D63ED] transition-all duration-300"
                            style={{
                              width: `${((previewStepIndex + 1) / TIMELINE_STEPS.length) * 100}%`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl border border-[#E2E8F0] flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-semibold text-slate-800">
                            {isRTL ? 'متابعة العميل عبر واتساب' : 'WhatsApp Follow-up'}
                          </p>
                          <p className="text-slate-500 mt-0.5">
                            {isRTL
                              ? 'قوالب جاهزة لتأكيد الطلب وتحديث الشحن بنقرة واحدة.'
                              : 'Ready-made order confirmation & shipping update messages.'}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 shrink-0">
                          <MessageCircle className="w-4 h-4" />
                          <span>WhatsApp</span>
                        </span>
                      </div>
                    </motion.div>
                  )}

                  {previewTab === 'ai-extract' && (
                    <motion.div
                      key="preview-ai"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18, ease: FAST_EASE }}
                      className="space-y-4"
                    >
                      <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                        <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
                          {isRTL ? 'رسالة العميل المنسوخة' : 'Pasted Customer Message'}
                        </p>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          &ldquo;السلام عليكم، عايز أطلب 2 قطعة قهوة مختصة، الاسم سارة محمود، موبايل 01094821130، التوصيل القاهرة مدينة نصر&rdquo;
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div className="p-2.5 rounded-lg border border-[#E2E8F0]">
                          <p className="text-[11px] text-slate-400">
                            {isRTL ? 'اسم العميل' : 'Customer Name'}
                          </p>
                          <p className="font-semibold text-slate-900 mt-0.5">
                            سارة محمود
                          </p>
                        </div>
                        <div className="p-2.5 rounded-lg border border-[#E2E8F0]">
                          <p className="text-[11px] text-slate-400">
                            {isRTL ? 'رقم الموبايل' : 'Phone Number'}
                          </p>
                          <p className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                            01094821130
                          </p>
                        </div>
                        <div className="p-2.5 rounded-lg border border-[#E2E8F0]">
                          <p className="text-[11px] text-slate-400">
                            {isRTL ? 'المنتج والكمية' : 'Product & Qty'}
                          </p>
                          <p className="font-semibold text-slate-900 mt-0.5">
                            قهوة مختصة · Qty 2
                          </p>
                        </div>
                        <div className="p-2.5 rounded-lg border border-[#E2E8F0]">
                          <p className="text-[11px] text-slate-400">
                            {isRTL ? 'العنوان' : 'Delivery Address'}
                          </p>
                          <p className="font-semibold text-slate-900 mt-0.5">
                            القاهرة، مدينة نصر
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                        <span className="inline-flex items-center gap-1.5 text-[#1D63ED] font-medium">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {isRTL
                              ? 'تُعرض للمراجعة والتعديل قبل الحفظ'
                              : 'Editable review form — saved only after confirmation'}
                          </span>
                        </span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {isRTL
                      ? 'واجهة وصلة الفعلية — ثنائية اللغة (العربية / الإنجليزية)'
                      : 'Actual Wasla workspace interface · EN & AR supported'}
                  </span>
                  <span className="font-mono text-[#1D63ED] font-semibold">
                    EGP
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: The Problem (#about) */}
      <section
        id="about"
        className="py-16 sm:py-20 bg-white border-y border-[#E2E8F0] scroll-mt-16"
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            {/* Left Editorial Summary + Scattered Messages Visual */}
            <div className="lg:col-span-5 space-y-6">
              <div>
                <p className="text-xs font-semibold tracking-wide text-[#1D63ED]">
                  {isRTL ? 'المشكلة التي نحلها' : 'The Problem'}
                </p>
                <h2 className="font-display text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight leading-[1.16] mt-2 text-balance">
                  {isRTL
                    ? 'إدارة متجرك الإلكتروني لا يجب أن تكون بهذا التعقيد.'
                    : "Running an Online Business Shouldn't Be This Complicated."}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 mt-4 leading-relaxed">
                  {isRTL
                    ? 'وصلة ليست سوقاً متعدد التجار، بل مساحة عمل يومية مخصصة لأصحاب المتاجر الصغيرة الذين يبيعون عبر إنستغرام وفيسبوك وواتساب.'
                    : 'Wasla is not a public marketplace. It is an operations workspace designed specifically for independent online sellers managing orders across Instagram, Facebook, and WhatsApp.'}
                </p>
              </div>

              {/* Clean Visual Illustration of Fragmented Channels */}
              <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-5 space-y-3">
                <p className="text-xs font-semibold text-slate-500">
                  {isRTL ? 'قبل تنظيم العمل في وصلة' : 'What daily chat chaos looks like'}
                </p>

                <div className="space-y-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-white border border-[#E2E8F0] flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-800">WhatsApp</p>
                      <p className="text-slate-500 mt-0.5">
                        {isRTL
                          ? '«أرسلت رقم الموبايل أمس، هل تم شحن الطلب؟»'
                          : '“I sent my address yesterday—did my order ship?”'}
                      </p>
                    </div>
                    <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  </div>

                  <div className="p-3 rounded-xl bg-white border border-[#E2E8F0] flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-800">Instagram DM</p>
                      <p className="text-slate-500 mt-0.5">
                        {isRTL
                          ? '«باقي قطعة من المقاس الوسط؟» — المخزون غير محدث'
                          : '“Is size Medium still available?” — stock not updated'}
                      </p>
                    </div>
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  </div>

                  <div className="p-3 rounded-xl bg-white border border-[#E2E8F0] flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-800">Facebook</p>
                      <p className="text-slate-500 mt-0.5">
                        {isRTL
                          ? 'طلبات متفرقة بدون تسجيل في جدول المبيعات اليومي'
                          : 'New order message waiting while sales totals live elsewhere'}
                      </p>
                    </div>
                    <MessageCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  </div>
                </div>
              </div>
            </div>

            {/* Right Clean Numbered Problem List */}
            <div className="lg:col-span-7 divide-y divide-slate-200 border-y border-slate-200">
              {problemItems.map((item) => (
                <div key={item.num} className="py-5 flex items-start gap-4 sm:gap-6">
                  <span className="font-mono text-sm font-bold text-[#1D63ED] pt-0.5 shrink-0">
                    {item.num}
                  </span>
                  <div>
                    <h3 className="font-display text-base sm:text-lg font-semibold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Our Solution */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-[1200px] mx-auto">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wide text-[#1D63ED]">
            {isRTL ? 'الحل من وصلة' : 'Our Solution'}
          </p>
          <h2 className="font-display text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight mt-2 text-balance">
            {isRTL ? 'منصة واحدة. كل شيء متصل.' : 'One Platform. Everything Connected.'}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
            {isRTL
              ? 'تجمع وصلة عمليات متجرك اليومية في نظام واحد منظم: من استلام رسالة الطلب وتحويلها لطلب مؤكد، إلى خصم المخزون وتحديث العميل وحساب المبيعات.'
              : 'Wasla brings your daily operations into a single organized workspace—from turning incoming customer chats into structured orders, to updating inventory, tracking deliveries, and calculating real revenue.'}
          </p>
        </div>

        {/* Connected Architecture Flow */}
        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                {isRTL ? 'قنوات البيع' : 'Where Orders Come From'}
              </p>
              <h3 className="font-display text-lg font-bold text-slate-900 mt-2">
                Instagram · Facebook · WhatsApp
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                {isRTL
                  ? 'استقبل رسائل العملاء من أي منصة بيع وانسخها أو أدخلها مباشرة في وصلة خلال ثوانٍ.'
                  : 'Receive orders from any social channel and enter or paste them into Wasla in seconds.'}
              </p>
            </div>
          </div>

          <div className="bg-[#1D63ED] text-white rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-blue-100">
                {isRTL ? 'مركز العمليات' : 'Wasla Centralized Workspace'}
              </p>
              <h3 className="font-display text-lg font-bold mt-2">
                {isRTL
                  ? 'الطلبات · العملاء · المخزون · الذكاء الاصطناعي'
                  : 'Orders · Customers · Inventory · AI'}
              </h3>
              <p className="text-sm text-blue-100 mt-2 leading-relaxed">
                {isRTL
                  ? 'كل طلب يرتبط بملف العميل، ويحدّث كمية المنتج تلقائياً عند التأكيد مع سجل كامل للحالات.'
                  : 'Every order links to your customer list, adjusts product stock on confirmation, and logs every status change.'}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                {isRTL ? 'النتيجة اليومية' : 'Clear Daily Operations'}
              </p>
              <h3 className="font-display text-lg font-bold text-slate-900 mt-2">
                {isRTL
                  ? 'متابعة دقيقة وأرقام مبيعات واضحة'
                  : 'Organized Fulfillment & Clear Revenue'}
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                {isRTL
                  ? 'تابع حالة الشحن، أرسل تحديثات واتساب الجاهزة لعملائك، وراقب صافي المبيعات من الطلبات الفعلية.'
                  : 'Track fulfillment progress, send ready-made WhatsApp updates, and monitor sales calculated directly from stored orders.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Core Features (#features) — Asymmetric Bento Grid */}
      <section
        id="features"
        className="py-16 sm:py-20 bg-white border-y border-[#E2E8F0] scroll-mt-16"
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold tracking-wide text-[#1D63ED]">
              {isRTL ? 'المميزات الأساسية' : 'Core Features'}
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight mt-2 text-balance">
              {isRTL
                ? 'أدوات عملية لإدارة متجرك بالكامل.'
                : 'Built around the workflows online sellers use every day.'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
            {/* Feature 1: Dashboard & Analytics */}
            <div className="md:col-span-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] text-[#1D63ED] flex items-center justify-center">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 mt-4">
                  {isRTL ? 'لوحة التحكم وتحليلات المبيعات' : 'Dashboard & Analytics'}
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  {isRTL
                    ? 'راقب إجمالي المبيعات، عدد الطلبات الجديدة والمعلقة والمكتملة، اتجاهات البيع حسب الفترة، والمنتجات الأكثر مبيعاً من بياناتك الحقيقية.'
                    : 'Monitor total sales, order counts, pending and completed statuses, sales trends over time, cancelled orders, and top-selling products calculated directly from stored orders.'}
                </p>
              </div>
              <ul className="mt-5 pt-4 border-t border-slate-200/80 space-y-1.5 text-xs text-slate-600">
                <li>
                  ·{' '}
                  {isRTL
                    ? 'ملخص فوري لحالة المتجر اليومية'
                    : 'Live business overview & activity summary'}
                </li>
                <li>
                  ·{' '}
                  {isRTL
                    ? 'فلترة أداء المبيعات حسب النطاق الزمني'
                    : 'Date-range revenue & best-seller breakdowns'}
                </li>
              </ul>
            </div>

            {/* Feature 2: Order Management */}
            <div className="md:col-span-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] text-[#1D63ED] flex items-center justify-center">
                  <Layers className="w-5 h-5" />
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 mt-4">
                  {isRTL ? 'إدارة الطلبات وتتبعها' : 'Order Management'}
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  {isRTL
                    ? 'أنشئ طلبات جديدة، عدّل التفاصيل، ابحث وفلتر حسب الحالة، وتابع كل طلب عبر دورة كاملة من الانتظار حتى التسليم أو الإلغاء.'
                    : 'Create, edit, search, filter, and cancel orders with dedicated detail pages, full customer and item breakdowns, status timelines, and CSV export.'}
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-slate-200/80 flex flex-wrap gap-1.5 text-[11px] font-medium text-slate-600">
                {[
                  'Pending',
                  'Confirmed',
                  'Processing',
                  'Shipped',
                  'Delivered',
                  'Cancelled',
                ].map((status) => (
                  <span
                    key={status}
                    className="px-2 py-0.5 rounded bg-white border border-[#E2E8F0]"
                  >
                    {status}
                  </span>
                ))}
              </div>
            </div>

            {/* Feature 5 (Marquee Full-Width Split): AI-Powered Order Extraction */}
            <div className="md:col-span-6 bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1D63ED]">
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {isRTL
                      ? 'مساعد الذكاء الاصطناعي'
                      : 'AI-Powered Order Extraction'}
                  </span>
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  {isRTL
                    ? 'حوّل رسائل العملاء إلى طلبات منظمة مع مراجعتك'
                    : 'Convert customer messages into structured, editable order forms'}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {isRTL
                    ? 'انسخ رسالة العميل من واتساب أو إنستغرام والصقها في وصلة. يستخرج الذكاء الاصطناعي الاسم ورقم الموبايل والمنتج والكمية والمقاس وعنوان التوصيل وينبهك لأي حقل ناقص—ولا يتم حفظ الطلب إلا بعد مراجعتك وتأكيدك.'
                    : 'Copy a customer’s Arabic or English message and paste it into Wasla. AI extracts customer name, phone number, product, quantity, variant, and delivery address into an editable form, flags missing fields, and creates the order only after you confirm.'}
                </p>
              </div>

              <div className="lg:col-span-5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span>{isRTL ? '١. لصق رسالة العميل' : '1. Paste customer chat'}</span>
                  <Search className="w-3.5 h-3.5 text-slate-400" />
                </div>
                <div className="flex items-center justify-between text-slate-500">
                  <span>
                    {isRTL
                      ? '٢. استخراج البيانات القابلة للتعديل'
                      : '2. Review editable extracted fields'}
                  </span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1D63ED]" />
                </div>
                <div className="flex items-center justify-between text-slate-500">
                  <span>
                    {isRTL
                      ? '٣. تنبيه الحقول الناقصة قبل الحفظ'
                      : '3. Missing-field check before saving'}
                  </span>
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                </div>
              </div>
            </div>

            {/* Feature 3: Customer Management */}
            <div className="md:col-span-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] text-[#1D63ED] flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 mt-4">
                  {isRTL ? 'إدارة العملاء والتواصل' : 'Customer Management'}
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  {isRTL
                    ? 'احفظ أرقام الهواتف والعناوين، تعرّف على العملاء المتكررين، استعرض سجل طلباتهم، وأرسل رسائل تأكيد وتحديث شحن جاهزة عبر واتساب.'
                    : 'Save customer phone numbers and addresses, identify returning buyers, inspect order history, copy order summaries, and open WhatsApp chats with ready-made message templates.'}
                </p>
              </div>
              <ul className="mt-5 pt-4 border-t border-slate-200/80 space-y-1.5 text-xs text-slate-600">
                <li>
                  ·{' '}
                  {isRTL
                    ? 'تمييز العملاء المتكررين وسجلهم الكامل'
                    : 'Returning customer identification & history'}
                </li>
                <li>
                  ·{' '}
                  {isRTL
                    ? 'رسائل تأكيد وشحن جاهزة عبر واتساب'
                    : 'One-click WhatsApp conversation & templates'}
                </li>
              </ul>
            </div>

            {/* Feature 4: Product & Inventory Management */}
            <div className="md:col-span-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] text-[#1D63ED] flex items-center justify-center">
                  <Package className="w-5 h-5" />
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 mt-4">
                  {isRTL ? 'المنتجات وإدارة المخزون' : 'Product & Inventory Management'}
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  {isRTL
                    ? 'أضف منتجاتك وحدد الأسعار والكميات، مع خصم تلقائي للمخزون عند تأكيد الطلب، وتنبيهات انخفاض المخزون ومنع بيع المنتجات غير المتوفرة.'
                    : 'Manage products, unit prices, and live quantities with automatic stock deduction on order confirmation, low-stock alerts, and out-of-stock safeguards.'}
                </p>
              </div>
              <ul className="mt-5 pt-4 border-t border-slate-200/80 space-y-1.5 text-xs text-slate-600">
                <li>
                  ·{' '}
                  {isRTL
                    ? 'تحديث تلقائي للكميات عند تأكيد الطلب'
                    : 'Automatic stock deduction when confirmed'}
                </li>
                <li>
                  ·{' '}
                  {isRTL
                    ? 'حماية ضد البيع بالخطأ للمنتجات المنتهية'
                    : 'Low-stock alerts & unavailable item prevention'}
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: How It Works (#how-it-works) */}
      <section
        id="how-it-works"
        className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-[1200px] mx-auto scroll-mt-16"
      >
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold tracking-wide text-[#1D63ED]">
            {isRTL ? 'كيف يعمل' : 'How It Works'}
          </p>
          <h2 className="font-display text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight mt-2 text-balance">
            {isRTL
              ? 'ثلاث خطوات واضحة لتنظيم عملك اليومي.'
              : 'Three simple steps from setup to steady growth.'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {howItWorksSteps.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-7 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-sm font-bold text-[#1D63ED]">
                      {step.num}
                    </span>
                    <div className="w-9 h-9 rounded-lg bg-blue-50 text-[#1D63ED] flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900 mt-5">
                    {step.title}
                  </h3>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 6: Why Wasla? */}
      <section className="py-16 sm:py-20 bg-white border-y border-[#E2E8F0]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-4 space-y-3">
              <p className="text-xs font-semibold tracking-wide text-[#1D63ED]">
                {isRTL ? 'لماذا وصلة؟' : 'Why Wasla?'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
                {isRTL
                  ? 'مصممة لراحة التاجر اليومي، بدون تعقيد.'
                  : 'Practical benefits built for small online sellers.'}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {isRTL
                  ? 'تركز وصلة على توفير وقتك وتقليل الأخطاء اليدوية في متابعة الطلبات والمخزون والعملاء.'
                  : 'Every screen in Wasla removes manual copy-pasting and keeps your store records accurate.'}
              </p>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
              {whyWaslaPoints.map((benefit) => (
                <div
                  key={benefit.title}
                  className="pb-5 border-b border-slate-200/80 space-y-1.5"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1D63ED] shrink-0" />
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      {benefit.title}
                    </h3>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {benefit.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 7: Final Call To Action */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-[1200px] mx-auto">
        <div className="bg-[#1D63ED] rounded-3xl px-6 py-12 sm:px-12 sm:py-16 text-center text-white">
          <div className="max-w-2xl mx-auto space-y-5">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
              {isRTL
                ? 'هل أنت مستعد لجمع أعمالك في مكان واحد؟'
                : 'Ready to Bring Your Business Together?'}
            </h2>
            <p className="text-base sm:text-lg text-blue-100 leading-relaxed">
              {isRTL
                ? 'ابدأ تنظيم متجرك الإلكتروني مع وصلة.'
                : 'Start organizing your online business with Wasla.'}
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.15 }}
                onClick={onOpenSignup}
                className="px-7 py-3.5 rounded-xl bg-white hover:bg-blue-50 text-[#1D63ED] text-sm font-semibold shadow-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{isRTL ? 'ابدأ الآن' : 'Get Started'}</span>
                <DirectionalArrow className="w-4 h-4" />
              </motion.button>

              <button
                type="button"
                onClick={
                  authenticatedUser && onResumeDashboard
                    ? onResumeDashboard
                    : onOpenLogin
                }
                className="px-6 py-3.5 rounded-xl border border-white/30 hover:bg-white/10 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {authenticatedUser && onResumeDashboard
                  ? isRTL
                    ? 'الذهاب إلى لوحة التحكم'
                    : 'Go to Dashboard'
                  : isRTL
                    ? 'تسجيل الدخول'
                    : 'Login'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-[#E2E8F0]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-slate-100">
            <div className="md:col-span-5 space-y-3">
              <WaslaLogo size="md" />
              <p className="text-sm text-slate-600 max-w-sm leading-relaxed">
                {isRTL
                  ? 'أعمالك متصلة في مكان واحد — منصة متكاملة للتجار الصغار عبر إنستغرام وفيسبوك وواتساب.'
                  : 'Your Business, All Connected — built for small online sellers managing orders, customers, and inventory.'}
              </p>
            </div>

            <div className="md:col-span-3 space-y-2.5">
              <p className="text-xs font-semibold text-slate-400">
                {isRTL ? 'الأقسام' : 'Navigation'}
              </p>
              <ul className="space-y-2 text-sm text-slate-600">
                {navLinks.map((link) => (
                  <li key={link.id}>
                    <button
                      type="button"
                      onClick={() => scrollToSection(link.id)}
                      className="hover:text-[#1D63ED] cursor-pointer"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-4 space-y-2.5">
              <p className="text-xs font-semibold text-slate-400">
                {isRTL ? 'الحساب والتجربة' : 'Account'}
              </p>
              <ul className="space-y-2 text-sm text-slate-600">
                <li>
                  <button
                    type="button"
                    onClick={onOpenSignup}
                    className="hover:text-[#1D63ED] cursor-pointer"
                  >
                    {isRTL ? 'إنشاء حساب متجر (ابدأ الآن)' : 'Get Started (Create Store)'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenLogin}
                    className="hover:text-[#1D63ED] cursor-pointer"
                  >
                    {isRTL ? 'تسجيل الدخول' : 'Login'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace('dashboard')}
                    className="hover:text-[#1D63ED] cursor-pointer"
                  >
                    {isRTL ? 'استعراض حساب الديمو' : 'Try Interactive Demo Workspace'}
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <span>
              {isRTL
                ? '© 2026 وصلة (Wasla). جميع الحقوق محفوظة.'
                : '© 2026 Wasla. All rights reserved.'}
            </span>
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-[#1D63ED] cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? 'العربية (RTL)' : 'English (LTR)'}</span>
            </button>
          </div>
        </div>
      </footer>
    </motion.div>
  );
}
