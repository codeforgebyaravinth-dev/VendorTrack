'use client';

import { useEffect, useState } from 'react';
import {
  ChevronRight,
  Clock,
  Download,
  MoreHorizontal,
  Paperclip,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { OrderDetailPage } from '@/components/OrderDetailPage';
import { apiFetch, downloadProtectedFile } from '@/lib/api';
import {
  Attachment,
  EntryMode,
  Order,
  OrderStatus,
  Product,
  User,
  Vendor,
} from '@/lib/types';

export interface OrderDraft {
  entryMode?: EntryMode;
  vendorId?: string;
  notes?: string;
  items?: Array<{
    productId: string;
    orderedQty: string;
    unit: string;
    expectedPrice: string;
  }>;
}

export function OrdersPanel({
  user,
  orders,
  vendors,
  products,
  selectedOrderId,
  initialDraft,
  onClearDraft,
  onSelectOrder,
  onOpenVendor,
  onOpenProduct,
  onRefresh,
  onPreviewAttachment,
}: {
  user: User;
  orders: Order[];
  vendors: Vendor[];
  products: Product[];
  selectedOrderId: string | null;
  initialDraft?: OrderDraft | null;
  onClearDraft?: () => void;
  onSelectOrder: (id: string | null) => void;
  onOpenVendor: (vendorId: string) => void;
  onOpenProduct: (productId: string) => void;
  onRefresh: () => void;
  onPreviewAttachment: (att: Attachment) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [vendorFilter, setVendorFilter] = useState<string>('');
  const [modeFilter, setModeFilter] = useState<'' | 'PAPER_SLIPS' | 'OVERDUE'>('');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [showCreate, setShowCreate] = useState(false);
  const [entryMode, setEntryMode] = useState<EntryMode>('ITEM_WISE');
  const [vendorId, setVendorId] = useState('');
  const [orderDate, setOrderDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [expectedDate, setExpectedDate] = useState('');
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [items, setItems] = useState<
    Array<{
      productId: string;
      orderedQty: string;
      unit: string;
      expectedPrice: string;
    }>
  >([{ productId: '', orderedQty: '10', unit: 'pcs', expectedPrice: '' }]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Quick inline vendor create
  const [addingQuickVendor, setAddingQuickVendor] = useState(false);
  const [quickVendorName, setQuickVendorName] = useState('');

  useEffect(() => {
    if (!initialDraft) return;
    setEntryMode(initialDraft.entryMode ?? 'ITEM_WISE');
    setVendorId(initialDraft.vendorId ?? '');
    setNotes(initialDraft.notes ?? '');
    setOrderDate(new Date().toISOString().slice(0, 10));
    setExpectedDate('');
    setItems(
      initialDraft.items && initialDraft.items.length > 0
        ? initialDraft.items
        : [{ productId: '', orderedQty: '10', unit: 'pcs', expectedPrice: '' }],
    );
    setShowCreate(true);
    onClearDraft?.();
  }, [initialDraft, onClearDraft]);

  const sortedVendors = [...vendors].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  );

  const todayYmd = new Date().toISOString().slice(0, 10);
  const isOrderOverdue = (o: Order) =>
    Boolean(o.expectedDate) &&
    o.expectedDate!.slice(0, 10) < todayYmd &&
    o.status !== 'RECEIVED' &&
    o.status !== 'CANCELLED';

  const paperSlipsCount = orders.filter(
    (o) => o.entryMode === 'IMAGE_NOTE' && o.items.length === 0,
  ).length;
  const overdueCount = orders.filter(isOrderOverdue).length;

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

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const created = await apiFetch<Order>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          entryMode,
          vendorId,
          orderDate: new Date(orderDate).toISOString(),
          expectedDate: expectedDate
            ? new Date(expectedDate).toISOString()
            : undefined,
          notes: notes || undefined,
          items:
            entryMode === 'ITEM_WISE'
              ? items
                  .filter((i) => i.productId && Number(i.orderedQty) > 0)
                  .map((i) => ({
                    productId: i.productId,
                    orderedQty: Number(i.orderedQty),
                    unit: i.unit || 'pcs',
                    expectedPrice: i.expectedPrice
                      ? Number(i.expectedPrice)
                      : undefined,
                  }))
              : undefined,
        }),
      });

      if (files.length > 0) {
        for (const f of files) {
          const fd = new FormData();
          fd.append('file', f);
          fd.append('orderId', created.id);
          await apiFetch('/attachments/upload', { method: 'POST', body: fd });
        }
      }

      setShowCreate(false);
      setVendorId('');
      setExpectedDate('');
      setNotes('');
      setFiles([]);
      setItems([
        { productId: '', orderedQty: '10', unit: 'pcs', expectedPrice: '' },
      ]);
      onRefresh();
      onSelectOrder(created.id);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (selectedOrderId) {
    return (
      <OrderDetailPage
        orderId={selectedOrderId}
        user={user}
        vendors={vendors}
        products={products}
        onBack={() => onSelectOrder(null)}
        onOpenVendor={onOpenVendor}
        onOpenProduct={onOpenProduct}
        onRepeatOrder={(o) => {
          onSelectOrder(null);
          setEntryMode(o.entryMode);
          setVendorId(o.vendorId);
          setNotes(o.notes || '');
          setOrderDate(new Date().toISOString().slice(0, 10));
          setExpectedDate('');
          setItems(
            o.items.length > 0
              ? o.items.map((i) => ({
                  productId: i.productId,
                  orderedQty: String(Number(i.orderedQty)),
                  unit: i.unit,
                  expectedPrice: i.expectedPrice
                    ? String(Number(i.expectedPrice))
                    : '',
                }))
              : [
                  {
                    productId: '',
                    orderedQty: '10',
                    unit: 'pcs',
                    expectedPrice: '',
                  },
                ],
          );
          setShowCreate(true);
        }}
        onPreviewAttachment={onPreviewAttachment}
        onUpdated={onRefresh}
      />
    );
  }

  const filtered = orders.filter((o) => {
    if (statusFilter && o.status !== statusFilter) return false;
    if (vendorFilter && o.vendorId !== vendorFilter) return false;
    if (
      modeFilter === 'PAPER_SLIPS' &&
      !(o.entryMode === 'IMAGE_NOTE' && o.items.length === 0)
    ) {
      return false;
    }
    if (modeFilter === 'OVERDUE' && !isOrderOverdue(o)) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const qNoHash = q.replace(/^#+/, '');
      const hay = [
        o.orderNumber,
        `#${o.orderNumber}`,
        o.vendor.name,
        o.notes,
        ...o.items.map((i) => i.product.name),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (q !== '#' && !hay.includes(q) && (!qNoHash || !hay.includes(qNoHash))) {
        return false;
      }
    }
    return true;
  });

  const estimatedOrderTotal = items.reduce((sum, r) => {
    const q = Number(r.orderedQty);
    const p = Number(r.expectedPrice);
    if (!Number.isNaN(q) && !Number.isNaN(p) && q > 0 && p > 0) {
      return sum + q * p;
    }
    return sum;
  }, 0);

  const statusBadge = (status: OrderStatus) => {
    const map: Record<OrderStatus, { dot: string; chip: string; label: string }> = {
      ORDERED: {
        dot: 'bg-sky-500',
        chip: 'bg-sky-50 text-sky-700',
        label: 'Ordered',
      },
      PARTIALLY_RECEIVED: {
        dot: 'bg-purple-500',
        chip: 'bg-purple-50 text-purple-700',
        label: 'Partially Received',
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

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (filtered.length > 0 && filtered.every((o) => selectedIds.has(o.id))) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((o) => o.id)));
    }
  };

  const exportSelectedCsv = () => {
    const rows = filtered.filter((o) => selectedIds.has(o.id));
    if (rows.length === 0) return;
    const csv = [
      ['Order Number', 'Vendor', 'Order Date', 'Expected Date', 'Status', 'Items / Note'].join(','),
      ...rows.map((o) => {
        const itemsTxt =
          o.items.length > 0
            ? o.items.map((i) => `${i.product.name} (${i.receivedQty}/${i.orderedQty} ${i.unit})`).join('; ')
            : o.notes || 'Paper slip';
        return [o.orderNumber, o.vendor.name, o.orderDate.slice(0, 10), o.expectedDate?.slice(0, 10) || '', o.status, itemsTxt]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(',');
      }),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vendortrack-orders-selected.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Purchasing Orders ({filtered.length})
          </h2>
          <p className="text-xs text-slate-500">
            Track pending vendor orders, paper slips, due dates, and partial/full deliveries.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(user.isAdmin || user.canExport) && (
            <>
              <button
                onClick={() =>
                  downloadProtectedFile(
                    '/reports/orders/excel',
                    'vendortrack-orders.xlsx',
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> Excel
              </button>
              <button
                onClick={() =>
                  downloadProtectedFile(
                    '/reports/orders/pdf',
                    'vendortrack-orders.pdf',
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> PDF
              </button>
            </>
          )}
          {(user.isAdmin || user.canCreateOrder) && (
            <button
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> New Order
            </button>
          )}
        </div>
      </div>

      {/* OrderTime-style Toolbar & Queue Filters */}
      <div className="vt-card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                setStatusFilter('');
                setModeFilter('');
              }}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                !statusFilter && !modeFilter
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              All ({orders.length})
            </button>
            <button
              onClick={() =>
                setModeFilter(modeFilter === 'OVERDUE' ? '' : 'OVERDUE')
              }
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                modeFilter === 'OVERDUE'
                  ? 'bg-red-600 text-white'
                  : 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
              }`}
            >
              Overdue ({overdueCount})
            </button>
            <button
              onClick={() =>
                setModeFilter(modeFilter === 'PAPER_SLIPS' ? '' : 'PAPER_SLIPS')
              }
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                modeFilter === 'PAPER_SLIPS'
                  ? 'bg-amber-600 text-white'
                  : 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
            >
              Paper Slips ({paperSlipsCount})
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order #, vendor, item, note..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/60 py-2 pl-9 pr-3 text-sm transition focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={vendorFilter}
            onChange={(e) => setVendorFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Vendors (A-Z)</option>
            {sortedVendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="ORDERED">Ordered</option>
            <option value="PARTIALLY_RECEIVED">Partially Received</option>
            <option value="RECEIVED">Received</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {/* OrderTime-style Scannable Data Table */}
      <div className="vt-card overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50/90 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <tr>
              <th className="w-10 px-4 py-3">
                <input
                  type="checkbox"
                  checked={filtered.length > 0 && filtered.every((o) => selectedIds.has(o.id))}
                  onChange={toggleSelectAll}
                  aria-label="Select all orders"
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
              </th>
              <th className="px-4 py-3">Order #</th>
              <th className="px-4 py-3">Vendor</th>
              <th className="px-4 py-3">Items / Slip Note</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Due Date</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {filtered.map((order) => {
              const overdue = isOrderOverdue(order);
              const isSelected = selectedIds.has(order.id);
              return (
                <tr
                  key={order.id}
                  onClick={() => onSelectOrder(order.id)}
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
                      onChange={() => toggleSelect(order.id)}
                      aria-label={`Select order ${order.orderNumber}`}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-slate-800">
                    {order.orderNumber}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-slate-900">
                    {order.vendor.name}
                  </td>
                  <td className="max-w-xs px-4 py-3.5">
                    {order.items.length > 0 ? (
                      <div className="space-y-0.5">
                        <div className="truncate font-medium text-slate-700">
                          {order.items
                            .map(
                              (i) =>
                                `${i.product.name} (${Number(i.receivedQty)}/${Number(i.orderedQty)} ${i.unit})`,
                            )
                            .join(', ')}
                        </div>
                        {order.notes && (
                          <div className="truncate text-xs text-slate-400">
                            {order.notes}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-600">
                        {order.notes || 'Paper photo / slip order'}
                      </span>
                    )}
                    {order.attachments.length > 0 && (
                      <div
                        className="mt-1 flex flex-wrap gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {order.attachments.map((att) => (
                          <button
                            key={att.id}
                            onClick={() => onPreviewAttachment(att)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-blue-600 hover:bg-blue-50"
                          >
                            <Paperclip className="h-3 w-3" /> {att.originalName}
                          </button>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-600">
                    {order.orderDate.slice(0, 10)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                    {order.expectedDate ? (
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          overdue ? 'text-red-600' : 'text-slate-600'
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        {order.expectedDate.slice(0, 10)}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {statusBadge(order.status)}
                      {overdue && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                          Overdue
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right">
                    <span className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50">
                      {order.status !== 'RECEIVED' && order.status !== 'CANCELLED'
                        ? 'Receive'
                        : 'View'}
                      <MoreHorizontal className="h-4 w-4 text-slate-400" />
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                  No orders found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Create Order Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleCreateOrder}
            className="vt-card max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto p-6 shadow-2xl"
          >
            <h3 className="border-b border-slate-200 pb-3 text-base font-bold uppercase tracking-wide text-slate-900">
              Create Order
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
                Item-Wise Order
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
                Paper Photo / Note
              </button>
            </div>

            {error && (
              <p className="border border-red-300 bg-red-50 p-2 text-sm text-red-700">
                {error}
              </p>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                    Vendor * (A-Z)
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
                    required
                    value={vendorId}
                    onChange={(e) => setVendorId(e.target.value)}
                    className="w-full border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- Select Vendor --</option>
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
                  Order Date
                </label>
                <input
                  type="date"
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                  Expected Delivery
                </label>
                <input
                  type="date"
                  value={expectedDate}
                  onChange={(e) => setExpectedDate(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {entryMode === 'ITEM_WISE' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
                    Order Items (Auto-fills latest rate)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setItems([
                        ...items,
                        {
                          productId: '',
                          orderedQty: '10',
                          unit: 'pcs',
                          expectedPrice: '',
                        },
                      ])
                    }
                    className="text-xs font-bold uppercase text-indigo-700 hover:underline"
                  >
                    + Add Row
                  </button>
                </div>
                {items.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-12 items-center gap-2">
                    <select
                      required
                      value={row.productId}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].productId = e.target.value;
                        const prod = products.find(
                          (p) => p.id === e.target.value,
                        );
                        if (prod) {
                          next[idx].unit = prod.latestUnit || prod.unit;
                          if (
                            prod.latestPrice !== null &&
                            prod.latestPrice !== undefined
                          ) {
                            next[idx].expectedPrice = String(
                              Number(prod.latestPrice),
                            );
                          }
                        }
                        setItems(next);
                      }}
                      className="col-span-5 border border-slate-300 bg-white px-2 py-1.5 text-xs"
                    >
                      <option value="">Product *</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="any"
                      required
                      placeholder="Qty"
                      value={row.orderedQty}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].orderedQty = e.target.value;
                        setItems(next);
                      }}
                      className="col-span-2 border border-slate-300 px-2 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Unit"
                      value={row.unit}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].unit = e.target.value;
                        setItems(next);
                      }}
                      className="col-span-2 border border-slate-300 px-2 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      step="any"
                      placeholder="Est. ₹"
                      value={row.expectedPrice}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].expectedPrice = e.target.value;
                        setItems(next);
                      }}
                      className="col-span-2 border border-slate-300 px-2 py-1.5 text-xs"
                    />
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setItems(items.filter((_, i) => i !== idx))
                        }
                        className="col-span-1 flex justify-center text-slate-400 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
                {estimatedOrderTotal > 0 && (
                  <div className="text-right text-xs font-bold text-slate-800">
                    Estimated Order Total: ₹{estimatedOrderTotal.toFixed(2)}
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                Note
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Write order note or reference..."
                className="w-full border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                Upload Handwritten Order Photos (Multiple Supported)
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
                  {files.length} file(s) selected
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="border border-slate-300 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="bg-indigo-700 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white hover:bg-indigo-800"
              >
                {submitting ? 'Creating...' : 'Create Order'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
