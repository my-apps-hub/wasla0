import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  where,
  limit,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  ActivityLogEntry,
  CustomerRecord,
  Order,
  OrderFormPayload,
  OrderStatus,
  PaymentStatus,
} from '../types';
import { INITIAL_ORDERS } from '../data/orders';

const LOCAL_ORDERS_KEY = 'wasla_orders_v1';

export interface UserProfileResult {
  name: string;
  storeName: string;
  phone: string;
  onboardingCompleted: boolean;
  email2faEnabled: boolean;
}

const inflightUserProfiles = new Map<string, Promise<UserProfileResult>>();

function toUidPrefix(uid: string): string {
  const cleaned = uid.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 10);
  return cleaned || 'merchant';
}

export function toFirestoreDocId(orderId: string): string {
  return orderId.replace(/^#/, '').replace(/[^a-zA-Z0-9_\-]/g, '-');
}

export function formatDisplayTimestamp(dateObj: Date = new Date()): string {
  const datePart = dateObj.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
  const timePart = dateObj.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart} · ${timePart}`;
}

export function formatOrderDate(dateObj: Date = new Date()): {
  date: string;
  isoDate: string;
} {
  const date = dateObj.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
  const isoDate = dateObj.toISOString().slice(0, 10);
  return { date, isoDate };
}

// ==========================================
// LocalStorage Persistence (Demo & Per-User)
// ==========================================

export function loadLocalOrders(): Order[] {
  try {
    const raw = localStorage.getItem(LOCAL_ORDERS_KEY);
    if (!raw) {
      localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(INITIAL_ORDERS));
      return INITIAL_ORDERS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as Order[];
    }
    return INITIAL_ORDERS;
  } catch {
    return INITIAL_ORDERS;
  }
}

export function saveLocalOrders(orders: Order[]): void {
  try {
    localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(orders));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function isLegacySeededDemoOrder(order: Pick<Order, 'id' | 'customerEmail' | 'customerName'>): boolean {
  const email = (order.customerEmail || '').trim().toLowerCase();
  if (!email.endsWith('@example.sa') && !email.endsWith('@example.eg')) return false;
  return INITIAL_ORDERS.some(
    (seed) =>
      seed.id === order.id &&
      seed.customerEmail.toLowerCase() === email &&
      seed.customerName === order.customerName
  );
}

function isLegacySeededDemoCustomer(
  cust: Pick<CustomerRecord, 'name' | 'email' | 'phone'>
): boolean {
  const email = (cust.email || '').trim().toLowerCase();
  if (!email.endsWith('@example.sa') && !email.endsWith('@example.eg')) return false;
  return INITIAL_ORDERS.some(
    (seed) =>
      seed.customerEmail.toLowerCase() === email &&
      seed.customerName === cust.name &&
      seed.customerPhone === cust.phone
  );
}

export function loadUserOrders(uid: string): Order[] {
  if (!uid) return [];
  try {
    const raw = localStorage.getItem(`wasla_orders_user_${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as Order[]).filter((o) => !isLegacySeededDemoOrder(o));
  } catch {
    return [];
  }
}

