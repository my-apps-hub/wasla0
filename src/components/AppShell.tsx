import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutDashboard,
  ShoppingBag,
  Users,
  Package,
  BarChart3,
  Settings,
  Search,
  Bell,
  HelpCircle,
  ChevronDown,
  LogOut,
  Menu,
  X,
  ArrowUpRight,
  Globe,
  Radio,
  Instagram,
  MessageCircle,
  PlaySquare,
  Share2,
  Sparkles,
  Languages,
} from 'lucide-react';
import { AuthUser, Order, ScreenRoute, SocialPlatform } from '../types';
import { PLATFORM_CHANNELS } from '../data/liveShop';
import { useLanguage } from '../i18n/LanguageContext';
import { WaslaLogo, OrderStatusBadge, FAST_EASE, formatEGP } from './ui/SharedUI';

interface AppShellProps {
  currentUser: AuthUser;
  isDemo?: boolean;
  productsCount?: number;
  activeScreen: ScreenRoute;
  activePlatform: SocialPlatform;
  isLiveActive: boolean;
  onSelectPlatform: (platform: SocialPlatform) => void;
  onNavigate: (screen: ScreenRoute) => void;
  orders: Order[];
  globalSearch: string;
  onGlobalSearchChange: (val: string) => void;
  onOpenOrder: (orderId: string) => void;
  onOpenAIExtractor: () => void;
  onBackToLanding: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

type NavKey =
  | 'dashboard'
  | 'live-shop'
  | 'orders'
  | 'customers'
  | 'products'
  | 'analytics'
  | 'settings';

const NAV_ITEMS: {
  key: Exclude<NavKey, 'settings'>;
  labelKey:
    | 'nav.dashboard'
    | 'nav.liveShop'
    | 'nav.orders'
    | 'nav.customers'
    | 'nav.products'
    | 'nav.analytics';
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
  { key: 'live-shop', labelKey: 'nav.liveShop', icon: Radio },
  { key: 'orders', labelKey: 'nav.orders', icon: ShoppingBag },
  { key: 'customers', labelKey: 'nav.customers', icon: Users },
  { key: 'products', labelKey: 'nav.products', icon: Package },
  { key: 'analytics', labelKey: 'nav.analytics', icon: BarChart3 },
];

const PLATFORM_ICONS: Record<SocialPlatform, React.ComponentType<{ className?: string }>> = {
  TikTok: PlaySquare,
  Instagram: Instagram,
  WhatsApp: MessageCircle,
  Facebook: Share2,
};

export function AppShell({
  currentUser,
  isDemo = false,
  productsCount = 0,
  activeScreen,
  activePlatform,
  isLiveActive,
  onSelectPlatform,
  onNavigate,
  orders,
  globalSearch,
  onGlobalSearchChange,
  onOpenOrder,
  onOpenAIExtractor,
  onBackToLanding,
  onLogout,
  children,
}: AppShellProps) {
  const { lang, isRTL, toggleLang, t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const helpRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (helpRef.current && !helpRef.current.contains(e.target as Node)) {
        setHelpOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentNavKey: NavKey = activeScreen === 'order-details' ? 'orders' : activeScreen;

  const quickSearchMatches = globalSearch.trim()
    ? orders
        .filter((o) => {
          const q = globalSearch.toLowerCase().trim();
          return (
            o.id.toLowerCase().includes(q) ||
            o.customerName.toLowerCase().includes(q) ||
            o.city.toLowerCase().includes(q)
          );
        })
        .slice(0, 5)
    : [];

  const handleNavClick = (item: (typeof NAV_ITEMS)[number]) => {
    setMobileMenuOpen(false);
    onNavigate(item.key as ScreenRoute);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && globalSearch.trim()) {
      setSearchFocused(false);
      onNavigate('orders');
    }
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-e border-[#E2E8F0]">
      {/* Brand Header */}
      <div className="h-16 px-6 flex items-center justify-between border-b border-[#E2E8F0]">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onNavigate('dashboard');
          }}
          className="cursor-pointer focus:outline-none"
        >
          <WaslaLogo size="md" />
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav className="flex-1 px-3.5 py-5 space-y-5 overflow-y-auto" aria-label="Sidebar">
        <div className="space-y-1">
          <p className="px-3.5 pb-1.5 text-[11px] font-semibold tracking-wider uppercase text-slate-400">
            {t('nav.workspace')}
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = currentNavKey === item.key;

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNavClick(item)}
                className={`relative w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="sidebar-active-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 bg-[#1D63ED] rounded-xl shadow-sm shadow-[#1D63ED]/25"
                  />
                )}
                <span className="relative z-10 flex items-center gap-3">
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      isActive ? 'text-white' : 'text-slate-500'
                    }`}
                  />
                  <span>{t(item.labelKey)}</span>
                </span>
                {item.key === 'live-shop' && isLiveActive && (
                  <span
                    className={`relative z-10 text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-rose-50 text-rose-600'
                    }`}
                  >
                    Live
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Social Commerce Platforms (switches channel & opens Live Shop) */}
        <div className="space-y-1 pt-2 border-t border-slate-100">
          <p className="px-3.5 pb-1.5 text-[11px] font-semibold tracking-wider uppercase text-slate-400">
            {t('nav.platforms')}
          </p>
          {PLATFORM_CHANNELS.map((ch) => {
            const Icon = PLATFORM_ICONS[ch.id];
            const isSelectedChannel =
              activeScreen === 'live-shop' && activePlatform === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSelectPlatform(ch.id);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isSelectedChannel
                    ? 'bg-blue-50/90 text-[#1D63ED] font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-6 h-6 rounded-lg flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: ch.accentHex }}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className="truncate">{ch.label}</span>
                </span>
                <span
                  className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded-md border ${
                    isSelectedChannel
                      ? 'border-blue-200 bg-white text-[#1D63ED]'
                      : 'border-slate-200/80 bg-[#F8FAFC] text-slate-500'
                  }`}
                >
                  {isDemo ? ch.baseItemsCount : productsCount}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Bottom Landing Switch, Settings & Logout */}
      <div className="p-3.5 border-t border-[#E2E8F0] space-y-1">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onBackToLanding();
          }}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:text-[#1D63ED] hover:bg-blue-50/70 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Globe className="w-[18px] h-[18px] text-[#1D63ED] shrink-0" />
          <span>{t('nav.backToLanding')}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onNavigate('settings');
          }}
          className={`relative w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
            currentNavKey === 'settings'
              ? 'bg-[#1D63ED] text-white shadow-sm shadow-[#1D63ED]/25'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Settings
            className={`w-[18px] h-[18px] shrink-0 ${
              currentNavKey === 'settings' ? 'text-white' : 'text-slate-400'
            }`}
          />
          <span>{t('nav.settings')}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onLogout();
          }}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50/70 transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-[18px] h-[18px] shrink-0" />
          <span>{t('nav.logout')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] z-40 lg:hidden"
            />
            <motion.aside
              initial={{ x: isRTL ? 260 : -260 }}
              animate={{ x: 0 }}
              exit={{ x: isRTL ? 260 : -260 }}
              transition={{ duration: 0.26, ease: FAST_EASE }}
              className={`fixed inset-y-0 ${isRTL ? 'right-0' : 'left-0'} w-64 z-50 lg:hidden`}
            >
              {renderSidebarContent()}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[#E2E8F0] text-slate-600 hover:bg-slate-50 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Global Search */}
            <div ref={searchRef} className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  onGlobalSearchChange(e.target.value);
                  setSearchFocused(true);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder={t('header.searchPlaceholder')}
                className="w-full pl-10 pr-8 py-2 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED] transition-all"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => onGlobalSearchChange('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Quick Search Dropdown */}
              <AnimatePresence>
                {searchFocused && globalSearch.trim().length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.16, ease: FAST_EASE }}
                    className="absolute left-0 right-0 mt-2 bg-white border border-[#E2E8F0] rounded-xl shadow-lg shadow-slate-900/8 overflow-hidden z-40"
                  >
                    {quickSearchMatches.length > 0 ? (
                      <div className="py-1.5">
                        <div className="px-3 py-1.5 text-[11px] font-medium text-slate-400">
                          {isRTL ? 'الطلبات المطابقة' : 'Matching Orders'}
                        </div>
                        {quickSearchMatches.map((order) => (
                          <button
                            key={order.id}
                            type="button"
                            onClick={() => {
                              setSearchFocused(false);
                              onOpenOrder(order.id);
                            }}
                            className="w-full px-3 py-2 flex items-center justify-between gap-3 hover:bg-slate-50 text-left transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-slate-900">
                                  {order.id}
                                </span>
                                <span className="text-xs text-slate-500 truncate">
                                  {order.customerName}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 tabular-nums">
                                {formatEGP(order.total)} · {order.date}
                              </p>
                            </div>
                            <OrderStatusBadge status={order.status} />
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            onNavigate('orders');
                          }}
                          className="w-full px-3 py-2 border-t border-slate-100 text-xs font-medium text-[#1D63ED] hover:bg-blue-50/50 flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <span>{isRTL ? 'عرض جميع النتائج في الطلبات' : 'View all results in Orders'}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="p-4 text-center">
                        <p className="text-xs text-slate-500">
                          {isRTL ? `لا توجد نتائج مطابقة لـ "${globalSearch}"` : `No quick match for "${globalSearch}"`}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            onNavigate('orders');
                          }}
                          className="mt-2 text-xs font-medium text-[#1D63ED] hover:underline cursor-pointer"
                        >
                          {isRTL ? 'فتح شاشة الطلبات' : 'Open Orders filter view'}
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* AI Smart Order Extraction Shortcut */}
            <button
              type="button"
              onClick={onOpenAIExtractor}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50/90 hover:bg-blue-100/80 border border-blue-200/80 text-[#1D63ED] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('header.aiExtract')}</span>
            </button>

            {/* EN / عربي Language Toggle */}
            <button
              type="button"
              onClick={toggleLang}
              aria-label="Toggle workspace language"
              className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Languages className="w-3.5 h-3.5 text-[#1D63ED]" />
              <span>{lang === 'en' ? 'عربي' : 'EN'}</span>
            </button>

            {/* Help Popover */}
            <div ref={helpRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setHelpOpen((prev) => !prev);
                  setNotifOpen(false);
                  setProfileMenuOpen(false);
                }}
                aria-label="Help guide"
                className="w-9 h-9 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                <HelpCircle className="w-[18px] h-[18px]" />
              </button>

              <AnimatePresence>
                {helpOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.18, ease: FAST_EASE }}
                    className={`absolute ${isRTL ? 'left-0' : 'right-0'} mt-2 w-72 bg-white border border-[#E2E8F0] rounded-xl shadow-lg shadow-slate-900/8 p-4 z-40`}
                  >
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      {isRTL ? 'دليل مساحة عمل وصلة' : 'Wasla Workspace Guide'}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                      {isRTL
                        ? 'اضغط على أي طلب لعرض التفاصيل وتحديث الحالة ونسخ رسائل المتابعة، أو استخدم الاستخراج الذكي لتحويل رسائل العملاء إلى طلبات.'
                        : 'Click any order row to inspect items, customer shipping details, or use AI Order Extract to parse customer DMs.'}
                    </p>
                    {orders.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-xs text-slate-400">
                          {isRTL ? 'أحدث طلب' : 'Latest Order'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setHelpOpen(false);
                            onOpenOrder(orders[0].id);
                          }}
                          className="text-xs font-semibold text-[#1D63ED] hover:underline cursor-pointer font-mono"
                        >
                          {orders[0].id} →
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Notifications Popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setHelpOpen(false);
                  setProfileMenuOpen(false);
                }}
                aria-label="Order notifications"
                className="relative w-9 h-9 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Bell className="w-[18px] h-[18px]" />
                {orders.length > 0 && (
                  <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-[#1D63ED]" />
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.18, ease: FAST_EASE }}
                    className={`absolute ${isRTL ? 'left-0' : 'right-0'} mt-2 w-80 bg-white border border-[#E2E8F0] rounded-xl shadow-lg shadow-slate-900/8 overflow-hidden z-40`}
                  >
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                      <span className="font-display text-sm font-semibold text-slate-900">
                        {isRTL ? 'تحديثات الطلبات الأخيرة' : 'Recent Order Updates'}
                      </span>
                      <span className="text-xs text-slate-400 tabular-nums">
                        {orders.slice(0, 3).length} {isRTL ? 'أحدث' : 'latest'}
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {orders.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-slate-400">
                          {isRTL ? 'لا توجد تحديثات للطلبات بعد.' : 'No order updates yet.'}
                        </div>
                      ) : (
                        orders.slice(0, 3).map((order) => (
                          <button
                            key={order.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              onOpenOrder(order.id);
                            }}
                            className="w-full px-4 py-3 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold text-slate-900">
                                {order.id}
                              </span>
                              <OrderStatusBadge status={order.status} />
                            </div>
                            <p className="text-xs text-slate-500 mt-1 truncate">
                              {order.customerName} · {formatEGP(order.total)}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* User Profile Dropdown */}
            <div ref={profileRef} className="relative ps-1 sm:ps-2 border-s border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((prev) => !prev);
                  setNotifOpen(false);
                  setHelpOpen(false);
                }}
                className="flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
              >
                {currentUser.avatar ? (
                  <img
                    src={currentUser.avatar}
                    alt={currentUser.name}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover border border-[#E2E8F0] bg-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#1D63ED] text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                    {currentUser.name
                      .split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase()}
                  </div>
                )}
                <div className="hidden sm:block text-start">
                  <p className="text-sm font-semibold text-slate-900 leading-tight whitespace-nowrap">
                    {currentUser.name}
                  </p>
                  <p className="text-[11px] text-slate-500 leading-tight whitespace-nowrap">
                    {currentUser.role}
                  </p>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-400 hidden sm:block" />
              </button>

              <AnimatePresence>
                {profileMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.18, ease: FAST_EASE }}
                    className={`absolute ${isRTL ? 'left-0' : 'right-0'} mt-2 w-52 bg-white border border-[#E2E8F0] rounded-xl shadow-lg shadow-slate-900/8 py-1.5 z-40`}
                  >
                    <div className="px-3.5 py-2 border-b border-slate-100">
                      <p className="text-xs font-semibold text-slate-900">{currentUser.name}</p>
                      <p className="text-[11px] text-slate-500 truncate">{currentUser.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onNavigate('settings');
                      }}
                      className="w-full px-3.5 py-2 text-start text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Settings className="w-4 h-4 text-slate-400" />
                      <span>{t('nav.settings')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onLogout();
                      }}
                      className="w-full px-3.5 py-2 text-start text-sm text-rose-600 hover:bg-rose-50/70 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{t('nav.logout')}</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
