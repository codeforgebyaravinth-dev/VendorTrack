'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  FileArchive,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { apiFetch, downloadProtectedFile, setStoredTokens } from '@/lib/api';
import { User } from '@/lib/types';

interface BackupCounts {
  users: number;
  vendors: number;
  brands: number;
  products: number;
  purchases: number;
  orders: number;
  orderItems: number;
  orderReceipts: number;
  attachments: number;
  importJobs: number;
}

interface BackupSummary {
  counts: BackupCounts;
  storageMegabytes: number;
  storageBytes: number;
}

interface InspectResponse {
  valid: boolean;
  filesInArchive: number;
  warnings: string[];
  manifest: {
    format: string;
    version: number;
    createdAt: string;
    createdByEmail: string;
    counts: BackupCounts;
    filesIncluded: number;
    missingFilesCount: number;
  };
}

interface RestoreResponse {
  restored: boolean;
  filesRestored: number;
  manifest: InspectResponse['manifest'];
  session: {
    accessToken: string;
    refreshToken: string;
    centrifugoToken: string;
    user: User;
  };
}

export function BackupRestorePanel({
  onRestored,
}: {
  onRestored: (session: RestoreResponse['session']) => Promise<void> | void;
}) {
  const [summary, setSummary] = useState<BackupSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState<string | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [preview, setPreview] = useState<InspectResponse | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [restoreMsg, setRestoreMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const data = await apiFetch<BackupSummary>('/backup/summary');
      setSummary(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingSummary(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handleDownload = async () => {
    setDownloading(true);
    setDownloadMsg(null);
    setError(null);
    const start = performance.now();
    try {
      const stamp = new Date()
        .toISOString()
        .replace(/[-:]/g, '')
        .replace('T', '-')
        .slice(0, 15);
      await downloadProtectedFile(
        '/backup/download',
        `vendortrack-backup-${stamp}.zip`,
      );
      const secs = ((performance.now() - start) / 1000).toFixed(1);
      setDownloadMsg(
        `Complete archive downloaded in ${secs}s. Keep this .zip file safe to move or restore anytime.`,
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setDownloading(false);
    }
  };

  const handlePickFile = async (file: File | null) => {
    setSelectedFile(file);
    setPreview(null);
    setConfirmChecked(false);
    setRestoreMsg(null);
    setError(null);
    if (!file) return;

    setInspecting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch<InspectResponse>('/backup/inspect', {
        method: 'POST',
        body: fd,
      });
      setPreview(res);
    } catch (err) {
      setError((err as Error).message);
      setSelectedFile(null);
    } finally {
      setInspecting(false);
    }
  };

  const handleRestore = async () => {
    if (!selectedFile || !preview || !confirmChecked) return;
    setRestoring(true);
    setError(null);
    setRestoreMsg(null);
    const start = performance.now();
    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      const res = await apiFetch<RestoreResponse>('/backup/restore', {
        method: 'POST',
        body: fd,
      });
      setStoredTokens(res.session.accessToken, res.session.refreshToken);
      await onRestored(res.session);
      await loadSummary();
      const secs = ((performance.now() - start) / 1000).toFixed(1);
      setRestoreMsg(
        `Complete backup restored in ${secs}s (${res.manifest.counts.vendors} vendors, ${res.manifest.counts.products} items, ${res.manifest.counts.purchases} purchases, ${res.manifest.counts.orders} orders, ${res.filesRestored} photos).`,
      );
      setSelectedFile(null);
      setPreview(null);
      setConfirmChecked(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRestoring(false);
    }
  };

  const c = summary?.counts;

  return (
    <div className="space-y-5">
      <div className="vt-card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold uppercase tracking-wide text-slate-900">
            One-Click Full Backup & Server Migration
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Download everything into one portable <code className="bg-slate-100 px-1 py-0.5 text-xs">.zip</code> file in seconds, and restore it on any new computer or server with zero technical setup.
          </p>
        </div>
        <button
          onClick={loadSummary}
          className="inline-flex items-center gap-1.5 self-start border border-slate-300 bg-white px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh Stats
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 border border-red-300 bg-red-50 p-3.5 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {downloadMsg && (
        <div className="flex items-start gap-2.5 border border-emerald-300 bg-emerald-50 p-3.5 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{downloadMsg}</span>
        </div>
      )}

      {restoreMsg && (
        <div className="flex items-start gap-2.5 border border-emerald-300 bg-emerald-50 p-3.5 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{restoreMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Take Backup Card */}
        <section className="vt-card flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Archive className="h-5 w-5 text-indigo-700" />
                <h3 className="text-sm font-bold uppercase tracking-wide text-slate-900">
                  1. Download Complete Backup
                </h3>
              </div>
              <span className="border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-bold uppercase text-indigo-700">
                Single .ZIP File
              </span>
            </div>

            <p className="mt-3 text-sm text-slate-600">
              Includes your complete database, all vendors, products, purchase history, orders, staff logins & permissions, plus all uploaded bill & order photos.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {[
                ['Vendors', c?.vendors ?? '—'],
                ['Products', c?.products ?? '—'],
                ['Purchases', c?.purchases ?? '—'],
                ['Orders', c?.orders ?? '—'],
                ['Staff Logins', c?.users ?? '—'],
                ['Photos / Slips', c?.attachments ?? '—'],
              ].map(([label, val]) => (
                <div
                  key={String(label)}
                  className="border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {label}
                  </div>
                  <div className="mt-0.5 text-lg font-bold text-slate-900">
                    {loadingSummary ? '...' : val}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 flex items-center gap-2 border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <HardDrive className="h-4 w-4 shrink-0 text-slate-500" />
              <span>
                Uploaded media storage:{' '}
                <strong className="text-slate-900">
                  {summary ? `${summary.storageMegabytes} MB` : 'Checking...'}
                </strong>
              </span>
            </div>
          </div>

          <div className="mt-5 border-t border-slate-200 pt-4">
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="flex w-full items-center justify-center gap-2 bg-indigo-700 px-4 py-3 text-sm font-bold uppercase tracking-wide text-white shadow-xs hover:bg-indigo-800 disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {downloading
                ? 'Preparing Complete Archive...'
                : 'Download Complete Backup (.zip)'}
            </button>
          </div>
        </section>

        {/* Restore Backup Card */}
        <section className="vt-card flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Upload className="h-5 w-5 text-emerald-700" />
                <h3 className="text-sm font-bold uppercase tracking-wide text-slate-900">
                  2. Restore on Any Machine
                </h3>
              </div>
              <span className="border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold uppercase text-emerald-700">
                1-Step Restore
              </span>
            </div>

            <ol className="mt-3 space-y-1 text-sm text-slate-600">
              <li>
                <strong className="text-slate-800">Step A:</strong> Select any{' '}
                <code className="bg-slate-100 px-1 text-xs">.zip</code> backup downloaded from VendorTrack.
              </li>
              <li>
                <strong className="text-slate-800">Step B:</strong> Review the automatic file check & counts below.
              </li>
              <li>
                <strong className="text-slate-800">Step C:</strong> Click Restore — all phones & web tabs sync automatically.
              </li>
            </ol>

            <label className="mt-4 flex cursor-pointer flex-col items-center justify-center border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center hover:border-indigo-500 hover:bg-indigo-50/30">
              <FileArchive className="h-7 w-7 text-slate-500" />
              <span className="mt-2 text-sm font-semibold text-slate-800">
                {selectedFile
                  ? selectedFile.name
                  : 'Click to choose VendorTrack Backup (.zip)'}
              </span>
              <span className="mt-0.5 text-xs text-slate-500">
                {inspecting
                  ? 'Verifying archive contents & checksum...'
                  : 'Do not unzip before uploading'}
              </span>
              <input
                type="file"
                accept=".zip,application/zip"
                className="hidden"
                onChange={(e) =>
                  handlePickFile(e.target.files?.[0] ?? null)
                }
              />
            </label>

            {preview && (
              <div className="mt-4 space-y-3 border border-emerald-300 bg-emerald-50/60 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-emerald-800">
                    <ShieldCheck className="h-4 w-4" /> Archive Verified
                  </span>
                  <span className="text-xs text-slate-600">
                    {new Date(preview.manifest.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500">Vendors:</span>{' '}
                    <strong>{preview.manifest.counts.vendors}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Products:</span>{' '}
                    <strong>{preview.manifest.counts.products}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Purchases:</span>{' '}
                    <strong>{preview.manifest.counts.purchases}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Orders:</span>{' '}
                    <strong>{preview.manifest.counts.orders}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Staff:</span>{' '}
                    <strong>{preview.manifest.counts.users}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Photos:</span>{' '}
                    <strong>{preview.filesInArchive}</strong>
                  </div>
                </div>

                {preview.warnings.length > 0 && (
                  <p className="border border-amber-300 bg-amber-50 p-2 text-xs text-amber-800">
                    Note: {preview.warnings.length} attachment file(s) missing inside zip ({preview.warnings[0]}).
                  </p>
                )}

                <label className="flex items-start gap-2 border-t border-emerald-200 pt-2.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={confirmChecked}
                    onChange={(e) => setConfirmChecked(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I understand restoring will replace the current data on this server with the contents of this backup archive.
                  </span>
                </label>
              </div>
            )}
          </div>

          <div className="mt-5 border-t border-slate-200 pt-4">
            <button
              onClick={handleRestore}
              disabled={!preview || !confirmChecked || restoring}
              className="flex w-full items-center justify-center gap-2 bg-emerald-700 px-4 py-3 text-sm font-bold uppercase tracking-wide text-white shadow-xs hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
            >
              <Upload className="h-4 w-4" />
              {restoring
                ? 'Restoring Database & Photos...'
                : 'Confirm & Restore Complete Data'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
