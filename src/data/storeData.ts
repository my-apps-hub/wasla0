import { CustomerRecord, Order, StoreSettings } from '../types';
import { INITIAL_ORDERS } from './orders';

const CUSTOMERS_STORAGE_KEY = 'wasla_customers_v1';
const SETTINGS_STORAGE_KEY = 'wasla_settings_v1';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'Wasla Flagship',
  ownerName: 'George',
  phone: '+20 10 0000 4082',
  defaultCity: 'Cairo',
  defaultShipping: 50,
  lowStockThreshold: 6,
  currency: 'EGP',
};

function buildInitialCustomersFromOrders(orders: Order[]): CustomerRecord[] {
  const seen = new Map<string, CustomerRecord>();
  for (const order of orders) {
    const key = order.customerPhone.replace(/\s+/g, '') || order.customerName.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, {
        id: `cust-${seen.size + 101}`,
        name: order.customerName,
        email: order.customerEmail || '',
        phone: order.customerPhone,
        city: order.city,
        shippingAddress: order.shippingAddress,
        notes: '',
        createdAt: order.date,
      });
    }
  }
  return Array.from(seen.values());
}

export function loadLocalCustomers(): CustomerRecord[] {
  if (typeof window === 'undefined') {
    return buildInitialCustomersFromOrders(INITIAL_ORDERS);
  }
  try {
    const raw = window.localStorage.getItem(CUSTOMERS_STORAGE_KEY);
    if (!raw) {
      const seeded = buildInitialCustomersFromOrders(INITIAL_ORDERS);
      window.localStorage.setItem(CUSTOMERS_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as CustomerRecord[];
    }
  } catch {
    // ignore storage errors
  }
  return buildInitialCustomersFromOrders(INITIAL_ORDERS);
}

export function saveLocalCustomers(customers: CustomerRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOMERS_STORAGE_KEY, JSON.stringify(customers));
  } catch {
    // ignore quota errors
  }
}

export function loadStoreSettings(): StoreSettings {
  if (typeof window === 'undefined') return DEFAULT_STORE_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify(DEFAULT_STORE_SETTINGS)
      );
      return DEFAULT_STORE_SETTINGS;
    }
    const parsed = JSON.parse(raw) as Partial<StoreSettings>;
    return {
      storeName: parsed.storeName || DEFAULT_STORE_SETTINGS.storeName,
      ownerName: parsed.ownerName || DEFAULT_STORE_SETTINGS.ownerName,
      phone: parsed.phone ?? DEFAULT_STORE_SETTINGS.phone,
      defaultCity: parsed.defaultCity || DEFAULT_STORE_SETTINGS.defaultCity,
      defaultShipping:
        typeof parsed.defaultShipping === 'number'
          ? parsed.defaultShipping
          : DEFAULT_STORE_SETTINGS.defaultShipping,
      lowStockThreshold:
        typeof parsed.lowStockThreshold === 'number'
          ? parsed.lowStockThreshold
          : DEFAULT_STORE_SETTINGS.lowStockThreshold,
      currency: 'EGP',
    };
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

export function saveStoreSettings(settings: StoreSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

export function loadUserCustomers(uid: string): CustomerRecord[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(`wasla_customers_user_${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as CustomerRecord[]).filter(
      (c) =>
        !INITIAL_ORDERS.some(
          (seed) =>
            seed.customerEmail.toLowerCase() === (c.email || '').toLowerCase() &&
            seed.customerName === c.name &&
            seed.customerPhone === c.phone
        )
    );
  } catch {
    return [];
  }
}

export function saveUserCustomers(uid: string, customers: CustomerRecord[]): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(`wasla_customers_user_${uid}`, JSON.stringify(customers));
  } catch {
    // ignore quota errors
  }
}

export function loadUserSettings(
  uid: string,
  fallback?: { storeName?: string; ownerName?: string; phone?: string }
): StoreSettings {
  const base: StoreSettings = {
    storeName: fallback?.storeName || '',
    ownerName: fallback?.ownerName || 'Merchant',
    phone: fallback?.phone || '',
    defaultCity: 'Cairo',
    defaultShipping: 50,
    lowStockThreshold: 6,
    currency: 'EGP',
  };
  if (typeof window === 'undefined' || !uid) return base;
  try {
    const raw = window.localStorage.getItem(`wasla_settings_user_${uid}`);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<StoreSettings>;
    return {
      storeName: parsed.storeName || base.storeName,
      ownerName: parsed.ownerName || base.ownerName,
      phone: parsed.phone ?? base.phone,
      defaultCity: parsed.defaultCity || base.defaultCity,
      defaultShipping:
        typeof parsed.defaultShipping === 'number' ? parsed.defaultShipping : base.defaultShipping,
      lowStockThreshold:
        typeof parsed.lowStockThreshold === 'number'
          ? parsed.lowStockThreshold
          : base.lowStockThreshold,
      currency: 'EGP',
    };
  } catch {
    return base;
  }
}

export function saveUserSettings(uid: string, settings: StoreSettings): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(`wasla_settings_user_${uid}`, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

export function buildWhatsAppHref(phone: string, text: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  const cleanPhone = digits.startsWith('01') ? `20${digits.slice(1)}` : digits;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
}
