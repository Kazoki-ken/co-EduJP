'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api';

interface PublicVideo {
  id: string;
  title: string;
  format: 'VERTICAL' | 'WIDE';
  durationSec: number;
  channelName: string | null;
  playback: { videoId: string; start: number | null; end: number | null };
  lines: { idx: number; startMs: number; jp: string; romaji: string | null; uz: string }[];
}

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * What a link shared from the app's Video section opens: the video with its
 * Japanese lines and Uzbek translation, and a way into KitsuGO.
 */
export default function SharedVideoPage() {
  const params = useParams();
  const id = String(params.id ?? '');
  const [video, setVideo] = useState<PublicVideo | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE_URL}/public/shorts/${encodeURIComponent(id)}`)
      .then(res => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: PublicVideo) => { if (alive) setVideo(data); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [id]);

  if (failed) {
    return (
      <div className="page-container py-24 text-center">
        <h1 className="text-xl font-extrabold text-text-primary">Video topilmadi</h1>
        <Link href="/" className="btn-ghost mt-5 inline-flex">Bosh sahifa</Link>
      </div>
    );
  }
  if (!video) {
    return <div className="grid min-h-[60vh] place-items-center"><Loader2 size={28} className="animate-spin text-primary" /></div>;
  }

  const { videoId, start, end } = video.playback;
  const query = new URLSearchParams({ playsinline: '1', rel: '0' });
  if (start != null) query.set('start', String(start));
  if (end != null) query.set('end', String(end));
  const offset = (start ?? 0) * 1000;
  const vertical = video.format === 'VERTICAL';

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6 animate-fade-in sm:px-6">
      <div className={`mx-auto overflow-hidden rounded-2xl bg-black ${vertical ? 'aspect-[9/16] max-w-sm' : 'aspect-video w-full'}`}>
        <iframe
          className="h-full w-full"
          src={`https://www.youtube.com/embed/${encodeURIComponent(videoId)}?${query}`}
          title={video.title}
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>

      <h1 className="mt-5 break-words text-2xl font-extrabold leading-tight text-text-primary sm:text-3xl">{video.title}</h1>
      <p className="mt-2 text-sm font-semibold text-text-secondary">
        {[video.channelName, video.durationSec > 0 ? clock(video.durationSec * 1000) : null, `${video.lines.length} gap`].filter(Boolean).join(' · ')}
      </p>

      <div className="mt-5 rounded-2xl border border-border bg-surface p-4">
        <p className="text-sm font-semibold text-text-primary">KitsuGO ilovasida har bir so‘zni bosib tarjimasini ko‘ring, gapni ovoz chiqarib ayting — ilova talaffuzingizni baholaydi.</p>
        <Link href="/" className="btn-primary mt-3 inline-flex">KitsuGO’ni ochish</Link>
      </div>

      <ol className="mt-6 divide-y divide-border">
        {video.lines.map(line => (
          <li key={line.idx} className="flex gap-3 py-3">
            <span className="w-10 shrink-0 text-xs font-extrabold text-text-muted">{clock(line.startMs - offset)}</span>
            <div className="min-w-0">
              <p className="text-lg font-bold text-text-primary">{line.jp}</p>
              {line.romaji && <p className="text-sm font-semibold text-text-muted">{line.romaji}</p>}
              <p className="text-sm font-semibold text-text-secondary">{line.uz}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
