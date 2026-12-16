'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, Camera, PackageCheck, PlusCircle, Search, ShoppingCart } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Order, OrderSummary, OverviewSearchResult, User } from '@/lib/types';

export function OverviewPanel({
  user,
  orders,
  onNavigate,
  onOpenOrder,
  onOpenProduct,
}: {
  user: User;
  orders: Order[];
  onNavigate: (tab: 'purchases' | 'orders' | 'import') => void;
  onOpenOrder: (orderId: string) => void;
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

  return (
    <div className="space-y-5">
      {/* Clean Overview Latest-Price Search (Strictly shows ONLY latest price) */}
      <div className="vt-card p-6">
        <h2 className="text-base font-bold uppercase tracking-wide text-slate-900">
          Quick Latest Price Check
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Search any product name to view its latest recorded purchase price only.
        </p>

        <div className="relative mt-4">
          <Search className="absolute left-3.5 top-3.5 h-5 w-5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search product (e.g., Cement, Badam, Ajwain)..."
            className="w-full border border-slate-300 bg-white py-3 pl-11 pr-4 text-base focus:border-indigo-700 focus:outline-none"
          />
        </div>

        {searching && (
          <p className="mt-3 text-sm text-slate-500">Searching...</p>
        )}

        {!searching && query.trim() && results.length === 0 && (
          <p className="mt-3 text-sm text-slate-500">No matching products found.</p>
        )}

        {results.length > 0 && (
          <div className="mt-4 divide-y divide-slate-200 border border-slate-300">
            {results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenProduct(item.id)}
                className="flex w-full items-center justify-between bg-slate-50/50 px-4 py-3 text-left hover:bg-indigo-50/40"
              >
                <span className="font-semibold text-slate-900">{item.name}</span>
                <span className="text-lg font-bold text-indigo-700">
                  {item.latestPrice !== null
                    ? `₹${item.latestPrice.toFixed(2)} / ${item.unit}`
                    : 'No purchase recorded'}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Quick Shortcuts */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {(user.isAdmin || user.canCreatePurchase) && (
          <button
            onClick={() => onNavigate('purchases')}
            className="vt-card-hover flex items-center gap-3 p-4 text-left"
          >
            <ShoppingCart className="h-6 w-6 text-indigo-700" />
            <div>
              <div className="font-bold text-slate-900">Record Purchase</div>
              <div className="text-xs text-slate-500">
                Item-wise or photo / note
              </div>
            </div>
          </button>
        )}
        {(user.isAdmin || user.canCreateOrder || user.canReceiveOrder) && (
          <button
            onClick={() => onNavigate('orders')}
            className="vt-card-hover flex items-center gap-3 p-4 text-left"
          >
            <PackageCheck className="h-6 w-6 text-emerald-700" />
            <div>
              <div className="font-bold text-slate-900">
                Pending Orders ({openOrders.length})
              </div>
              <div className="text-xs text-slate-500">
                Create or mark received
              </div>
            </div>
          </button>
        )}
        {(user.isAdmin || user.canBulkImport || user.canExport) && (
          <button
            onClick={() => onNavigate('import')}
            className="vt-card-hover flex items-center gap-3 p-4 text-left"
          >
            <PlusCircle className="h-6 w-6 text-amber-700" />
            <div>
              <div className="font-bold text-slate-900">Imports & Exports</div>
              <div className="text-xs text-slate-500">
                Excel upload & PDF/Excel reports
              </div>
            </div>
          </button>
        )}
      </div>

      {summary && (summary.overdueCount > 0 || summary.untaggedSlipsCount > 0) && (
        <div className="flex flex-wrap gap-2">
          {summary.overdueCount > 0 && (
            <button
              onClick={() => onNavigate('orders')}
              className="inline-flex items-center gap-1.5 border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-800 hover:bg-red-100"
            >
              <AlertCircle className="h-3.5 w-3.5" />
              {summary.overdueCount} Overdue Order{summary.overdueCount > 1 ? 's' : ''} Need Follow-up
            </button>
          )}
          {summary.untaggedSlipsCount > 0 && (
            <button
              onClick={() => onNavigate('purchases')}
              className="inline-flex items-center gap-1.5 border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              <Camera className="h-3.5 w-3.5" />
              {summary.untaggedSlipsCount} Photo Slip{summary.untaggedSlipsCount > 1 ? 's' : ''} Pending Details
            </button>
          )}
        </div>
      )}

      {/* Pending / Partially Received Orders */}
      <div className="vt-card p-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-900">
            Active Orders (Ordered / Partially Received)
          </h3>
          <button
            onClick={() => onNavigate('orders')}
            className="text-xs font-semibold uppercase tracking-wide text-indigo-700 hover:underline"
          >
            View all orders
          </button>
        </div>

        {openOrders.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            All orders have been received.
          </p>
        ) : (
          <div className="mt-2 divide-y divide-slate-200">
            {openOrders.slice(0, 8).map((order) => (
              <button
                key={order.id}
                type="button"
                onClick={() => onOpenOrder(order.id)}
                className="flex w-full flex-wrap items-center justify-between gap-2 py-3 text-left text-sm hover:bg-indigo-50/40"
              >
                <div>
                  <span className="font-semibold text-indigo-700">
                    {order.vendor.name}
                  </span>{' '}
                  <span className="text-slate-400">· {order.orderNumber}</span>
                  <div className="text-xs text-slate-500">
                    {order.items.length > 0
                      ? order.items
                          .map(
                            (i) =>
                              `${i.product.name} (${Number(i.receivedQty)}/${Number(i.orderedQty)} ${i.unit})`,
                          )
                          .join(', ')
                      : order.notes || 'Photo / handwritten paper order'}
                  </div>
                </div>
                <span
                  className={`border px-2.5 py-0.5 text-xs font-semibold uppercase ${
                    order.status === 'PARTIALLY_RECEIVED'
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-blue-300 bg-blue-50 text-blue-800'
                  }`}
                >
                  {order.status.replace('_', ' ')}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
