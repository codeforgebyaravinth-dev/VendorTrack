'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Download,
  Paperclip,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react';
import { PurchaseDetailPage } from '@/components/PurchaseDetailPage';
import { apiFetch, downloadProtectedFile } from '@/lib/api';
import {
  Attachment,
  EntryMode,
  Product,
  Purchase,
  PurchaseRecordType,
  User,
  Vendor,
} from '@/lib/types';

export interface PurchaseDraft {
  entryMode?: EntryMode;
  recordType?: PurchaseRecordType;
  vendorId?: string;
  productId?: string;
  quantity?: string;
  unit?: string;
  unitPrice?: string;
  billNumber?: string;
  notes?: string;
}

interface BillItemRow {
  productId: string;
  quantity: string;
  unit: string;
  unitPrice: string;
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
  const [typeFilter, setTypeFilter] = useState<'' | PurchaseRecordType>('');
  const [modeFilter, setModeFilter] = useState<'' | 'ITEM_WISE' | 'NEEDS_DETAILS'>('');
  const [staffFilter, setStaffFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Rapid desktop spreadsheet-style bar
  const [showRapidBar, setShowRapidBar] = useState(false);
  const [rapidVendorId, setRapidVendorId] = useState('');
  const [rapidType, setRapidType] = useState<PurchaseRecordType>('PURCHASE');
  const [rapidProductId, setRapidProductId] = useState('');
  const [rapidQty, setRapidQty] = useState('1');
  const [rapidUnit, setRapidUnit] = useState('kg');
  const [rapidPrice, setRapidPrice] = useState('');
  const [rapidBillNo, setRapidBillNo] = useState('');
  const [rapidSaving, setRapidSaving] = useState(false);
  const [rapidFeedback, setRapidFeedback] = useState<string | null>(null);

  // Modal state (supports multi-item Bill Entry & Photo/Note Slips + multi-photo)
  const [showModal, setShowModal] = useState(false);
  const [entryMode, setEntryMode] = useState<EntryMode>('ITEM_WISE');
  const [recordType, setRecordType] = useState<PurchaseRecordType>('PURCHASE');
  const [vendorId, setVendorId] = useState('');
  const [billNumber, setBillNumber] = useState('');
  const [gstPercent, setGstPercent] = useState('');
  const [discountNote, setDiscountNote] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [notes, setNotes] = useState('');
  const [billItems, setBillItems] = useState<BillItemRow[]>([
    { productId: '', quantity: '', unit: 'kg', unitPrice: '' },
  ]);
  const [files, setFiles] = useState<File[]>([]);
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
    setRecordType(initialDraft.recordType ?? 'PURCHASE');
    setVendorId(initialDraft.vendorId ?? '');
    setBillNumber(initialDraft.billNumber ?? '');
    setBillItems([
      {
        productId: initialDraft.productId ?? '',
        quantity: initialDraft.quantity ?? '',
        unit: initialDraft.unit ?? 'pcs',
        unitPrice: initialDraft.unitPrice ?? '',
      },
    ]);
    setNotes(initialDraft.notes ?? '');
    setPurchaseDate(new Date().toISOString().slice(0, 10));
    setShowModal(true);
    onClearDraft?.();
  }, [initialDraft, onClearDraft]);

  const sortedVendors = [...vendors].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  );

  const staffOptions = Array.from(
    new Map(
      purchases
        .filter((p) => p.createdBy)
        .map((p) => [p.createdBy!.id, p.createdBy!.fullName]),
    ).entries(),
  );

  const unprocessedSlipCount = purchases.filter(
    (p) => p.entryMode === 'IMAGE_NOTE' && !p.productId,
  ).length;

  const getRateDelta = (prodId: string, priceStr: string) => {
    const prod = products.find((p) => p.id === prodId);
    if (!prod || prod.latestPrice === null || prod.latestPrice === undefined) {
      return null;
    }
    const prev = Number(prod.latestPrice);
    const typed = Number(priceStr);
    const diff = priceStr && !Number.isNaN(typed) && typed > 0 ? typed - prev : null;
    return {
      prev,
      unit: prod.latestUnit || prod.unit,
      vendorName: prod.latestVendor?.name,
      diff,
    };
  };

  const handleRowProductChange = (idx: number, nextProdId: string) => {
    const prod = products.find((p) => p.id === nextProdId);
    const next = [...billItems];
    next[idx] = {
      ...next[idx],
      productId: nextProdId,
      unit: prod ? prod.latestUnit || prod.unit : next[idx].unit,
      unitPrice:
        prod &&
        prod.latestPrice !== null &&
        prod.latestPrice !== undefined &&
        !next[idx].unitPrice
          ? String(Number(prod.latestPrice))
          : next[idx].unitPrice,
    };
    setBillItems(next);
    if (prod?.latestVendor && !vendorId) {
      setVendorId(prod.latestVendor.id);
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
        unit: quickProductUnit.trim() || 'kg',
      }),
    });
    const next = [...billItems];
    const emptyIdx = next.findIndex((r) => !r.productId);
    if (emptyIdx >= 0) {
      next[emptyIdx] = {
        ...next[emptyIdx],
        productId: created.id,
        unit: created.unit,
      };
    } else {
      next.push({
        productId: created.id,
        quantity: '',
        unit: created.unit,
        unitPrice: '',
      });
    }
    setBillItems(next);
    setQuickProductName('');
    setAddingQuickProduct(false);
    onRefresh();
  };

  const handleRapidSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rapidProductId) return;
    setRapidSaving(true);
    setRapidFeedback(null);
    try {
      const prod = products.find((p) => p.id === rapidProductId);
      await apiFetch<Purchase>('/purchases', {
        method: 'POST',
        body: JSON.stringify({
          entryMode: 'ITEM_WISE',
          recordType: rapidType,
          vendorId: rapidVendorId || undefined,
          productId: rapidProductId,
          quantity: rapidQty ? Number(rapidQty) : undefined,
          unit: rapidUnit || prod?.unit || 'kg',
          unitPrice: rapidPrice ? Number(rapidPrice) : undefined,
          billNumber: rapidBillNo || undefined,
          purchaseDate: new Date().toISOString(),
        }),
      });
      setRapidFeedback(
        `Saved ${prod?.name ?? 'item'} (${rapidType === 'ENQUIRY' ? 'Enquiry' : 'Purchase'}). Ready for next entry.`,
      );
      setRapidProductId('');
      setRapidQty('1');
      setRapidPrice('');
      onRefresh();
    } catch (err) {
      setRapidFeedback((err as Error).message);
    } finally {
      setRapidSaving(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      let targetPurchaseId: string | null = null;
      const validRows = billItems.filter((r) => r.productId);

      if (entryMode === 'ITEM_WISE') {
        if (validRows.length === 0) {
          throw new Error('Select at least one product for Item-Wise entry.');
        }
        if (validRows.length > 1) {
          const billRes = await apiFetch<{
            primaryPurchaseId: string | null;
          }>('/purchases/bulk-bill', {
            method: 'POST',
            body: JSON.stringify({
              recordType,
              vendorId: vendorId || undefined,
              billNumber: billNumber || undefined,
              purchaseDate: new Date(purchaseDate).toISOString(),
              notes: notes || undefined,
              items: validRows.map((r) => ({
                productId: r.productId,
                quantity: r.quantity ? Number(r.quantity) : undefined,
                unit: r.unit || 'pcs',
                unitPrice: r.unitPrice ? Number(r.unitPrice) : undefined,
                gstPercent: gstPercent ? Number(gstPercent) : undefined,
                discountNote: discountNote.trim() || undefined,
              })),
            }),
          });
          targetPurchaseId = billRes.primaryPurchaseId;
        } else {
          const r = validRows[0];
          const created = await apiFetch<Purchase>('/purchases', {
            method: 'POST',
            body: JSON.stringify({
              entryMode: 'ITEM_WISE',
              recordType,
              billNumber: billNumber || undefined,
              vendorId: vendorId || undefined,
              productId: r.productId,
              quantity: r.quantity ? Number(r.quantity) : undefined,
              unit: r.unit || 'pcs',
              unitPrice: r.unitPrice ? Number(r.unitPrice) : undefined,
              gstPercent: gstPercent ? Number(gstPercent) : undefined,
              discountNote: discountNote.trim() || undefined,
              purchaseDate: new Date(purchaseDate).toISOString(),
              notes: notes || undefined,
            }),
          });
          targetPurchaseId = created.id;
        }
      } else {
        const created = await apiFetch<Purchase>('/purchases', {
          method: 'POST',
          body: JSON.stringify({
            entryMode: 'IMAGE_NOTE',
            recordType,
            billNumber: billNumber || undefined,
            vendorId: vendorId || undefined,
            gstPercent: gstPercent ? Number(gstPercent) : undefined,
            discountNote: discountNote.trim() || undefined,
            purchaseDate: new Date(purchaseDate).toISOString(),
            notes: notes || undefined,
          }),
        });
        targetPurchaseId = created.id;
      }

      if (files.length > 0 && targetPurchaseId) {
        for (const f of files) {
          const fd = new FormData();
          fd.append('file', f);
          fd.append('purchaseId', targetPurchaseId);
          await apiFetch('/attachments/upload', { method: 'POST', body: fd });
        }
      }

      setShowModal(false);
      setVendorId('');
      setBillNumber('');
      setGstPercent('');
      setDiscountNote('');
      setBillItems([{ productId: '', quantity: '', unit: 'kg', unitPrice: '' }]);
      setNotes('');
      setFiles([]);
      onRefresh();
      if (targetPurchaseId) onSelectPurchase(targetPurchaseId);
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
          setRecordType(p.recordType ?? 'PURCHASE');
          setVendorId(p.vendorId || '');
          setBillNumber(p.billNumber || '');
          setBillItems([
            {
              productId: p.productId || '',
              quantity: p.quantity ? String(Number(p.quantity)) : '',
              unit: p.unit || p.product?.unit || 'pcs',
              unitPrice: p.unitPrice ? String(Number(p.unitPrice)) : '',
            },
          ]);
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
    if (typeFilter && (p.recordType ?? 'PURCHASE') !== typeFilter) return false;
    if (modeFilter === 'ITEM_WISE' && p.entryMode !== 'ITEM_WISE') return false;
    if (
      modeFilter === 'NEEDS_DETAILS' &&
      !(p.entryMode === 'IMAGE_NOTE' && !p.productId)
    ) {
      return false;
    }
    if (staffFilter && p.createdBy?.id !== staffFilter) return false;
    if (fromDate && p.purchaseDate.slice(0, 10) < fromDate) return false;
    if (toDate && p.purchaseDate.slice(0, 10) > toDate) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const qNoHash = q.replace(/^#+/, '');
      if (q === '#') {
        if (!p.billNumber && !p.batchId && !(p.notes || '').includes('#')) {
          return false;
        }
      } else {
        const hay = [
          p.vendor?.name,
          p.product?.name,
          p.product?.brand?.name,
          p.billNumber,
          p.billNumber ? `#${p.billNumber}` : null,
          p.batchId,
          p.notes,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q) && (!qNoHash || !hay.includes(qNoHash))) {
          return false;
        }
      }
    }
    return true;
  });

  const duplicateMatch =
    entryMode === 'ITEM_WISE' && vendorId && billItems[0]?.productId
      ? purchases.find(
          (p) =>
            p.vendorId === vendorId &&
            p.productId === billItems[0].productId &&
            p.purchaseDate.slice(0, 10) === purchaseDate,
        )
      : undefined;

  const billSubTotal = billItems.reduce((sum, r) => {
    const q = Number(r.quantity);
    const p = Number(r.unitPrice);
    if (!Number.isNaN(q) && !Number.isNaN(p) && q > 0 && p > 0) {
      return sum + q * p;
    }
    return sum;
  }, 0);
  const gstMultiplier = 1 + ((Number(gstPercent) > 0 ? Number(gstPercent) : 0) / 100);
  const billEstimatedTotal = Number((billSubTotal * gstMultiplier).toFixed(2));

  const buildExportQuery = () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (vendorFilter) params.set('vendorId', vendorFilter);
    if (typeFilter) params.set('recordType', typeFilter);
    if (modeFilter === 'ITEM_WISE') params.set('entryMode', 'ITEM_WISE');
    if (modeFilter === 'NEEDS_DETAILS') params.set('needsDetails', 'true');
    if (staffFilter) params.set('createdById', staffFilter);
    if (fromDate) params.set('fromDate', fromDate);
    if (toDate) params.set('toDate', toDate);
    const qs = params.toString();
    return qs ? `?${qs}` : '';
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (filtered.length > 0 && filtered.every((p) => selectedIds.has(p.id))) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((p) => p.id)));
    }
  };

  const exportSelectedCsv = () => {
    const rows = filtered.filter((p) => selectedIds.has(p.id));
    if (rows.length === 0) return;
    const csv = [
      ['Date', 'Type', 'Bill #', 'Vendor', 'Product', 'Qty', 'Unit', 'Unit Price', 'Total', 'Notes'].join(','),
      ...rows.map((p) =>
        [
          p.purchaseDate.slice(0, 10),
          p.recordType,
          p.billNumber || '',
          p.vendor?.name || '',
          p.product?.name || 'Slip Photo / Note',
          p.quantity ?? '',
          p.unit || '',
          p.unitPrice ?? '',
          p.totalPrice ?? '',
          p.notes || '',
        ]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(','),
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vendortrack-purchases-selected.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Purchases & Rate Enquiries ({filtered.length})
          </h2>
          <p className="text-xs text-slate-500">
            Log multi-item vendor bills, daily rate enquiries, or snap handwritten slips to transcribe later.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(user.isAdmin || user.canCreatePurchase) && (
            <button
              onClick={() => setShowRapidBar(!showRapidBar)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                showRapidBar
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Zap className="h-3.5 w-3.5" /> Quick Sheet Bar
            </button>
          )}
          {(user.isAdmin || user.canExport) && (
            <>
              <button
                onClick={() =>
                  downloadProtectedFile(
                    `/reports/purchases/excel${buildExportQuery()}`,
                    'vendortrack-purchases.xlsx',
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> PDF
              </button>
            </>
          )}
          {(user.isAdmin || user.canCreatePurchase) && (
            <button
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> New Bill / Purchase
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Rapid Keyboard Entry Bar */}
      {showRapidBar && (
        <form
          onSubmit={handleRapidSubmit}
          className="vt-card space-y-2 border-l-4 border-l-indigo-700 p-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-indigo-800">
              Rapid Keyboard Entry (Stay on Screen for Back-to-Back Items)
            </span>
            {rapidFeedback && (
              <span className="text-xs font-semibold text-emerald-700">
                {rapidFeedback}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-12">
            <select
              value={rapidVendorId}
              onChange={(e) => setRapidVendorId(e.target.value)}
              className="border border-slate-300 bg-white px-2 py-2 text-xs sm:col-span-2"
            >
              <option value="">Vendor (A-Z)</option>
              {sortedVendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
            <select
              value={rapidType}
              onChange={(e) =>
                setRapidType(e.target.value as PurchaseRecordType)
              }
              className="border border-slate-300 bg-white px-2 py-2 text-xs sm:col-span-1"
            >
              <option value="PURCHASE">Buy</option>
              <option value="ENQUIRY">Enquiry</option>
            </select>
            <select
              required
              value={rapidProductId}
              onChange={(e) => {
                const pid = e.target.value;
                setRapidProductId(pid);
                const prod = products.find((p) => p.id === pid);
                if (prod) {
                  setRapidUnit(prod.latestUnit || prod.unit);
                  if (prod.latestPrice !== null && prod.latestPrice !== undefined) {
                    setRapidPrice(String(Number(prod.latestPrice)));
                  }
                  if (!rapidVendorId && prod.latestVendor) {
                    setRapidVendorId(prod.latestVendor.id);
                  }
                }
              }}
              className="border border-slate-300 bg-white px-2 py-2 text-xs sm:col-span-3"
            >
              <option value="">Select Product *</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              step="any"
              placeholder="Qty"
              value={rapidQty}
              onChange={(e) => setRapidQty(e.target.value)}
              className="border border-slate-300 px-2 py-2 text-xs sm:col-span-1"
            />
            <input
              type="text"
              placeholder="Unit"
              value={rapidUnit}
              onChange={(e) => setRapidUnit(e.target.value)}
              className="border border-slate-300 px-2 py-2 text-xs sm:col-span-1"
            />
            <input
              type="number"
              step="any"
              placeholder="Price ₹"
              value={rapidPrice}
              onChange={(e) => setRapidPrice(e.target.value)}
              className="border border-slate-300 px-2 py-2 text-xs sm:col-span-1"
            />
            <input
              type="text"
              placeholder="Bill #"
              value={rapidBillNo}
              onChange={(e) => setRapidBillNo(e.target.value)}
              className="border border-slate-300 px-2 py-2 text-xs sm:col-span-1"
            />
            <button
              type="submit"
              disabled={rapidSaving || !rapidProductId}
              className="bg-indigo-700 px-3 py-2 text-xs font-bold uppercase text-white hover:bg-indigo-800 disabled:opacity-50 sm:col-span-2"
            >
              {rapidSaving ? 'Saving...' : 'Save & Next'}
            </button>
          </div>
          {rapidProductId && (() => {
            const delta = getRateDelta(rapidProductId, rapidPrice);
            if (!delta) return null;
            return (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-600">
                  Last rate: <strong>₹{delta.prev.toFixed(2)}/{delta.unit}</strong>
                  {delta.vendorName ? ` (${delta.vendorName})` : ''}
                </span>
                {delta.diff !== null && delta.diff !== 0 && (
                  <span
                    className={`border px-2 py-0.5 font-bold ${
                      delta.diff > 0
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    }`}
                  >
                    {delta.diff > 0
                      ? `↑ ₹${delta.diff.toFixed(2)} higher than last`
                      : `↓ ₹${Math.abs(delta.diff).toFixed(2)} lower — Best Rate!`}
                  </span>
                )}
              </div>
            );
          })()}
        </form>
      )}

      {/* OrderTime-style Filters + Batch Action */}
      <div className="vt-card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setTypeFilter('');
                setModeFilter('');
              }}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                !typeFilter && !modeFilter
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              All ({purchases.length})
            </button>
            <button
              onClick={() => setTypeFilter(typeFilter === 'PURCHASE' ? '' : 'PURCHASE')}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                typeFilter === 'PURCHASE'
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Purchases
            </button>
            <button
              onClick={() => setTypeFilter(typeFilter === 'ENQUIRY' ? '' : 'ENQUIRY')}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                typeFilter === 'ENQUIRY'
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Rate Enquiries
            </button>
            <button
              onClick={() =>
                setModeFilter(modeFilter === 'NEEDS_DETAILS' ? '' : 'NEEDS_DETAILS')
              }
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                modeFilter === 'NEEDS_DETAILS'
                  ? 'bg-amber-600 text-white'
                  : 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
            >
              Unprocessed Photo Slips ({unprocessedSlipCount})
            </button>
          </div>

          {selectedIds.size > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-blue-700">
                {selectedIds.size} selected
              </span>
              <button
                type="button"
                onClick={exportSelectedCsv}
                className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
              >
                Batch Export CSV
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search item, vendor, bill #, note..."
            className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm transition focus:border-blue-500 focus:bg-white focus:outline-none"
          />
          <select
            value={vendorFilter}
            onChange={(e) => setVendorFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Vendors (A-Z)</option>
            {sortedVendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          <select
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Staff</option>
            {staffOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* OrderTime-style Clickable Table */}
      <div className="vt-card overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50/90 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <tr>
              <th className="w-10 px-4 py-3">
                <input
                  type="checkbox"
                  checked={filtered.length > 0 && filtered.every((p) => selectedIds.has(p.id))}
                  onChange={toggleSelectAll}
                  aria-label="Select all purchases"
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
              </th>
              <th className="px-4 py-3">Date & Status</th>
              <th className="px-4 py-3">Vendor</th>
              <th className="px-4 py-3">Item / Mode</th>
              <th className="px-4 py-3">Qty</th>
              <th className="px-4 py-3">Unit Price</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Notes & Photo</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {filtered.map((p) => {
              const isSelected = selectedIds.has(p.id);
              return (
              <tr
                key={p.id}
                onClick={() => onSelectPurchase(p.id)}
                className={`cursor-pointer transition ${
                  isSelected
                    ? 'bg-blue-50/35 ring-1 ring-inset ring-blue-500'
                    : 'hover:bg-slate-50/80'
                }`}
              >
                <td
                  className="px-4 py-3.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelect(p.id)}
                    aria-label={`Select purchase ${p.id}`}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                </td>
                <td className="whitespace-nowrap px-4 py-3.5">
                  <div className="text-xs font-medium text-slate-600">
                    {p.purchaseDate.slice(0, 10)}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        p.recordType === 'ENQUIRY'
                          ? 'bg-purple-50 text-purple-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          p.recordType === 'ENQUIRY'
                            ? 'bg-purple-500'
                            : 'bg-emerald-500'
                        }`}
                      />
                      {p.recordType === 'ENQUIRY' ? 'Enquiry' : 'Purchase'}
                    </span>
                    {p.billNumber && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        #{p.billNumber}
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3.5 font-semibold text-slate-900">
                  <div>{p.vendor?.name || '-'}</div>
                  {p.createdBy?.fullName && (
                    <div className="text-[11px] font-normal text-slate-400">
                      by {p.createdBy.fullName}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3.5">
                  {p.product ? (
                    <div>
                      <div className="font-semibold text-blue-700">
                        {p.product.name}
                      </div>
                      {p.product.brand && (
                        <div className="text-xs text-slate-400">
                          {p.product.brand.name}
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                      Slip Photo / Note
                    </span>
                  )}
                </td>
                <td className="px-4 py-3.5 text-slate-700">
                  {p.quantity !== null && p.quantity !== undefined
                    ? `${Number(p.quantity)} ${p.unit || ''}`
                    : '-'}
                </td>
                <td className="px-4 py-3.5 font-bold text-slate-900">
                  {p.unitPrice !== null && p.unitPrice !== undefined
                    ? `₹${Number(p.unitPrice).toFixed(2)}`
                    : '-'}
                </td>
                <td className="px-4 py-3.5 text-slate-700">
                  {p.totalPrice !== null && p.totalPrice !== undefined
                    ? `₹${Number(p.totalPrice).toFixed(2)}`
                    : '-'}
                </td>
                <td className="px-4 py-3.5">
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
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-blue-600 hover:bg-blue-50"
                        >
                          <Paperclip className="h-3 w-3" /> {att.originalName}
                        </button>
                      ))}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3.5 text-right">
                  <div className="inline-flex items-center gap-1">
                    {(user.isAdmin || user.canDeletePurchase) && (
                      <button
                        onClick={(e) => handleDelete(e, p.id)}
                        className="rounded-lg p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                        title="Delete purchase"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </div>
                </td>
              </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={9} className="py-10 text-center text-slate-500">
                  No purchases match the selected filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Multi-Item Bill & Photo Slip Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleCreate}
            className="vt-card max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto p-6 shadow-2xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold uppercase tracking-wide text-slate-900">
                New Purchase / Rate Enquiry
              </h3>
              <div className="flex border border-slate-300 bg-slate-100">
                <button
                  type="button"
                  onClick={() => setRecordType('PURCHASE')}
                  className={`px-3 py-1 text-xs font-bold uppercase ${
                    recordType === 'PURCHASE'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600'
                  }`}
                >
                  Actual Purchase
                </button>
                <button
                  type="button"
                  onClick={() => setRecordType('ENQUIRY')}
                  className={`px-3 py-1 text-xs font-bold uppercase ${
                    recordType === 'ENQUIRY'
                      ? 'bg-indigo-700 text-white'
                      : 'text-slate-600'
                  }`}
                >
                  Rate Enquiry
                </button>
              </div>
            </div>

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
                Item-Wise Bill ({billItems.length} row{billItems.length > 1 ? 's' : ''})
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
                Photo / Note Slip Only
              </button>
            </div>

            {error && (
              <p className="border border-red-300 bg-red-50 p-2 text-sm text-red-700">
                {error}
              </p>
            )}

            {duplicateMatch && (
              <div className="flex items-center gap-2 border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  Similar entry already exists for this vendor & item on {purchaseDate}{' '}
                  ({duplicateMatch.unitPrice ? `₹${duplicateMatch.unitPrice}` : 'slip'}).
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                    Vendor (A-Z)
                  </label>
                  {(user.isAdmin || user.canManageCatalog) && (
                    <button
                      type="button"
                      onClick={() => setAddingQuickVendor(!addingQuickVendor)}
                      className="text-[11px] font-bold uppercase text-indigo-700 hover:underline"
                    >
                      {addingQuickVendor ? 'Cancel' : '+ Quick'}
                    </button>
                  )}
                </div>
                {addingQuickVendor ? (
                  <div className="flex gap-1">
                    <input
                      type="text"
                      placeholder="Vendor name"
                      value={quickVendorName}
                      onChange={(e) => setQuickVendorName(e.target.value)}
                      className="min-w-0 flex-1 border border-slate-300 px-2 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={handleQuickCreateVendor}
                      className="bg-slate-900 px-2.5 py-2 text-xs font-bold uppercase text-white"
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
                    <option value="">-- Optional --</option>
                    {sortedVendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                  Date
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
                  Bill / Chalan #
                </label>
                <input
                  type="text"
                  placeholder="Optional invoice #"
                  value={billNumber}
                  onChange={(e) => setBillNumber(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {entryMode === 'ITEM_WISE' && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
                    Bill Items ({billItems.length})
                  </span>
                  <div className="flex gap-3">
                    {(user.isAdmin || user.canManageCatalog) && (
                      <button
                        type="button"
                        onClick={() => setAddingQuickProduct(!addingQuickProduct)}
                        className="text-xs font-semibold uppercase text-slate-700 hover:underline"
                      >
                        {addingQuickProduct ? 'Cancel Item' : '+ Quick New Item'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setBillItems([
                          ...billItems,
                          { productId: '', quantity: '', unit: 'kg', unitPrice: '' },
                        ])
                      }
                      className="text-xs font-bold uppercase text-indigo-700 hover:underline"
                    >
                      + Add Item Row
                    </button>
                  </div>
                </div>

                {addingQuickProduct && (
                  <div className="flex gap-2 border border-slate-200 bg-slate-50 p-2.5">
                    <input
                      type="text"
                      placeholder="New item name"
                      value={quickProductName}
                      onChange={(e) => setQuickProductName(e.target.value)}
                      className="flex-1 border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Unit"
                      value={quickProductUnit}
                      onChange={(e) => setQuickProductUnit(e.target.value)}
                      className="w-20 border border-slate-300 bg-white px-2 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={handleQuickCreateProduct}
                      className="bg-slate-900 px-3 py-1.5 text-xs font-bold uppercase text-white"
                    >
                      Add
                    </button>
                  </div>
                )}

                {billItems.map((row, idx) => {
                  const delta = row.productId
                    ? getRateDelta(row.productId, row.unitPrice)
                    : null;
                  return (
                    <div
                      key={idx}
                      className="space-y-1.5 border border-slate-200 bg-slate-50 p-2.5"
                    >
                      <div className="grid grid-cols-12 items-center gap-2">
                        <select
                          required
                          value={row.productId}
                          onChange={(e) =>
                            handleRowProductChange(idx, e.target.value)
                          }
                          className="col-span-5 border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        >
                          <option value="">-- Product * --</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} {p.brand ? `(${p.brand.name})` : ''}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="any"
                          placeholder="Qty"
                          value={row.quantity}
                          onChange={(e) => {
                            const next = [...billItems];
                            next[idx] = { ...row, quantity: e.target.value };
                            setBillItems(next);
                          }}
                          className="col-span-2 border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          placeholder="Unit"
                          value={row.unit}
                          onChange={(e) => {
                            const next = [...billItems];
                            next[idx] = { ...row, unit: e.target.value };
                            setBillItems(next);
                          }}
                          className="col-span-2 border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        />
                        <input
                          type="number"
                          step="any"
                          placeholder="Price ₹"
                          value={row.unitPrice}
                          onChange={(e) => {
                            const next = [...billItems];
                            next[idx] = { ...row, unitPrice: e.target.value };
                            setBillItems(next);
                          }}
                          className="col-span-2 border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        />
                        {billItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setBillItems(billItems.filter((_, i) => i !== idx))
                            }
                            className="col-span-1 flex justify-center text-slate-400 hover:text-red-700"
                            title="Remove row"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      {delta && (
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="text-slate-600">
                            Last: ₹{delta.prev.toFixed(2)}/{delta.unit}
                            {delta.vendorName ? ` · ${delta.vendorName}` : ''}
                          </span>
                          {delta.diff !== null && delta.diff !== 0 && (
                            <span
                              className={`border px-1.5 py-0.5 font-bold ${
                                delta.diff > 0
                                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                                  : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              }`}
                            >
                              {delta.diff > 0
                                ? `↑ +₹${delta.diff.toFixed(2)}`
                                : `↓ -₹${Math.abs(delta.diff).toFixed(2)} Best`}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {billEstimatedTotal > 0 && (
                  <div className="text-right text-xs font-bold text-slate-800">
                    Bill Total: ₹{billEstimatedTotal.toFixed(2)}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                  GST % (Optional)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="100"
                  value={gstPercent}
                  onChange={(e) => setGstPercent(e.target.value)}
                  placeholder="e.g. 5 or 18"
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                  Discount / CD Note
                </label>
                <input
                  type="text"
                  value={discountNote}
                  onChange={(e) => setDiscountNote(e.target.value)}
                  placeholder="e.g. 2% CD"
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                Note
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Write purchase note, +2% CD, pack size, or chalan details..."
                className="w-full border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                Upload Bill / Slip Photos (Multiple Supported)
              </label>
              <input
                type="file"
                multiple
                accept="image/*,.pdf"
                onChange={(e) =>
                  setFiles(e.target.files ? Array.from(e.target.files) : [])
                }
                className="w-full border border-slate-300 p-1.5 text-sm text-slate-600"
              />
              {files.length > 0 && (
                <p className="mt-1 text-xs font-semibold text-emerald-700">
                  {files.length} file(s) selected for upload
                </p>
              )}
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
                {submitting
                  ? 'Saving...'
                  : entryMode === 'ITEM_WISE' && billItems.length > 1
                    ? `Save ${billItems.length} Bill Items`
                    : 'Save Entry'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
