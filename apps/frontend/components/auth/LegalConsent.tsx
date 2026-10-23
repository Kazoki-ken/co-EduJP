'use client';

import { useEffect } from 'react';

/** Bump when the terms or the privacy policy change in a way users must re-accept. */
export const LEGAL_VERSION = '2026-10-19';
const STORAGE_KEY = 'vocabjp-legal-accepted';

/** Whether this browser already accepted the current documents. */
export function hasAcceptedLegal(): boolean {
  try { return localStorage.getItem(STORAGE_KEY) === LEGAL_VERSION; } catch { return false; }
}

/**
 * "Foydalanish shartlari va Maxfiylik siyosati bilan tanishdim va roziman."
 * Required before any sign-in or sign-up; once ticked, the browser remembers
 * it for the current document version so returning learners are not asked
 * again until the documents change.
 */
export function LegalConsent({ id, checked, onChange }: { id: string; checked: boolean; onChange: (checked: boolean) => void }) {
  useEffect(() => {
    if (!checked) return;
    try { localStorage.setItem(STORAGE_KEY, LEGAL_VERSION); } catch { /* storage blocked: ask again next time */ }
  }, [checked]);

  return (
    <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-2/40 p-3 text-sm text-text-secondary">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-primary"
      />
      <span>
        <a href="/terms.html" target="_blank" rel="noopener noreferrer" className="font-bold text-primary underline">Foydalanish shartlari</a>
        <label htmlFor={id} className="cursor-pointer">{' va '}</label>
        <a href="/privacy.html" target="_blank" rel="noopener noreferrer" className="font-bold text-primary underline">Maxfiylik siyosati</a>
        <label htmlFor={id} className="cursor-pointer">{' bilan tanishdim va roziman.'}</label>
      </span>
    </div>
  );
}
