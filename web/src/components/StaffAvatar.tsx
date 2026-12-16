'use client';

import { useEffect, useState } from 'react';
import { fetchProtectedBlobUrl } from '@/lib/api';

export function StaffAvatar({
  userId,
  fullName,
  hasPhoto,
  photoVersion = 0,
  sizeClass = 'h-14 w-14 text-base',
}: {
  userId: string;
  fullName: string;
  hasPhoto?: boolean;
  photoVersion?: number;
  sizeClass?: string;
}) {
  const [imgUrl, setImgUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!hasPhoto) {
      setImgUrl(null);
      return;
    }
    let active = true;
    let objectUrl: string | null = null;
    fetchProtectedBlobUrl(`/users/${userId}/photo?v=${photoVersion}`)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setImgUrl(url);
      })
      .catch(() => {
        if (active) setImgUrl(null);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [userId, hasPhoto, photoVersion]);

  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  if (imgUrl) {
    return (
      <img
        src={imgUrl}
        alt={fullName}
        className={`${sizeClass} shrink-0 rounded-full border border-slate-300 object-cover`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full border border-slate-300 bg-slate-800 font-bold tracking-wider text-white`}
    >
      {initials || 'ST'}
    </div>
  );
}
