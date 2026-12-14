import { LiveComment, LiveProduct, LiveShopState, SocialPlatform } from '../types';
import { PRODUCT_IMAGES } from './orders';

export const LIVESTREAM_HOST_IMAGE =
  '/src/assets/images/livestream_host_studio_1797186972800.jpg';

const LIVE_SHOP_STORAGE_KEY = 'wasla_live_shop_v1';

export const PLATFORM_CHANNELS: {
  id: SocialPlatform;
  label: string;
  handle: string;
  baseViewers: number;
  baseItemsCount: number;
  accentHex: string;
}[] = [
  {
    id: 'TikTok',
    label: 'TikTok',
    handle: '@wasla.live',
    baseViewers: 5620,
    baseItemsCount: 15,
    accentHex: '#0F172A',
  },
  {
    id: 'Instagram',
    label: 'Instagram',
    handle: '@wasla.eg',
    baseViewers: 3840,
    baseItemsCount: 28,
    accentHex: '#E11D48',
  },
  {
    id: 'WhatsApp',
    label: 'WhatsApp',
    handle: 'WhatsApp Catalog',
    baseViewers: 1490,
    baseItemsCount: 22,
    accentHex: '#16A34A',
  },
  {
    id: 'Facebook',
    label: 'Facebook',
    handle: 'Wasla Storefront',
    baseViewers: 980,
    baseItemsCount: 14,
    accentHex: '#1D63ED',
  },
];

export const INITIAL_LIVE_PRODUCTS: LiveProduct[] = [
  {
    id: 'prod-carafe',
    title: 'Matte Ceramic Pour-Over Set',
    sku: 'WSL-CR-104',
    image: PRODUCT_IMAGES.carafe,
    stock: 12,
    maxStock: 24,
    unitPrice: 240,
    ctr: 28.76,
    clicks: 560,
    baseOrders: 8,
    basePaid: 6,
    lastOrderLabel: '5 min ago',
    lastPaidLabel: '12 min ago',
  },
  {
    id: 'prod-earbuds',
    title: 'Studio Wireless ANC Earbuds',
    sku: 'WSL-AU-512',
    image: PRODUCT_IMAGES.earbuds,
    stock: 4,
    maxStock: 20,
    unitPrice: 620,
    ctr: 62.08,
    clicks: 1650,
    baseOrders: 16,
    basePaid: 14,
    lastOrderLabel: '2 min ago',
    lastPaidLabel: '5 min ago',
  },
  {
    id: 'prod-diffuser',
    title: 'Smoked Amber & Oak Reed Diffuser',
    sku: 'WSL-HM-409',
    image: PRODUCT_IMAGES.diffuser,
    stock: 20,
    maxStock: 25,
    unitPrice: 195,
    ctr: 18.24,
    clicks: 340,
    baseOrders: 6,
    basePaid: 5,
    lastOrderLabel: '6 min ago',
    lastPaidLabel: '14 min ago',
  },
  {
    id: 'prod-sleeve',
    title: 'Full-Grain Leather Laptop Sleeve',
    sku: 'WSL-LG-301',
    image: PRODUCT_IMAGES.sleeve,
    stock: 8,
    maxStock: 20,
    unitPrice: 280,
    ctr: 46.82,
    clicks: 820,
    baseOrders: 12,
    basePaid: 9,
    lastOrderLabel: '5 min ago',
    lastPaidLabel: '16 min ago',
  },
  {
    id: 'prod-coffee',
    title: 'Single-Origin Yirgacheffe Tin',
    sku: 'WSL-CF-208',
    image: PRODUCT_IMAGES.coffee,
    stock: 26,
    maxStock: 30,
    unitPrice: 150,
    ctr: 24.4,
    clicks: 410,
    baseOrders: 9,
    basePaid: 8,
    lastOrderLabel: '9 min ago',
    lastPaidLabel: '18 min ago',
  },
];

