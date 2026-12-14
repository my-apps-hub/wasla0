export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentStatus = 'Paid' | 'Pending' | 'Refunded';

export type ScreenRoute =
  | 'dashboard'
  | 'live-shop'
  | 'orders'
  | 'order-details'
  | 'customers'
  | 'products'
  | 'analytics'
  | 'settings';

export type SocialPlatform = 'TikTok' | 'Instagram' | 'WhatsApp' | 'Facebook';

export type AppLanguage = 'en' | 'ar';

export interface CustomerRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  shippingAddress: string;
  notes?: string;
  createdAt: string;
}

export interface StoreSettings {
  storeName: string;
  ownerName: string;
  phone?: string;
  defaultCity: string;
  defaultShipping: number;
  lowStockThreshold: number;
  currency: 'EGP';
}

export interface LiveProduct {
  id: string;
  title: string;
  sku: string;
  category?: string;
  image: string;
  stock: number;
  maxStock: number;
  unitPrice: number;
  ctr: number;
  clicks: number;
  baseOrders: number;
  basePaid: number;
  lastOrderLabel: string;
  lastPaidLabel: string;
}

export interface LiveComment {
  id: string;
  author: string;
  city: string;
  phone: string;
  address: string;
  platform: SocialPlatform;
  message: string;
  productId: string;
  timestamp: string;
  convertedOrderId?: string;
}

export interface LiveShopState {
  isLive: boolean;
  activePlatform: SocialPlatform;
  pinnedProductId: string;
  viewerCount: number;
  likesCount: number;
  products: LiveProduct[];
  comments: LiveComment[];
}

export interface OrderPrefillDraft {
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  city?: string;
  shippingAddress?: string;
  item?: OrderItem;
  sourceCommentId?: string;
}

export interface OrderItem {
  id: string;
  title: string;
  sku: string;
  variant?: string;
  quantity: number;
  unitPrice: number;
  image: string;
}

export interface ActivityLogEntry {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  actor: string;
  status?: OrderStatus;
  previousStatus?: OrderStatus | 'None';
  newStatus?: OrderStatus;
}

export interface Order {
  id: string;
  docId?: string;
  customerId?: string;
  ownerId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  date: string;
  isoDate: string;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  total: number;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  stockDeducted?: boolean;
  activityLog: ActivityLogEntry[];
}

export interface OrderFormPayload {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  total: number;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  status?: OrderStatus;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: 'info' | 'success' | 'warning';
}

export interface AuthUser {
  uid?: string;
  name: string;
  email: string;
  role: string;
  storeName: string;
  phone?: string;
  needsOnboarding?: boolean;
  hasPassword?: boolean;
  email2faEnabled?: boolean;
  avatar?: string;
  isDemo?: boolean;
  emailVerified?: boolean;
}
