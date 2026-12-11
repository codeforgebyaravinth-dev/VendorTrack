'use client';

import { useEffect, useState } from 'react';
import { ChevronRight, Download, Paperclip, Plus, Trash2 } from 'lucide-react';
import { PurchaseDetailPage } from '@/components/PurchaseDetailPage';
import { apiFetch, downloadProtectedFile } from '@/lib/api';
import {
  Attachment,
  EntryMode,
  Product,
  Purchase,
  User,
  Vendor,
} from '@/lib/types';

export interface PurchaseDraft {
  entryMode?: EntryMode;
  vendorId?: string;
  productId?: string;
  quantity?: string;
  unit?: string;
  unitPrice?: string;
  notes?: string;
}

export function PurchasesPanel({
  user,
  purchases,
  vendors,
  products,
  selectedPurchaseId,
  initialDraft,
  onClearDraft,
  onSelectPurchase,
  onOpenVendor,
  onOpenProduct,
  onRefresh,
  onPreviewAttachment,
}: {
  user: User;
  purchases: Purchase[];
  vendors: Vendor[];
  products: Product[];
  selectedPurchaseId: string | null;
  initialDraft?: PurchaseDraft | null;
  onClearDraft?: () => void;
  onSelectPurchase: (id: string | null) => void;
  onOpenVendor: (vendorId: string) => void;
  onOpenProduct: (productId: string) => void;
  onRefresh: () => void;
  onPreviewAttachment: (att: Attachment) => void;
}) {
  const [search, setSearch] = useState('');
  const [vendorFilter, setVendorFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [entryMode, setEntryMode] = useState<EntryMode>('ITEM_WISE');
  const [vendorId, setVendorId] = useState('');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [unitPrice, setUnitPrice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Inline quick-create Vendor / Product
  const [addingQuickVendor, setAddingQuickVendor] = useState(false);
  const [quickVendorName, setQuickVendorName] = useState('');
  const [addingQuickProduct, setAddingQuickProduct] = useState(false);
  const [quickProductName, setQuickProductName] = useState('');
  const [quickProductUnit, setQuickProductUnit] = useState('kg');

  useEffect(() => {
    if (!initialDraft) return;
    setEntryMode(initialDraft.entryMode ?? 'ITEM_WISE');
    setVendorId(initialDraft.vendorId ?? '');
    setProductId(initialDraft.productId ?? '');
    setQuantity(initialDraft.quantity ?? '');
    setUnit(initialDraft.unit ?? 'pcs');
    setUnitPrice(initialDraft.unitPrice ?? '');
    setNotes(initialDraft.notes ?? '');
    setPurchaseDate(new Date().toISOString().slice(0, 10));
    setShowModal(true);
    onClearDraft?.();
  }, [initialDraft, onClearDraft]);

  const sortedVendors = [...vendors].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  );

  const selectedProd = products.find((p) => p.id === productId);

  const handleProductChange = (nextId: string) => {
    setProductId(nextId);
    const prod = products.find((p) => p.id === nextId);
    if (prod) {
      setUnit(prod.latestUnit || prod.unit);
      if (prod.latestPrice !== null && prod.latestPrice !== undefined && !unitPrice) {
        setUnitPrice(String(Number(prod.latestPrice)));
      }
      if (prod.latestVendor && !vendorId) {
        setVendorId(prod.latestVendor.id);
      }
    }
  };

  const handleQuickCreateVendor = async () => {
    if (!quickVendorName.trim()) return;
    const created = await apiFetch<Vendor>('/vendors', {
      method: 'POST',
      body: JSON.stringify({ name: quickVendorName.trim() }),
    });
    setVendorId(created.id);
    setQuickVendorName('');
    setAddingQuickVendor(false);
    onRefresh();
  };

  const handleQuickCreateProduct = async () => {
    if (!quickProductName.trim()) return;
    const created = await apiFetch<Product>('/products', {
      method: 'POST',
      body: JSON.stringify({
        name: quickProductName.trim(),
        unit: quickProductUnit.trim() || 'pcs',
      }),
    });
    setProductId(created.id);
    setUnit(created.unit);
    setQuickProductName('');
    setAddingQuickProduct(false);
    onRefresh();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const created = await apiFetch<Purchase>('/purchases', {
        method: 'POST',
        body: JSON.stringify({
          entryMode,
          vendorId: vendorId || undefined,
          productId: entryMode === 'ITEM_WISE' ? productId : undefined,
          quantity:
            entryMode === 'ITEM_WISE' && quantity ? Number(quantity) : undefined,
          unit: entryMode === 'ITEM_WISE' ? unit : undefined,
          unitPrice:
            entryMode === 'ITEM_WISE' && unitPrice
              ? Number(unitPrice)
              : undefined,
          purchaseDate: new Date(purchaseDate).toISOString(),
          notes: notes || undefined,
        }),
      });

      if (file) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('purchaseId', created.id);
        await apiFetch('/attachments/upload', { method: 'POST', body: fd });
      }

      setShowModal(false);
      setVendorId('');
      setProductId('');
      setQuantity('');
      setUnitPrice('');
      setNotes('');
      setFile(null);
      onRefresh();
      onSelectPurchase(created.id);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm('Delete this purchase record?')) return;
    await apiFetch(`/purchases/${id}`, { method: 'DELETE' });
    onRefresh();
  };

  if (selectedPurchaseId) {
    return (
      <PurchaseDetailPage
        purchaseId={selectedPurchaseId}
        user={user}
        vendors={vendors}
        products={products}
        onBack={() => onSelectPurchase(null)}
        onOpenVendor={onOpenVendor}
        onOpenProduct={onOpenProduct}
        onRepeatPurchase={(p) => {
          onSelectPurchase(null);
          setEntryMode(p.entryMode);
          setVendorId(p.vendorId || '');
          setProductId(p.productId || '');
          setQuantity(p.quantity ? String(Number(p.quantity)) : '');
          setUnit(p.unit || p.product?.unit || 'pcs');
          setUnitPrice(p.unitPrice ? String(Number(p.unitPrice)) : '');
          setNotes(p.notes || '');
          setPurchaseDate(new Date().toISOString().slice(0, 10));
          setShowModal(true);
        }}
        onPreviewAttachment={onPreviewAttachment}
        onUpdated={onRefresh}
      />
    );
  }

  const filtered = purchases.filter((p) => {
    if (vendorFilter && p.vendorId !== vendorFilter) return false;
    if (fromDate && p.purchaseDate.slice(0, 10) < fromDate) return false;
    if (toDate && p.purchaseDate.slice(0, 10) > toDate) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = [
        p.vendor?.name,
        p.product?.name,
        p.product?.brand?.name,
        p.notes,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const buildExportQuery = () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (vendorFilter) params.set('vendorId', vendorFilter);
    if (fromDate) params.set('fromDate', fromDate);
    if (toDate) params.set('toDate', toDate);
    const qs = params.toString();
    return qs ? `?${qs}` : '';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold uppercase tracking-wide text-slate-900">
            Purchases ({filtered.length})
          </h2>
          <p className="text-xs text-slate-500">
            Click any purchase row to view details, edit, upload bill photos, or repeat.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(user.isAdmin || user.canExport) && (
            <>
              <button
                onClick={() =>
                  downloadProtectedFile(
                    `/reports/purchases/excel${buildExportQuery()}`,
                    'vendortrack-purchases.xlsx',
                  )
                }
                className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-700 shadow-xs hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> Excel
              </button>
              <button
                onClick={() =>
                  downloadProtectedFile(
                    `/reports/purchases/pdf${buildExportQuery()}`,
                    'vendortrack-purchases.pdf',
                  )
                }
                className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-700 shadow-xs hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> PDF
              </button>
            </>
          )}
          {(user.isAdmin || user.canCreatePurchase) && (
            <button
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1.5 bg-indigo-700 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white shadow-xs hover:bg-indigo-800"
            >
              <Plus className="h-4 w-4" /> New Purchase
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="vt-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-4">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search product, vendor, note..."
          className="border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-700 focus:outline-none"
        />
        <select
          value={vendorFilter}
          onChange={(e) => setVendorFilter(e.target.value)}
          className="border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-700 focus:outline-none"
        >
          <option value="">All Vendors (A-Z)</option>
          {sortedVendors.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-700 focus:outline-none"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-700 focus:outline-none"
        />
      </div>

      {/* Clickable Table */}
      <div className="vt-card overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-100 text-left text-xs font-bold uppercase tracking-wide text-slate-600">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Vendor</th>
              <th className="px-4 py-3">Item / Mode</th>
              <th className="px-4 py-3">Qty</th>
              <th className="px-4 py-3">Unit Price</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Notes & Photo</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filtered.map((p) => (
              <tr
                key={p.id}
                onClick={() => onSelectPurchase(p.id)}
                className="cursor-pointer hover:bg-indigo-50/40"
              >
                <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                  {p.purchaseDate.slice(0, 10)}
                </td>
                <td className="px-4 py-3 font-semibold text-slate-900">
                  {p.vendor?.name || '-'}
                </td>
                <td className="px-4 py-3">
                  {p.product ? (
                    <div>
                      <div className="font-semibold text-indigo-700">
                        {p.product.name}
                      </div>
                      {p.product.brand && (
                        <div className="text-xs text-slate-500">
                          {p.product.brand.name}
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                      Image / Note
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {p.quantity !== null && p.quantity !== undefined
                    ? `${Number(p.quantity)} ${p.unit || ''}`
                    : '-'}
                </td>
                <td className="px-4 py-3 font-bold text-slate-900">
                  {p.unitPrice !== null && p.unitPrice !== undefined
                    ? `₹${Number(p.unitPrice).toFixed(2)}`
                    : '-'}
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {p.totalPrice !== null && p.totalPrice !== undefined
                    ? `₹${Number(p.totalPrice).toFixed(2)}`
                    : '-'}
                </td>
                <td className="px-4 py-3">
                  <div className="max-w-xs truncate text-xs text-slate-600">
                    {p.notes || ''}
                  </div>
                  {p.attachments.length > 0 && (
                    <div
                      className="mt-1 flex flex-wrap gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {p.attachments.map((att) => (
                        <button
                          key={att.id}
                          onClick={() => onPreviewAttachment(att)}
                          className="inline-flex items-center gap-1 border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs text-indigo-700 hover:bg-indigo-50"
                        >
                          <Paperclip className="h-3 w-3" /> {att.originalName}
                        </button>
                      ))}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1">
                    {(user.isAdmin || user.canDeletePurchase) && (
                      <button
                        onClick={(e) => handleDelete(e, p.id)}
                        className="border border-transparent p-1 text-slate-400 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                        title="Delete purchase"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-500">
                  No purchases match the selected filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* New Purchase Modal with Inline Quick-Create */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleCreate}
            className="vt-card max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto p-6 shadow-2xl"
          >
            <h3 className="border-b border-slate-200 pb-3 text-base font-bold uppercase tracking-wide text-slate-900">
              New Purchase
            </h3>

            <div className="grid grid-cols-2 border border-slate-300 bg-slate-100">
              <button
                type="button"
                onClick={() => setEntryMode('ITEM_WISE')}
                className={`py-2 text-xs font-bold uppercase tracking-wide ${
                  entryMode === 'ITEM_WISE'
                    ? 'bg-indigo-700 text-white'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                Item-Wise Entry
              </button>
              <button
                type="button"
                onClick={() => setEntryMode('IMAGE_NOTE')}
                className={`py-2 text-xs font-bold uppercase tracking-wide ${
                  entryMode === 'IMAGE_NOTE'
                    ? 'bg-indigo-700 text-white'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                Photo / Note Only
              </button>
            </div>

            {error && (
              <p className="border border-red-300 bg-red-50 p-2 text-sm text-red-700">
                {error}
              </p>
            )}

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                  Vendor (Alphabetical A-Z)
                </label>
                {(user.isAdmin || user.canManageCatalog) && (
                  <button
                    type="button"
                    onClick={() => setAddingQuickVendor(!addingQuickVendor)}
                    className="text-[11px] font-bold uppercase text-indigo-700 hover:underline"
                  >
                    {addingQuickVendor ? 'Cancel' : '+ Quick Vendor'}
                  </button>
                )}
              </div>
              {addingQuickVendor ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="New vendor name"
                    value={quickVendorName}
                    onChange={(e) => setQuickVendorName(e.target.value)}
                    className="flex-1 border border-slate-300 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleQuickCreateVendor}
                    className="bg-slate-900 px-3 py-2 text-xs font-bold uppercase text-white"
                  >
                    Add
                  </button>
                </div>
              ) : (
                <select
                  value={vendorId}
                  onChange={(e) => setVendorId(e.target.value)}
                  className="w-full border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-700 focus:outline-none"
                >
                  <option value="">-- Select Vendor (optional) --</option>
                  {sortedVendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {entryMode === 'ITEM_WISE' && (
              <>
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                      Product *
                    </label>
                    {(user.isAdmin || user.canManageCatalog) && (
                      <button
                        type="button"
                        onClick={() => setAddingQuickProduct(!addingQuickProduct)}
                        className="text-[11px] font-bold uppercase text-indigo-700 hover:underline"
                      >
                        {addingQuickProduct ? 'Cancel' : '+ Quick Item'}
                      </button>
                    )}
                  </div>
                  {addingQuickProduct ? (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="New item name"
                        value={quickProductName}
                        onChange={(e) => setQuickProductName(e.target.value)}
                        className="flex-1 border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Unit"
                        value={quickProductUnit}
                        onChange={(e) => setQuickProductUnit(e.target.value)}
                        className="w-20 border border-slate-300 px-2 py-2 text-sm"
                      />
                      <button
                        type="button"
                        onClick={handleQuickCreateProduct}
                        className="bg-slate-900 px-3 py-2 text-xs font-bold uppercase text-white"
                      >
                        Add
                      </button>
                    </div>
                  ) : (
                    <select
                      required
                      value={productId}
                      onChange={(e) => handleProductChange(e.target.value)}
                      className="w-full border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-700 focus:outline-none"
                    >
                      <option value="">-- Select Product --</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} {p.brand ? `(${p.brand.name})` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                  {selectedProd?.latestPrice && (
                    <div className="mt-1 text-xs text-indigo-700">
                      Last recorded: ₹{Number(selectedProd.latestPrice).toFixed(2)}{' '}
                      / {selectedProd.latestUnit || selectedProd.unit}
                      {selectedProd.latestVendor
                        ? ` from ${selectedProd.latestVendor.name}`
                        : ''}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                      Quantity
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                      Unit
                    </label>
                    <input
                      type="text"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      className="w-full border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                      Unit Price (₹)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={unitPrice}
                      onChange={(e) => setUnitPrice(e.target.value)}
                      className="w-full border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                Purchase Date
              </label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                Note
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Write purchase note or bill details..."
                className="w-full border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                Upload Bill / Slip Photo
              </label>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full border border-slate-300 p-1.5 text-sm text-slate-600"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="border border-slate-300 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="bg-indigo-700 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white hover:bg-indigo-800 disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Save Purchase'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
