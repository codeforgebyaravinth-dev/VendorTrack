'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCheck,
  CheckCircle2,
  Copy,
  FilePlus2,
  Plus,
  Save,
  Trash2,
  XCircle,
} from 'lucide-react';
import { InlineAttachmentThumb } from '@/components/InlineAttachmentThumb';
import { apiFetch } from '@/lib/api';
import {
  Attachment,
  Order,
  OrderStatus,
  Product,
  User,
  Vendor,
} from '@/lib/types';

export function OrderDetailPage({
  orderId,
  user,
  vendors,
  products,
  onBack,
  onOpenVendor,
  onOpenProduct,
  onRepeatOrder,
  onPreviewAttachment,
  onUpdated,
}: {
  orderId: string;
  user: User;
  vendors: Vendor[];
  products: Product[];
  onBack: () => void;
  onOpenVendor: (vendorId: string) => void;
  onOpenProduct: (productId: string) => void;
  onRepeatOrder: (order: Order) => void;
  onPreviewAttachment: (att: Attachment) => void;
  onUpdated: () => void;
}) {
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  const [vendorId, setVendorId] = useState('');
  const [orderDate, setOrderDate] = useState('');
  const [expectedDate, setExpectedDate] = useState('');
  const [notes, setNotes] = useState('');

  // Add items / convert paper slip state
  const [showAddItems, setShowAddItems] = useState(false);
  const [newRows, setNewRows] = useState([
    { productId: '', orderedQty: '10', unit: 'pcs', expectedPrice: '' },
  ]);
  const [addingItems, setAddingItems] = useState(false);

  // Inline receive form state
  const [receiveQtys, setReceiveQtys] = useState<Record<string, string>>({});
  const [receivePrices, setReceivePrices] = useState<Record<string, string>>({});
  const [receiveNotes, setReceiveNotes] = useState('');
  const [markComplete, setMarkComplete] = useState(false);
  const [createPurchases, setCreatePurchases] = useState(true);
  const [receiptFiles, setReceiptFiles] = useState<File[]>([]);

  const [saving, setSaving] = useState(false);
  const [receiving, setReceiving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canEditOrder = user.isAdmin || user.canCreateOrder;
  const canReceive = user.isAdmin || user.canReceiveOrder;

  const sortedVendors = [...vendors].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<Order>(`/orders/${orderId}`);
      setOrder(data);
      setVendorId(data.vendorId);
      setOrderDate(data.orderDate.slice(0, 10));
      setExpectedDate(data.expectedDate ? data.expectedDate.slice(0, 10) : '');
      setNotes(data.notes || '');

      const qMap: Record<string, string> = {};
      const pMap: Record<string, string> = {};
      data.items.forEach((item) => {
        const rem = Math.max(
          0,
          Number(item.orderedQty) - Number(item.receivedQty),
        );
        qMap[item.id] = rem > 0 ? String(rem) : '';
        pMap[item.id] =
          item.expectedPrice !== null && item.expectedPrice !== undefined
            ? String(item.expectedPrice)
            : '';
      });
      setReceiveQtys(qMap);
      setReceivePrices(pMap);
      setMarkComplete(data.entryMode === 'IMAGE_NOTE');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      await apiFetch(`/orders/${orderId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          vendorId,
          orderDate: orderDate ? new Date(orderDate).toISOString() : undefined,
          expectedDate: expectedDate
            ? new Date(expectedDate).toISOString()
            : null,
          notes,
        }),
      });
      setFeedback('Order details updated.');
      await load();
      onUpdated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleAddItems = async (e: React.FormEvent) => {
    e.preventDefault();
    const valid = newRows.filter((r) => r.productId && Number(r.orderedQty) > 0);
    if (valid.length === 0) return;
    setAddingItems(true);
    setError(null);
    setFeedback(null);
    try {
      await apiFetch(`/orders/${orderId}/items`, {
        method: 'POST',
        body: JSON.stringify({
          items: valid.map((r) => ({
            productId: r.productId,
            orderedQty: Number(r.orderedQty),
            unit: r.unit || 'pcs',
            expectedPrice: r.expectedPrice ? Number(r.expectedPrice) : undefined,
          })),
        }),
      });
      setNewRows([{ productId: '', orderedQty: '10', unit: 'pcs', expectedPrice: '' }]);
      setShowAddItems(false);
      setFeedback('Items added to order.');
      await load();
      onUpdated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAddingItems(false);
    }
  };

  const handleFillAllRemaining = () => {
    if (!order) return;
    const next: Record<string, string> = {};
    order.items.forEach((item) => {
      const rem = Math.max(0, Number(item.orderedQty) - Number(item.receivedQty));
      next[item.id] = rem > 0 ? String(rem) : '';
    });
    setReceiveQtys(next);
    setMarkComplete(true);
  };

  const handleReceive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setReceiving(true);
    setFeedback(null);
    setError(null);
    try {
      const receiveItems = order.items
        .filter((item) => Number(receiveQtys[item.id] || 0) > 0)
        .map((item) => ({
          orderItemId: item.id,
          quantityReceived: Number(receiveQtys[item.id]),
          unitPrice: receivePrices[item.id]
            ? Number(receivePrices[item.id])
            : undefined,
        }));

      const updated = await apiFetch<Order>(`/orders/${order.id}/receive`, {
        method: 'POST',
        body: JSON.stringify({
          notes: receiveNotes || undefined,
          markComplete,
          createPurchases,
          items: receiveItems,
        }),
      });

      const latestReceiptId = updated.receipts?.[0]?.id;
      if (receiptFiles.length > 0 && latestReceiptId) {
        for (const f of receiptFiles) {
          const fd = new FormData();
          fd.append('file', f);
          fd.append('receiptId', latestReceiptId);
          await apiFetch('/attachments/upload', { method: 'POST', body: fd });
        }
      }

      setReceiveNotes('');
      setReceiptFiles([]);
      setFeedback('Order receipt recorded.');
      await load();
      onUpdated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setReceiving(false);
    }
  };

  const handleUploadOrderPhotos = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      for (const file of Array.from(fileList)) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('orderId', orderId);
        await apiFetch('/attachments/upload', { method: 'POST', body: fd });
      }
      setFeedback(`${fileList.length} order paper photo(s) uploaded.`);
      await load();
      onUpdated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const handleCancel = async () => {
    if (!confirm('Cancel this order?')) return;
    await apiFetch(`/orders/${orderId}/cancel`, { method: 'PATCH' });
    await load();
    onUpdated();
  };

  const handleDelete = async () => {
    if (!confirm('Delete this order permanently?')) return;
    await apiFetch(`/orders/${orderId}`, { method: 'DELETE' });
    onUpdated();
    onBack();
  };

  const statusBadge = (status: OrderStatus) => {
    const map: Record<OrderStatus, string> = {
      ORDERED: 'border-blue-300 bg-blue-50 text-blue-800',
      PARTIALLY_RECEIVED: 'border-amber-300 bg-amber-50 text-amber-800',
      RECEIVED: 'border-emerald-300 bg-emerald-50 text-emerald-800',
      CANCELLED: 'border-slate-300 bg-slate-100 text-slate-600',
    };
    return (
      <span
        className={`border px-2.5 py-1 text-xs font-bold uppercase ${map[status]}`}
      >
        {status.replace('_', ' ')}
      </span>
    );
  };

  if (loading && !order) {
    return (
      <div className="vt-card p-8 text-center text-sm text-slate-600">
        Loading order details...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="vt-card p-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 border border-slate-300 px-3 py-1.5 text-xs font-bold uppercase text-slate-800"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Orders
        </button>
        <p className="mt-4 text-sm text-red-600">{error || 'Order not found.'}</p>
      </div>
    );
  }

  const canReceiveNow =
    canReceive &&
    order.status !== 'RECEIVED' &&
    order.status !== 'CANCELLED';

  const canAddMoreItems =
    canEditOrder &&
    order.status !== 'RECEIVED' &&
    order.status !== 'CANCELLED';

  const itemNameMap = new Map(order.items.map((i) => [i.id, i]));

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="vt-card flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-slate-800 hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Orders
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-900">
                {order.orderNumber}
              </span>
              {statusBadge(order.status)}
            </div>
            <div className="text-xs text-slate-500">
              Vendor:{' '}
              <button
                onClick={() => onOpenVendor(order.vendor.id)}
                className="font-semibold text-indigo-700 hover:underline"
              >
                {order.vendor.name}
              </button>{' '}
              · Ordered {order.orderDate.slice(0, 10)}
              {order.expectedDate ? ` · Due ${order.expectedDate.slice(0, 10)}` : ''}
              {' · '}Created by {order.createdBy?.fullName || '-'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEditOrder && (
            <button
              onClick={() => onRepeatOrder(order)}
              className="inline-flex items-center gap-1.5 bg-indigo-700 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-white hover:bg-indigo-800"
            >
              <Copy className="h-3.5 w-3.5" /> Repeat Order
            </button>
          )}
          {canEditOrder &&
            order.status !== 'CANCELLED' &&
            order.status !== 'RECEIVED' && (
              <button
                onClick={handleCancel}
                className="inline-flex items-center gap-1 border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold uppercase text-amber-800 hover:bg-amber-100"
              >
                <XCircle className="h-3.5 w-3.5" /> Cancel
              </button>
            )}
          {canEditOrder && (
            <button
              onClick={handleDelete}
              className="inline-flex items-center gap-1 border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold uppercase text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          )}
        </div>
      </div>

      {canAddMoreItems && order.entryMode === 'IMAGE_NOTE' && order.items.length === 0 && !showAddItems && (
        <div className="vt-card flex flex-wrap items-center justify-between gap-3 border-l-4 border-l-amber-500 bg-amber-50/50 p-4">
          <div className="text-sm text-slate-800">
            <strong>Paper Order Slip:</strong> Convert this handwritten slip into tracked item rows to unlock partial/full receiving & automatic purchase updates.
          </div>
          <button
            type="button"
            onClick={() => setShowAddItems(true)}
            className="inline-flex items-center gap-1.5 bg-amber-600 px-3.5 py-2 text-xs font-bold uppercase text-white hover:bg-amber-700"
          >
            <FilePlus2 className="h-4 w-4" /> Convert Paper Slip to Items
          </button>
        </div>
      )}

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
        {/* Left: Edit Order + Paper Photos */}
        <div className="space-y-5 lg:col-span-5">
          <form onSubmit={handleSaveOrder} className="vt-card p-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                Order Details
              </h3>
              {canEditOrder && (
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
                  Vendor (A-Z)
                </label>
                <select
                  disabled={!canEditOrder}
                  value={vendorId}
                  onChange={(e) => setVendorId(e.target.value)}
                  className="w-full border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
                >
                  {sortedVendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Order Date
                  </label>
                  <input
                    type="date"
                    disabled={!canEditOrder}
                    value={orderDate}
                    onChange={(e) => setOrderDate(e.target.value)}
                    className="w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Expected Date
                  </label>
                  <input
                    type="date"
                    disabled={!canEditOrder}
                    value={expectedDate}
                    onChange={(e) => setExpectedDate(e.target.value)}
                    className="w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Order Note
                </label>
                <textarea
                  rows={3}
                  disabled={!canEditOrder}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                />
              </div>
            </div>
          </form>

          {/* Order Paper Photos */}
          <div className="vt-card p-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                Handwritten Order Photos ({order.attachments.length})
              </h3>
              {canEditOrder && (
                <label className="inline-flex cursor-pointer items-center gap-1 border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold uppercase text-slate-800 hover:bg-slate-100">
                  <Camera className="h-3.5 w-3.5" />
                  {uploading ? 'Uploading...' : 'Add Photos'}
                  <input
                    type="file"
                    multiple
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => handleUploadOrderPhotos(e.target.files)}
                  />
                </label>
              )}
            </div>

            {order.attachments.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-500">
                No order photos attached.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3">
                {order.attachments.map((att) => (
                  <InlineAttachmentThumb
                    key={att.id}
                    attachment={att}
                    onPreview={onPreviewAttachment}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Items + Add Items + Inline Receive + Receipt History */}
        <div className="space-y-5 lg:col-span-7">
          {(order.items.length > 0 || canAddMoreItems) && (
            <div className="vt-card p-5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                  Ordered Items & Fulfillment ({order.items.length})
                </h3>
                {canAddMoreItems && (
                  <button
                    type="button"
                    onClick={() => setShowAddItems(!showAddItems)}
                    className="inline-flex items-center gap-1 text-xs font-bold uppercase text-indigo-700 hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {showAddItems ? 'Close' : 'Add Items'}
                  </button>
                )}
              </div>

              {showAddItems && (
                <form
                  onSubmit={handleAddItems}
                  className="mt-3 space-y-2 border border-indigo-200 bg-indigo-50/40 p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-indigo-900">
                      Add Line Items to Order
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setNewRows([
                          ...newRows,
                          { productId: '', orderedQty: '10', unit: 'pcs', expectedPrice: '' },
                        ])
                      }
                      className="text-xs font-bold uppercase text-indigo-700 hover:underline"
                    >
                      + Row
                    </button>
                  </div>
                  {newRows.map((row, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <select
                        required
                        value={row.productId}
                        onChange={(e) => {
                          const next = [...newRows];
                          next[idx].productId = e.target.value;
                          const prod = products.find((p) => p.id === e.target.value);
                          if (prod) {
                            next[idx].unit = prod.latestUnit || prod.unit;
                            if (prod.latestPrice !== null && prod.latestPrice !== undefined) {
                              next[idx].expectedPrice = String(Number(prod.latestPrice));
                            }
                          }
                          setNewRows(next);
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
                        value={row.orderedQty}
                        onChange={(e) => {
                          const next = [...newRows];
                          next[idx].orderedQty = e.target.value;
                          setNewRows(next);
                        }}
                        placeholder="Qty"
                        className="col-span-2 border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={row.unit}
                        onChange={(e) => {
                          const next = [...newRows];
                          next[idx].unit = e.target.value;
                          setNewRows(next);
                        }}
                        placeholder="Unit"
                        className="col-span-2 border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        step="any"
                        value={row.expectedPrice}
                        onChange={(e) => {
                          const next = [...newRows];
                          next[idx].expectedPrice = e.target.value;
                          setNewRows(next);
                        }}
                        placeholder="Est. ₹"
                        className="col-span-3 border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={addingItems}
                      className="bg-indigo-700 px-3 py-1.5 text-xs font-bold uppercase text-white hover:bg-indigo-800"
                    >
                      {addingItems ? 'Adding...' : 'Save Items to Order'}
                    </button>
                  </div>
                </form>
              )}

              {order.items.length > 0 && (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-xs font-bold uppercase text-slate-500">
                        <th className="py-2 pr-3">Product</th>
                        <th className="py-2 pr-3">Ordered</th>
                        <th className="py-2 pr-3">Received</th>
                        <th className="py-2">Est. Price</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {order.items.map((item) => {
                        const ordered = Number(item.orderedQty);
                        const rec = Number(item.receivedQty);
                        const pct =
                          ordered > 0 ? Math.min(100, (rec / ordered) * 100) : 0;
                        return (
                          <tr key={item.id}>
                            <td className="py-2.5 pr-3">
                              <button
                                onClick={() => onOpenProduct(item.product.id)}
                                className="font-semibold text-indigo-700 hover:underline"
                              >
                                {item.product.name}
                              </button>
                              <div className="mt-1 h-1.5 w-32 bg-slate-200">
                                <div
                                  className="h-full bg-emerald-600"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </td>
                            <td className="py-2.5 pr-3">
                              {ordered} {item.unit}
                            </td>
                            <td className="py-2.5 pr-3 font-bold text-emerald-700">
                              {rec} {item.unit}
                            </td>
                            <td className="py-2.5">
                              {item.expectedPrice
                                ? `₹${item.expectedPrice}`
                                : '-'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Inline Receive Delivery Form */}
          {canReceiveNow && (
            <form onSubmit={handleReceive} className="vt-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <h3 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" /> Receive Delivery
                </h3>
                <div className="flex flex-wrap gap-2">
                  {order.items.length > 0 && (
                    <button
                      type="button"
                      onClick={handleFillAllRemaining}
                      className="inline-flex items-center gap-1 border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold uppercase text-emerald-800 hover:bg-emerald-100"
                    >
                      <CheckCheck className="h-3.5 w-3.5" /> Fill Remaining
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={receiving}
                    className="bg-emerald-700 px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {receiving ? 'Saving...' : 'Confirm Receipt'}
                  </button>
                </div>
              </div>

              {order.items.length > 0 && (
                <div className="mt-3 space-y-2">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-12 items-center gap-2 border border-slate-200 bg-slate-50 p-2 text-xs"
                    >
                      <div className="col-span-5">
                        <div className="font-semibold text-slate-900">
                          {item.product.name}
                        </div>
                        <div className="text-slate-500">
                          Remaining:{' '}
                          {Math.max(
                            0,
                            Number(item.orderedQty) - Number(item.receivedQty),
                          )}{' '}
                          {item.unit}
                        </div>
                      </div>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        placeholder="Qty now"
                        value={receiveQtys[item.id] ?? ''}
                        onChange={(e) =>
                          setReceiveQtys({
                            ...receiveQtys,
                            [item.id]: e.target.value,
                          })
                        }
                        className="col-span-3 border border-slate-300 bg-white px-2 py-1.5"
                      />
                      <input
                        type="number"
                        step="any"
                        min="0"
                        placeholder="Unit ₹"
                        value={receivePrices[item.id] ?? ''}
                        onChange={(e) =>
                          setReceivePrices({
                            ...receivePrices,
                            [item.id]: e.target.value,
                          })
                        }
                        className="col-span-4 border border-slate-300 bg-white px-2 py-1.5"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={receiveNotes}
                  onChange={(e) => setReceiveNotes(e.target.value)}
                  placeholder="Receiving note (e.g. partial batch 1)"
                  className="border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="file"
                  multiple
                  accept="image/*,.pdf"
                  onChange={(e) =>
                    setReceiptFiles(
                      e.target.files ? Array.from(e.target.files) : [],
                    )
                  }
                  className="border border-slate-300 p-1.5 text-xs text-slate-600"
                />
              </div>

              <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-700">
                <label className="flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={markComplete}
                    onChange={(e) => setMarkComplete(e.target.checked)}
                  />
                  Mark entire order RECEIVED
                </label>
                {order.items.length > 0 && (
                  <label className="flex items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={createPurchases}
                      onChange={(e) => setCreatePurchases(e.target.checked)}
                    />
                    Auto-record Purchase entries for priced items
                  </label>
                )}
              </div>
            </form>
          )}

          {/* Receiving History Timeline */}
          <div className="vt-card p-5">
            <h3 className="border-b border-slate-200 pb-2 text-xs font-bold uppercase tracking-wide text-slate-900">
              Receiving History ({order.receipts.length})
            </h3>
            {order.receipts.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-500">
                No deliveries received yet.
              </p>
            ) : (
              <div className="mt-2 divide-y divide-slate-200 text-sm">
                {order.receipts.map((rec) => (
                  <div key={rec.id} className="space-y-2 py-3">
                    <div className="flex items-center justify-between">
                      <div className="font-semibold text-slate-900">
                        {rec.receivedDate.slice(0, 10)} ·{' '}
                        {rec.receivedBy?.fullName || 'Staff'}
                      </div>
                      <span className="border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                        {rec.markComplete ? 'Full Receipt' : 'Batch Receipt'}
                      </span>
                    </div>
                    {rec.items && rec.items.length > 0 && (
                      <div className="flex flex-wrap gap-2 text-xs text-slate-700">
                        {rec.items.map((ri) => {
                          const ordItem = itemNameMap.get(ri.orderItemId);
                          return (
                            <span
                              key={ri.id}
                              className="border border-slate-200 bg-slate-50 px-2 py-0.5"
                            >
                              {ordItem?.product.name ?? 'Item'}:{' '}
                              <strong>
                                +{Number(ri.quantityReceived)} {ordItem?.unit ?? ''}
                              </strong>
                              {ri.unitPrice ? ` @ ₹${ri.unitPrice}` : ''}
                            </span>
                          );
                        })}
                      </div>
                    )}
                    {rec.notes && (
                      <div className="text-xs text-slate-600">{rec.notes}</div>
                    )}
                    {rec.attachments && rec.attachments.length > 0 && (
                      <div className="grid grid-cols-3 gap-2">
                        {rec.attachments.map((att) => (
                          <InlineAttachmentThumb
                            key={att.id}
                            attachment={att}
                            onPreview={onPreviewAttachment}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
