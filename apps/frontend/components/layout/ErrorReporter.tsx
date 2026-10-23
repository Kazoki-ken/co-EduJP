'use client';

import { useEffect } from 'react';
import { installErrorReporter } from '@/lib/errorReporter';

/** Mounted once in the root layout: forwards unhandled browser errors. */
export function ErrorReporter() {
  useEffect(() => { installErrorReporter(); }, []);
  return null;
}
