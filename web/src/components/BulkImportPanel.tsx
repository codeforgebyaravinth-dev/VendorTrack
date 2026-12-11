'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { apiFetch, downloadProtectedFile } from '@/lib/api';
import { ImportJob, User, Vendor } from '@/lib/types';

interface ImportPreviewResponse {
  type: 'VENDORS' | 'PRODUCTS' | 'PURCHASES';
  fileName: string;
  sheetNames: string[];
  detectedColumns: string[];
  totalRows: number;
  validRows: number;
  errorRows: number;
  sampleRows: Array<Record<string, unknown>>;
  errors: Array<{ row: number; sheet?: string; error: string }>;
}

export function BulkImportPanel({
  user,
  vendors,
  onImported,
}: {
  user: User;
  vendors: Vendor[];
  onImported: () => void;
}) {
  const canImport = user.isAdmin || user.canBulkImport;
  const canExport = user.isAdmin || user.canExport;

  // Export filter state
  const [purVendorId, setPurVendorId] = useState('');
  const [purFromDate, setPurFromDate] = useState('');
  const [purToDate, setPurToDate] = useState('');
  const [ordStatus, setOrdStatus] = useState('');

  // Import state
  const [type, setType] = useState<'VENDORS' | 'PRODUCTS' | 'PURCHASES'>(
    'PURCHASES',
  );
  const [file, setFile] = useState<File | null>(null);
  const [sheetName, setSheetName] = useState('');
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [jobs, setJobs] = useState<ImportJob[]>([]);
  const [errorModalJob, setErrorModalJob] = useState<ImportJob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    const data = await apiFetch<ImportJob[]>('/imports');
    setJobs(data);
    return data;
  }, []);

  useEffect(() => {
    loadJobs().catch(() => undefined);
  }, [loadJobs]);

  // Auto-poll while any job is PENDING or PROCESSING
  useEffect(() => {
    const hasActive = jobs.some(
      (j) => j.status === 'PENDING' || j.status === 'PROCESSING',
    );
    if (!hasActive) return;
    const timer = setInterval(async () => {
      const updated = await loadJobs().catch(() => []);
      const stillActive = updated.some(
        (j) => j.status === 'PENDING' || j.status === 'PROCESSING',
      );
      if (!stillActive) {
        onImported();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [jobs, loadJobs, onImported]);

  const sortedVendors = [...vendors].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  );

  const runExport = async (path: string, filename: string) => {
    setExportError(null);
    try {
      await downloadProtectedFile(path, filename);
    } catch (err) {
      setExportError((err as Error).message);
    }
  };

  const buildPurchasesQuery = () => {
    const p = new URLSearchParams();
    if (purVendorId) p.set('vendorId', purVendorId);
    if (purFromDate) p.set('fromDate', purFromDate);
    if (purToDate) p.set('toDate', purToDate);
    const qs = p.toString();
    return qs ? `?${qs}` : '';
  };

  const handlePreview = async (overrideSheet?: string) => {
    if (!file) return;
    setPreviewing(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const targetSheet =
        overrideSheet !== undefined ? overrideSheet : sheetName;
      const qs = targetSheet
        ? `?sheetName=${encodeURIComponent(targetSheet)}`
        : '';
      const res = await apiFetch<ImportPreviewResponse>(
        `/imports/${type}/preview${qs}`,
        { method: 'POST', body: fd },
      );
      setPreview(res);
    } catch (err) {
      setError((err as Error).message);
      setPreview(null);
    } finally {
      setPreviewing(false);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const qs = sheetName
        ? `?sheetName=${encodeURIComponent(sheetName)}`
        : '';
      await apiFetch(`/imports/${type}${qs}`, { method: 'POST', body: fd });
      setFile(null);
      setSheetName('');
      setPreview(null);
      await loadJobs();
      onImported();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Bulk Export Center */}
      {canExport && (
        <div className="vt-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold uppercase tracking-wide text-slate-900">
                <FileSpreadsheet className="h-5 w-5 text-indigo-700" /> Bulk
                Export Center (Excel & PDF)
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Download formatted Excel spreadsheets or printable PDF reports
                for your records and backups.
              </p>
            </div>
            <button
              onClick={() =>
                runExport(
                  '/reports/all/excel',
                  'vendortrack-master-backup.xlsx',
                )
              }
              className="inline-flex items-center gap-1.5 bg-slate-900 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white hover:bg-slate-800"
            >
              <Download className="h-4 w-4" /> Export All Data (.xlsx)
            </button>
          </div>

          {exportError && (
            <p className="mt-3 border border-red-300 bg-red-50 p-2 text-sm text-red-700">
              {exportError}
            </p>
          )}

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Purchases Export Card */}
            <div className="border border-slate-300 bg-slate-50 p-4">
              <div className="font-bold uppercase tracking-wide text-slate-900 text-xs">
                Purchases Report
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <select
                  value={purVendorId}
                  onChange={(e) => setPurVendorId(e.target.value)}
                  className="border border-slate-300 bg-white px-2 py-1.5 text-xs"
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
                  value={purFromDate}
                  onChange={(e) => setPurFromDate(e.target.value)}
                  className="border border-slate-300 bg-white px-2 py-1.5 text-xs"
                />
                <input
                  type="date"
                  value={purToDate}
                  onChange={(e) => setPurToDate(e.target.value)}
                  className="border border-slate-300 bg-white px-2 py-1.5 text-xs"
                />
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() =>
                    runExport(
                      `/reports/purchases/excel${buildPurchasesQuery()}`,
                      'vendortrack-purchases.xlsx',
                    )
                  }
                  className="inline-flex items-center gap-1 border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold uppercase text-slate-800 hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" /> Excel (.xlsx)
                </button>
                <button
                  onClick={() =>
                    runExport(
                      `/reports/purchases/pdf${buildPurchasesQuery()}`,
                      'vendortrack-purchases.pdf',
                    )
                  }
                  className="inline-flex items-center gap-1 border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold uppercase text-slate-800 hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" /> PDF
                </button>
              </div>
            </div>

            {/* Orders Export Card */}
            <div className="border border-slate-300 bg-slate-50 p-4">
              <div className="text-xs font-bold uppercase tracking-wide text-slate-900">
                Orders & Receiving Report
              </div>
              <div className="mt-2">
                <select
                  value={ordStatus}
                  onChange={(e) => setOrdStatus(e.target.value)}
                  className="w-full border border-slate-300 bg-white px-2 py-1.5 text-xs"
                >
                  <option value="">All Order Statuses</option>
                  <option value="ORDERED">Ordered</option>
                  <option value="PARTIALLY_RECEIVED">Partially Received</option>
                  <option value="RECEIVED">Received</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() =>
                    runExport(
                      `/reports/orders/excel${ordStatus ? `?status=${ordStatus}` : ''}`,
                      'vendortrack-orders.xlsx',
                    )
                  }
                  className="inline-flex items-center gap-1 border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold uppercase text-slate-800 hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" /> Excel (.xlsx)
                </button>
                <button
                  onClick={() =>
                    runExport(
                      `/reports/orders/pdf${ordStatus ? `?status=${ordStatus}` : ''}`,
                      'vendortrack-orders.pdf',
                    )
                  }
                  className="inline-flex items-center gap-1 border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold uppercase text-slate-800 hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" /> PDF
                </button>
              </div>
            </div>

            {/* Products & Latest Prices Export */}
            <div className="flex flex-wrap items-center justify-between gap-2 border border-slate-300 bg-slate-50 p-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wide text-slate-900">
                  Products & Latest Price List
                </div>
                <div className="text-xs text-slate-500">
                  Includes SKU, brand, unit, latest price & vendor
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() =>
                    runExport(
                      '/reports/products/excel',
                      'vendortrack-products-prices.xlsx',
                    )
                  }
                  className="inline-flex items-center gap-1 border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold uppercase text-slate-800 hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" /> Excel
                </button>
                <button
                  onClick={() =>
                    runExport(
                      '/reports/products/pdf',
                      'vendortrack-products-prices.pdf',
                    )
                  }
                  className="inline-flex items-center gap-1 border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold uppercase text-slate-800 hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" /> PDF
                </button>
              </div>
            </div>

            {/* Vendors Directory Export */}
            <div className="flex flex-wrap items-center justify-between gap-2 border border-slate-300 bg-slate-50 p-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wide text-slate-900">
                  Vendors Directory (A-Z)
                </div>
                <div className="text-xs text-slate-500">
                  Phone, email, GST number, address & notes
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() =>
                    runExport(
                      '/reports/vendors/excel',
                      'vendortrack-vendors.xlsx',
                    )
                  }
                  className="inline-flex items-center gap-1 border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold uppercase text-slate-800 hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" /> Excel
                </button>
                <button
                  onClick={() =>
                    runExport(
                      '/reports/vendors/pdf',
                      'vendortrack-vendors.pdf',
                    )
                  }
                  className="inline-flex items-center gap-1 border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold uppercase text-slate-800 hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" /> PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Bulk Excel / CSV Import Wizard */}
      {canImport && (
        <div className="vt-card p-6">
          <h2 className="text-base font-bold uppercase tracking-wide text-slate-900">
            Bulk Excel / CSV Upload
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Supports multi-sheet <code>.xlsx</code> and <code>.csv</code>, Indian
            dates (<code>30.06.2026</code>, <code>5/12/2024</code>), and price
            strings with units (<code>100/- per box</code>,{' '}
            <code>240 /- kg</code>, <code>2300-2400/kg</code>).
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {(['VENDORS', 'PRODUCTS', 'PURCHASES'] as const).map((t) => (
              <button
                key={t}
                onClick={() =>
                  runExport(
                    `/reports/templates/${t}`,
                    `vendortrack-${t.toLowerCase()}-template.xlsx`,
                  )
                }
                className="inline-flex items-center gap-1.5 border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700 hover:bg-slate-100"
              >
                <Download className="h-3.5 w-3.5" /> {t} Template
              </button>
            ))}
          </div>

          <form
            onSubmit={handleUpload}
            className="mt-5 flex flex-wrap items-end gap-3"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                Import Type
              </label>
              <select
                value={type}
                onChange={(e) => {
                  setType(e.target.value as typeof type);
                  setPreview(null);
                }}
                className="border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="PURCHASES">Purchases</option>
                <option value="PRODUCTS">Products</option>
                <option value="VENDORS">Vendors</option>
              </select>
            </div>
            <div className="min-w-[220px] flex-1">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
                Spreadsheet File (.xlsx or .csv)
              </label>
              <input
                type="file"
                accept=".xlsx,.csv"
                required
                onChange={(e) => {
                  setFile(e.target.files?.[0] || null);
                  setSheetName('');
                  setPreview(null);
                  setError(null);
                }}
                className="w-full border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <button
              type="button"
              disabled={!file || previewing}
              onClick={() => handlePreview()}
              className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-800 hover:bg-slate-100 disabled:opacity-50"
            >
              <Eye className="h-4 w-4" />
              {previewing ? 'Validating...' : 'Preview & Validate'}
            </button>
            <button
              type="submit"
              disabled={uploading || !file}
              className="inline-flex items-center gap-1.5 bg-indigo-700 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white hover:bg-indigo-800 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              {uploading ? 'Queueing...' : 'Start Bulk Import'}
            </button>
          </form>

          {error && (
            <p className="mt-3 border border-red-300 bg-red-50 p-2 text-sm text-red-700">
              {error}
            </p>
          )}

          {/* Dry-Run Preview Results */}
          {preview && (
            <div className="mt-5 border border-slate-300 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-900">
                  Validation Preview · {preview.fileName}
                </div>
                <div className="flex gap-2 text-xs font-bold uppercase">
                  <span className="inline-flex items-center gap-1 border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {preview.validRows}{' '}
                    Valid
                  </span>
                  {preview.errorRows > 0 && (
                    <span className="inline-flex items-center gap-1 border border-red-300 bg-red-50 px-2 py-0.5 text-red-700">
                      <AlertTriangle className="h-3.5 w-3.5" />{' '}
                      {preview.errorRows} Errors
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <div>
                  Detected columns:{' '}
                  <span className="font-semibold text-slate-800">
                    {preview.detectedColumns.join(', ') || 'None'}
                  </span>
                </div>
                {preview.sheetNames.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span>Sheets:</span>
                    <select
                      value={sheetName}
                      onChange={(e) => {
                        setSheetName(e.target.value);
                        handlePreview(e.target.value);
                      }}
                      className="border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                    >
                      <option value="">
                        All Sheets ({preview.sheetNames.join(', ')})
                      </option>
                      {preview.sheetNames.map((s) => (
                        <option key={s} value={s}>
                          {s} Only
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {preview.sampleRows.length > 0 && (
                <div className="mt-3 overflow-x-auto border border-slate-200 bg-white">
                  <table className="min-w-full divide-y divide-slate-200 text-xs">
                    <thead className="bg-slate-100 text-left font-bold uppercase text-slate-600">
                      <tr>
                        {Object.keys(preview.sampleRows[0]).map((col) => (
                          <th key={col} className="px-3 py-2">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {preview.sampleRows.map((row, idx) => (
                        <tr key={idx}>
                          {Object.values(row).map((val, cIdx) => (
                            <td key={cIdx} className="px-3 py-1.5 text-slate-700">
                              {val === null || val === undefined
                                ? '-'
                                : String(val)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {preview.errors.length > 0 && (
                <div className="mt-3 border border-red-200 bg-red-50 p-2 text-xs text-red-700">
                  <div className="font-bold uppercase">Validation Issues:</div>
                  {preview.errors.slice(0, 8).map((e, idx) => (
                    <div key={idx}>
                      Row {e.row}: {e.error}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 3. Recent Import Jobs */}
      {canImport && (
        <div className="vt-card p-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-900">
              Recent Import Jobs
            </h3>
            <button
              onClick={() => loadJobs()}
              className="inline-flex items-center gap-1 text-xs font-semibold uppercase text-indigo-700 hover:underline"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>

          <div className="mt-3 divide-y divide-slate-200 text-sm">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div>
                  <span className="font-semibold text-slate-900">
                    {job.fileName}
                  </span>{' '}
                  <span className="text-xs text-slate-500">
                    ({job.type}) · {job.createdAt.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`border px-2 py-0.5 text-xs font-bold uppercase ${
                      job.status === 'COMPLETED' && job.failedRows === 0
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : job.status === 'FAILED'
                          ? 'border-red-300 bg-red-50 text-red-700'
                          : 'border-slate-300 bg-slate-100 text-slate-700'
                    }`}
                  >
                    {job.status} · {job.successRows}/{job.totalRows} ok
                  </span>

                  {job.failedRows > 0 && (
                    <>
                      <button
                        onClick={() => setErrorModalJob(job)}
                        className="border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-semibold uppercase text-red-700 hover:bg-red-100"
                      >
                        View {job.failedRows} Errors
                      </button>
                      <button
                        onClick={() =>
                          runExport(
                            `/imports/${job.id}/errors`,
                            `import-errors-${job.id.slice(0, 8)}.xlsx`,
                          )
                        }
                        className="inline-flex items-center gap-1 border border-slate-300 bg-white px-2 py-0.5 text-xs font-semibold uppercase text-slate-700 hover:bg-slate-100"
                      >
                        <Download className="h-3 w-3" /> Error .xlsx
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
            {jobs.length === 0 && (
              <p className="py-6 text-center text-slate-500">
                No import jobs yet.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Import Error Modal */}
      {errorModalJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="vt-card max-h-[85vh] w-full max-w-xl overflow-y-auto p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h4 className="text-sm font-bold uppercase tracking-wide text-slate-900">
                Import Errors · {errorModalJob.fileName}
              </h4>
              <button
                onClick={() => setErrorModalJob(null)}
                className="border border-slate-300 p-1 hover:bg-slate-100"
              >
                <X className="h-4 w-4 text-slate-600" />
              </button>
            </div>
            <div className="mt-3 divide-y divide-slate-200 text-xs">
              {(errorModalJob.errorsJson ?? []).map((err, idx) => (
                <div key={idx} className="flex justify-between gap-4 py-2">
                  <span className="font-bold text-slate-900">
                    Row {err.row}
                  </span>
                  <span className="flex-1 text-red-700">{err.error}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
