import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { AppLanguage, OrderStatus, PaymentStatus } from '../types';

const LANG_STORAGE_KEY = 'wasla_lang_v1';

const TRANSLATIONS = {
  en: {
    'nav.workspace': 'Workspace',
    'nav.platforms': 'Platforms',
    'nav.dashboard': 'Dashboard',
    'nav.liveShop': 'Live Shop',
    'nav.orders': 'Orders',
    'nav.customers': 'Customers',
    'nav.products': 'Products & Inventory',
    'nav.analytics': 'Analytics',
    'nav.settings': 'Settings',
    'nav.backToLanding': 'Back to Landing',
    'nav.logout': 'Logout',
    'header.searchPlaceholder': 'Search orders or customer...',
    'header.aiExtract': 'AI Order Extract',
    'dash.greeting': 'Good morning',
    'dash.subtitle': 'Your Business, All Connected — live orders, inventory, and EGP sales.',
    'dash.createOrder': 'Create New Order',
    'dash.totalOrders': 'Total Orders',
    'dash.totalSales': 'Total Sales',
    'dash.pendingOrders': 'Pending Orders',
    'dash.deliveredOrders': 'Completed Orders',
    'dash.newOrders': 'Confirmed / New',
    'dash.salesOverview': 'Sales Overview',
    'dash.orderCompletion': 'Business Activity Summary',
    'dash.recentOrders': 'Recent Orders',
    'dash.viewAll': 'View all',
    'orders.title': 'Orders Management',
    'orders.subtitle': 'Create, edit, sort, filter, and manage fulfillment across your orders.',
    'orders.exportCsv': 'Export CSV',
    'orders.createOrder': 'Create Order',
    'orders.aiExtract': 'AI Extract Order',
    'orders.resetFilters': 'Reset Filters',
    'orders.searchPlaceholder': 'Filter by Order ID or Customer Name...',
    'customers.title': 'Customers',
    'customers.subtitle': 'Centralized customer directory with order history and WhatsApp follow-up.',
    'customers.addCustomer': 'Add Customer',
    'products.title': 'Products & Inventory',
    'products.subtitle': 'Manage product prices, track live stock levels, and prevent overselling.',
    'products.addProduct': 'Add Product',
    'analytics.title': 'Sales Analytics',
    'analytics.subtitle': 'Financial metrics calculated directly from stored store orders in EGP.',
    'settings.title': 'Workspace Settings',
    'settings.subtitle': 'Configure store identity, shipping defaults, stock alerts, and language.',
  },
  ar: {
    'nav.workspace': 'مساحة العمل',
    'nav.platforms': 'منصات البيع',
    'nav.dashboard': 'لوحة التحكم',
    'nav.liveShop': 'البث المباشر',
    'nav.orders': 'الطلبات',
    'nav.customers': 'العملاء',
    'nav.products': 'المنتجات والمخزون',
    'nav.analytics': 'التحليلات',
    'nav.settings': 'الإعدادات',
    'nav.backToLanding': 'العودة للرئيسية',
    'nav.logout': 'تسجيل الخروج',
    'header.searchPlaceholder': 'ابحث برقم الطلب أو اسم العميل...',
    'header.aiExtract': 'استخراج ذكي للطلب',
    'dash.greeting': 'مرحباً',
    'dash.subtitle': 'أعمالك متصلة في مكان واحد — متابعة الطلبات والمخزون والمبيعات بالجنيه.',
    'dash.createOrder': 'إنشاء طلب جديد',
    'dash.totalOrders': 'إجمالي الطلبات',
    'dash.totalSales': 'إجمالي المبيعات',
    'dash.pendingOrders': 'طلبات قيد الانتظار',
    'dash.deliveredOrders': 'الطلبات المكتملة',
    'dash.newOrders': 'طلبات جديدة / مؤكدة',
    'dash.salesOverview': 'نظرة عامة على المبيعات',
    'dash.orderCompletion': 'ملخص نشاط المتجر',
    'dash.recentOrders': 'أحدث الطلبات',
    'dash.viewAll': 'عرض الكل',
    'orders.title': 'إدارة الطلبات',
    'orders.subtitle': 'إنشاء وتعديل وفلترة ومتابعة جميع حالات الطلبات.',
    'orders.exportCsv': 'تصدير CSV',
    'orders.createOrder': 'إضافة طلب',
    'orders.aiExtract': 'استخراج بالذكاء الاصطناعي',
    'orders.resetFilters': 'إعادة ضبط الفلاتر',
    'orders.searchPlaceholder': 'ابحث برقم الطلب أو اسم العميل...',
    'customers.title': 'قاعدة العملاء',
    'customers.subtitle': 'إدارة بيانات العملاء وسجل طلباتهم والتواصل المباشر عبر واتساب.',
    'customers.addCustomer': 'إضافة عميل',
    'products.title': 'المنتجات والمخزون',
    'products.subtitle': 'إدارة الأسعار ومراقبة الكميات المتوفرة وتنبيهات انخفاض المخزون.',
    'products.addProduct': 'إضافة منتج',
    'analytics.title': 'تحليلات المبيعات',
    'analytics.subtitle': 'مؤشرات مالية محسوبة فعلياً من الطلبات المسجلة بالجنيه المصري.',
    'settings.title': 'إعدادات المتجر',
    'settings.subtitle': 'تخصيص اسم المتجر وإعدادات الشحن وتنبيهات المخزون واللغة.',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.en;

const STATUS_LABELS_AR: Record<OrderStatus, string> = {
  Pending: 'قيد الانتظار',
  Confirmed: 'مؤكد',
  Processing: 'قيد التجهيز',
  Shipped: 'تم الشحن',
  Delivered: 'تم التسليم',
  Cancelled: 'ملغي',
};

const PAYMENT_LABELS_AR: Record<PaymentStatus, string> = {
  Paid: 'مدفوع',
  Pending: 'قيد الانتظار',
  Refunded: 'مسترد',
};

interface LanguageContextValue {
  lang: AppLanguage;
  dir: 'ltr' | 'rtl';
  isRTL: boolean;
  setLang: (lang: AppLanguage) => void;
  toggleLang: () => void;
  t: (key: TranslationKey) => string;
  statusLabel: (status: OrderStatus) => string;
  paymentLabel: (status: PaymentStatus) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function loadInitialLang(): AppLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'ar' ? 'ar' : 'en';
  } catch {
    return 'en';
  }
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(() => loadInitialLang());

  const dir: 'ltr' | 'rtl' = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang, dir]);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'en' ? 'ar' : 'en'));
  }, []);

  const t = useCallback(
    (key: TranslationKey) => TRANSLATIONS[lang][key] || TRANSLATIONS.en[key],
    [lang]
  );

  const statusLabel = useCallback(
    (status: OrderStatus) => (lang === 'ar' ? STATUS_LABELS_AR[status] : status),
    [lang]
  );

  const paymentLabel = useCallback(
    (status: PaymentStatus) => (lang === 'ar' ? PAYMENT_LABELS_AR[status] : status),
    [lang]
  );

  return (
    <LanguageContext.Provider
      value={{
        lang,
        dir,
        isRTL: lang === 'ar',
        setLang,
        toggleLang,
        t,
        statusLabel,
        paymentLabel,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: 'en',
      dir: 'ltr',
      isRTL: false,
      setLang: () => {},
      toggleLang: () => {},
      t: (key) => TRANSLATIONS.en[key],
      statusLabel: (s) => s,
      paymentLabel: (p) => p,
    };
  }
  return ctx;
}
