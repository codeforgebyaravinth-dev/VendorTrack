'use client';

import { useEffect, useRef, useState } from 'react';
import { Package, Search, ShoppingCart, Store, Tag, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { GlobalSearchResult } from '@/lib/types';

export function GlobalSearchModal({
  open,
  onClose,
  onOpenProduct,
  onOpenVendor,
  onOpenPurchase,
  onOpenOrder,
}: {
  open: boolean;
  onClose: () => void;
  onOpenProduct: (id: string) => void;
  onOpenVendor: (id: string) => void;
  onOpenPurchase: (id: string) => void;
  onOpenOrder: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [data, setData] = useState<GlobalSearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
      setData(null);
    }
  }, [open]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!open || !trimmed) {
      setData(null);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await apiFetch<GlobalSearchResult>(
          `/search?q=${encodeURIComponent(trimmed)}`,
        );
        setData(res);
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query, open]);

  if (!open) return null;

  const totalMatches =
    (data?.products.length ?? 0) +
    (data?.vendors.length ?? 0) +
    (data?.purchases.length ?? 0) +
    (data?.orders.length ?? 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/50 p-4 pt-16"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl border border-slate-300 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center border-b border-slate-200 px-4 py-3">
          <Search className="mr-3 h-4 w-4 text-indigo-700" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search items, vendors, #bill, #order, or type # to browse..."
            className="flex-1 text-sm text-slate-900 focus:outline-none"
          />
          <button
            onClick={onClose}
            className="border border-slate-200 p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-3">
          {!query.trim() && (
            <p className="p-4 text-center text-xs text-slate-500">
              Start typing any item name, vendor name, bill number, or order # (tip: press <kbd className="border border-slate-300 px-1.5 py-0.5 font-mono text-[10px]">#</kbd> to list all).
            </p>
          )}
          {loading && (
            <p className="p-4 text-center text-xs text-slate-500">Searching...</p>
          )}
          {!loading && query.trim() && totalMatches === 0 && (
            <p className="p-4 text-center text-xs text-slate-500">
              No matching records found for &ldquo;{query}&rdquo;.
            </p>
          )}

          {data && data.products.length > 0 && (
            <div className="mb-3">
              <div className="mb-1 flex items-center gap-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <Tag className="h-3.5 w-3.5 text-indigo-700" /> Items & Rates
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200">
                {data.products.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      onOpenProduct(p.id);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-indigo-50/50"
                  >
                    <span className="font-semibold text-slate-900">
                      {p.name}
                      {p.brand ? (
                        <span className="ml-1.5 text-xs font-normal text-slate-500">
                          ({p.brand.name})
                        </span>
                      ) : null}
                    </span>
                    <span className="font-bold text-emerald-700">
                      {p.latestPrice !== null
                        ? `₹${p.latestPrice.toFixed(2)}/${p.latestUnit || p.unit}`
                        : 'No rate'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {data && data.vendors.length > 0 && (
            <div className="mb-3">
              <div className="mb-1 flex items-center gap-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <Store className="h-3.5 w-3.5 text-emerald-700" /> Vendors
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200">
                {data.vendors.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => {
                      onOpenVendor(v.id);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-indigo-50/50"
                  >
                    <span className="font-semibold text-slate-900">{v.name}</span>
                    <span className="text-xs text-slate-500">{v.phone || 'Vendor'}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {data && data.purchases.length > 0 && (
            <div className="mb-3">
              <div className="mb-1 flex items-center gap-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <ShoppingCart className="h-3.5 w-3.5 text-indigo-700" /> Purchases & Enquiries
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200">
                {data.purchases.map((pu) => (
                  <button
                    key={pu.id}
                    onClick={() => {
                      onOpenPurchase(pu.id);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-indigo-50/50"
                  >
                    <span>
                      <span className="font-semibold text-slate-900">
                        {pu.product?.name || 'Photo / Note Slip'}
                      </span>
                      <span className="ml-2 text-xs text-slate-500">
                        {pu.vendor?.name || 'No Vendor'}
                        {pu.billNumber ? ` · #${pu.billNumber}` : ''}
                      </span>
                    </span>
                    <span className="text-xs font-bold text-indigo-700">
                      {pu.unitPrice ? `₹${Number(pu.unitPrice).toFixed(2)}` : pu.purchaseDate.slice(0, 10)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {data && data.orders.length > 0 && (
            <div>
              <div className="mb-1 flex items-center gap-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <Package className="h-3.5 w-3.5 text-amber-700" /> Orders
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200">
                {data.orders.map((o) => (
                  <button
                    key={o.id}
                    onClick={() => {
                      onOpenOrder(o.id);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-indigo-50/50"
                  >
                    <span>
                      <span className="font-semibold text-slate-900">{o.orderNumber}</span>
                      <span className="ml-2 text-xs text-slate-500">{o.vendor.name}</span>
                    </span>
                    <span className="border border-slate-300 bg-slate-50 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                      {o.status.replace('_', ' ')}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
