'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';

/** Load a private card image with the owner's Bearer token. */
export function PrivateCardImage({ imageUrl, alt, className }: { imageUrl: string; alt: string; className?: string }) {
  const [source, setSource] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    api.get<Blob>(imageUrl.replace(/^\/api/, ''), { responseType: 'blob' })
      .then(({ data }) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(data);
        setSource(objectUrl);
      })
      .catch(() => setSource(null));
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [imageUrl]);

  if (!source) return null;
  return <img src={source} alt={alt} className={className} />;
}
