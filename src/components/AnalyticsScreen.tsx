import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Banknote, ShoppingBag, XCircle, TrendingUp } from 'lucide-react';
import { Order } from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import { AnimatedCounter, FAST_EASE, formatEGP } from './ui/SharedUI';

interface AnalyticsScreenProps {
  orders: Order[];
}

type DateRangeKey = '7D' | '30D' | '90D' | 'All';

export function AnalyticsScreen({ orders }: AnalyticsScreenProps) {
  const { t, isRTL } = useLanguage();
  const [range, setRange] = useState<DateRangeKey>('All');

  const filteredOrders = useMemo(() => {
    if (range === 'All') return orders;
    const maxIso = orders.reduce(
      (max, o) => (o.isoDate > max ? o.isoDate : max),
      new Date().toISOString().slice(0, 10)
    );
    const refMs = new Date(`${maxIso}T00:00:00Z`).getTime();
    const maxDays = range === '7D' ? 7 : range === '30D' ? 30 : 90;
    return orders.filter((o) => {
      const oMs = new Date(`${o.isoDate}T00:00:00Z`).getTime();
      const diff = Math.round((refMs - oMs) / (1000 * 60 * 60 * 24));
      return diff <= maxDays;
    });
  }, [orders, range]);

  const metrics = useMemo(() => {
    const activeOrders = filteredOrders.filter((o) => o.status !== 'Cancelled');
    const cancelledOrders = filteredOrders.filter((o) => o.status === 'Cancelled');
    const totalRevenue = activeOrders.reduce((s, o) => s + o.total, 0);
    const avgOrderValue =
      activeOrders.length > 0 ? Math.round(totalRevenue / activeOrders.length) : 0;

    // Best-selling products calculated directly from order items
    const prodMap = new Map<
      string,
      { title: string; sku: string; units: number; revenue: number; image: string }
    >();
    for (const o of activeOrders) {
      for (const item of o.items) {
        const key = item.sku || item.title;
        const prev = prodMap.get(key);
        if (prev) {
          prev.units += item.quantity;
          prev.revenue += item.quantity * item.unitPrice;
        } else {
          prodMap.set(key, {
            title: item.title,
            sku: item.sku,
            units: item.quantity,
            revenue: item.quantity * item.unitPrice,
            image: item.image,
          });
        }
      }
    }
    const bestSellers = Array.from(prodMap.values()).sort(
      (a, b) => b.revenue - a.revenue
    );

    // City breakdown
    const cityMap = new Map<string, { city: string; count: number; revenue: number }>();
    for (const o of activeOrders) {
      const prev = cityMap.get(o.city);
      if (prev) {
        prev.count += 1;
        prev.revenue += o.total;
      } else {
        cityMap.set(o.city, { city: o.city, count: 1, revenue: o.total });
      }
    }
    const cities = Array.from(cityMap.values()).sort(
      (a, b) => b.revenue - a.revenue
    );

    // Daily trend ascending
    const dateMap = new Map<string, { label: string; value: number }>();
    const asc = [...activeOrders].sort((a, b) => a.isoDate.localeCompare(b.isoDate));
    for (const o of asc) {
      const short = o.date.replace(/,\s*\d{4}$/, '');
      const existing = dateMap.get(o.isoDate);
      if (existing) existing.value += o.total;
      else dateMap.set(o.isoDate, { label: short, value: o.total });
    }
    let trend = Array.from(dateMap.values());
    if (trend.length === 0) {
      trend = [
        { label: 'Start', value: 0 },
        { label: 'End', value: 0 },
      ];
    } else if (trend.length === 1) {
      trend = [{ label: 'Prior', value: 0 }, trend[0]];
    }

    return {
      totalRevenue,
      totalOrdersCount: filteredOrders.length,
      cancelledCount: cancelledOrders.length,
      avgOrderValue,
      bestSellers,
      cities,
      trend,
    };
  }, [filteredOrders]);

  const chartW = 640;
  const chartH = 200;
  const padX = 28;
  const padTop = 18;
  const padBottom = 30;

  const { coords, linePath, areaPath } = useMemo(() => {
    const pts = metrics.trend;
    const maxVal = Math.max(100, ...pts.map((p) => p.value)) * 1.15;
    const usableW = chartW - padX * 2;
    const usableH = chartH - padTop - padBottom;
    const mapped = pts.map((p, i) => ({
      x: padX + (i / Math.max(1, pts.length - 1)) * usableW,
      y: padTop + usableH - (p.value / maxVal) * usableH,
      label: p.label,
      value: p.value,
    }));
    let d = `M ${mapped[0].x} ${mapped[0].y}`;
    for (let i = 0; i < mapped.length - 1; i++) {
      const p0 = mapped[i];
      const p1 = mapped[i + 1];
      const cx1 = p0.x + (p1.x - p0.x) * 0.45;
      const cx2 = p1.x - (p1.x - p0.x) * 0.45;
      d += ` C ${cx1} ${p0.y}, ${cx2} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    const bottomY = chartH - padBottom;
    return {
      coords: mapped,
      linePath: d,
      areaPath: `${d} L ${mapped[mapped.length - 1].x} ${bottomY} L ${mapped[0].x} ${bottomY} Z`,
    };
  }, [metrics.trend]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.28, ease: FAST_EASE }}
      className="space-y-6"
    >
      {/* Header + Date Range Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {t('analytics.title')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">{t('analytics.subtitle')}</p>
        </div>

        <div className="inline-flex items-center p-1 bg-white border border-[#E2E8F0] rounded-xl self-start sm:self-auto">
          {(['7D', '30D', '90D', 'All'] as DateRangeKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                range === key
                  ? 'bg-[#1D63ED] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {key}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#1D63ED] text-white rounded-2xl p-5 shadow-md shadow-[#1D63ED]/20">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-blue-100">
              {isRTL ? 'إجمالي الإيرادات' : 'Total Revenue'}
            </span>
            <Banknote className="w-4 h-4 text-blue-100" />
          </div>
          <p className="font-display text-2xl sm:text-3xl font-bold mt-3 tabular-nums">
            <AnimatedCounter value={metrics.totalRevenue} prefix="EGP " />
          </p>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              {isRTL ? 'عدد الطلبات' : 'Orders in Range'}
            </span>
            <ShoppingBag className="w-4 h-4 text-[#1D63ED]" />
          </div>
          <p className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-3 tabular-nums">
            <AnimatedCounter value={metrics.totalOrdersCount} />
          </p>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              {isRTL ? 'متوسط قيمة الطلب' : 'Avg. Order Value'}
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-3 tabular-nums">
            <AnimatedCounter value={metrics.avgOrderValue} prefix="EGP " />
          </p>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              {isRTL ? 'الطلبات الملغاة' : 'Cancelled Orders'}
            </span>
            <XCircle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-3 tabular-nums">
            <AnimatedCounter value={metrics.cancelledCount} />
          </p>
        </div>
      </div>

      {/* Sales Trend Chart */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-base font-semibold text-slate-900">
          {isRTL ? 'اتجاه المبيعات عبر الزمن' : 'Sales Trends Over Time'}
        </h2>
        <div className="mt-5">
          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-52 overflow-visible">
            <defs>
              <linearGradient id="analyticsAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1D63ED" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#1D63ED" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            <path d={areaPath} fill="url(#analyticsAreaGrad)" />
            <path
              d={linePath}
              fill="none"
              stroke="#1D63ED"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {coords.map((pt, i) => (
              <g key={`${pt.label}-${i}`}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="4"
                  fill="#FFFFFF"
                  stroke="#1D63ED"
                  strokeWidth="2.2"
                />
                {(coords.length <= 8 || i % 2 === 0) && (
                  <text
                    x={pt.x}
                    y={chartH - 6}
                    textAnchor="middle"
                    className="text-[10px] fill-slate-400 font-mono"
                  >
                    {pt.label}
                  </text>
                )}
              </g>
            ))}
          </svg>
        </div>
      </div>

      {/* Best-Selling Products & Cities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0]">
            <h2 className="font-display text-base font-semibold text-slate-900">
              {isRTL ? 'المنتجات الأكثر مبيعاً' : 'Best-Selling Products'}
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {metrics.bestSellers.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500">
                {isRTL ? 'لا توجد مبيعات منتجات مسجلة بعد.' : 'No product sales recorded yet.'}
              </div>
            ) : (
              metrics.bestSellers.map((prod) => (
                <div
                  key={prod.sku}
                  className="px-5 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={prod.image}
                      alt={prod.title}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-lg object-cover border border-[#E2E8F0] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {prod.title}
                      </p>
                      <p className="text-xs font-mono text-slate-400">{prod.sku}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                      {formatEGP(prod.revenue)}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {prod.units} {isRTL ? 'وحدة' : 'units'}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            {isRTL ? 'المبيعات حسب المدينة' : 'Sales by City'}
          </h2>
          <div className="space-y-3">
            {metrics.cities.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                {isRTL ? 'لا توجد بيانات مبيعات حسب المدن بعد.' : 'No city sales data recorded yet.'}
              </div>
            ) : (
              metrics.cities.map((c) => {
                const pct =
                  metrics.totalRevenue > 0
                    ? Math.round((c.revenue / metrics.totalRevenue) * 100)
                    : 0;
                return (
                  <div key={c.city} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">
                        {c.city} ({c.count})
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {formatEGP(c.revenue)} · {pct}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#1D63ED]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
