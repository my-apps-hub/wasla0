import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Plus,
  Trash2,
  Loader2,
  ShoppingBag,
  AlertCircle,
} from 'lucide-react';
import {
  LiveProduct,
  Order,
  OrderFormPayload,
  OrderItem,
  OrderPrefillDraft,
  OrderStatus,
  PaymentStatus,
} from '../types';
import { PRODUCT_IMAGES } from '../data/orders';
import { FAST_EASE, formatEGP } from './ui/SharedUI';

interface CreateEditOrderModalProps {
  isOpen: boolean;
  editingOrder: Order | null;
  prefillDraft?: OrderPrefillDraft | null;
  catalogProducts?: LiveProduct[];
  allowPresetFallback?: boolean;
  existingOrders?: Order[];
  defaultShipping?: number;
  defaultCity?: string;
  onClose: () => void;
  onSubmit: (payload: OrderFormPayload) => Promise<void> | void;
}

const CATALOG_PRESETS: Omit<OrderItem, 'id' | 'quantity'>[] = [
  {
    title: 'Matte Ceramic Pour-Over Set',
    sku: 'WSL-CR-104',
    unitPrice: 240,
    image: PRODUCT_IMAGES.carafe,
  },
  {
    title: 'Single-Origin Yirgacheffe Tin',
    sku: 'WSL-CF-208',
    unitPrice: 150,
    image: PRODUCT_IMAGES.coffee,
  },
  {
    title: 'Studio Wireless ANC Earbuds',
    sku: 'WSL-AU-512',
    unitPrice: 620,
    image: PRODUCT_IMAGES.earbuds,
  },
  {
    title: 'Full-Grain Leather Laptop Sleeve',
    sku: 'WSL-LG-301',
    unitPrice: 280,
    image: PRODUCT_IMAGES.sleeve,
  },
  {
    title: 'Smoked Amber & Oak Reed Diffuser',
    sku: 'WSL-HM-409',
    unitPrice: 195,
    image: PRODUCT_IMAGES.diffuser,
  },
];

const EGYPT_CITIES = [
  'Cairo',
  'Giza',
  'Alexandria',
  'Mansoura',
  'Tanta',
  'Asyut',
  'Port Said',
  'Suez',
];

const PAYMENT_METHODS = [
  'Vodafone Cash',
  'InstaPay',
  'Apple Pay',
  'Visa •••• 9034',
  'Mastercard •••• 5401',
  'Cash on Delivery',
];

