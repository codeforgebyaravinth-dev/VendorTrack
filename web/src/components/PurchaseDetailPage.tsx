'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Copy,
  Save,
  Trash2,
} from 'lucide-react';
import { InlineAttachmentThumb } from '@/components/InlineAttachmentThumb';
import { apiFetch } from '@/lib/api';
import {
  Attachment,
  EntryMode,
  Product,
  Purchase,
  User,
  Vendor,
} from '@/lib/types';

export function PurchaseDetailPage({
  purchaseId,
  user,
  vendors,
  products,
  onBack,
  onOpenVendor,
  onOpenProduct,
  onRepeatPurchase,
  onPreviewAttachment,
  onUpdated,
}: {
  purchaseId: string;
  user: User;
  vendors: Vendor[];
  products: Product[];
  onBack: () => void;
  onOpenVendor: (vendorId: string) => void;
  onOpenProduct: (productId: string) => void;
  onRepeatPurchase: (purchase: Purchase) => void;
  onPreviewAttachment: (att: Attachment) => void;
  onUpdated: () => void;
}) {
  const [purchase, setPurchase] = useState<Purchase | null>(null);
  const [loading, setLoading] = useState(true);
  const [entryMode, setEntryMode] = useState<EntryMode>('ITEM_WISE');
  const [vendorId, setVendorId] = useState('');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canEdit = user.isAdmin || user.canEditPurchase;
  const canDelete = user.isAdmin || user.canDeletePurchase;

  const sortedVendors = [...vendors].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<Purchase>(`/purchases/${purchaseId}`);
      setPurchase(data);
      setEntryMode(data.entryMode);
      setVendorId(data.vendorId || '');
      setProductId(data.productId || '');
      setQuantity(
        data.quantity !== null && data.quantity !== undefined
          ? String(Number(data.quantity))
          : '',
      );
      setUnit(data.unit || data.product?.unit || '');
      setUnitPrice(
        data.unitPrice !== null && data.unitPrice !== undefined
          ? String(Number(data.unitPrice))
          : '',
      );
      setPurchaseDate(data.purchaseDate.slice(0, 10));
      setNotes(data.notes || '');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [purchaseId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      await apiFetch(`/purchases/${purchaseId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          entryMode,
          vendorId: vendorId || '',
          productId: entryMode === 'ITEM_WISE' ? productId || '' : '',
          quantity: quantity ? Number(quantity) : undefined,
          unit: unit || undefined,
          unitPrice: unitPrice ? Number(unitPrice) : undefined,
          purchaseDate: purchaseDate
            ? new Date(purchaseDate).toISOString()
            : undefined,
          notes,
        }),
      });
      setFeedback('Purchase updated.');
      await load();
      onUpdated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleUploadPhoto = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('purchaseId', purchaseId);
      await apiFetch('/attachments/upload', { method: 'POST', body: fd });
      setFeedback('Photo uploaded.');
      await load();
      onUpdated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteAttachment = async (attId: string) => {
    if (!confirm('Remove this attachment?')) return;
    await apiFetch(`/attachments/${attId}`, { method: 'DELETE' });
    await load();
    onUpdated();
  };

  const handleDelete = async () => {
    if (!confirm('Delete this purchase record?')) return;
    await apiFetch(`/purchases/${purchaseId}`, { method: 'DELETE' });
    onUpdated();
    onBack();
  };

  if (loading && !purchase) {
    return (
      <div className="vt-card p-8 text-center text-sm text-slate-600">
        Loading purchase details...
      </div>
    );
  }

  if (!purchase) {
    return (
      <div className="vt-card p-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 border border-slate-300 px-3 py-1.5 text-xs font-bold uppercase text-slate-800"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Purchases
        </button>
        <p className="mt-4 text-sm text-red-600">
          {error || 'Purchase not found.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="vt-card flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-slate-800 hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Purchases
          </button>
          <div>
            <div className="text-sm font-bold text-slate-900">
              {purchase.product?.name || 'Photo / Note Purchase'}
            </div>
            <div className="text-xs text-slate-500">
              {purchase.purchaseDate.slice(0, 10)} · Recorded by{' '}
              {purchase.createdBy?.fullName || '-'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-bold uppercase text-slate-700">
            {purchase.entryMode === 'IMAGE_NOTE' ? 'Photo / Note' : 'Item-Wise'}
          </span>
          {(user.isAdmin || user.canCreatePurchase) && (
            <button
              onClick={() => onRepeatPurchase(purchase)}
              className="inline-flex items-center gap-1.5 bg-indigo-700 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-white hover:bg-indigo-800"
            >
              <Copy className="h-3.5 w-3.5" /> Repeat Purchase
            </button>
          )}
          {canDelete && (
            <button
              onClick={handleDelete}
              className="inline-flex items-center gap-1 border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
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
        {/* Left: Summary & Photos */}
        <div className="space-y-5 lg:col-span-5">
          <div className="vt-card p-5">
            <h3 className="border-b border-slate-200 pb-2 text-xs font-bold uppercase tracking-wide text-slate-900">
              Purchase Summary
            </h3>
            <div className="mt-3 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Vendor</span>
                {purchase.vendor ? (
                  <button
                    onClick={() => onOpenVendor(purchase.vendor!.id)}
                    className="font-bold text-indigo-700 hover:underline"
                  >
                    {purchase.vendor.name}
                  </button>
                ) : (
                  <span className="text-slate-700">-</span>
                )}
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Product</span>
                {purchase.product ? (
                  <button
                    onClick={() => onOpenProduct(purchase.product!.id)}
                    className="font-bold text-indigo-700 hover:underline"
                  >
                    {purchase.product.name}
                  </button>
                ) : (
                  <span className="text-slate-700">-</span>
                )}
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Quantity</span>
                <span className="font-semibold text-slate-900">
                  {purchase.quantity !== null && purchase.quantity !== undefined
                    ? `${Number(purchase.quantity)} ${purchase.unit || ''}`
                    : '-'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Unit Price</span>
                <span className="text-base font-bold text-indigo-700">
                  {purchase.unitPrice !== null && purchase.unitPrice !== undefined
                    ? `₹${Number(purchase.unitPrice).toFixed(2)}`
                    : '-'}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2">
                <span className="font-semibold text-slate-700">Total Amount</span>
                <span className="text-base font-bold text-slate-900">
                  {purchase.totalPrice !== null &&
                  purchase.totalPrice !== undefined
                    ? `₹${Number(purchase.totalPrice).toFixed(2)}`
                    : '-'}
                </span>
              </div>
            </div>
          </div>

          <div className="vt-card p-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                Bill / Slip Photos ({purchase.attachments.length})
              </h3>
              {(user.isAdmin || user.canCreatePurchase || canEdit) && (
                <label className="inline-flex cursor-pointer items-center gap-1 border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold uppercase text-slate-800 hover:bg-slate-100">
                  <Camera className="h-3.5 w-3.5" />
                  {uploading ? 'Uploading...' : 'Add Photo'}
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) =>
                      handleUploadPhoto(e.target.files?.[0] || null)
                    }
                  />
                </label>
              )}
            </div>

            {purchase.attachments.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No bill photos attached yet.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3">
                {purchase.attachments.map((att) => (
                  <InlineAttachmentThumb
                    key={att.id}
                    attachment={att}
                    canDelete={canEdit}
                    onPreview={onPreviewAttachment}
                    onDelete={handleDeleteAttachment}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Edit Purchase Form */}
        <form onSubmit={handleSave} className="vt-card p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-900">
              {canEdit ? 'Edit Purchase Details' : 'Purchase Details'}
            </h3>
            {canEdit && (
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 bg-indigo-700 px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-white hover:bg-indigo-800 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Vendor (A-Z)
              </label>
              <select
                disabled={!canEdit}
                value={vendorId}
                onChange={(e) => setVendorId(e.target.value)}
                className="w-full border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
              >
                <option value="">-- No Vendor --</option>
                {sortedVendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Purchase Date
              </label>
              <input
                type="date"
                disabled={!canEdit}
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>

            {entryMode === 'ITEM_WISE' && (
              <>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Product
                  </label>
                  <select
                    disabled={!canEdit}
                    value={productId}
                    onChange={(e) => setProductId(e.target.value)}
                    className="w-full border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
                  >
                    <option value="">-- Select Product --</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Quantity
                  </label>
                  <input
                    type="number"
                    step="any"
                    disabled={!canEdit}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                      Unit
                    </label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      className="w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                      Unit Price (₹)
                    </label>
                    <input
                      type="number"
                      step="any"
                      disabled={!canEdit}
                      value={unitPrice}
                      onChange={(e) => setUnitPrice(e.target.value)}
                      className="w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Notes
              </label>
              <textarea
                rows={4}
                disabled={!canEdit}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
