import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Sparkles,
  Loader2,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  ArrowRight,
} from 'lucide-react';
import { LiveProduct, OrderPrefillDraft } from '../types';
import { PRODUCT_IMAGES } from '../data/orders';
import { useLanguage } from '../i18n/LanguageContext';
import { FAST_EASE, formatEGP } from './ui/SharedUI';

interface AIOrderExtractorModalProps {
  isOpen: boolean;
  catalogProducts: LiveProduct[];
  defaultCity: string;
  onClose: () => void;
  onConfirmDraft: (draft: OrderPrefillDraft) => void;
}

interface ExtractedOrderFields {
  customerName: string;
  phoneNumber: string;
  productName: string;
  quantity: number;
  variant: string;
  deliveryAddress: string;
  city: string;
  missingFields: string[];
}

const SAMPLE_MESSAGES = [
  {
    label: 'WhatsApp (AR)',
    text: 'السلام عليكم، عايز أطلب 2 قطعة Matte Ceramic Pour-Over Set لون أسود مطفي. الاسم: سارة محمود، موبايل 01094821130، التوصيل القاهرة - مدينة نصر شارع عباس العقاد عمارة 22.',
  },
  {
    label: 'Instagram DM (EN)',
    text: 'Hi! Can I order 1 Studio Wireless ANC Earbuds (Midnight Black)? Name: Karim El-Masry, phone +20 10 9341 1208, Alexandria - Smouha, Victor Emmanuel St.',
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

export function AIOrderExtractorModal({
  isOpen,
  catalogProducts,
  defaultCity,
  onClose,
  onConfirmDraft,
}: AIOrderExtractorModalProps) {
  const { isRTL } = useLanguage();

  const [rawMessage, setRawMessage] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [apiError, setApiError] = useState('');
  const [hasExtracted, setHasExtracted] = useState(false);

  // Editable extracted review state
  const [customerName, setCustomerName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [productName, setProductName] = useState('');
  const [selectedSku, setSelectedSku] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [variant, setVariant] = useState('');
  const [city, setCity] = useState(defaultCity || 'Cairo');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [unitPrice, setUnitPrice] = useState(200);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [reviewError, setReviewError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setRawMessage('');
    setIsAnalyzing(false);
    setApiError('');
    setHasExtracted(false);
    setCustomerName('');
    setPhoneNumber('');
    setProductName('');
    setSelectedSku('');
    setQuantity(1);
    setVariant('');
    setCity(defaultCity || 'Cairo');
    setDeliveryAddress('');
    setUnitPrice(catalogProducts[0]?.unitPrice || 200);
    setMissingFields([]);
    setReviewError('');
  }, [isOpen, defaultCity, catalogProducts]);

  const matchedCatalogProduct = useMemo(
    () => catalogProducts.find((p) => p.sku === selectedSku) || null,
    [catalogProducts, selectedSku]
  );

  const findBestCatalogMatch = (name: string): LiveProduct | null => {
    const clean = name.trim().toLowerCase();
    if (!clean) return null;
    const exact = catalogProducts.find(
      (p) =>
        p.title.toLowerCase() === clean ||
        p.title.toLowerCase().includes(clean) ||
        clean.includes(p.title.toLowerCase())
    );
    if (exact) return exact;

    const words = clean.split(/\s+/).filter((w) => w.length > 2);
    let best: LiveProduct | null = null;
    let bestScore = 0;
    for (const p of catalogProducts) {
      const pLower = p.title.toLowerCase();
      const score = words.reduce((acc, w) => (pLower.includes(w) ? acc + 1 : acc), 0);
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return bestScore > 0 ? best : null;
  };

  const handleAnalyze = async () => {
    setApiError('');
    setReviewError('');
    if (!rawMessage.trim()) {
      setApiError(
        isRTL
          ? 'الرجاء لصق رسالة العميل أولاً قبل التحليل.'
          : 'Please paste a customer message first.'
      );
      return;
    }

    setIsAnalyzing(true);
    try {
      const res = await fetch('/api/extract-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: rawMessage,
          catalogTitles: catalogProducts.map((p) => p.title),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string' && data.error
            ? data.error
            : `Server returned status ${res.status}`
        );
      }

      const ext = (data?.extracted || {}) as Partial<ExtractedOrderFields>;
      const extName = typeof ext.customerName === 'string' ? ext.customerName.trim() : '';
      const extPhone = typeof ext.phoneNumber === 'string' ? ext.phoneNumber.trim() : '';
      const extProduct = typeof ext.productName === 'string' ? ext.productName.trim() : '';
      const extQty =
        typeof ext.quantity === 'number' && Number.isFinite(ext.quantity) && ext.quantity > 0
          ? Math.round(ext.quantity)
          : 1;
      const extVariant = typeof ext.variant === 'string' ? ext.variant.trim() : '';
      const extAddress =
        typeof ext.deliveryAddress === 'string' ? ext.deliveryAddress.trim() : '';
      const extCity = typeof ext.city === 'string' ? ext.city.trim() : '';

      const catalogMatch = findBestCatalogMatch(extProduct);

      setCustomerName(extName);
      setPhoneNumber(extPhone);
      setProductName(catalogMatch ? catalogMatch.title : extProduct);
      setSelectedSku(catalogMatch ? catalogMatch.sku : '');
      setUnitPrice(catalogMatch ? catalogMatch.unitPrice : 200);
      setQuantity(extQty);
      setVariant(extVariant);
      setDeliveryAddress(extAddress);
      if (extCity) {
        const matchedCity = EGYPT_CITIES.find(
          (c) => c.toLowerCase() === extCity.toLowerCase()
        );
        setCity(matchedCity || extCity);
      } else {
        setCity(defaultCity || 'Cairo');
      }

      const detectedMissing = new Set<string>(
        Array.isArray(ext.missingFields)
          ? ext.missingFields.filter((m): m is string => typeof m === 'string')
          : []
      );
      if (!extName) detectedMissing.add('Customer Name');
      if (!extPhone) detectedMissing.add('Phone Number');
      if (!extProduct) detectedMissing.add('Product Name');
      if (!extAddress) detectedMissing.add('Delivery Address');

      setMissingFields(Array.from(detectedMissing));
      setHasExtracted(true);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : 'Unable to reach AI order extraction endpoint.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCatalogPick = (sku: string) => {
    setSelectedSku(sku);
    const picked = catalogProducts.find((p) => p.sku === sku);
    if (picked) {
      setProductName(picked.title);
      setUnitPrice(picked.unitPrice);
    }
  };

  const handleConfirmAndReview = (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError('');

    if (!customerName.trim()) {
      setReviewError(
        isRTL ? 'الرجاء التأكد من إدخال اسم العميل.' : 'Please verify and enter the customer name.'
      );
      return;
    }
    if (!phoneNumber.trim()) {
      setReviewError(
        isRTL ? 'الرجاء إدخال رقم موبايل العميل.' : 'Please verify and enter the phone number.'
      );
      return;
    }
    if (!productName.trim()) {
      setReviewError(
        isRTL ? 'الرجاء إدخال اسم المنتج.' : 'Please verify and enter the product name.'
      );
      return;
    }
    if (matchedCatalogProduct && matchedCatalogProduct.stock <= 0) {
      setReviewError(
        isRTL
          ? `المنتج "${matchedCatalogProduct.title}" غير متوفر حالياً في المخزون (0 متاح).`
          : `"${matchedCatalogProduct.title}" is currently out of stock (0 available).`
      );
      return;
    }
    if (matchedCatalogProduct && quantity > matchedCatalogProduct.stock) {
      setReviewError(
        isRTL
          ? `الكمية المطلوبة (${quantity}) تتجاوز المخزون المتاح (${matchedCatalogProduct.stock}).`
          : `Requested quantity (${quantity}) exceeds available stock (${matchedCatalogProduct.stock}).`
      );
      return;
    }

    onConfirmDraft({
      customerName: customerName.trim(),
      customerPhone: phoneNumber.trim(),
      city: city.trim() || defaultCity || 'Cairo',
      shippingAddress: deliveryAddress.trim(),
      item: {
        id: `item-${Date.now()}`,
        title: productName.trim(),
        sku: matchedCatalogProduct?.sku || 'WSL-CUSTOM',
        variant: variant.trim() || undefined,
        quantity: Math.max(1, Math.round(quantity)),
        unitPrice: Math.max(0, Number(unitPrice) || 0),
        image: matchedCatalogProduct?.image || PRODUCT_IMAGES.carafe,
      },
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !isAnalyzing && onClose()}
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs z-50"
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.22, ease: FAST_EASE }}
            className="fixed inset-x-3 sm:inset-x-6 top-6 bottom-6 max-w-2xl mx-auto bg-white border border-[#E2E8F0] rounded-2xl shadow-2xl flex flex-col overflow-hidden z-50"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#1D63ED] flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    {isRTL
                      ? 'استخراج تفاصيل الطلب بالذكاء الاصطناعي'
                      : 'AI Smart Order Extraction'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {isRTL
                      ? 'الصق رسالة العميل من واتساب أو إنستغرام لمراجعة البيانات قبل إنشاء الطلب.'
                      : 'Paste a WhatsApp, Instagram, or Facebook customer message and verify before creating.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isAnalyzing}
                onClick={onClose}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Message Paste Input */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    {isRTL ? 'رسالة العميل' : 'Customer Message (Arabic or English)'}
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SAMPLE_MESSAGES.map((sample) => (
                      <button
                        key={sample.label}
                        type="button"
                        onClick={() => {
                          setRawMessage(sample.text);
                          setApiError('');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F8FAFC] hover:bg-blue-50/70 border border-[#E2E8F0] text-[11px] font-medium text-slate-600 hover:text-[#1D63ED] cursor-pointer"
                      >
                        <ClipboardPaste className="w-3 h-3" />
                        <span>{sample.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  rows={4}
                  value={rawMessage}
                  onChange={(e) => setRawMessage(e.target.value)}
                  placeholder={
                    isRTL
                      ? 'الصق رسالة العميل هنا (الاسم، رقم الموبايل، المنتج، الكمية، العنوان)...'
                      : 'Paste customer message here (e.g. name, phone, product, quantity, address)...'
                  }
                  className="w-full p-3.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D63ED]/20 focus:border-[#1D63ED]"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setHasExtracted(true)}
                    className="text-xs font-medium text-slate-500 hover:text-[#1D63ED] cursor-pointer"
                  >
                    {isRTL ? 'أو تعبئة الحقول يدوياً' : 'Or fill review fields manually'}
                  </button>

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    disabled={isAnalyzing}
                    onClick={handleAnalyze}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1D63ED] hover:bg-[#1552CC] text-white text-xs font-semibold shadow-sm shadow-[#1D63ED]/25 cursor-pointer disabled:opacity-70"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{isRTL ? 'جاري التحليل...' : 'Extracting details...'}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{isRTL ? 'تحليل الرسالة' : 'Extract Order Details'}</span>
                      </>
                    )}
                  </motion.button>
                </div>

                {apiError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{apiError}</span>
                  </div>
                )}
              </div>

              {/* Editable Review Form */}
              {hasExtracted && (
                <form
                  id="ai-review-form"
                  onSubmit={handleConfirmAndReview}
                  className="pt-5 border-t border-slate-100 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#1D63ED]" />
                      <h3 className="font-display text-sm font-bold text-slate-900">
                        {isRTL
                          ? 'مراجعة وتأكيد البيانات المستخرجة'
                          : 'Review & Confirm Extracted Fields'}
                      </h3>
                    </div>
                    <span className="text-[11px] font-medium text-slate-400">
                      {isRTL ? 'لن يتم إنشاء الطلب إلا بعد تأكيدك' : 'Requires explicit confirmation'}
                    </span>
                  </div>

                  {missingFields.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">
                          {isRTL
                            ? 'حقول غير مكتملة — يرجى المراجعة قبل التأكيد:'
                            : 'Missing or unverified fields detected — please verify:'}
                        </p>
                        <p className="text-amber-700 mt-0.5">
                          {missingFields.join(' · ')}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {isRTL ? 'اسم العميل *' : 'Customer Name *'}
                      </label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder={isRTL ? 'مفقود — أدخل الاسم' : 'Missing — enter name'}
                        className={`w-full px-3 py-2 text-sm rounded-xl border focus:outline-none focus:border-[#1D63ED] ${
                          !customerName.trim()
                            ? 'bg-amber-50/50 border-amber-300'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] focus:bg-white'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {isRTL ? 'رقم الموبايل *' : 'Phone Number *'}
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="+20 1X XXXX XXXX"
                        className={`w-full px-3 py-2 text-sm font-mono rounded-xl border focus:outline-none focus:border-[#1D63ED] ${
                          !phoneNumber.trim()
                            ? 'bg-amber-50/50 border-amber-300'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] focus:bg-white'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {isRTL ? 'مطابقة من المخزون' : 'Match Catalog SKU'}
                      </label>
                      <select
                        value={selectedSku}
                        onChange={(e) => handleCatalogPick(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-medium bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:border-[#1D63ED]"
                      >
                        <option value="">
                          {isRTL ? '-- منتج مخصص / غير مربوط --' : '-- Custom / Unlinked Item --'}
                        </option>
                        {catalogProducts.map((p) => (
                          <option key={p.id} value={p.sku} disabled={p.stock <= 0}>
                            {p.title} · {formatEGP(p.unitPrice)} ({p.stock <= 0 ? 'Out of stock' : `${p.stock} left`})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {isRTL ? 'اسم المنتج *' : 'Product Name *'}
                      </label>
                      <input
                        type="text"
                        value={productName}
                        onChange={(e) => setProductName(e.target.value)}
                        className={`w-full px-3 py-2 text-sm rounded-xl border focus:outline-none focus:border-[#1D63ED] ${
                          !productName.trim()
                            ? 'bg-amber-50/50 border-amber-300'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] focus:bg-white'
                        }`}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {isRTL ? 'الكمية' : 'Quantity'}
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={quantity}
                          onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                          className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:border-[#1D63ED]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {isRTL ? 'السعر (ج.م)' : 'Unit Price (EGP)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={unitPrice}
                          onChange={(e) => setUnitPrice(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:border-[#1D63ED]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {isRTL ? 'المقاس / اللون / الخيار' : 'Size / Variant'}
                      </label>
                      <input
                        type="text"
                        value={variant}
                        onChange={(e) => setVariant(e.target.value)}
                        placeholder={isRTL ? 'مثال: أسود مطفي / مقاس M' : 'e.g. Matte Black / Size M'}
                        className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:border-[#1D63ED]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {isRTL ? 'المدينة' : 'City'}
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:bg-white focus:outline-none focus:border-[#1D63ED]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {isRTL ? 'عنوان التوصيل' : 'Delivery Address'}
                      </label>
                      <input
                        type="text"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder={isRTL ? 'الحي، الشارع، رقم المبنى' : 'District, street, building'}
                        className={`w-full px-3 py-2 text-sm rounded-xl border focus:outline-none focus:border-[#1D63ED] ${
                          !deliveryAddress.trim()
                            ? 'bg-amber-50/50 border-amber-300'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] focus:bg-white'
                        }`}
                      />
                    </div>
                  </div>

                  {reviewError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{reviewError}</span>
                    </div>
                  )}
                </form>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                {isRTL ? 'إلغاء' : 'Cancel'}
              </button>

              {hasExtracted && (
                <motion.button
                  type="submit"
                  form="ai-review-form"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#1D63ED] hover:bg-[#1552CC] text-white text-xs font-semibold shadow-sm shadow-[#1D63ED]/25 cursor-pointer"
                >
                  <span>
                    {isRTL ? 'تأكيد والمتابعة لإنشاء الطلب' : 'Confirm & Proceed to Order'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </motion.button>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
