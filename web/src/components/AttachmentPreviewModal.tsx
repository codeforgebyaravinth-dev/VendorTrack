'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { fetchAttachmentBlobUrl } from '@/lib/api';
import { Attachment } from '@/lib/types';

export function AttachmentPreviewModal({
  attachment,
  onClose,
}: {
  attachment: Attachment | null;
  onClose: () => void;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!attachment) return;
    let active = true;
    let createdUrl: string | null = null;
    setBlobUrl(null);
    setError(null);

    fetchAttachmentBlobUrl(attachment.id)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setBlobUrl(url);
      })
      .catch((err) => {
        if (active) setError((err as Error).message);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [attachment]);

  if (!attachment) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="vt-card max-h-[90vh] w-full max-w-2xl overflow-auto p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2">
          <h3 className="font-semibold text-slate-900">{attachment.originalName}</h3>
          <button
            onClick={onClose}
            className="border border-slate-300 p-1 text-slate-600 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {!blobUrl && !error && (
          <p className="py-10 text-center text-sm text-slate-500">Loading file...</p>
        )}
        {blobUrl && attachment.mimeType.startsWith('image/') && (
          <img
            src={blobUrl}
            alt={attachment.originalName}
            className="mx-auto max-h-[70vh] border border-slate-200 object-contain"
          />
        )}
        {blobUrl && !attachment.mimeType.startsWith('image/') && (
          <div className="py-6 text-center">
            <a
              href={blobUrl}
              download={attachment.originalName}
              className="inline-block bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
            >
              Download {attachment.originalName}
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
