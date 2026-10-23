'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { aiApi, aiError } from '@/lib/ai';
export default function AiTermsPage() {
  const [terms, setTerms] = useState('Yuklanmoqda…');
  useEffect(() => { aiApi.me().then(me => setTerms(me.terms)).catch(error => setTerms(aiError(error))); }, []);
  return <main className="max-w-2xl mx-auto px-6 py-10"><Link href="/chat" className="text-primary text-sm">← Sensei AI</Link><p className="text-xs tracking-widest uppercase text-text-muted mt-8">KitsuGO · Sensei</p><h1 className="text-3xl font-bold mt-3 mb-7">18+ hazil rejimi shartlari</h1><div className="text-text-secondary leading-8 whitespace-pre-line">{terms}</div></main>;
}
