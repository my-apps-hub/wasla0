import { useState, useCallback, useEffect, useRef } from 'react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { GEORGE_AVATAR } from './data/orders';
import {
  EMPTY_LIVE_SHOP_STATE,
  loadLiveShopState,
  saveLiveShopState,
  loadUserLiveShopState,
  saveUserLiveShopState,
  PLATFORM_CHANNELS,
} from './data/liveShop';
import { auth, isFirebaseConfigured } from './lib/firebase';
import { hasPasswordProvider } from './lib/authSecurity';
import {
  ActivityLogEntry,
  AuthUser,
  CustomerRecord,
  LiveComment,
  LiveProduct,
  LiveShopState,
  Order,
  OrderFormPayload,
  OrderItem,
  OrderPrefillDraft,
  OrderStatus,
  ScreenRoute,
  SocialPlatform,
  StoreSettings,
  ToastMessage,
} from './types';
import {
  loadLocalCustomers,
  saveLocalCustomers,
  loadStoreSettings,
  saveStoreSettings,
  loadUserCustomers,
  saveUserCustomers,
  loadUserSettings,
  saveUserSettings,
} from './data/storeData';
import {
  loadLocalOrders,
  saveLocalOrders,
  loadUserOrders,
  saveUserOrders,
  getLocalOnboarding,
  saveLocalOnboarding,
  completeUserOnboarding,
  updateUserProfileSettings,
  subscribeToCustomers,
  saveCustomerInFirestore,
  formatDisplayTimestamp,
  formatOrderDate,
  toFirestoreDocId,
  ensureUserProfile,
  subscribeToOrders,
  createOrderInFirestore,
  updateOrderInFirestore,
  updateOrderStatusInFirestore,
} from './lib/orderService';
import { LandingScreen } from './components/LandingScreen';
import { LoginScreen, DEMO_GEORGE } from './components/LoginScreen';
import { SignupView } from './components/SignupView';
import { StoreOnboardingScreen } from './components/StoreOnboardingScreen';
import { AppShell } from './components/AppShell';
import { DashboardScreen } from './components/DashboardScreen';
import { LiveShopScreen } from './components/LiveShopScreen';
import { OrdersScreen } from './components/OrdersScreen';
import { OrderDetailsScreen } from './components/OrderDetailsScreen';
import { CustomersScreen } from './components/CustomersScreen';
import { ProductsScreen } from './components/ProductsScreen';
import { AnalyticsScreen } from './components/AnalyticsScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { CreateEditOrderModal } from './components/CreateEditOrderModal';
import { AIOrderExtractorModal } from './components/AIOrderExtractorModal';
import { ConfirmCancelDialog } from './components/ConfirmCancelDialog';
import { ToastContainer } from './components/ui/SharedUI';

type AppViewMode = 'landing' | 'login' | 'signup' | 'onboarding' | 'workspace';

const DEDUCTED_ORDERS_KEY = 'wasla_deducted_orders_v1';

