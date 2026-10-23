'use client';

import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';

export default function CourseReader() {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null), [page, setPage] = useState(1), [zoom, setZoom] = useState(1);
  const [error, setError] = useState(''), [busy, setBusy] = useState(true), [watermark,setWatermark]=useState('KitsuGO');
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let alive = true, task: { destroy(): Promise<void> } | undefined;
    const load = async () => {
      try {
        const params = new URLSearchParams(window.location.hash.slice(1)), source = params.get('source');
        if (!source) throw new Error('PDF manzili topilmadi. Darsni qayta oching.');
        const url = new URL(source), configured = new URL(process.env.NEXT_PUBLIC_API_URL ?? '/api', window.location.origin);
        if (url.origin !== configured.origin || !/^\/api\/courses\/files\/[a-zA-Z0-9_-]+$/.test(url.pathname) || !url.searchParams.get('ticket')) throw new Error('PDF ruxsati noto‘g‘ri.');
        setWatermark(`KitsuGO · ${(params.get('user') ?? '').slice(0, 80)}`);
        const pdf = await import('pdfjs-dist');
        const assets = `/pdfjs/${pdf.version}/`;
        pdf.GlobalWorkerOptions.workerSrc = `${assets}pdf.worker.min.mjs`;
        const loading = pdf.getDocument({ url: url.toString(), wasmUrl: `${assets}wasm/`, cMapUrl: `${assets}cmaps/`, cMapPacked: true, standardFontDataUrl: `${assets}standard_fonts/`, enableXfa: false, disableAutoFetch: true, disableStream: true, withCredentials: false });
        task = loading;
        const result = await loading.promise;
        if (alive) { setDocument(result); setPage(1); }
        else await loading.destroy();
      } catch (err) { if (alive) { setError(err instanceof Error ? err.message : 'PDF ochilmadi.'); setBusy(false); } }
    };
    void load(); return () => { alive = false; void task?.destroy(); };
  }, []);
  useEffect(() => {
    if (!document || !canvas.current) return;
    let alive = true, rendering: { cancel(): void } | undefined; setBusy(true); setError('');
    const render = async () => {
      try {
        const paper = await document.getPage(page); if (!alive || !canvas.current) return;
        const natural = paper.getViewport({ scale: 1 }), width = Math.min(1000, window.innerWidth - 24);
        const viewport = paper.getViewport({ scale: width / natural.width * zoom });
        const target = canvas.current, scale = Math.min(window.devicePixelRatio || 1, 2);
        target.width = Math.floor(viewport.width * scale); target.height = Math.floor(viewport.height * scale); target.style.width = `${viewport.width}px`; target.style.height = `${viewport.height}px`;
        const context = target.getContext('2d')!;
        const task = paper.render({ canvasContext: context, canvas: target, viewport, transform: [scale, 0, 0, scale, 0, 0] }); rendering = task;
        await task.promise;
      } catch (err) { if (alive) setError(err instanceof Error ? err.message : 'Sahifa ochilmadi.'); }
      finally { if (alive) setBusy(false); }
    };
    void render(); return () => { alive = false; rendering?.cancel(); };
  }, [document, page, zoom]);
  const button: React.CSSProperties = { padding: '9px 13px', borderRadius: 10, background: '#e9efd9', color: '#52682c', fontWeight: 750, border: 0 };
  return <main onContextMenu={event => event.preventDefault()} style={{ minHeight: '100vh', background: '#f0f2e9', color: '#243323', userSelect: 'none' }}>
    <header style={{ position: 'sticky', top: 0, zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: 12, background: '#fafbf6', borderBottom: '1px solid #dce5ce' }}>
      <strong>KitsuGO · Qo‘llanma</strong><div style={{ display: 'flex', gap: 8 }}><button style={button} disabled={busy || page <= 1} onClick={() => setPage(value => value - 1)}>←</button><span style={{ padding: 9 }}>{page} / {document?.numPages ?? '…'}</span><button style={button} disabled={busy || !document || page >= document.numPages} onClick={() => setPage(value => value + 1)}>→</button><button style={button} onClick={() => setZoom(value => value >= 1.5 ? 1 : value + .25)}>{Math.round(zoom * 100)}%</button></div>
    </header>
    {error && <p role="alert" style={{ padding: 20, color: '#ad5039' }}>{error}</p>}{busy && <p role="status" style={{ padding: 15 }}>Yuklanmoqda…</p>}
    <div style={{ position: 'relative', width: 'max-content', margin: '16px auto', maxWidth: 'none', boxShadow: '0 3px 24px #24332315' }}><canvas ref={canvas} /><div style={{ position: 'absolute', left: '12%', top: '40%', color: '#33442230', fontWeight: 700, transform: 'rotate(-25deg)', pointerEvents: 'none', fontSize: 14 }}>{watermark}</div></div>
  </main>;
}
