'use client';

import { useEffect } from 'react';
import { reportError } from '@/lib/errorReporter';

/** Last resort when the root layout itself fails: plain HTML, no app chrome. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { reportError(error, 'root-layout'); }, [error]);

  return (
    <html lang="uz">
      <body style={{ fontFamily: 'system-ui, sans-serif', display: 'grid', placeItems: 'center', minHeight: '100vh', margin: 0 }}>
        <div style={{ textAlign: 'center', padding: 24 }}>
          <h2>Xatolik yuz berdi</h2>
          <p>Sahifani yangilab ko‘ring.</p>
          <button onClick={() => reset()} style={{ padding: '10px 20px', borderRadius: 10, border: 0, background: '#9AAE47', color: '#202817', fontWeight: 700 }}>
            Qaytadan urinish
          </button>
        </div>
      </body>
    </html>
  );
}
