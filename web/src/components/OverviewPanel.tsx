'use client';

import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  FileSpreadsheet,
  PackageCheck,
  Plus,
  Search,
  ShoppingCart,
  Store,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import {
  Order,
  OrderSummary,
  OverviewSearchResult,
  Purchase,
  User,
} from '@/lib/types';

export function OverviewPanel({
  user,
  orders,
  purchases = [],
  onNavigate,
  onQuickPurchase,
  onQuickPhotoSlip,
  onQuickOrder,
  onOpenOrder,
  onOpenPurchase,
  onOpenProduct,
}: {
  user: User;
  orders: Order[];
  purchases?: Purchase[];
  onNavigate: (tab: 'purchases' | 'orders' | 'catalog' | 'import' | 'backup') => void;
  onQuickPurchase?: () => void;
  onQuickPhotoSlip?: () => void;
  onQuickOrder?: () => void;
  onOpenOrder: (orderId: string) => void;
  onOpenPurchase?: (purchaseId: string) => void;
  onOpenProduct: (productId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<OverviewSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [summary, setSummary] = useState<OrderSummary | null>(null);

  useEffect(() => {
    apiFetch<OrderSummary>('/orders/summary')
      .then(setSummary)
      .catch(() => undefined);
  }, [orders.length]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const data = await apiFetch<OverviewSearchResult[]>(
          `/products/overview-search?q=${encodeURIComponent(trimmed)}`,
        );
        setResults(data);
      } finally {
        setSearching(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query]);

  const openOrders = orders.filter(
    (o) => o.status === 'ORDERED' || o.status === 'PARTIALLY_RECEIVED',
  );
  const todayIso = new Date().toISOString().slice(0, 10);
  const overdueOrders = openOrders.filter(
    (o) => o.expectedDate && o.expectedDate.slice(0, 10) < todayIso,
  );
  const untaggedSlips = purchases.filter(
    (p) => p.entryMode === 'IMAGE_NOTE' && !p.productId,
  );

  const firstName = user.fullName?.trim().split(/\s+/)[0] || 'Team';
  const formattedToday = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const statusPill = (status: Order['status']) => {
    const map: Record<Order['status'], { dot: string; chip: string; label: string }> = {
      ORDERED: {
        dot: 'bg-sky-500',
        chip: 'bg-sky-50 text-sky-700',
        label: 'Ordered',
      },
      PARTIALLY_RECEIVED: {
        dot: 'bg-purple-500',
        chip: 'bg-purple-50 text-purple-700',
        label: 'Partial',
      },
      RECEIVED: {
        dot: 'bg-emerald-500',
        chip: 'bg-emerald-50 text-emerald-700',
        label: 'Received',
      },
      CANCELLED: {
        dot: 'bg-slate-400',
        chip: 'bg-slate-100 text-slate-600',
        label: 'Cancelled',
      },
    };
    const cfg = map[status];
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${cfg.chip}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
        {cfg.label}
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {/* Greeting Header Strip (No spend/revenue/payable stats per Puneet's rule) */}
      <div className="vt-card flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Good counter day, {firstName}
          </h2>
          <p className="text-xs text-slate-500">{formattedToday}</p>
        </div>
        {(user.isAdmin || user.canCreatePurchase) && (
          <button
            type="button"
            onClick={() =>
              onQuickPurchase ? onQuickPurchase() : onNavigate('purchases')
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            <span>Quick Add Purchase</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Quick Latest Price Check (Strictly shows ONLY latest price) */}
      <div className="vt-card p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Quick Latest Price Check
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Search any product name (or type # for all) to view its latest recorded price only.
            </p>
          </div>
        </div>

        <div className="relative mt-4">
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search product (e.g., Cement, Badam, Ajwain)..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pl-10 pr-4 text-sm transition focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>

        {searching && (
          <p className="mt-3 text-xs font-medium text-slate-500">Searching...</p>
        )}

        {!searching && query.trim() && results.length === 0 && (
          <p className="mt-3 text-xs text-slate-500">No matching products found.</p>
        )}

        {results.length > 0 && (
          <div className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
            {results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenProduct(item.id)}
                className="flex w-full items-center justify-between bg-white px-4 py-3 text-left transition hover:bg-blue-50/40"
              >
                <span className="font-semibold text-slate-900">{item.name}</span>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-700">
                  {item.latestPrice !== null
                    ? `₹${item.latestPrice.toFixed(2)} / ${item.unit}`
                    : 'No purchase recorded'}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Horizontal Quick Actions Pill Row */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Quick Actions
        </div>
        <div className="flex flex-wrap gap-2.5">
          {(user.isAdmin || user.canCreatePurchase) && (
            <>
              <button
                type="button"
                onClick={() =>
                  onQuickPurchase ? onQuickPurchase() : onNavigate('purchases')
                }
                className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
              >
                <ShoppingCart className="h-3.5 w-3.5" /> Record Purchase
              </button>
              <button
                type="button"
                onClick={() =>
                  onQuickPhotoSlip ? onQuickPhotoSlip() : onNavigate('purchases')
                }
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
              >
                <Camera className="h-3.5 w-3.5 text-amber-600" /> Photo / Note Slip
              </button>
            </>
          )}
          {(user.isAdmin || user.canCreateOrder || user.canReceiveOrder) && (
            <button
              type="button"
              onClick={() =>
                onQuickOrder ? onQuickOrder() : onNavigate('orders')
              }
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
            >
              <PackageCheck className="h-3.5 w-3.5 text-emerald-600" />
              Pending Orders ({openOrders.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
          >
            <Store className="h-3.5 w-3.5 text-indigo-600" /> Vendors A–Z
          </button>
          {(user.isAdmin || user.canBulkImport || user.canExport) && (
            <button
              type="button"
              onClick={() => onNavigate('import')}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-blue-600" /> Bulk Excel / Reports
            </button>
          )}
        </div>
      </div>

      {/* Follow-Up Alert Chips */}
      {summary && (summary.overdueCount > 0 || summary.untaggedSlipsCount > 0) && (
        <div className="flex flex-wrap gap-2">
          {summary.overdueCount > 0 && (
            <button
              onClick={() => onNavigate('orders')}
              className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
            >
              <AlertCircle className="h-3.5 w-3.5" />
              {summary.overdueCount} Overdue Order{summary.overdueCount > 1 ? 's' : ''} Need Follow-up
            </button>
          )}
          {summary.untaggedSlipsCount > 0 && (
            <button
              onClick={() => onNavigate('purchases')}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
            >
              <Camera className="h-3.5 w-3.5" />
              {summary.untaggedSlipsCount} Photo Slip{summary.untaggedSlipsCount > 1 ? 's' : ''} Pending Details
            </button>
          )}
        </div>
      )}

      {/* Copper-style 2-Column Operational Tables */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Left: Active Orders */}
        <div className="vt-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h3 className="text-sm font-bold text-slate-900">
              Active Orders ({openOrders.length})
            </h3>
            <button
              onClick={() => onNavigate('orders')}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              View all
            </button>
          </div>

          {openOrders.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">
              All orders have been received.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Order</th>
                    <th className="px-4 py-2.5">Vendor</th>
                    <th className="px-4 py-2.5">Items / Slip</th>
                    <th className="px-4 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {openOrders.slice(0, 6).map((order) => (
                    <tr
                      key={order.id}
                      onClick={() => onOpenOrder(order.id)}
                      className="cursor-pointer transition hover:bg-blue-50/40"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-700">
                        {order.orderNumber}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {order.vendor.name}
                      </td>
                      <td className="max-w-[200px] truncate px-4 py-3 text-slate-500">
                        {order.items.length > 0
                          ? order.items
                              .map(
                                (i) =>
                                  `${i.product.name} (${Number(i.receivedQty)}/${Number(i.orderedQty)})`,
                              )
                              .join(', ')
                          : order.notes || 'Handwritten paper slip'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {statusPill(order.status)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: Counter Follow-Up Alerts (Overdue Orders & Untagged Slips) */}
        <div className="vt-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h3 className="text-sm font-bold text-slate-900">
              Follow-Up & Slip Queue
            </h3>
            <button
              onClick={() =>
                onNavigate(overdueOrders.length > 0 ? 'orders' : 'purchases')
              }
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Manage
            </button>
          </div>

          {overdueOrders.length === 0 && untaggedSlips.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">
              No overdue deliveries or untagged photo slips right now.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Record</th>
                    <th className="px-4 py-2.5">Vendor</th>
                    <th className="px-4 py-2.5">Detail</th>
                    <th className="px-4 py-2.5 text-right">Priority</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {overdueOrders.slice(0, 4).map((o) => (
                    <tr
                      key={`ov-${o.id}`}
                      onClick={() => onOpenOrder(o.id)}
                      className="cursor-pointer transition hover:bg-red-50/40"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-800">
                        {o.orderNumber}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{o.vendor.name}</td>
                      <td className="px-4 py-3 text-slate-500">
                        Due {o.expectedDate?.slice(0, 10)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                          Overdue
                        </span>
                      </td>
                    </tr>
                  ))}
                  {untaggedSlips.slice(0, 4).map((p) => (
                    <tr
                      key={`slip-${p.id}`}
                      onClick={() =>
                        onOpenPurchase
                          ? onOpenPurchase(p.id)
                          : onNavigate('purchases')
                      }
                      className="cursor-pointer transition hover:bg-amber-50/40"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-800">
                        Photo Slip
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {p.vendor?.name || 'Quick Capture'}
                      </td>
                      <td className="max-w-[160px] truncate px-4 py-3 text-slate-500">
                        {p.notes || p.purchaseDate.slice(0, 10)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                          Tag Items
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
