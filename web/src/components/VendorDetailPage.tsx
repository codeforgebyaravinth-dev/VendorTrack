'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Package,
  Phone,
  Save,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { OrderStatus, PurchaseRecordType, User, Vendor } from '@/lib/types';

interface VendorDetailResponse extends Vendor {
  _count: { purchases: number; orders: number };
  suppliedItems?: Array<{
    productId: string;
    productName: string;
    unit: string;
    latestPrice: number;
    lowestPrice: number;
    lastDate: string;
    purchaseCount: number;
  }>;
  purchases: Array<{
    id: string;
    purchaseDate: string;
    entryMode: string;
    recordType?: PurchaseRecordType;
    billNumber?: string | null;
    quantity?: string | number | null;
    unit?: string | null;
    unitPrice?: string | number | null;
    totalPrice?: string | number | null;
    notes?: string | null;
    product?: { id: string; name: string; unit: string } | null;
  }>;
  orders: Array<{
    id: string;
    orderNumber: string;
    orderDate: string;
    expectedDate?: string | null;
    status: OrderStatus;
    notes?: string | null;
    items: Array<{
      id: string;
      orderedQty: string | number;
      receivedQty: string | number;
      unit: string;
      product: { id: string; name: string };
    }>;
  }>;
}

export function VendorDetailPage({
  vendorId,
  user,
  onBack,
  onOpenPurchase,
  onOpenOrder,
  onNewPurchaseForVendor,
  onNewOrderForVendor,
  onUpdated,
}: {
  vendorId: string;
  user: User;
  onBack: () => void;
  onOpenPurchase: (purchaseId: string) => void;
  onOpenOrder: (orderId: string) => void;
  onNewPurchaseForVendor: (vendorId: string) => void;
  onNewOrderForVendor: (vendorId: string) => void;
  onUpdated: () => void;
}) {
  const [vendor, setVendor] = useState<VendorDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'items' | 'purchases' | 'orders'>('items');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canManage = user.isAdmin || user.canManageCatalog;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<VendorDetailResponse>(`/vendors/${vendorId}`);
      setVendor(data);
      setName(data.name || '');
      setPhone(data.phone || '');
      setEmail(data.email || '');
      setGstNumber(data.gstNumber || '');
      setAddress(data.address || '');
      setNotes(data.notes || '');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [vendorId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      await apiFetch(`/vendors/${vendorId}`, {
        method: 'PATCH',
        body: JSON.stringify({ name, phone, email, gstNumber, address, notes }),
      });
      setFeedback('Vendor details updated.');
      await load();
      onUpdated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!vendor) return;
    if (!confirm(`Archive vendor "${vendor.name}"?`)) return;
    await apiFetch(`/vendors/${vendorId}`, { method: 'DELETE' });
    onUpdated();
    onBack();
  };

  if (loading && !vendor) {
    return (
      <div className="vt-card p-8 text-center text-sm text-slate-600">
        Loading vendor profile...
      </div>
    );
  }

  if (!vendor) {
    return (
      <div className="vt-card p-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 border border-slate-300 px-3 py-1.5 text-xs font-bold uppercase text-slate-800"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Vendors & Items
        </button>
        <p className="mt-4 text-sm text-red-600">
          {error || 'Vendor not found.'}
        </p>
      </div>
    );
  }

  const suppliedItems = vendor.suppliedItems ?? [];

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
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-bold text-slate-900">
                {vendor.name}
              </span>
              {vendor.phone && (
                <a
                  href={`tel:${vendor.phone}`}
                  className="inline-flex items-center gap-1 border border-slate-300 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                >
                  <Phone className="h-3 w-3" /> {vendor.phone}
                </a>
              )}
            </div>
            <div className="text-xs text-slate-500">
              {suppliedItems.length} items · {vendor._count.purchases} purchases ·{' '}
              {vendor._count.orders} orders
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(user.isAdmin || user.canCreatePurchase) && (
            <button
              onClick={() => onNewPurchaseForVendor(vendor.id)}
              className="inline-flex items-center gap-1.5 bg-indigo-700 px-3 py-1.5 text-xs font-semibold uppercase text-white hover:bg-indigo-800"
            >
              <ShoppingCart className="h-3.5 w-3.5" /> + Purchase
            </button>
          )}
          {(user.isAdmin || user.canCreateOrder) && (
            <button
              onClick={() => onNewOrderForVendor(vendor.id)}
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
        <form onSubmit={handleSave} className="vt-card p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">
              Vendor Details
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
                Vendor Name *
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
                  Phone
                </label>
                <input
                  type="text"
                  disabled={!canManage}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  GST Number
                </label>
                <input
                  type="text"
                  disabled={!canManage}
                  value={gstNumber}
                  onChange={(e) => setGstNumber(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Email
              </label>
              <input
                type="email"
                disabled={!canManage}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Address
              </label>
              <input
                type="text"
                disabled={!canManage}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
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

        <div className="vt-card p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">
              Vendor Rate Card & Activity
            </h3>
            <div className="flex border border-slate-300 bg-slate-100">
              <button
                type="button"
                onClick={() => setTab('items')}
                className={`px-3 py-1 text-xs font-bold uppercase ${
                  tab === 'items'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                Items ({suppliedItems.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('purchases')}
                className={`px-3 py-1 text-xs font-bold uppercase ${
                  tab === 'purchases'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                Purchases ({vendor.purchases.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('orders')}
                className={`px-3 py-1 text-xs font-bold uppercase ${
                  tab === 'orders'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                Orders ({vendor.orders.length})
              </button>
            </div>
          </div>

          <div className="mt-3 divide-y divide-slate-200 text-sm">
            {tab === 'items' &&
              (suppliedItems.length === 0 ? (
                <p className="py-6 text-center text-slate-500">
                  No priced items recorded for this vendor yet.
                </p>
              ) : (
                suppliedItems.map((item) => (
                  <div
                    key={item.productId}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {item.productName}
                      </div>
                      <div className="text-xs text-slate-500">
                        Lowest: ₹{item.lowestPrice.toFixed(2)}/{item.unit} ·{' '}
                        {item.purchaseCount} entries · Last{' '}
                        {item.lastDate.slice(0, 10)}
                      </div>
                    </div>
                    <div className="font-bold text-indigo-700">
                      ₹{item.latestPrice.toFixed(2)} / {item.unit}
                    </div>
                  </div>
                ))
              ))}

            {tab === 'purchases' &&
              (vendor.purchases.length === 0 ? (
                <p className="py-6 text-center text-slate-500">
                  No purchases from this vendor yet.
                </p>
              ) : (
                vendor.purchases.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onOpenPurchase(p.id)}
                    className="flex w-full items-center justify-between py-2.5 text-left hover:bg-slate-50"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-indigo-700">
                          {p.product?.name || '[Photo / Note Purchase]'}
                        </span>
                        <span
                          className={`border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            p.recordType === 'ENQUIRY'
                              ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                              : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          }`}
                        >
                          {p.recordType === 'ENQUIRY' ? 'Enquiry' : 'Purchase'}
                        </span>
                        {p.billNumber && (
                          <span className="text-[11px] text-slate-500">
                            #{p.billNumber}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {p.purchaseDate.slice(0, 10)}
                        {p.quantity !== null && p.quantity !== undefined
                          ? ` · ${Number(p.quantity)} ${p.unit || ''}`
                          : ''}
                      </div>
                    </div>
                    <div className="font-bold text-slate-900">
                      {p.unitPrice !== null && p.unitPrice !== undefined
                        ? `₹${Number(p.unitPrice).toFixed(2)}`
                        : '-'}
                    </div>
                  </button>
                ))
              ))}

            {tab === 'orders' &&
              (vendor.orders.length === 0 ? (
                <p className="py-6 text-center text-slate-500">
                  No orders with this vendor yet.
                </p>
              ) : (
                vendor.orders.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => onOpenOrder(o.id)}
                    className="flex w-full items-center justify-between py-2.5 text-left hover:bg-slate-50"
                  >
                    <div>
                      <div className="font-semibold text-indigo-700">
                        {o.orderNumber}
                      </div>
                      <div className="text-xs text-slate-500">
                        {o.orderDate.slice(0, 10)}
                        {o.expectedDate ? ` · Due ${o.expectedDate.slice(0, 10)}` : ''}
                        {' · '}
                        {o.items.length > 0
                          ? o.items
                              .map(
                                (i) =>
                                  `${i.product.name} (${Number(i.receivedQty)}/${Number(i.orderedQty)})`,
                              )
                              .join(', ')
                          : o.notes || 'Photo / Note'}
                      </div>
                    </div>
                    <span className="border border-slate-300 bg-slate-50 px-2 py-0.5 text-xs font-bold uppercase text-slate-700">
                      {o.status.replace('_', ' ')}
                    </span>
                  </button>
                ))
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
