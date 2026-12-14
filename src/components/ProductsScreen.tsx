import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  Plus,
  Pencil,
  AlertTriangle,
  Package,
  X,
  ShoppingBag,
} from 'lucide-react';
import { LiveProduct, Order, OrderPrefillDraft } from '../types';
import { PRODUCT_IMAGES } from '../data/orders';
import { useLanguage } from '../i18n/LanguageContext';
import { FAST_EASE, formatEGP } from './ui/SharedUI';

interface ProductsScreenProps {
  products: LiveProduct[];
  orders: Order[];
  lowStockThreshold: number;
  onAddProduct: (product: LiveProduct) => void;
  onUpdateProduct: (product: LiveProduct) => void;
  onCreateOrderForProduct: (draft: OrderPrefillDraft) => void;
}

const THUMBNAILS = [
  { label: 'Ceramic Carafe', src: PRODUCT_IMAGES.carafe },
  { label: 'ANC Earbuds', src: PRODUCT_IMAGES.earbuds },
  { label: 'Leather Sleeve', src: PRODUCT_IMAGES.sleeve },
  { label: 'Reed Diffuser', src: PRODUCT_IMAGES.diffuser },
  { label: 'Specialty Coffee', src: PRODUCT_IMAGES.coffee },
];

export function ProductsScreen({
  products,
  orders,
  lowStockThreshold,
  onAddProduct,
  onUpdateProduct,
  onCreateOrderForProduct,
}: ProductsScreenProps) {
  const { t, isRTL } = useLanguage();
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<LiveProduct | null>(null);

  const [title, setTitle] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('Lifestyle');
  const [unitPrice, setUnitPrice] = useState('200');
  const [stock, setStock] = useState('15');
  const [image, setImage] = useState(THUMBNAILS[0].src);
  const [formError, setFormError] = useState('');

  const enrichedProducts = useMemo(() => {
    return products.map((prod) => {
      let unitsSold = 0;
      let orderRevenue = 0;
      for (const order of orders) {
        if (order.status === 'Cancelled') continue;
        for (const item of order.items) {
          if (item.sku.toLowerCase() === prod.sku.toLowerCase()) {
            unitsSold += item.quantity;
            orderRevenue += item.quantity * item.unitPrice;
          }
        }
      }
      return {
        ...prod,
        unitsSold,
        orderRevenue,
      };
    });
  }, [products, orders]);

  const lowStockProducts = useMemo(
    () =>
      enrichedProducts.filter(
        (p) => p.stock > 0 && p.stock <= lowStockThreshold
      ),
    [enrichedProducts, lowStockThreshold]
  );

  const outOfStockProducts = useMemo(
    () => enrichedProducts.filter((p) => p.stock === 0),
    [enrichedProducts]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedProducts.filter((p) => {
      if (stockFilter === 'low' && !(p.stock > 0 && p.stock <= lowStockThreshold)) {
        return false;
      }
      if (stockFilter === 'out' && p.stock !== 0) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
      );
    });
  }, [enrichedProducts, search, stockFilter, lowStockThreshold]);

  const openAddModal = () => {
    setEditingProduct(null);
    setTitle('');
    setSku('');
    setCategory('Lifestyle');
    setUnitPrice('200');
    setStock('15');
    setImage(THUMBNAILS[0].src);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (prod: LiveProduct) => {
    setEditingProduct(prod);
    setTitle(prod.title);
    setSku(prod.sku);
    setCategory(prod.category || 'Lifestyle');
    setUnitPrice(String(prod.unitPrice));
    setStock(String(prod.stock));
    setImage(prod.image);
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const priceNum = Number(unitPrice);
    const stockNum = Number(stock);

    if (title.trim().length < 2) {
      setFormError(isRTL ? 'الرجاء إدخال اسم المنتج.' : 'Product name is required.');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setFormError(isRTL ? 'أدخل سعراً صحيحاً بالجنيه.' : 'Enter a valid EGP price.');
      return;
    }
    if (!Number.isFinite(stockNum) || stockNum < 0) {
      setFormError(isRTL ? 'أدخل كمية مخزون صحيحة.' : 'Enter a valid stock quantity.');
      return;
    }

    if (editingProduct) {
      onUpdateProduct({
        ...editingProduct,
        title: title.trim(),
        sku: sku.trim().toUpperCase() || editingProduct.sku,
        category: category.trim() || 'Lifestyle',
        unitPrice: Math.round(priceNum),
        stock: Math.round(stockNum),
        maxStock: Math.max(editingProduct.maxStock, Math.round(stockNum)),
        image,
      });
    } else {
      onAddProduct({
        id: `prod-${Date.now()}`,
        title: title.trim(),
        sku:
          sku.trim().toUpperCase() ||
          `WSL-${Math.floor(100 + Math.random() * 899)}`,
        category: category.trim() || 'Lifestyle',
        image,
        stock: Math.round(stockNum),
        maxStock: Math.max(20, Math.round(stockNum)),
        unitPrice: Math.round(priceNum),
        ctr: 22.5,
        clicks: 0,
        baseOrders: 0,
        basePaid: 0,
        lastOrderLabel: 'New',
        lastPaidLabel: '—',
      });
    }
    setModalOpen(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.28, ease: FAST_EASE }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {t('products.title')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">{t('products.subtitle')}</p>
        </div>

        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1D63ED] hover:bg-[#1552CC] text-white text-sm font-semibold shadow-sm shadow-[#1D63ED]/25 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{t('products.addProduct')}</span>
        </motion.button>
      </div>

      {/* Low Stock & Out-of-Stock Alert Banner */}
      {(lowStockProducts.length > 0 || outOfStockProducts.length > 0) && (
        <div className="rounded-2xl bg-amber-50/90 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-amber-900">
              <p className="font-semibold">
                {isRTL
                  ? `تنبيه المخزون: ${lowStockProducts.length} منتج منخفض المخزون و ${outOfStockProducts.length} نافد`
                  : `Inventory Alert: ${lowStockProducts.length} low-stock and ${outOfStockProducts.length} out-of-stock SKU(s)`}
              </p>
              <p className="text-xs text-amber-700 mt-0.5">
                {isRTL
                  ? 'يتم خصم الكمية تلقائياً عند تأكيد الطلب ومنع بيع المنتجات النافدة.'
                  : 'Stock automatically decreases when orders are confirmed. Out-of-stock SKUs are blocked from new orders.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStockFilter('low')}
            className="px-3.5 py-2 rounded-xl bg-white border border-amber-200 text-xs font-semibold text-amber-800 hover:bg-amber-100/60 cursor-pointer shrink-0 whitespace-nowrap"
          >
            {isRTL ? 'عرض منخفض المخزون' : 'View Low Stock'}
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isRTL ? 'ابحث باسم المنتج أو رمز SKU...' : 'Search by product name or SKU...'
              }
              className="w-full pl-10 pr-4 py-2 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED]"
            />
          </div>

          <div className="inline-flex items-center p-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl self-start sm:self-auto">
            {[
              { id: 'all', label: isRTL ? 'الكل' : 'All', count: enrichedProducts.length },
              { id: 'low', label: isRTL ? 'منخفض' : 'Low Stock', count: lowStockProducts.length },
              { id: 'out', label: isRTL ? 'نافد' : 'Out of Stock', count: outOfStockProducts.length },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStockFilter(tab.id as 'all' | 'low' | 'out')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  stockFilter === tab.id
                    ? 'bg-[#1D63ED] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
        </div>

        {/* Inventory Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]/80 text-xs font-medium text-slate-500">
                <th className="py-3.5 px-5">{isRTL ? 'المنتج' : 'Product'}</th>
                <th className="py-3.5 px-4">{isRTL ? 'الرمز' : 'SKU'}</th>
                <th className="py-3.5 px-4 text-right">{isRTL ? 'السعر' : 'Price'}</th>
                <th className="py-3.5 px-4 text-right">{isRTL ? 'الكمية المتوفرة' : 'Available Stock'}</th>
                <th className="py-3.5 px-4 text-right hidden md:table-cell">{isRTL ? 'المبيعات' : 'Units Sold'}</th>
                <th className="py-3.5 px-4">{isRTL ? 'الحالة' : 'Status'}</th>
                <th className="py-3.5 px-5 text-right">{isRTL ? 'إجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-6 text-center text-slate-500">
                    <Package className="w-8 h-8 text-slate-300 mx-auto mb-2.5" />
                    <p className="font-semibold text-slate-800">
                      {enrichedProducts.length === 0
                        ? isRTL
                          ? 'لا توجد منتجات في متجرك حتى الآن'
                          : 'No products in your store yet'
                        : isRTL
                        ? 'لا توجد منتجات مطابقة.'
                        : 'No matching products.'}
                    </p>
                    {enrichedProducts.length === 0 && (
                      <div className="mt-4">
                        <button
                          type="button"
                          onClick={openAddModal}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D63ED] hover:bg-[#1552CC] text-white text-xs font-semibold shadow-sm shadow-[#1D63ED]/20 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{t('products.addProduct')}</span>
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ) : (
                filteredProducts.map((prod) => {
                  const isOut = prod.stock <= 0;
                  const isLow = prod.stock > 0 && prod.stock <= lowStockThreshold;
                  return (
                    <tr key={prod.id} className="hover:bg-blue-50/30 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <img
                            src={prod.image}
                            alt={prod.title}
                            referrerPolicy="no-referrer"
                            className="w-11 h-11 rounded-xl object-cover border border-[#E2E8F0] bg-slate-100 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate max-w-[220px]">
                              {prod.title}
                            </p>
                            <p className="text-xs text-slate-400">
                              {prod.category || 'Catalog SKU'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                        {prod.sku}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatEGP(prod.unitPrice)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={prod.stock <= 0}
                            onClick={() =>
                              onUpdateProduct({
                                ...prod,
                                stock: Math.max(0, prod.stock - 1),
                              })
                            }
                            className="w-6 h-6 rounded-md border border-[#E2E8F0] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 disabled:opacity-40 cursor-pointer"
                          >
                            -
                          </button>
                          <span className="font-mono text-xs font-bold text-slate-900 w-7 text-center tabular-nums">
                            {prod.stock}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateProduct({
                                ...prod,
                                stock: prod.stock + 5,
                                maxStock: Math.max(prod.maxStock, prod.stock + 5),
                              })
                            }
                            title="Restock +5"
                            className="px-1.5 h-6 rounded-md border border-[#E2E8F0] bg-white hover:bg-slate-50 text-[11px] font-semibold text-[#1D63ED] cursor-pointer"
                          >
                            +5
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right hidden md:table-cell font-mono text-xs text-slate-600 tabular-nums">
                        {prod.unitsSold} ({formatEGP(prod.orderRevenue)})
                      </td>
                      <td className="py-3.5 px-4">
                        {isOut ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200/80 text-xs font-medium whitespace-nowrap">
                            {isRTL ? 'نافد المخزون' : 'Out of Stock'}
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200/80 text-xs font-medium whitespace-nowrap">
                            {isRTL ? 'مخزون منخفض' : 'Low Stock'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-xs font-medium whitespace-nowrap">
                            {isRTL ? 'متوفر' : 'In Stock'}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(prod)}
                            className="p-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:border-[#1D63ED]/40 hover:text-[#1D63ED] text-slate-500 cursor-pointer"
                            aria-label={`Edit ${prod.title}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isOut}
                            onClick={() =>
                              onCreateOrderForProduct({
                                item: {
                                  id: `item-${Date.now()}`,
                                  title: prod.title,
                                  sku: prod.sku,
                                  quantity: 1,
                                  unitPrice: prod.unitPrice,
                                  image: prod.image,
                                },
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1D63ED] hover:bg-[#1552CC] text-white text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>{isOut ? (isRTL ? 'غير متاح' : 'Unavailable') : (isRTL ? 'طلب' : 'Order')}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      <AnimatePresence>
        {modalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs z-50"
            />
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.2, ease: FAST_EASE }}
              className="fixed inset-x-4 top-1/2 -translate-y-1/2 max-w-lg mx-auto bg-white border border-[#E2E8F0] rounded-2xl shadow-2xl overflow-hidden z-50"
            >
              <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-slate-900">
                  {editingProduct
                    ? isRTL
                      ? 'تعديل المنتج'
                      : 'Edit Product'
                    : isRTL
                    ? 'إضافة منتج جديد'
                    : 'Add Product'}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isRTL ? 'اسم المنتج *' : 'Product Title *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:border-[#1D63ED]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      SKU
                    </label>
                    <input
                      type="text"
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      placeholder="WSL-NEW-101"
                      className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:border-[#1D63ED]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isRTL ? 'السعر (ج.م) *' : 'Price (EGP) *'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={unitPrice}
                      onChange={(e) => setUnitPrice(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:border-[#1D63ED]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isRTL ? 'المخزون *' : 'Stock Qty *'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:border-[#1D63ED]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {isRTL ? 'صورة المنتج' : 'Product Image'}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {THUMBNAILS.map((t) => (
                      <button
                        key={t.label}
                        type="button"
                        onClick={() => setImage(t.src)}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                          image === t.src
                            ? 'border-[#1D63ED] bg-blue-50 text-[#1D63ED] font-semibold'
                            : 'border-[#E2E8F0] bg-white text-slate-600'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {formError && <p className="text-xs text-rose-600">{formError}</p>}

                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    {isRTL ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#1D63ED] hover:bg-[#1552CC] text-white text-xs font-semibold cursor-pointer"
                  >
                    {isRTL ? 'حفظ المنتج' : 'Save Product'}
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