export function CreateEditOrderModal({
  isOpen,
  editingOrder,
  prefillDraft = null,
  catalogProducts = [],
  allowPresetFallback = false,
  existingOrders = [],
  defaultShipping = 50,
  defaultCity = 'Cairo',
  onClose,
  onSubmit,
}: CreateEditOrderModalProps) {
  const isEditing = Boolean(editingOrder);

  const availablePresets = useMemo(() => {
    if (catalogProducts.length > 0) {
      return catalogProducts.map((p) => ({
        title: p.title,
        sku: p.sku,
        unitPrice: p.unitPrice,
        image: p.image,
        stock: p.stock,
      }));
    }
    return allowPresetFallback
      ? CATALOG_PRESETS.map((p) => ({ ...p, stock: 99 }))
      : [];
  }, [catalogProducts, allowPresetFallback]);

  const returningCustomers = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        email: string;
        phone: string;
        city: string;
        shippingAddress: string;
      }
    >();
    for (const o of existingOrders) {
      const key = `${o.customerName.toLowerCase()}::${o.customerPhone}`;
      if (!map.has(key) && o.customerName) {
        map.set(key, {
          name: o.customerName,
          email: o.customerEmail || '',
          phone: o.customerPhone,
          city: o.city || 'Cairo',
          shippingAddress: o.shippingAddress,
        });
      }
    }
    return Array.from(map.values());
  }, [existingOrders]);

  const [selectedExistingKey, setSelectedExistingKey] = useState('');

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('+20 10');
  const [city, setCity] = useState('Cairo');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('InstaPay');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Paid');
  const [status, setStatus] = useState<OrderStatus>('Pending');
  const [shippingCost, setShippingCost] = useState<number>(50);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setIsSaving(false);
    setSelectedExistingKey('');

    if (editingOrder) {
      setCustomerName(editingOrder.customerName);
      setCustomerEmail(editingOrder.customerEmail || '');
      setCustomerPhone(editingOrder.customerPhone);
      setCity(editingOrder.city);
      setShippingAddress(editingOrder.shippingAddress);
      setPaymentMethod(editingOrder.paymentMethod);
      setPaymentStatus(editingOrder.paymentStatus);
      setStatus(editingOrder.status);
      setShippingCost(editingOrder.shipping);
      setItems(editingOrder.items.map((i) => ({ ...i })));
    } else if (prefillDraft) {
      const firstInStock =
        availablePresets.find((p) => p.stock > 0) || availablePresets[0];
      setCustomerName(prefillDraft.customerName || '');
      setCustomerEmail(prefillDraft.customerEmail || '');
      setCustomerPhone(prefillDraft.customerPhone || '+20 10 ');
      setCity(prefillDraft.city || defaultCity || 'Cairo');
      setShippingAddress(prefillDraft.shippingAddress || '');
      setPaymentMethod('InstaPay');
      setPaymentStatus('Paid');
      setStatus('Confirmed');
      setShippingCost(defaultShipping);
      setItems([
        prefillDraft.item
          ? { ...prefillDraft.item, id: `item-${Date.now()}-1` }
          : firstInStock
          ? {
              id: `item-${Date.now()}-1`,
              title: firstInStock.title,
              sku: firstInStock.sku,
              unitPrice: firstInStock.unitPrice,
              image: firstInStock.image,
              quantity: 1,
            }
          : {
              id: `item-${Date.now()}-1`,
              title: '',
              sku: 'WSL-101',
              unitPrice: 0,
              image: PRODUCT_IMAGES.carafe,
              quantity: 1,
            },
      ]);
    } else {
      const firstInStock =
        availablePresets.find((p) => p.stock > 0) || availablePresets[0];
      setCustomerName('');
      setCustomerEmail('');
      setCustomerPhone('+20 10 ');
      setCity(defaultCity || 'Cairo');
      setShippingAddress('');
      setPaymentMethod('InstaPay');
      setPaymentStatus('Paid');
      setStatus('Pending');
      setShippingCost(defaultShipping);
      setItems([
        firstInStock
          ? {
              id: `item-${Date.now()}-1`,
              title: firstInStock.title,
              sku: firstInStock.sku,
              unitPrice: firstInStock.unitPrice,
              image: firstInStock.image,
              quantity: 1,
            }
          : {
              id: `item-${Date.now()}-1`,
              title: '',
              sku: 'WSL-101',
              unitPrice: 0,
              image: PRODUCT_IMAGES.carafe,
              quantity: 1,
            },
      ]);
    }
  }, [isOpen, editingOrder, prefillDraft, availablePresets, defaultShipping, defaultCity]);

  const handleSelectExistingCustomer = (idxStr: string) => {
    setSelectedExistingKey(idxStr);
    if (!idxStr) return;
    const picked = returningCustomers[Number(idxStr)];
    if (!picked) return;
    setCustomerName(picked.name);
    setCustomerEmail(picked.email);
    setCustomerPhone(picked.phone);
    setCity(picked.city);
    setShippingAddress(picked.shippingAddress);
  };

  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + Math.max(0, item.unitPrice) * Math.max(1, item.quantity),
        0
      ),
    [items]
  );

  const total = subtotal + Math.max(0, shippingCost);

  const handleAddPresetItem = (presetIdx: number) => {
    if (items.length >= 20) return;
    const preset = availablePresets[presetIdx];
    if (!preset || preset.stock <= 0) return;
    setItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}-${prev.length + 1}`,
        title: preset.title,
        sku: preset.sku,
        unitPrice: preset.unitPrice,
        image: preset.image,
        quantity: 1,
      },
    ]);
  };

  const handleAddCustomItem = () => {
    if (items.length >= 20) return;
    setItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}-${prev.length + 1}`,
        title: '',
        sku: `WSL-${101 + prev.length}`,
        unitPrice: 0,
        image: PRODUCT_IMAGES.carafe,
        quantity: 1,
      },
    ]);
  };

  const handleUpdateItem = (
    idx: number,
    patch: Partial<OrderItem>
  ) => {
    setItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveItem = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (customerName.trim().length < 1 || customerName.trim().length > 120) {
      setErrorMsg('Customer name is required (max 120 characters).');
      return;
    }
    if (customerEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      setErrorMsg('Please enter a valid customer email or leave it blank.');
      return;
    }
    if (customerPhone.trim().length < 4 || customerPhone.trim().length > 40) {
      setErrorMsg('Customer phone number must be at least 4 characters.');
      return;
    }
    if (shippingAddress.trim().length < 4 || shippingAddress.trim().length > 300) {
      setErrorMsg('Full shipping address must be at least 4 characters.');
      return;
    }
    if (items.length === 0 || items.some((i) => !i.title.trim() || i.quantity < 1 || i.unitPrice < 0)) {
      setErrorMsg('Every ordered product must have a title, quantity >= 1, and valid EGP price.');
      return;
    }

    // Prevent accidental sales of unavailable (out-of-stock) catalog products
    if (!isEditing && catalogProducts.length > 0) {
      const qtyBySku = new Map<string, number>();
      for (const item of items) {
        const key = item.sku.trim().toLowerCase();
        qtyBySku.set(key, (qtyBySku.get(key) || 0) + item.quantity);
      }
      for (const [skuKey, reqQty] of qtyBySku.entries()) {
        const matched = catalogProducts.find((p) => p.sku.toLowerCase() === skuKey);
        if (matched) {
          if (matched.stock <= 0) {
            setErrorMsg(
              `"${matched.title}" (${matched.sku}) is out of stock (0 available). Restock in Products & Inventory before ordering.`
            );
            return;
          }
          if (reqQty > matched.stock) {
            setErrorMsg(
              `Requested ${reqQty} of "${matched.title}", but only ${matched.stock} available in inventory.`
            );
            return;
          }
        }
      }
    }

    setIsSaving(true);
    try {
      await onSubmit({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        city: city.trim() || 'Cairo',
        shippingAddress: shippingAddress.trim(),
        paymentMethod,
        paymentStatus,
        status: isEditing ? editingOrder?.status : status,
        items: items.map((i) => ({
          ...i,
          title: i.title.trim(),
          sku: i.sku.trim() || 'WSL-CUSTOM',
          quantity: Math.max(1, Math.round(i.quantity)),
          unitPrice: Math.max(0, Number(i.unitPrice)),
        })),
        subtotal,
        shipping: Math.max(0, Number(shippingCost)),
        total,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save order. Please try again.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !isSaving && onClose()}
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs z-50"
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.22, ease: FAST_EASE }}
            className="fixed inset-x-3 sm:inset-x-6 top-6 bottom-6 max-w-2xl mx-auto bg-white border border-[#E2E8F0] rounded-2xl shadow-2xl flex flex-col overflow-hidden z-50"
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#1D63ED] flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    {isEditing ? `Edit Order ${editingOrder?.id}` : 'Create New Order'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {isEditing
                      ? 'Update customer destination, line items, or payment details'
                      : 'Add a new EGP store order to your live fulfillment queue'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isSaving}
                onClick={onClose}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <form
              id="wasla-order-form"
              onSubmit={handleFormSubmit}
              className="flex-1 overflow-y-auto p-6 space-y-6"
            >
              {/* Customer & Shipping Section */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-400">
                    Customer & Shipping
                  </h3>
                  {!isEditing && returningCustomers.length > 0 && (
                    <select
                      aria-label="Quick-fill returning customer"
                      value={selectedExistingKey}
                      onChange={(e) => handleSelectExistingCustomer(e.target.value)}
                      className="px-2.5 py-1 text-xs font-medium bg-blue-50/70 border border-blue-200/80 text-[#1D63ED] rounded-lg focus:outline-none cursor-pointer"
                    >
                      <option value="">Autofill returning customer...</option>
                      {returningCustomers.map((c, idx) => (
                        <option key={`${c.name}-${idx}`} value={String(idx)}>
                          {c.name} ({c.city})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Customer Name *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Nourhan Adel"
                      className="w-full px-3.5 py-2 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Phone Number *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+20 10 8429 1042"
                      className="w-full px-3.5 py-2 text-sm font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Customer Email
                    </label>
                    <input
                      type="email"
                      maxLength={160}
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="customer@example.eg"
                      className="w-full px-3.5 py-2 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      City *
                    </label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED] cursor-pointer"
                    >
                      {EGYPT_CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Shipping Address *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={300}
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Villa 14, Road 9, Maadi, Cairo"
                    className="w-full px-3.5 py-2 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED]"
                  />
                </div>
              </div>

              {/* Ordered Products Section */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-400">
                    Ordered Products ({items.length})
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {availablePresets.slice(0, 3).map((preset, idx) => {
                      const out = preset.stock <= 0;
                      return (
                        <button
                          key={preset.sku}
                          type="button"
                          disabled={out}
                          onClick={() => handleAddPresetItem(idx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50/80 hover:bg-blue-50 text-[#1D63ED] text-[11px] font-semibold border border-blue-200/70 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          <Plus className="w-3 h-3" />
                          <span className="truncate max-w-[120px]">
                            {preset.title.split(' ').slice(0, 2).join(' ')} ({out ? '0' : preset.stock})
                          </span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={handleAddCustomItem}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold border border-[#E2E8F0] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3 h-3 text-[#1D63ED]" />
                      <span>Add Item</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                    >
                      <div className="sm:col-span-5 space-y-1.5">
                        <input
                          type="text"
                          required
                          value={item.title}
                          onChange={(e) =>
                            handleUpdateItem(idx, { title: e.target.value })
                          }
                          placeholder="Product name"
                          className="w-full px-2.5 py-1.5 text-xs font-medium bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D63ED]"
                        />
                        <input
                          type="text"
                          value={item.variant || ''}
                          onChange={(e) =>
                            handleUpdateItem(idx, { variant: e.target.value })
                          }
                          placeholder="Variant / Size (optional)"
                          className="w-full px-2.5 py-1 text-[11px] bg-white border border-[#E2E8F0] rounded-lg text-slate-600 focus:outline-none focus:border-[#1D63ED]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          type="number"
                          min={1}
                          max={999}
                          value={item.quantity}
                          onChange={(e) =>
                            handleUpdateItem(idx, {
                              quantity: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          aria-label="Quantity"
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D63ED] tabular-nums"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <div className="relative">
                          <span className="text-[11px] font-mono text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2">
                            EGP
                          </span>
                          <input
                            type="number"
                            min={0}
                            max={100000}
                            value={item.unitPrice}
                            onChange={(e) =>
                              handleUpdateItem(idx, {
                                unitPrice: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            aria-label="Unit price in EGP"
                            className="w-full pl-10 pr-2 py-1.5 text-xs font-mono bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D63ED] tabular-nums"
                          />
                        </div>
                      </div>
                      <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums">
                          {formatEGP(item.quantity * item.unitPrice)}
                        </span>
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            aria-label="Remove item"
                            className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Payment & Totals Section */}
              <div className="space-y-4 pt-4 border-t border-slate-100">
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-400">
                  Payment & Fulfillment
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Payment Method
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-medium bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl cursor-pointer"
                    >
                      {PAYMENT_METHODS.map((pm) => (
                        <option key={pm} value={pm}>
                          {pm}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Payment Status
                    </label>
                    <select
                      value={paymentStatus}
                      onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                      className="w-full px-3 py-2 text-xs font-medium bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl cursor-pointer"
                    >
                      <option value="Paid">Paid</option>
                      <option value="Pending">Pending</option>
                      <option value="Refunded">Refunded</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Shipping (EGP)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={shippingCost}
                      onChange={(e) =>
                        setShippingCost(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="w-full px-3 py-2 text-xs font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl tabular-nums"
                    />
                  </div>
                </div>

                {!isEditing && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Initial Order Status
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as OrderStatus)}
                      className="w-full sm:w-48 px-3 py-2 text-xs font-medium bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl cursor-pointer"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Confirmed">Confirmed</option>
                      <option value="Processing">Processing</option>
                      <option value="Shipped">Shipped</option>
                    </select>
                  </div>
                )}
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </form>

            {/* Footer Summary & Submit */}
            <div className="px-6 py-4 border-t border-[#E2E8F0] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-4 text-xs">
                <span className="text-slate-500">
                  Subtotal:{' '}
                  <span className="font-mono font-semibold text-slate-800 tabular-nums">
                    {formatEGP(subtotal)}
                  </span>
                </span>
                <span className="text-slate-500">
                  Total:{' '}
                  <span className="font-mono text-sm font-bold text-[#1D63ED] tabular-nums">
                    {formatEGP(total)}
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-2.5 justify-end">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <motion.button
                  type="submit"
                  form="wasla-order-form"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-[#1D63ED] hover:bg-[#1552CC] text-white text-xs font-semibold shadow-sm shadow-[#1D63ED]/25 inline-flex items-center gap-2 cursor-pointer disabled:opacity-70"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isEditing ? 'Save Changes' : 'Create Order'}</span>
                </motion.button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