export const INITIAL_LIVE_COMMENTS: LiveComment[] = [
  {
    id: 'cmt-101',
    author: 'Rana El-Shenawy',
    city: 'Cairo',
    phone: '+20 10 3198 8401',
    address: 'Nasr City, Abbas El-Akkad St, Building 12, Cairo',
    platform: 'TikTok',
    message: 'Please reserve the Ceramic Pour-Over Set for Cairo delivery!',
    productId: 'prod-carafe',
    timestamp: 'Just now',
  },
  {
    id: 'cmt-102',
    author: 'Karim El-Masry',
    city: 'Alexandria',
    phone: '+20 11 8241 9023',
    address: 'Smouha, Fawzy Moaz St, Building 14, Alexandria',
    platform: 'TikTok',
    message: 'The matte finish looks amazing — can I grab the ANC Earbuds?',
    productId: 'prod-earbuds',
    timestamp: '1 min ago',
  },
  {
    id: 'cmt-103',
    author: 'Shahd El-Kholy',
    city: 'Giza',
    phone: '+20 12 6703 3180',
    address: 'Dokki, Tahrir St, Building 24, Giza',
    platform: 'Instagram',
    message: 'Need 1 Smoked Amber Reed Diffuser shipped today please.',
    productId: 'prod-diffuser',
    timestamp: '3 min ago',
  },
  {
    id: 'cmt-104',
    author: 'Ziad Mahmoud',
    city: 'Mansoura',
    phone: '+20 15 4927 1054',
    address: 'El-Mashaya El-Soflya, Mansoura, Dakahlia',
    platform: 'WhatsApp',
    message: 'Does the Leather Laptop Sleeve fit a 14-inch MacBook Pro?',
    productId: 'prod-sleeve',
    timestamp: '5 min ago',
  },
];

export const DEFAULT_LIVE_SHOP_STATE: LiveShopState = {
  isLive: true,
  activePlatform: 'TikTok',
  pinnedProductId: 'prod-carafe',
  viewerCount: 5620,
  likesCount: 25400,
  products: INITIAL_LIVE_PRODUCTS,
  comments: INITIAL_LIVE_COMMENTS,
};

export const EMPTY_LIVE_SHOP_STATE: LiveShopState = {
  isLive: false,
  activePlatform: 'TikTok',
  pinnedProductId: '',
  viewerCount: 0,
  likesCount: 0,
  products: [],
  comments: [],
};

export function loadLiveShopState(): LiveShopState {
  if (typeof window === 'undefined') return DEFAULT_LIVE_SHOP_STATE;
  try {
    const raw = window.localStorage.getItem(LIVE_SHOP_STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(
        LIVE_SHOP_STORAGE_KEY,
        JSON.stringify(DEFAULT_LIVE_SHOP_STATE)
      );
      return DEFAULT_LIVE_SHOP_STATE;
    }
    const parsed = JSON.parse(raw) as Partial<LiveShopState>;
    if (
      parsed &&
      Array.isArray(parsed.products) &&
      parsed.products.length > 0 &&
      Array.isArray(parsed.comments)
    ) {
      return {
        isLive: typeof parsed.isLive === 'boolean' ? parsed.isLive : true,
        activePlatform: parsed.activePlatform || 'TikTok',
        pinnedProductId: parsed.pinnedProductId || parsed.products[0].id,
        viewerCount:
          typeof parsed.viewerCount === 'number' ? parsed.viewerCount : 5620,
        likesCount:
          typeof parsed.likesCount === 'number' ? parsed.likesCount : 25400,
        products: parsed.products,
        comments: parsed.comments,
      };
    }
  } catch (err) {
    console.warn('Could not read Wasla Live Shop state:', err);
  }
  return DEFAULT_LIVE_SHOP_STATE;
}

export function saveLiveShopState(state: LiveShopState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LIVE_SHOP_STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Could not persist Wasla Live Shop state:', err);
  }
}

export function loadUserLiveShopState(uid: string): LiveShopState {
  if (typeof window === 'undefined' || !uid) return EMPTY_LIVE_SHOP_STATE;
  try {
    const raw = window.localStorage.getItem(`wasla_live_shop_user_${uid}`);
    if (!raw) {
      return EMPTY_LIVE_SHOP_STATE;
    }
    const parsed = JSON.parse(raw) as Partial<LiveShopState>;
    const products = Array.isArray(parsed.products) ? parsed.products : [];
    const comments = Array.isArray(parsed.comments) ? parsed.comments : [];
    return {
      isLive: typeof parsed.isLive === 'boolean' ? parsed.isLive : false,
      activePlatform: parsed.activePlatform || 'TikTok',
      pinnedProductId: parsed.pinnedProductId || products[0]?.id || '',
      viewerCount: typeof parsed.viewerCount === 'number' ? parsed.viewerCount : 0,
      likesCount: typeof parsed.likesCount === 'number' ? parsed.likesCount : 0,
      products,
      comments,
    };
  } catch {
    return EMPTY_LIVE_SHOP_STATE;
  }
}

export function saveUserLiveShopState(uid: string, state: LiveShopState): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(`wasla_live_shop_user_${uid}`, JSON.stringify(state));
  } catch (err) {
    console.warn('Could not persist user Live Shop state:', err);
  }
}