export function saveUserOrders(uid: string, orders: Order[]): void {
  if (!uid) return;
  try {
    localStorage.setItem(`wasla_orders_user_${uid}`, JSON.stringify(orders));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getLocalOnboarding(
  uid: string
): { storeName: string; phone: string; onboardingCompleted: boolean } | null {
  if (!uid) return null;
  try {
    const raw = localStorage.getItem(`wasla_onboarding_${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      storeName?: string;
      phone?: string;
      onboardingCompleted?: boolean;
    };
    return {
      storeName: typeof parsed.storeName === 'string' ? parsed.storeName : '',
      phone: typeof parsed.phone === 'string' ? parsed.phone : '',
      onboardingCompleted: Boolean(parsed.onboardingCompleted),
    };
  } catch {
    return null;
  }
}

export function saveLocalOnboarding(
  uid: string,
  data: { storeName: string; phone: string; onboardingCompleted: boolean }
): void {
  if (!uid) return;
  try {
    localStorage.setItem(`wasla_onboarding_${uid}`, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

// ==========================================
// Cloud Firestore Operations
// ==========================================

export async function ensureUserProfile(params: {
  uid: string;
  name: string;
  email: string;
  storeName: string;
  phone?: string;
  onboardingCompleted?: boolean;
  preferCustomStore?: boolean;
}): Promise<UserProfileResult> {
  const safeName = params.name.trim().slice(0, 100) || 'Merchant';
  const safeEmail = params.email.trim().slice(0, 160) || 'merchant@wasla.eg';
  const safeStore = params.storeName.trim().slice(0, 120) || 'Wasla Storefront';
  const safePhone = (params.phone || '').trim().slice(0, 40);

  const existingPromise = inflightUserProfiles.get(params.uid);
  if (existingPromise) {
    const result = await existingPromise;
    if (params.preferCustomStore && result.storeName !== safeStore) {
      const path = `users/${params.uid}`;
      try {
        await updateDoc(doc(db, 'users', params.uid), {
          name: safeName,
          storeName: safeStore,
          ...(safePhone ? { phone: safePhone } : {}),
          ...(typeof params.onboardingCompleted === 'boolean'
            ? { onboardingCompleted: params.onboardingCompleted }
            : {}),
          updatedAt: serverTimestamp(),
        });
        return {
          name: safeName,
          storeName: safeStore,
          phone: safePhone || result.phone,
          onboardingCompleted:
            typeof params.onboardingCompleted === 'boolean'
              ? params.onboardingCompleted
              : result.onboardingCompleted,
          email2faEnabled: result.email2faEnabled,
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }
    return result;
  }

  const run = (async (): Promise<UserProfileResult> => {
    const path = `users/${params.uid}`;
    const userRef = doc(db, 'users', params.uid);

    try {
      if (auth.currentUser && auth.currentUser.uid === params.uid) {
        await auth.currentUser.getIdToken();
      }
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        const completed =
          Boolean(params.onboardingCompleted) && safePhone.length >= 4;
        await setDoc(userRef, {
          uid: params.uid,
          name: safeName,
          email: safeEmail,
          role: 'merchant',
          storeName: safeStore,
          phone: safePhone,
          onboardingCompleted: completed,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return {
          name: safeName,
          storeName: safeStore,
          phone: safePhone,
          onboardingCompleted: completed,
          email2faEnabled: false,
        };
      }
      const data = snap.data();
      const existingName =
        (typeof data?.name === 'string' && data.name) || safeName;
      const existingStore =
        (typeof data?.storeName === 'string' && data.storeName) || safeStore;
      const existingPhone =
        typeof data?.phone === 'string' ? data.phone : '';
      const existingCompleted =
        data?.onboardingCompleted === true && existingPhone.trim().length >= 4;
      const existingEmail2fa = data?.email2faEnabled === true;

      if (params.preferCustomStore && existingStore !== safeStore) {
        await updateDoc(userRef, {
          name: safeName,
          storeName: safeStore,
          ...(safePhone ? { phone: safePhone } : {}),
          ...(typeof params.onboardingCompleted === 'boolean'
            ? { onboardingCompleted: params.onboardingCompleted }
            : {}),
          updatedAt: serverTimestamp(),
        });
        return {
          name: safeName,
          storeName: safeStore,
          phone: safePhone || existingPhone,
          onboardingCompleted:
            typeof params.onboardingCompleted === 'boolean'
              ? params.onboardingCompleted
              : existingCompleted,
          email2faEnabled: existingEmail2fa,
        };
      }

      return {
        name: existingName,
        storeName: existingStore,
        phone: existingPhone,
        onboardingCompleted: existingCompleted,
        email2faEnabled: existingEmail2fa,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    } finally {
      inflightUserProfiles.delete(params.uid);
    }
  })();

  inflightUserProfiles.set(params.uid, run);
  return run;
}

export async function completeUserOnboarding(params: {
  uid: string;
  name: string;
  email: string;
  storeName: string;
  phone: string;
  emailVerified?: boolean;
}): Promise<UserProfileResult> {
  const safeName = params.name.trim().slice(0, 100) || 'Merchant';
  const safeEmail = params.email.trim().slice(0, 160) || 'merchant@wasla.eg';
  const safeStore = params.storeName.trim().slice(0, 120);
  const safePhone = params.phone.trim().slice(0, 40);

  saveLocalOnboarding(params.uid, {
    storeName: safeStore,
    phone: safePhone,
    onboardingCompleted: true,
  });

  if (
    params.emailVerified &&
    auth.currentUser &&
    auth.currentUser.uid === params.uid &&
    auth.currentUser.emailVerified
  ) {
    const path = `users/${params.uid}`;
    const userRef = doc(db, 'users', params.uid);
    try {
      await auth.currentUser.getIdToken();
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        await setDoc(userRef, {
          uid: params.uid,
          name: safeName,
          email: safeEmail,
          role: 'merchant',
          storeName: safeStore,
          phone: safePhone,
          onboardingCompleted: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(userRef, {
          name: safeName,
          storeName: safeStore,
          phone: safePhone,
          onboardingCompleted: true,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  return {
    name: safeName,
    storeName: safeStore,
    phone: safePhone,
    onboardingCompleted: true,
    email2faEnabled: false,
  };
}

export async function updateUserEmail2faSetting(
  uid: string,
  enabled: boolean
): Promise<void> {
  const path = `users/${uid}`;
  try {
    if (auth.currentUser && auth.currentUser.uid === uid && auth.currentUser.emailVerified) {
      await auth.currentUser.getIdToken();
      await updateDoc(doc(db, 'users', uid), {
        email2faEnabled: enabled,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserProfileSettings(params: {
  uid: string;
  name: string;
  storeName: string;
  phone: string;
}): Promise<void> {
  const safeName = params.name.trim().slice(0, 100) || 'Merchant';
  const safeStore = params.storeName.trim().slice(0, 120) || 'Wasla Storefront';
  const safePhone = params.phone.trim().slice(0, 40);
  const path = `users/${params.uid}`;

  try {
    if (auth.currentUser && auth.currentUser.uid === params.uid) {
      await auth.currentUser.getIdToken();
    }
    await updateDoc(doc(db, 'users', params.uid), {
      name: safeName,
      storeName: safeStore,
      phone: safePhone,
      onboardingCompleted: safePhone.length >= 4,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToCustomers(
  uid: string,
  onCustomers: (customers: CustomerRecord[]) => void
): () => void {
  const path = 'customers';
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: CustomerRecord[] = snapshot.docs.map((snap) => {
        const d = snap.data();
        const created = d.createdAt;
        const createdLabel =
          created instanceof Timestamp
            ? created.toDate().toLocaleDateString('en-US', {
                month: 'short',
                day: '2-digit',
                year: 'numeric',
              })
            : formatOrderDate().date;
        return {
          id: snap.id,
          name: String(d.name || ''),
          email: String(d.email || ''),
          phone: String(d.phone || ''),
          city: String(d.city || 'Cairo'),
          shippingAddress: String(d.address || ''),
          notes: '',
          createdAt: createdLabel,
        };
      });

      const legacySeeded = list.filter((c) => isLegacySeededDemoCustomer(c));
      const realCustomers = list.filter((c) => !isLegacySeededDemoCustomer(c));

      if (legacySeeded.length > 0 && auth.currentUser?.emailVerified) {
        legacySeeded.forEach((c) => {
          deleteDoc(doc(db, 'customers', c.id)).catch(() => {
            // Ignore cleanup permission/network failures
          });
        });
      }

      onCustomers(realCustomers);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveCustomerInFirestore(
  uid: string,
  customer: CustomerRecord
): Promise<void> {
  const safeId = toFirestoreDocId(customer.id || `cust-${Date.now()}`);
  const path = `customers/${safeId}`;
  const ref = doc(db, 'customers', safeId);

  try {
    if (auth.currentUser && auth.currentUser.uid === uid) {
      await auth.currentUser.getIdToken();
    }
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        name: customer.name.trim().slice(0, 120),
        email: customer.email.trim().slice(0, 160),
        phone: customer.phone.trim().slice(0, 40),
        address: customer.shippingAddress.trim().slice(0, 300),
        city: customer.city.trim().slice(0, 80) || 'Cairo',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: customer.name.trim().slice(0, 120),
        email: customer.email.trim().slice(0, 160),
        phone: customer.phone.trim().slice(0, 40),
        address: customer.shippingAddress.trim().slice(0, 300),
        city: customer.city.trim().slice(0, 80) || 'Cairo',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToOrders(
  uid: string,
  onOrders: (orders: Order[]) => void,
  onEmpty: () => void
): () => void {
  const path = 'orders';
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onEmpty();
        onOrders([]);
        return;
      }

      const list: Order[] = snapshot.docs.map((snap) => {
        const d = snap.data();
        return {
          id: String(d.orderNumber || `#${snap.id}`),
          docId: snap.id,
          customerId: String(d.customerId || ''),
          ownerId: String(d.ownerId || uid),
          customerName: String(d.customerName || ''),
          customerEmail: String(d.customerEmail || ''),
          customerPhone: String(d.customerPhone || ''),
          shippingAddress: String(d.shippingAddress || ''),
          city: String(d.city || ''),
          date: String(d.date || ''),
          isoDate: String(d.isoDate || ''),
          items: Array.isArray(d.items) ? d.items : [],
          subtotal: Number(d.subtotal || 0),
          shipping: Number(d.shipping || 0),
          total: Number(d.total || 0),
          paymentMethod: String(d.paymentMethod || ''),
          paymentStatus: (d.paymentStatus as PaymentStatus) || 'Paid',
          status: (d.status as OrderStatus) || 'Pending',
          activityLog: [],
        };
      });

      const legacySeeded = list.filter((o) => isLegacySeededDemoOrder(o));
      const realOrders = list.filter((o) => !isLegacySeededDemoOrder(o));

      if (legacySeeded.length > 0 && auth.currentUser?.emailVerified) {
        legacySeeded.forEach((o) => {
          if (o.docId) {
            deleteDoc(doc(db, 'orders', o.docId)).catch(() => {
              // Ignore cleanup permission/network failures
            });
          }
        });
      }

      if (realOrders.length === 0) {
        onEmpty();
        onOrders([]);
        return;
      }

      // Sort newest first by isoDate then orderNumber descending
      realOrders.sort((a, b) => {
        if (b.isoDate !== a.isoDate) return b.isoDate.localeCompare(a.isoDate);
        return b.id.localeCompare(a.id);
      });

      onOrders(realOrders);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToOrderHistory(
  orderDocId: string,
  onHistory: (entries: ActivityLogEntry[]) => void
): () => void {
  const path = `orders/${orderDocId}/history`;
  const q = query(collection(db, 'orders', orderDocId, 'history'), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const rows: { createdMs: number; entry: ActivityLogEntry }[] =
        snapshot.docs.map((snap) => {
          const d = snap.data();
          const created = d.createdAt;
          const createdMs =
            created instanceof Timestamp ? created.toMillis() : Date.now();
          return {
            createdMs,
            entry: {
              id: snap.id,
              title: String(d.title || 'Status updated'),
              description: String(d.description || ''),
              timestamp: String(d.timestamp || ''),
              actor: String(d.actor || 'Merchant'),
              status: d.newStatus as OrderStatus | undefined,
              previousStatus: d.previousStatus as OrderStatus | 'None' | undefined,
              newStatus: d.newStatus as OrderStatus | undefined,
            },
          };
        });

      rows.sort((a, b) => {
        if (b.createdMs !== a.createdMs) return b.createdMs - a.createdMs;
        return b.entry.id.localeCompare(a.entry.id);
      });
      onHistory(rows.map((r) => r.entry));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createOrderInFirestore(
  uid: string,
  payload: OrderFormPayload,
  actorName: string,
  nextOrderNum: string
): Promise<Order> {
  const uidPrefix = toUidPrefix(uid);
  const uniqueSuffix = Date.now().toString(36);
  const orderDocId = `${uidPrefix}-${toFirestoreDocId(nextOrderNum)}-${uniqueSuffix}`;
  const customerDocId = `cust-${orderDocId}`;
  const historyDocId = `hist-${orderDocId}`;
  const { date, isoDate } = formatOrderDate();
  const displayTs = formatDisplayTimestamp();
  const initialStatus: OrderStatus = payload.status || 'Pending';

  const cleanItems = payload.items.slice(0, 20);
  const batch = writeBatch(db);

  try {
    const customerRef = doc(db, 'customers', customerDocId);
    batch.set(customerRef, {
      id: customerDocId,
      ownerId: uid,
      name: payload.customerName.trim().slice(0, 120),
      email: payload.customerEmail.trim().slice(0, 160),
      phone: payload.customerPhone.trim().slice(0, 40),
      address: payload.shippingAddress.trim().slice(0, 300),
      city: payload.city.trim().slice(0, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const orderRef = doc(db, 'orders', orderDocId);
    batch.set(orderRef, {
      id: orderDocId,
      orderNumber: nextOrderNum,
      ownerId: uid,
      customerId: customerDocId,
      customerName: payload.customerName.trim().slice(0, 120),
      customerEmail: payload.customerEmail.trim().slice(0, 160),
      customerPhone: payload.customerPhone.trim().slice(0, 40),
      shippingAddress: payload.shippingAddress.trim().slice(0, 300),
      city: payload.city.trim().slice(0, 80),
      date,
      isoDate,
      items: cleanItems,
      subtotal: Number(payload.subtotal),
      shipping: Number(payload.shipping),
      total: Number(payload.total),
      paymentMethod: payload.paymentMethod.trim().slice(0, 80),
      paymentStatus: payload.paymentStatus,
      status: initialStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const historyRef = doc(db, 'orders', orderDocId, 'history', historyDocId);
    batch.set(historyRef, {
      id: historyDocId,
      orderId: orderDocId,
      ownerId: uid,
      previousStatus: 'None',
      newStatus: initialStatus,
      title: `Order created (${initialStatus})`,
      description: `${cleanItems.length} item(s) totaling EGP ${payload.total.toLocaleString('en-US')}.`,
      timestamp: displayTs,
      actor: actorName.slice(0, 100),
      createdAt: serverTimestamp(),
    });

    await batch.commit();

    return {
      id: nextOrderNum,
      docId: orderDocId,
      customerId: customerDocId,
      ownerId: uid,
      customerName: payload.customerName.trim(),
      customerEmail: payload.customerEmail.trim(),
      customerPhone: payload.customerPhone.trim(),
      shippingAddress: payload.shippingAddress.trim(),
      city: payload.city.trim(),
      date,
      isoDate,
      items: cleanItems,
      subtotal: Number(payload.subtotal),
      shipping: Number(payload.shipping),
      total: Number(payload.total),
      paymentMethod: payload.paymentMethod.trim(),
      paymentStatus: payload.paymentStatus,
      status: initialStatus,
      activityLog: [
        {
          id: historyDocId,
          title: `Order created (${initialStatus})`,
          description: `${cleanItems.length} item(s) totaling EGP ${payload.total.toLocaleString('en-US')}.`,
          timestamp: displayTs,
          actor: actorName,
          status: initialStatus,
        },
      ],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderDocId}`);
  }
}

export async function updateOrderInFirestore(
  orderDocId: string,
  payload: OrderFormPayload,
  customerDocId?: string
): Promise<void> {
  const path = `orders/${orderDocId}`;
  try {
    await updateDoc(doc(db, 'orders', orderDocId), {
      customerName: payload.customerName.trim().slice(0, 120),
      customerEmail: payload.customerEmail.trim().slice(0, 160),
      customerPhone: payload.customerPhone.trim().slice(0, 40),
      shippingAddress: payload.shippingAddress.trim().slice(0, 300),
      city: payload.city.trim().slice(0, 80),
      items: payload.items.slice(0, 20),
      subtotal: Number(payload.subtotal),
      shipping: Number(payload.shipping),
      total: Number(payload.total),
      paymentMethod: payload.paymentMethod.trim().slice(0, 80),
      paymentStatus: payload.paymentStatus,
      updatedAt: serverTimestamp(),
    });

    if (customerDocId) {
      await updateDoc(doc(db, 'customers', customerDocId), {
        name: payload.customerName.trim().slice(0, 120),
        email: payload.customerEmail.trim().slice(0, 160),
        phone: payload.customerPhone.trim().slice(0, 40),
        address: payload.shippingAddress.trim().slice(0, 300),
        city: payload.city.trim().slice(0, 80),
        updatedAt: serverTimestamp(),
      }).catch(() => {
        // Ignore if legacy order lacks linked customer doc
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateOrderStatusInFirestore(params: {
  uid: string;
  orderDocId: string;
  previousStatus: OrderStatus;
  newStatus: OrderStatus;
  currentPaymentStatus: PaymentStatus;
  actorName: string;
  description: string;
}): Promise<void> {
  const path = `orders/${params.orderDocId}`;
  const historyDocId = `hist-${Date.now()}`;
  const displayTs = formatDisplayTimestamp();

  let nextPaymentStatus = params.currentPaymentStatus;
  if (params.newStatus === 'Cancelled' && params.currentPaymentStatus === 'Paid') {
    nextPaymentStatus = 'Refunded';
  }

  try {
    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', params.orderDocId);
    batch.update(orderRef, {
      status: params.newStatus,
      paymentStatus: nextPaymentStatus,
      updatedAt: serverTimestamp(),
    });

    const historyRef = doc(db, 'orders', params.orderDocId, 'history', historyDocId);
    batch.set(historyRef, {
      id: historyDocId,
      orderId: params.orderDocId,
      ownerId: params.uid,
      previousStatus: params.previousStatus,
      newStatus: params.newStatus,
      title: `Status updated to ${params.newStatus}`,
      description: params.description.slice(0, 300),
      timestamp: displayTs,
      actor: params.actorName.slice(0, 100),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
