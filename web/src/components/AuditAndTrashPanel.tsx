'use client';

import { useCallback, useEffect, useState } from 'react';
import { History, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { AuditLogEntry, TrashResponse } from '@/lib/types';

export function AuditAndTrashPanel({
  onRestored,
}: {
  onRestored: () => Promise<void> | void;
}) {
  const [subTab, setSubTab] = useState<'audit' | 'trash'>('audit');
  const [entityFilter, setEntityFilter] = useState('');
  const [search, setSearch] = useState('');
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [trash, setTrash] = useState<TrashResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (subTab === 'audit') {
        const params = new URLSearchParams();
        if (entityFilter) params.set('entityType', entityFilter);
        if (search.trim()) params.set('search', search.trim());
        params.set('limit', '80');
        const res = await apiFetch<AuditLogEntry[]>(
          `/audit-logs?${params.toString()}`,
        );
        setLogs(res);
      } else {
        const res = await apiFetch<TrashResponse>('/trash');
        setTrash(res);
      }
    } finally {
      setLoading(false);
    }
  }, [subTab, entityFilter, search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRestore = async (
    entityType: 'PURCHASE' | 'ORDER' | 'VENDOR' | 'PRODUCT',
    id: string,
    label: string,
  ) => {
    setMsg(null);
    await apiFetch(`/trash/${entityType}/${id}/restore`, { method: 'POST' });
    setMsg(`Restored ${label}`);
    await loadData();
    await onRestored();
  };

  const trashTotal =
    (trash?.purchases.length ?? 0) +
    (trash?.orders.length ?? 0) +
    (trash?.vendors.length ?? 0) +
    (trash?.products.length ?? 0);

  return (
    <div className="space-y-4">
      <div className="vt-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex gap-2">
          <button
            onClick={() => setSubTab('audit')}
            className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-bold uppercase ${
              subTab === 'audit'
                ? 'border-indigo-700 bg-indigo-700 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <History className="h-3.5 w-3.5" /> Staff Activity Log
          </button>
          <button
            onClick={() => setSubTab('trash')}
            className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-bold uppercase ${
              subTab === 'trash'
                ? 'border-indigo-700 bg-indigo-700 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" /> Recycle Bin
          </button>
        </div>

        <button
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold uppercase text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {msg && (
        <div className="border border-emerald-300 bg-emerald-50 p-3 text-sm font-medium text-emerald-900">
          {msg}
        </div>
      )}

      {subTab === 'audit' ? (
        <div className="vt-card p-5">
          <div className="mb-4 flex flex-wrap gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search activity, user, action..."
              className="min-w-[220px] flex-1 border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Categories</option>
              <option value="PURCHASE">Purchases</option>
              <option value="ORDER">Orders</option>
              <option value="VENDOR">Vendors</option>
              <option value="PRODUCT">Items</option>
              <option value="USER">Staff & Permissions</option>
              <option value="BACKUP">Backup & Restore</option>
            </select>
          </div>

          {loading ? (
            <p className="text-sm text-slate-500">Loading activity logs...</p>
          ) : logs.length === 0 ? (
            <p className="text-sm text-slate-500">No audit activity recorded yet.</p>
          ) : (
            <div className="overflow-x-auto border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Time</th>
                    <th className="px-3 py-2.5">Staff / Actor</th>
                    <th className="px-3 py-2.5">Action</th>
                    <th className="px-3 py-2.5">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-500">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {log.actor?.fullName || 'System'}
                      </td>
                      <td className="px-3 py-2">
                        <span className="border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                          {log.entityType} · {log.action}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-700">{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="vt-card space-y-4 p-5">
          {loading ? (
            <p className="text-sm text-slate-500">Loading deleted records...</p>
          ) : trashTotal === 0 ? (
            <p className="text-sm text-slate-500">
              Recycle bin is empty. Deleted bills, orders, vendors, or items will appear here for 1-click recovery.
            </p>
          ) : (
            <>
              {trash?.purchases.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between border border-slate-200 bg-slate-50 px-4 py-3"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      [Purchase] {p.product?.name || 'Photo Slip'}{' '}
                      {p.billNumber ? `(#${p.billNumber})` : ''}
                    </div>
                    <div className="text-xs text-slate-500">
                      {p.vendor?.name || 'No Vendor'} · Deleted{' '}
                      {new Date(p.deletedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      handleRestore('PURCHASE', p.id, p.product?.name || 'purchase')
                    }
                    className="inline-flex items-center gap-1 bg-indigo-700 px-3 py-1.5 text-xs font-bold uppercase text-white hover:bg-indigo-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Restore
                  </button>
                </div>
              ))}
              {trash?.orders.map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between border border-slate-200 bg-slate-50 px-4 py-3"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      [Order] {o.orderNumber} · {o.vendor.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      Deleted {new Date(o.deletedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    onClick={() => handleRestore('ORDER', o.id, o.orderNumber)}
                    className="inline-flex items-center gap-1 bg-indigo-700 px-3 py-1.5 text-xs font-bold uppercase text-white hover:bg-indigo-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Restore
                  </button>
                </div>
              ))}
              {trash?.vendors.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between border border-slate-200 bg-slate-50 px-4 py-3"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      [Vendor] {v.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      Deleted {new Date(v.deletedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    onClick={() => handleRestore('VENDOR', v.id, v.name)}
                    className="inline-flex items-center gap-1 bg-indigo-700 px-3 py-1.5 text-xs font-bold uppercase text-white hover:bg-indigo-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Restore
                  </button>
                </div>
              ))}
              {trash?.products.map((pr) => (
                <div
                  key={pr.id}
                  className="flex items-center justify-between border border-slate-200 bg-slate-50 px-4 py-3"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      [Item] {pr.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      Deleted {new Date(pr.deletedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    onClick={() => handleRestore('PRODUCT', pr.id, pr.name)}
                    className="inline-flex items-center gap-1 bg-indigo-700 px-3 py-1.5 text-xs font-bold uppercase text-white hover:bg-indigo-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Restore
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
