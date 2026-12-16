'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Package,
  Save,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Product, User } from '@/lib/types';

interface PriceHistoryRow {
  id: string;
  purchaseDate: string;
  recordType?: 'PURCHASE' | 'ENQUIRY';
  billNumber?: string | null;
  unitPrice: string | number;
  quantity?: string | number | null;
  unit?: string | null;
  notes?: string | null;
  vendor?: { id: string; name: string } | null;
}

interface VendorComparisonRow {
  vendorId: string;
  vendorName: string;
  latestPrice: number;
  lowestPrice: number;
  unit: string | null;
  lastDate: string;
  purchaseCount: number;
}

export function ProductDetailPage({
  productId,
  user,
  onBack,
  onOpenVendor,
  onOpenPurchase,
  onNewPurchaseForProduct,
  onNewOrderForProduct,
  onUpdated,
}: {
  productId: string;
  user: User;
  onBack: () => void;
  onOpenVendor: (vendorId: string) => void;
  onOpenPurchase: (purchaseId: string) => void;
  onNewPurchaseForProduct: (productId: string) => void;
  onNewOrderForProduct: (productId: string) => void;
  onUpdated: () => void;
}) {
  const [product, setProduct] = useState<Product | null>(null);
  const [history, setHistory] = useState<PriceHistoryRow[]>([]);
  const [comparison, setComparison] = useState<VendorComparisonRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [brandName, setBrandName] = useState('');
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canManage = user.isAdmin || user.canManageCatalog;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prod, hist, comp] = await Promise.all([
        apiFetch<Product>(`/products/${productId}`),
        apiFetch<PriceHistoryRow[]>(`/products/${productId}/price-history`),
        apiFetch<VendorComparisonRow[]>(
          `/products/${productId}/vendor-comparison`,
        ),
      ]);
      setProduct(prod);
      setHistory(hist);
      setComparison(comp);
      setName(prod.name || '');
      setSku(prod.sku || '');
      setUnit(prod.unit || 'pcs');
      setBrandName(prod.brand?.name || '');
      setNotes(prod.notes || '');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      await apiFetch(`/products/${productId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          sku,
          unit,
          brandName,
          notes,
        }),
      });
      setFeedback('Product updated.');
      await load();
      onUpdated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!product) return;
    if (!confirm(`Archive product "${product.name}"?`)) return;
    await apiFetch(`/products/${productId}`, { method: 'DELETE' });
    onUpdated();
    onBack();
  };

  if (loading && !product) {
    return (
      <div className="vt-card p-8 text-center text-sm text-slate-600">
        Loading product details...
      </div>
    );
  }

  if (!product) {
    return (
      <div className="vt-card p-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 border border-slate-300 px-3 py-1.5 text-xs font-bold uppercase text-slate-800"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <p className="mt-4 text-sm text-red-600">
          {error || 'Product not found.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="vt-card flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-slate-800 hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          <div>
            <div className="text-base font-bold text-slate-900">
              {product.name}
            </div>
            <div className="text-xs text-slate-500">
              {product.brand?.name || 'No Brand'} · Unit: {product.unit}
              {product.sku ? ` · SKU: ${product.sku}` : ''}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-800">
            Latest:{' '}
            {product.latestPrice
              ? `₹${Number(product.latestPrice).toFixed(2)} / ${product.latestUnit || product.unit}`
              : 'No purchase'}
          </div>
          {(user.isAdmin || user.canCreatePurchase) && (
            <button
              onClick={() => onNewPurchaseForProduct(product.id)}
              className="inline-flex items-center gap-1.5 bg-indigo-700 px-3 py-1.5 text-xs font-semibold uppercase text-white hover:bg-indigo-800"
            >
              <ShoppingCart className="h-3.5 w-3.5" /> + Purchase
            </button>
          )}
          {(user.isAdmin || user.canCreateOrder) && (
            <button
              onClick={() => onNewOrderForProduct(product.id)}
              className="inline-flex items-center gap-1.5 bg-emerald-700 px-3 py-1.5 text-xs font-semibold uppercase text-white hover:bg-emerald-800"
            >
              <Package className="h-3.5 w-3.5" /> + Order
            </button>
          )}
          {canManage && (
            <button
              onClick={handleDelete}
              className="inline-flex items-center gap-1 border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold uppercase text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" /> Archive
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="border border-red-300 bg-red-50 px-4 py-2 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Edit Product */}
        <form onSubmit={handleSave} className="vt-card p-5 lg:col-span-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">
              Item Details
            </h3>
            {canManage && (
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 bg-slate-900 px-3 py-1 text-xs font-semibold uppercase text-white hover:bg-slate-800"
              >
                <Save className="h-3.5 w-3.5" /> {saving ? 'Saving' : 'Save'}
              </button>
            )}
          </div>

          <div className="mt-3 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Item Name *
              </label>
              <input
                type="text"
                required
                disabled={!canManage}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Brand
                </label>
                <input
                  type="text"
                  disabled={!canManage}
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Default Unit
                </label>
                <input
                  type="text"
                  disabled={!canManage}
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                SKU / Code
              </label>
              <input
                type="text"
                disabled={!canManage}
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Notes
              </label>
              <textarea
                rows={2}
                disabled={!canManage}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>
          </div>
        </form>

        {/* Right: Vendor Price Comparison + Full Price History */}
        <div className="space-y-5 lg:col-span-8">
          <div className="vt-card p-5">
            <h3 className="border-b border-slate-200 pb-2 text-xs font-bold uppercase tracking-wide text-slate-900">
              Vendor Price Comparison (Cheapest First)
            </h3>
            {comparison.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-500">
                No vendor-linked purchase prices recorded yet.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs font-bold uppercase text-slate-500">
                      <th className="py-2 pr-3">Vendor</th>
                      <th className="py-2 pr-3">Latest Price</th>
                      <th className="py-2 pr-3">Lowest Ever</th>
                      <th className="py-2 pr-3">Last Date</th>
                      <th className="py-2">Entries</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {comparison.map((c, idx) => (
                      <tr key={c.vendorId}>
                        <td className="py-2 pr-3">
                          <button
                            onClick={() => onOpenVendor(c.vendorId)}
                            className="font-semibold text-indigo-700 hover:underline"
                          >
                            {c.vendorName}
                          </button>
                          {idx === 0 && (
                            <span className="ml-2 border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                              Best Rate
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-3 font-bold text-slate-900">
                          ₹{c.latestPrice.toFixed(2)} / {c.unit || product.unit}
                        </td>
                        <td className="py-2 pr-3 text-emerald-700 font-semibold">
                          ₹{c.lowestPrice.toFixed(2)}
                        </td>
                        <td className="py-2 pr-3 text-xs text-slate-500">
                          {c.lastDate.slice(0, 10)}
                        </td>
                        <td className="py-2 text-xs text-slate-600">
                          {c.purchaseCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="vt-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                Purchase & Rate History ({history.length})
              </h3>
              {history.length > 0 && (() => {
                const nums = history.map((h) => Number(h.unitPrice));
                const min = Math.min(...nums);
                const max = Math.max(...nums);
                const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
                return (
                  <div className="flex gap-3 text-xs">
                    <span className="text-emerald-700 font-semibold">Min ₹{min.toFixed(2)}</span>
                    <span className="text-slate-600 font-semibold">Avg ₹{avg.toFixed(2)}</span>
                    <span className="text-amber-700 font-semibold">Max ₹{max.toFixed(2)}</span>
                  </div>
                );
              })()}
            </div>
            {history.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-500">
                No purchase history recorded yet.
              </p>
            ) : (
              <div className="mt-2 divide-y divide-slate-200 text-sm">
                {history.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => onOpenPurchase(row.id)}
                    className="flex w-full items-center justify-between py-2.5 text-left hover:bg-slate-50"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                        <span>{row.vendor?.name || 'Unknown Vendor'}</span>
                        <span
                          className={`border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            row.recordType === 'ENQUIRY'
                              ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                              : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          }`}
                        >
                          {row.recordType === 'ENQUIRY' ? 'Enquiry' : 'Purchase'}
                        </span>
                        {row.billNumber && (
                          <span className="text-[11px] font-normal text-slate-500">
                            #{row.billNumber}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {row.purchaseDate.slice(0, 10)}
                        {row.notes ? ` · ${row.notes}` : ''}
                      </div>
                    </div>
                    <div className="font-bold text-indigo-700">
                      ₹{Number(row.unitPrice).toFixed(2)} /{' '}
                      {row.unit || product.unit}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
