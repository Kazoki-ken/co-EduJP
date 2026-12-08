'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { RotateCcw } from 'lucide-react';
import { UpgradeNotice } from '@/components/premium/UpgradeNotice';

/** Spinner under the top bar while a session is made or a result is saved. */
export function GameLoading({ text }: { text: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      <p className="text-sm font-semibold text-text-muted">{text}</p>
    </div>
  );
}

/** The game could not start (or its result could not be saved): say why, retry or leave. */
export function GameStartError({
  message,
  quotaExceeded = false,
  onRetry,
  closeHref,
}: {
  message: string;
  quotaExceeded?: boolean;
  onRetry?: () => void;
  closeHref: string;
}) {
  return (
    <div className="mx-auto max-w-lg py-10">
      {quotaExceeded ? (
        <UpgradeNotice message={message} reason="games" />
      ) : (
        <div className="rounded-2xl border border-danger/25 bg-danger/10 p-5 text-sm text-danger">{message}</div>
      )}
      <div className="mt-4 flex flex-col gap-2.5">
        {onRetry && !quotaExceeded && (
          <button type="button" onClick={onRetry} className="btn-primary flex w-full items-center justify-center gap-2 py-3">
            <RotateCcw size={17} /> Qayta urinish
          </button>
        )}
        <Link href={closeHref} className="btn-ghost flex w-full items-center justify-center py-3">Yopish</Link>
      </div>
    </div>
  );
}

/** Seconds since `running` turned true; freezes when it turns false. `resetKey` starts a new clock (MATCH timer). */
export function useElapsed(running: boolean, resetKey: unknown): number {
  const [seconds, setSeconds] = useState(0);
  const startRef = useRef<number | null>(null);
  useEffect(() => {
    startRef.current = null;
    setSeconds(0);
  }, [resetKey]);
  useEffect(() => {
    if (!running) return;
    if (startRef.current === null) startRef.current = Date.now();
    const start = startRef.current;
    const tick = () => setSeconds(Math.floor((Date.now() - start) / 1000));
    const id = window.setInterval(tick, 1000);
    return () => { window.clearInterval(id); tick(); };
  }, [running, resetKey]);
  return seconds;
}