function loadDeductedOrderIds(): string[] {
  try {
    const raw = localStorage.getItem(DEDUCTED_ORDERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveDeductedOrderIds(ids: string[]): void {
  try {
    localStorage.setItem(DEDUCTED_ORDERS_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

function loadUserDeductedOrderIds(uid: string): string[] {
  if (!uid) return [];
  try {
    const raw = localStorage.getItem(`wasla_deducted_orders_user_${uid}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUserDeductedOrderIds(uid: string, ids: string[]): void {
  if (!uid) return;
  try {
    localStorage.setItem(`wasla_deducted_orders_user_${uid}`, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

const SINGLE_DEMO_USER: AuthUser = {
  ...DEMO_GEORGE,
  avatar: GEORGE_AVATAR,
  isDemo: true,
};

const STATUS_DESCRIPTIONS: Record<OrderStatus, string> = {
  Pending: 'Order status moved back to Pending queue.',
  Confirmed: 'Order confirmed by seller and inventory stock reserved.',
  Processing: 'Warehouse team assigned for picking and packaging.',
  Shipped: 'Package handed over to express courier with tracking active.',
  Delivered: 'Delivery confirmed and signed by recipient.',
  Cancelled: 'Order cancelled and fulfillment halted by operations lead.',
};

function computeNextOrderNumber(orders: Order[], isDemo: boolean): string {
  let maxNum = isDemo ? 4084 : 1000;
  for (const o of orders) {
    const match = o.id.match(/(\d+)/);
    if (match) {
      const val = Number(match[1]);
      if (Number.isFinite(val) && val > maxNum) {
        maxNum = val;
      }
    }
  }
  return `#WSL-${maxNum + 1}`;
}

function getInitialViewMode(): AppViewMode {
  if (typeof window === 'undefined') return 'landing';
  const path = window.location.pathname.toLowerCase();
  if (path === '/login') return 'login';
  if (path === '/signup') return 'signup';
  return 'landing';
}

export default function App() {
  const [viewMode, setViewMode] = useState<AppViewMode>(() => getInitialViewMode());
  const [currentUser, setCurrentUser] = useState<AuthUser>(SINGLE_DEMO_USER);
  const [signedInUser, setSignedInUser] = useState<AuthUser | null>(null);
  const [pendingOnboardingUser, setPendingOnboardingUser] = useState<AuthUser | null>(
    null
  );
  const [activeScreen, setActiveScreen] = useState<ScreenRoute>('dashboard');
  const [orders, setOrders] = useState<Order[]>(() => loadLocalOrders());
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [liveState, setLiveState] = useState<LiveShopState>(() => loadLiveShopState());
  const [customers, setCustomers] = useState<CustomerRecord[]>(() => loadLocalCustomers());
  const [settings, setSettings] = useState<StoreSettings>(() => loadStoreSettings());
  const [deductedOrderIds, setDeductedOrderIds] = useState<string[]>(() =>
    loadDeductedOrderIds()
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string>('#WSL-4082');
  const [searchQuery, setSearchQuery] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // CRUD Modal & Dialog state
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [aiExtractorOpen, setAiExtractorOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [prefillDraft, setPrefillDraft] = useState<OrderPrefillDraft | null>(null);
  const [cancelTargetOrder, setCancelTargetOrder] = useState<Order | null>(null);

  const viewModeRef = useRef<AppViewMode>(viewMode);
  useEffect(() => {
    viewModeRef.current = viewMode;
    try {
      const targetPath =
        viewMode === 'landing'
          ? '/'
          : viewMode === 'login'
          ? '/login'
          : viewMode === 'signup'
          ? '/signup'
          : viewMode === 'onboarding'
          ? '/onboarding'
          : '/dashboard';
      if (window.location.pathname !== targetPath) {
        window.history.replaceState(null, '', targetPath);
      }
    } catch {
      // Ignore history errors in restricted frames
    }
  }, [viewMode]);

  const isFirebaseMode = Boolean(
    isFirebaseConfigured &&
      !currentUser.isDemo &&
      currentUser.uid &&
      currentUser.emailVerified
  );

  const restoreDemoState = useCallback(() => {
    setOrders(loadLocalOrders());
    setLiveState(loadLiveShopState());
    setCustomers(loadLocalCustomers());
    setSettings(loadStoreSettings());
    setDeductedOrderIds(loadDeductedOrderIds());
    setSelectedOrderId('#WSL-4082');
  }, []);

  const initializeRealUserWorkspace = useCallback((user: AuthUser) => {
    const uid = user.uid || '';
    setOrders(user.emailVerified ? [] : loadUserOrders(uid));
    setCustomers(user.emailVerified ? [] : loadUserCustomers(uid));
    setLiveState(uid ? loadUserLiveShopState(uid) : EMPTY_LIVE_SHOP_STATE);
    setSettings(
      loadUserSettings(uid, {
        storeName: user.storeName,
        ownerName: user.name,
        phone: user.phone,
      })
    );
    setDeductedOrderIds(loadUserDeductedOrderIds(uid));
    setSelectedOrderId('');
  }, []);

  // Sync Firebase Auth state (tracks active real merchant session without forcing redirect off /)
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      const mode = viewModeRef.current;
      if (!fbUser) {
        setSignedInUser((prev) => (prev?.isDemo ? prev : null));
        return;
      }

      try {
        await fbUser.getIdToken();
        const localOnb = getLocalOnboarding(fbUser.uid);
        const passwordLinked = hasPasswordProvider(fbUser);

        if (!fbUser.emailVerified) {
          const isCompleted = Boolean(
            localOnb?.onboardingCompleted && localOnb.phone.trim().length >= 4
          );
          const unverifiedUser: AuthUser = {
            uid: fbUser.uid,
            name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Merchant',
            email: fbUser.email || '',
            role: 'Merchant Owner',
            storeName: localOnb?.storeName || 'Wasla Storefront',
            phone: localOnb?.phone || '',
            needsOnboarding: !isCompleted || !passwordLinked,
            hasPassword: passwordLinked,
            email2faEnabled: false,
            avatar: fbUser.photoURL || undefined,
            isDemo: false,
            emailVerified: false,
          };
          setSignedInUser(unverifiedUser);
          if (mode !== 'workspace' && mode !== 'onboarding') return;
          setCurrentUser((prev) => {
            if (prev.isDemo) return prev;
            return {
              ...prev,
              ...unverifiedUser,
              storeName: localOnb?.storeName || prev.storeName || 'Wasla Storefront',
              phone: localOnb?.phone || prev.phone || '',
              avatar: fbUser.photoURL || prev.avatar,
            };
          });
          return;
        }

        const profile = await ensureUserProfile({
          uid: fbUser.uid,
          name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Merchant',
          email: fbUser.email || '',
          storeName: 'Wasla Storefront',
        });

        const isCompleted =
          (profile.onboardingCompleted && profile.phone.trim().length >= 4) ||
          Boolean(localOnb?.onboardingCompleted && localOnb.phone.trim().length >= 4);

        const nextUser: AuthUser = {
          uid: fbUser.uid,
          name: profile.name,
          email: fbUser.email || '',
          role: 'Merchant Owner',
          storeName: localOnb?.storeName || profile.storeName,
          phone: profile.phone || localOnb?.phone || '',
          needsOnboarding: !isCompleted || !passwordLinked,
          hasPassword: passwordLinked,
          email2faEnabled: profile.email2faEnabled,
          avatar: fbUser.photoURL || undefined,
          isDemo: false,
          emailVerified: fbUser.emailVerified,
        };

        setSignedInUser(nextUser);
        if (mode !== 'workspace' && mode !== 'onboarding') return;

        setCurrentUser((prev) => (prev.isDemo ? prev : nextUser));
        if (nextUser.needsOnboarding && mode === 'workspace') {
          setPendingOnboardingUser(nextUser);
          setViewMode('onboarding');
        }
      } catch {
        // Keep current user metadata cleanly if profile check fails offline
      }
    });
    return () => unsub();
  }, []);

  // Subscribe to Firestore orders & customers when authenticated as a verified real merchant
  useEffect(() => {
    if (!isFirebaseMode || !currentUser.uid) {
      return;
    }

    setOrdersLoading(true);
    const unsubOrders = subscribeToOrders(
      currentUser.uid,
      (cloudOrders) => {
        setOrdersLoading(false);
        setOrders(cloudOrders);
      },
      () => {
        setOrdersLoading(false);
      }
    );

    const unsubCustomers = subscribeToCustomers(currentUser.uid, (cloudCustomers) => {
      setCustomers(cloudCustomers);
    });

    return () => {
      unsubOrders();
      unsubCustomers();
    };
  }, [isFirebaseMode, currentUser.uid]);

  const updateLiveState = useCallback(
    (updater: (prev: LiveShopState) => LiveShopState) => {
      setLiveState((prev) => {
        const next = updater(prev);
        if (currentUser.isDemo || !currentUser.uid) {
          saveLiveShopState(next);
        } else {
          saveUserLiveShopState(currentUser.uid, next);
        }
        return next;
      });
    },
    [currentUser.isDemo, currentUser.uid]
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const handleOpenOrder = useCallback((orderId: string) => {
    setSelectedOrderId(orderId);
    setActiveScreen('order-details');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenCreateModal = useCallback(() => {
    setEditingOrder(null);
    setPrefillDraft(null);
    setOrderModalOpen(true);
  }, []);

  const handleCreateOrderFromDraft = useCallback((draft: OrderPrefillDraft) => {
    setEditingOrder(null);
    setPrefillDraft(draft);
    setOrderModalOpen(true);
  }, []);

  const handleOpenEditModal = useCallback(
    (order: Order) => {
      if (order.status === 'Delivered' || order.status === 'Cancelled') {
        pushToast({
          title: `Order ${order.id} is finalized`,
          description: `Orders marked ${order.status} cannot be modified.`,
          variant: 'warning',
        });
        return;
      }
      setPrefillDraft(null);
      setEditingOrder(order);
      setOrderModalOpen(true);
    },
    [pushToast]
  );

  const adjustInventoryForItems = useCallback(
    (items: OrderItem[], direction: 'deduct' | 'restore', orderId: string) => {
      updateLiveState((prev) => ({
        ...prev,
        products: prev.products.map((prod) => {
          const qty = items
            .filter((i) => i.sku.toLowerCase() === prod.sku.toLowerCase())
            .reduce((sum, i) => sum + i.quantity, 0);
          if (qty <= 0) return prod;
          const nextStock =
            direction === 'deduct'
              ? Math.max(0, prod.stock - qty)
              : prod.stock + qty;
          return {
            ...prod,
            stock: nextStock,
            maxStock: Math.max(prod.maxStock, nextStock),
          };
        }),
      }));
      setDeductedOrderIds((prev) => {
        const next =
          direction === 'deduct'
            ? Array.from(new Set([...prev, orderId]))
            : prev.filter((id) => id !== orderId);
        if (currentUser.isDemo || !currentUser.uid) {
          saveDeductedOrderIds(next);
        } else {
          saveUserDeductedOrderIds(currentUser.uid, next);
        }
        return next;
      });
    },
    [currentUser.isDemo, currentUser.uid, updateLiveState]
  );

  const syncCustomerFromOrder = useCallback(
    (payload: OrderFormPayload) => {
      if (isFirebaseMode) return;
      const cleanPhone = payload.customerPhone.replace(/\s+/g, '');
      setCustomers((prev) => {
        const exists = prev.some(
          (c) =>
            (cleanPhone && c.phone.replace(/\s+/g, '') === cleanPhone) ||
            c.name.toLowerCase() === payload.customerName.trim().toLowerCase()
        );
        if (exists) return prev;
        const created: CustomerRecord = {
          id: `cust-${Date.now()}`,
          name: payload.customerName.trim(),
          email: payload.customerEmail.trim(),
          phone: payload.customerPhone.trim(),
          city: payload.city.trim() || 'Cairo',
          shippingAddress: payload.shippingAddress.trim(),
          notes: '',
          createdAt: formatOrderDate().date,
        };
        const next = [created, ...prev];
        if (currentUser.isDemo || !currentUser.uid) {
          saveLocalCustomers(next);
        } else {
          saveUserCustomers(currentUser.uid, next);
        }
        return next;
      });
    },
    [currentUser.isDemo, currentUser.uid, isFirebaseMode]
  );

  const syncLiveCatalogAfterOrder = useCallback(
    (
      payload: OrderFormPayload,
      createdOrderNum: string,
      shouldDeductStock: boolean,
      sourceCommentId?: string
    ) => {
      updateLiveState((prev) => {
        const nextProducts = prev.products.map((prod) => {
          const matchedQty = payload.items
            .filter((i) => i.sku.toLowerCase() === prod.sku.toLowerCase())
            .reduce((sum, i) => sum + i.quantity, 0);
          if (matchedQty <= 0) return prod;
          return {
            ...prod,
            stock: shouldDeductStock
              ? Math.max(0, prod.stock - matchedQty)
              : prod.stock,
            lastOrderLabel: 'Just now',
            lastPaidLabel:
              payload.paymentStatus === 'Paid' ? 'Just now' : prod.lastPaidLabel,
          };
        });

        const nextComments = sourceCommentId
          ? prev.comments.map((c) =>
              c.id === sourceCommentId
                ? { ...c, convertedOrderId: createdOrderNum }
                : c
            )
          : prev.comments;

        return {
          ...prev,
          products: nextProducts,
          comments: nextComments,
        };
      });

      if (shouldDeductStock) {
        setDeductedOrderIds((prev) => {
          const next = Array.from(new Set([...prev, createdOrderNum]));
          if (currentUser.isDemo || !currentUser.uid) {
            saveDeductedOrderIds(next);
          } else {
            saveUserDeductedOrderIds(currentUser.uid, next);
          }
          return next;
        });
      }
    },
    [currentUser.isDemo, currentUser.uid, updateLiveState]
  );

  const handleSubmitOrderModal = useCallback(
    async (payload: OrderFormPayload) => {
      const actorName = currentUser.name;
      const displayTs = formatDisplayTimestamp();

      if (editingOrder) {
        if (isFirebaseMode && editingOrder.docId) {
          await updateOrderInFirestore(
            editingOrder.docId,
            payload,
            editingOrder.customerId
          );
        }

        const editLog: ActivityLogEntry = {
          id: `act-${Date.now()}`,
          title: 'Order details updated',
          description: `Customer info or line items updated (${payload.items.length} item(s), EGP ${payload.total.toLocaleString('en-US')}).`,
          timestamp: displayTs,
          actor: actorName,
        };

        setOrders((prev) => {
          const next = prev.map((o) =>
            o.id === editingOrder.id
              ? {
                  ...o,
                  customerName: payload.customerName,
                  customerEmail: payload.customerEmail,
                  customerPhone: payload.customerPhone,
                  shippingAddress: payload.shippingAddress,
                  city: payload.city,
                  items: payload.items,
                  subtotal: payload.subtotal,
                  shipping: payload.shipping,
                  total: payload.total,
                  paymentMethod: payload.paymentMethod,
                  paymentStatus: payload.paymentStatus,
                  activityLog: [editLog, ...o.activityLog],
                }
              : o
          );
          if (!isFirebaseMode) {
            if (currentUser.isDemo || !currentUser.uid) saveLocalOrders(next);
            else saveUserOrders(currentUser.uid, next);
          }
          return next;
        });

        pushToast({
          title: `Order ${editingOrder.id} updated`,
          description: 'Changes saved and totals recalculated.',
          variant: 'success',
        });
      } else {
        const nextOrderNum = computeNextOrderNumber(orders, Boolean(currentUser.isDemo));
        let newOrder: Order;

        if (isFirebaseMode && currentUser.uid) {
          newOrder = await createOrderInFirestore(
            currentUser.uid,
            payload,
            actorName,
            nextOrderNum
          );
        } else {
          const { date, isoDate } = formatOrderDate();
          const initialStatus: OrderStatus = payload.status || 'Pending';
          newOrder = {
            id: nextOrderNum,
            docId: toFirestoreDocId(nextOrderNum),
            customerName: payload.customerName,
            customerEmail: payload.customerEmail,
            customerPhone: payload.customerPhone,
            shippingAddress: payload.shippingAddress,
            city: payload.city,
            date,
            isoDate,
            items: payload.items,
            subtotal: payload.subtotal,
            shipping: payload.shipping,
            total: payload.total,
            paymentMethod: payload.paymentMethod,
            paymentStatus: payload.paymentStatus,
            status: initialStatus,
            activityLog: [
              {
                id: `act-${Date.now()}`,
                title: `Order created (${initialStatus})`,
                description: `${payload.items.length} item(s) totaling EGP ${payload.total.toLocaleString('en-US')}.`,
                timestamp: displayTs,
                actor: actorName,
                status: initialStatus,
              },
            ],
          };
        }

        const shouldDeductStock =
          newOrder.status === 'Confirmed' ||
          newOrder.status === 'Processing' ||
          newOrder.status === 'Shipped' ||
          newOrder.status === 'Delivered';

        setOrders((prev) => {
          const next = [newOrder, ...prev.filter((o) => o.id !== newOrder.id)];
          if (!isFirebaseMode) {
            if (currentUser.isDemo || !currentUser.uid) saveLocalOrders(next);
            else saveUserOrders(currentUser.uid, next);
          }
          return next;
        });
        setSelectedOrderId(newOrder.id);

        syncCustomerFromOrder(payload);
        syncLiveCatalogAfterOrder(
          payload,
          nextOrderNum,
          shouldDeductStock,
          prefillDraft?.sourceCommentId
        );

        pushToast({
          title: `Order ${nextOrderNum} created`,
          description: `${payload.customerName} · EGP ${payload.total.toLocaleString('en-US')}`,
          variant: 'success',
        });
      }
    },
    [
      currentUser.isDemo,
      currentUser.name,
      currentUser.uid,
      editingOrder,
      isFirebaseMode,
      orders,
      prefillDraft?.sourceCommentId,
      pushToast,
      syncCustomerFromOrder,
      syncLiveCatalogAfterOrder,
    ]
  );

  const handleUpdateOrderStatus = useCallback(
    async (orderId: string, newStatus: OrderStatus) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;

      if (target.status === 'Delivered' || target.status === 'Cancelled') {
        pushToast({
          title: `Order ${orderId} is locked`,
          description: `Finalized (${target.status}) orders cannot change status.`,
          variant: 'warning',
        });
        return;
      }

      if (target.status === newStatus) return;

      const timestamp = formatDisplayTimestamp();
      const actorName = currentUser.name;

      if (isFirebaseMode && currentUser.uid && target.docId) {
        await updateOrderStatusInFirestore({
          uid: currentUser.uid,
          orderDocId: target.docId,
          previousStatus: target.status,
          newStatus,
          currentPaymentStatus: target.paymentStatus,
          actorName,
          description: STATUS_DESCRIPTIONS[newStatus],
        });
      }

      // Auto-decrease stock when order is confirmed (or moved beyond Pending) for the first time
      const isConfirmedOrBeyond =
        newStatus === 'Confirmed' ||
        newStatus === 'Processing' ||
        newStatus === 'Shipped' ||
        newStatus === 'Delivered';
      if (isConfirmedOrBeyond && !deductedOrderIds.includes(orderId)) {
        adjustInventoryForItems(target.items, 'deduct', orderId);
      } else if (newStatus === 'Cancelled' && deductedOrderIds.includes(orderId)) {
        adjustInventoryForItems(target.items, 'restore', orderId);
      }

      setOrders((prev) => {
        const next = prev.map((order) => {
          if (order.id !== orderId) return order;

          const newLog: ActivityLogEntry = {
            id: `act-${Date.now()}`,
            title: `Status updated to ${newStatus}`,
            description: STATUS_DESCRIPTIONS[newStatus],
            timestamp,
            actor: actorName,
            status: newStatus,
          };

          let nextPaymentStatus = order.paymentStatus;
          if (newStatus === 'Cancelled' && order.paymentStatus === 'Paid') {
            nextPaymentStatus = 'Refunded';
          }

          return {
            ...order,
            status: newStatus,
            paymentStatus: nextPaymentStatus,
            activityLog: [newLog, ...order.activityLog],
          };
        });
        if (!isFirebaseMode) {
          if (currentUser.isDemo || !currentUser.uid) saveLocalOrders(next);
          else saveUserOrders(currentUser.uid, next);
        }
        return next;
      });

      pushToast({
        title: `Order ${orderId} updated to ${newStatus}`,
        description: `Timeline, inventory & dashboard metrics synced at ${timestamp}.`,
        variant: 'success',
      });
    },
    [
      adjustInventoryForItems,
      currentUser.isDemo,
      currentUser.name,
      currentUser.uid,
      deductedOrderIds,
      isFirebaseMode,
      orders,
      pushToast,
    ]
  );

  const handleSaveCustomer = useCallback(
    async (customer: CustomerRecord, isNew: boolean) => {
      if (isFirebaseMode && currentUser.uid) {
        await saveCustomerInFirestore(currentUser.uid, customer);
      }
      setCustomers((prev) => {
        const next = isNew
          ? [customer, ...prev]
          : prev.map((c) => (c.id === customer.id ? customer : c));
        if (!isFirebaseMode) {
          if (currentUser.isDemo || !currentUser.uid) saveLocalCustomers(next);
          else saveUserCustomers(currentUser.uid, next);
        }
        return next;
      });
      pushToast({
        title: isNew ? `Customer ${customer.name} added` : `Customer ${customer.name} updated`,
        description: `${customer.city} · ${customer.phone}`,
        variant: 'success',
      });
    },
    [currentUser.isDemo, currentUser.uid, isFirebaseMode, pushToast]
  );

  const handleUpdateProduct = useCallback(
    (updated: LiveProduct) => {
      updateLiveState((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === updated.id ? updated : p)),
      }));
      pushToast({
        title: `${updated.title} updated`,
        description: `Stock: ${updated.stock} · EGP ${updated.unitPrice}`,
        variant: 'success',
      });
    },
    [pushToast, updateLiveState]
  );

  const handleSaveSettings = useCallback(
    async (next: StoreSettings) => {
      setSettings(next);
      if (currentUser.isDemo || !currentUser.uid) {
        saveStoreSettings(next);
      } else {
        saveUserSettings(currentUser.uid, next);
        saveLocalOnboarding(currentUser.uid, {
          storeName: next.storeName,
          phone: next.phone || '',
          onboardingCompleted: Boolean((next.phone || '').trim().length >= 4),
        });
        if (isFirebaseMode) {
          await updateUserProfileSettings({
            uid: currentUser.uid,
            name: next.ownerName,
            storeName: next.storeName,
            phone: next.phone || '',
          });
        }
        setCurrentUser((prev) => ({
          ...prev,
          name: next.ownerName,
          storeName: next.storeName,
          phone: next.phone || prev.phone,
        }));
      }
      pushToast({
        title: 'Store settings saved',
        description: `${next.storeName} · Default shipping EGP ${next.defaultShipping}`,
        variant: 'success',
      });
    },
    [currentUser.isDemo, currentUser.uid, isFirebaseMode, pushToast]
  );

  const handleConfirmCancelOrder = useCallback(
    async (order: Order) => {
      await handleUpdateOrderStatus(order.id, 'Cancelled');
    },
    [handleUpdateOrderStatus]
  );

  const handleOpenLogin = () => {
    setViewMode('login');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSignup = () => {
    setViewMode('signup');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEnterWorkspace = (targetScreen: ScreenRoute, orderId?: string) => {
    setCurrentUser(SINGLE_DEMO_USER);
    setSignedInUser(SINGLE_DEMO_USER);
    setPendingOnboardingUser(null);
    restoreDemoState();
    if (orderId) {
      setSelectedOrderId(orderId);
    }
    setActiveScreen(targetScreen);
    setViewMode('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthSuccess = (user: AuthUser) => {
    setCurrentUser(user);
    setSignedInUser(user);
    if (user.isDemo) {
      setPendingOnboardingUser(null);
      restoreDemoState();
      setActiveScreen('dashboard');
      setViewMode('workspace');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      pushToast({
        title: `Welcome, ${user.name}`,
        description: 'Signed in with the George demo workspace.',
        variant: 'success',
      });
      return;
    }

    initializeRealUserWorkspace(user);

    if (user.needsOnboarding) {
      setPendingOnboardingUser(user);
      setViewMode('onboarding');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setPendingOnboardingUser(null);
    setActiveScreen('dashboard');
    setViewMode('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    pushToast({
      title: `Welcome, ${user.name}`,
      description: `Signed in to ${user.storeName}.`,
      variant: 'success',
    });
  };

  const handleCompleteOnboarding = async ({
    storeName,
    phone,
    hasPassword,
    email2faEnabled,
  }: {
    storeName: string;
    phone: string;
    hasPassword?: boolean;
    email2faEnabled?: boolean;
  }) => {
    const baseUser = pendingOnboardingUser || currentUser;
    const uid = baseUser.uid || '';

    const completed = uid
      ? await completeUserOnboarding({
          uid,
          name: baseUser.name,
          email: baseUser.email,
          storeName,
          phone,
          emailVerified: baseUser.emailVerified,
        })
      : {
          name: baseUser.name,
          storeName,
          phone,
          onboardingCompleted: true,
          email2faEnabled: false,
        };

    const updatedUser: AuthUser = {
      ...baseUser,
      storeName: completed.storeName,
      phone: completed.phone,
      needsOnboarding: false,
      hasPassword: hasPassword ?? baseUser.hasPassword ?? true,
      email2faEnabled: email2faEnabled ?? baseUser.email2faEnabled,
    };

    const nextSettings: StoreSettings = {
      ...loadUserSettings(uid, {
        storeName: completed.storeName,
        ownerName: updatedUser.name,
        phone: completed.phone,
      }),
      storeName: completed.storeName,
      ownerName: updatedUser.name,
      phone: completed.phone,
    };
    if (uid) {
      saveUserSettings(uid, nextSettings);
    }

    setCurrentUser(updatedUser);
    setSignedInUser(updatedUser);
    setPendingOnboardingUser(null);
    setSettings(nextSettings);
    setActiveScreen('dashboard');
    setViewMode('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    pushToast({
      title: `Welcome to ${completed.storeName}`,
      description: 'Your clean store workspace is ready — starting fresh from zero.',
      variant: 'success',
    });
  };

  const handleResumeDashboard = () => {
    if (!signedInUser) {
      handleOpenLogin();
      return;
    }
    if (signedInUser.isDemo) {
      handleEnterWorkspace('dashboard');
      return;
    }
    if (
      signedInUser.email2faEnabled &&
      signedInUser.uid &&
      sessionStorage.getItem(`wasla_email_otp_ok_${signedInUser.uid}`) !== '1'
    ) {
      handleOpenLogin();
      return;
    }
    setCurrentUser(signedInUser);
    initializeRealUserWorkspace(signedInUser);
    if (signedInUser.needsOnboarding) {
      setPendingOnboardingUser(signedInUser);
      setViewMode('onboarding');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setPendingOnboardingUser(null);
    setActiveScreen('dashboard');
    setViewMode('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = async () => {
    const uidToClear = currentUser.uid || signedInUser?.uid;
    if (uidToClear) {
      try {
        sessionStorage.removeItem(`wasla_email_otp_ok_${uidToClear}`);
      } catch {
        // Ignore storage restrictions
      }
    }
    setSearchQuery('');
    setPendingOnboardingUser(null);
    setSignedInUser(null);
    if (!currentUser.isDemo && isFirebaseConfigured) {
      try {
        await signOut(auth);
      } catch {
        // Ignore signOut failures cleanly
      }
    }
    setCurrentUser(SINGLE_DEMO_USER);
    restoreDemoState();
    setViewMode('login');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToLanding = () => {
    setViewMode('landing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectPlatform = useCallback(
    (platform: SocialPlatform) => {
      const channel =
        PLATFORM_CHANNELS.find((c) => c.id === platform) || PLATFORM_CHANNELS[0];
      updateLiveState((prev) => ({
        ...prev,
        activePlatform: platform,
        viewerCount: currentUser.isDemo ? channel.baseViewers : prev.viewerCount,
      }));
      setActiveScreen('live-shop');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [currentUser.isDemo, updateLiveState]
  );

  const handleToggleLive = useCallback(() => {
    updateLiveState((prev) => {
      const nextLive = !prev.isLive;
      pushToast({
        title: nextLive
          ? `${prev.activePlatform} Live session started`
          : 'Live broadcast paused',
        description: nextLive
          ? 'Real-time viewer tracking and comment capture enabled.'
          : 'Live catalog remains accessible in standby mode.',
        variant: nextLive ? 'success' : 'info',
      });
      return {
        ...prev,
        isLive: nextLive,
      };
    });
  }, [pushToast, updateLiveState]);

  const handlePinProduct = useCallback(
    (productId: string) => {
      updateLiveState((prev) => ({
        ...prev,
        pinnedProductId: productId,
      }));
    },
    [updateLiveState]
  );

  const handleAddProduct = useCallback(
    (product: LiveProduct) => {
      updateLiveState((prev) => ({
        ...prev,
        products: [product, ...prev.products],
        pinnedProductId: product.id,
      }));
      pushToast({
        title: `${product.title} added`,
        description: `SKU ${product.sku} · EGP ${product.unitPrice} pinned to Live Shop.`,
        variant: 'success',
      });
    },
    [pushToast, updateLiveState]
  );

  const handleAddComment = useCallback(
    (comment: LiveComment) => {
      updateLiveState((prev) => ({
        ...prev,
        comments: [comment, ...prev.comments],
      }));
    },
    [updateLiveState]
  );

  const handleLikeStream = useCallback(() => {
    updateLiveState((prev) => ({
      ...prev,
      likesCount: prev.likesCount + 120,
    }));
  }, [updateLiveState]);

  const selectedOrder =
    orders.find((o) => o.id === selectedOrderId) ||
    (currentUser.isDemo ? orders.find((o) => o.id === '#WSL-4082') : undefined) ||
    orders[0];

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        {viewMode === 'landing' && (
          <LandingScreen
            key="landing-screen"
            authenticatedUser={signedInUser}
            onOpenLogin={handleOpenLogin}
            onOpenSignup={handleOpenSignup}
            onResumeDashboard={handleResumeDashboard}
            onEnterWorkspace={handleEnterWorkspace}
          />
        )}

        {viewMode === 'login' && (
          <LoginScreen
            key="login-screen"
            onBackToLanding={handleBackToLanding}
            onOpenSignup={handleOpenSignup}
            onLoginSuccess={handleAuthSuccess}
          />
        )}

        {viewMode === 'signup' && (
          <SignupView
            key="signup-screen"
            onBackToLanding={handleBackToLanding}
            onOpenLogin={handleOpenLogin}
            onAuthSuccess={handleAuthSuccess}
          />
        )}

        {viewMode === 'onboarding' && (
          <StoreOnboardingScreen
            key="onboarding-screen"
            user={pendingOnboardingUser || currentUser}
            onComplete={handleCompleteOnboarding}
            onLogout={handleLogout}
          />
        )}

        {viewMode === 'workspace' && (
          <AppShell
            key="app-shell"
            currentUser={currentUser}
            isDemo={Boolean(currentUser.isDemo)}
            productsCount={liveState.products.length}
            activeScreen={activeScreen}
            activePlatform={liveState.activePlatform}
            isLiveActive={liveState.isLive}
            onSelectPlatform={handleSelectPlatform}
            onNavigate={(screen) => {
              setActiveScreen(screen);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            orders={orders}
            globalSearch={searchQuery}
            onGlobalSearchChange={setSearchQuery}
            onOpenOrder={handleOpenOrder}
            onOpenAIExtractor={() => setAiExtractorOpen(true)}
            onBackToLanding={handleBackToLanding}
            onLogout={handleLogout}
          >
            <AnimatePresence mode="wait">
              {activeScreen === 'dashboard' && (
                <DashboardScreen
                  key="screen-dashboard"
                  userName={currentUser.name}
                  storeName={settings.storeName || currentUser.storeName}
                  orders={orders}
                  isLoading={ordersLoading}
                  onViewAllOrders={() => setActiveScreen('orders')}
                  onOpenOrder={handleOpenOrder}
                  onCreateOrder={handleOpenCreateModal}
                  onOpenAIExtractor={() => setAiExtractorOpen(true)}
                />
              )}

              {activeScreen === 'live-shop' && (
                <LiveShopScreen
                  key="screen-live-shop"
                  liveState={liveState}
                  orders={orders}
                  isDemo={Boolean(currentUser.isDemo)}
                  onToggleLive={handleToggleLive}
                  onSelectPlatform={handleSelectPlatform}
                  onPinProduct={handlePinProduct}
                  onAddProduct={handleAddProduct}
                  onAddComment={handleAddComment}
                  onLikeStream={handleLikeStream}
                  onCreateOrderFromDraft={handleCreateOrderFromDraft}
                  onOpenOrder={handleOpenOrder}
                  onGoToOrders={() => setActiveScreen('orders')}
                  onNotify={(title, description) =>
                    pushToast({ title, description, variant: 'info' })
                  }
                />
              )}

              {activeScreen === 'orders' && (
                <OrdersScreen
                  key="screen-orders"
                  orders={orders}
                  isLoading={ordersLoading}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  onOpenOrder={handleOpenOrder}
                  onCreateOrder={handleOpenCreateModal}
                  onOpenAIExtractor={() => setAiExtractorOpen(true)}
                  onEditOrder={handleOpenEditModal}
                  onUpdateStatus={handleUpdateOrderStatus}
                  onRequestCancelOrder={(order) => setCancelTargetOrder(order)}
                />
              )}

              {activeScreen === 'order-details' && selectedOrder && (
                <OrderDetailsScreen
                  key={`screen-details-${selectedOrder.id}`}
                  order={selectedOrder}
                  isFirebaseMode={isFirebaseMode}
                  onBackToOrders={() => setActiveScreen('orders')}
                  onUpdateStatus={handleUpdateOrderStatus}
                  onEditOrder={handleOpenEditModal}
                  onRequestCancelOrder={(order) => setCancelTargetOrder(order)}
                />
              )}

              {activeScreen === 'customers' && (
                <CustomersScreen
                  key="screen-customers"
                  customers={customers}
                  orders={orders}
                  onSaveCustomer={handleSaveCustomer}
                  onOpenOrder={handleOpenOrder}
                  onCreateOrderForCustomer={handleCreateOrderFromDraft}
                />
              )}

              {activeScreen === 'products' && (
                <ProductsScreen
                  key="screen-products"
                  products={liveState.products}
                  orders={orders}
                  lowStockThreshold={settings.lowStockThreshold}
                  onAddProduct={handleAddProduct}
                  onUpdateProduct={handleUpdateProduct}
                  onCreateOrderForProduct={handleCreateOrderFromDraft}
                />
              )}

              {activeScreen === 'analytics' && (
                <AnalyticsScreen
                  key="screen-analytics"
                  orders={orders}
                />
              )}

              {activeScreen === 'settings' && (
                <SettingsScreen
                  key="screen-settings"
                  settings={settings}
                  currentUser={currentUser}
                  isFirebaseMode={isFirebaseMode}
                  onSaveSettings={handleSaveSettings}
                  onSecurityUpdated={(patch) => {
                    setCurrentUser((prev) => ({ ...prev, ...patch }));
                    setSignedInUser((prev) =>
                      prev ? { ...prev, ...patch } : prev
                    );
                  }}
                />
              )}
            </AnimatePresence>
          </AppShell>
        )}
      </AnimatePresence>

      <CreateEditOrderModal
        isOpen={orderModalOpen}
        editingOrder={editingOrder}
        prefillDraft={prefillDraft}
        catalogProducts={liveState.products}
        allowPresetFallback={Boolean(currentUser.isDemo)}
        existingOrders={orders}
        defaultShipping={settings.defaultShipping}
        defaultCity={settings.defaultCity}
        onClose={() => {
          setOrderModalOpen(false);
          setEditingOrder(null);
          setPrefillDraft(null);
        }}
        onSubmit={handleSubmitOrderModal}
      />

      <AIOrderExtractorModal
        isOpen={aiExtractorOpen}
        catalogProducts={liveState.products}
        defaultCity={settings.defaultCity}
        onClose={() => setAiExtractorOpen(false)}
        onConfirmDraft={handleCreateOrderFromDraft}
      />

      <ConfirmCancelDialog
        order={cancelTargetOrder}
        onClose={() => setCancelTargetOrder(null)}
        onConfirmCancel={handleConfirmCancelOrder}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </MotionConfig>
  );
}
