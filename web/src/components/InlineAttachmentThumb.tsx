'use client';

import { useEffect, useState } from 'react';
import { Paperclip, Trash2 } from 'lucide-react';
import { fetchAttachmentBlobUrl } from '@/lib/api';
import { Attachment } from '@/lib/types';

export function InlineAttachmentThumb({
  attachment,
  canDelete,
  onPreview,
  onDelete,
}: {
  attachment: Attachment;
  canDelete?: boolean;
  onPreview: (att: Attachment) => void;
  onDelete?: (id: string) => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const isImage = attachment.mimeType.startsWith('image/');

  useEffect(() => {
    if (!isImage) return;
    let active = true;
    let created: string | null = null;
    fetchAttachmentBlobUrl(attachment.id)
      .then((u) => {
        if (!active) {
          URL.revokeObjectURL(u);
          return;
        }
        created = u;
        setUrl(u);
      })
      .catch(() => undefined);

    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [attachment.id, isImage]);

  return (
    <div className="group relative border border-slate-300 bg-slate-50 p-2">
      <button
        type="button"
        onClick={() => onPreview(attachment)}
        className="block w-full text-left"
      >
        {isImage && url ? (
          <img
            src={url}
            alt={attachment.originalName}
            className="h-32 w-full border border-slate-200 object-cover"
          />
        ) : (
          <div className="flex h-32 items-center justify-center border border-slate-200 bg-white text-xs text-slate-600">
            <Paperclip className="mr-1 h-4 w-4" /> File
          </div>
        )}
        <div className="mt-1.5 truncate text-xs font-medium text-indigo-700 hover:underline">
          {attachment.originalName}
        </div>
      </button>
      {canDelete && onDelete && (
        <button
          type="button"
          onClick={() => onDelete(attachment.id)}
          className="absolute right-3 top-3 border border-red-300 bg-white/95 p-1 text-red-700 hover:bg-red-50"
          title="Remove attachment"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
