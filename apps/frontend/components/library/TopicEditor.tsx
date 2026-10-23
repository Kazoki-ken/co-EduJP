'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Crown, ImagePlus, Loader2, Plus, Sparkles, Trash2, X } from 'lucide-react';
import api, { errorMessage, isQuotaError } from '@/lib/api';
import { CARD_IMAGE_ACCEPT, cardImageError, uploadCardImage } from '@/lib/cardImage';
import { useAuth } from '@/context/AuthContext';
import { PrivateCardImage } from '@/components/library/PrivateCardImage';
import { VisibilityToggle } from '@/components/library/Visibility';
import { UpgradeNotice } from '@/components/premium/UpgradeNotice';
import { usePremiumSheet } from '@/components/premium/PremiumSheet';
import type { LibraryBook, LibraryTopic, LibraryWord } from '@/lib/types';

/**
 * `wordId` marks a card that already exists. `imageUrl` is the picture the
 * card points at on the server; `image` is a newly chosen file still to upload.
 */
type Card = {
  id: string;
  wordId?: string;
  japaneseWord: string;
  hiragana: string;
  meaning: string;
  image: File | null;
  preview: string | null;
  imageUrl: string | null;
};
const blank = (id: string): Card => ({ id, japaneseWord: '', hiragana: '', meaning: '', image: null, preview: null, imageUrl: null });
const hasContent = (c: Card) => !!(c.japaneseWord.trim() || c.hiragana.trim() || c.meaning.trim() || c.image || c.imageUrl);

/** Creates a topic, or with `topicId` edits one: its details, cards and pictures on one page. */
export function TopicEditor({ topicId }: { topicId?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const { isAuthenticated, isLoading, isPremium, entitlements } = useAuth();
  const { openPremium } = usePremiumSheet();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [bookId, setBookId] = useState(params.get('bookId') ?? '');
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [isPublic, setIsPublic] = useState(false);
  const [cards, setCards] = useState<Card[]>(() => [blank('card-1'), blank('card-2')]);
  const nextCardId = useRef(3);
  const [loadingTopic, setLoadingTopic] = useState(!!topicId);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quota, setQuota] = useState(false);
  const previews = useRef(new Set<string>());
  const errorRef = useRef<HTMLDivElement>(null);
  const closeHref = topicId ? `/library/topics/${topicId}` : bookId ? `/library/books/${bookId}` : '/library';

  useEffect(() => {
    if (isAuthenticated) api.get<{ data: LibraryBook[] }>('/library/books')
      .then(({ data }) => setBooks(data.data))
      .catch(() => setError('Kitoblarni yuklab bo‘lmadi. Sahifani qayta oching.'));
  }, [isAuthenticated]);
  useEffect(() => {
    if (!isAuthenticated || !topicId) return;
    let cancelled = false;
    setLoadingTopic(true);
    setLoadError(null);
    Promise.all([
      api.get<{ data: LibraryTopic[] }>('/library/topics'),
      api.get<{ data: LibraryWord[] }>(`/library/topics/${topicId}/words`),
    ]).then(([topics, words]) => {
      if (cancelled) return;
      const topic = topics.data.data.find((t) => t.id === topicId);
      if (!topic) throw new Error('missing');
      const loaded = words.data.data.map((w, index): Card => ({
        id: `card-${index + 1}`, wordId: w.id, japaneseWord: w.japaneseWord, hiragana: w.hiragana ?? '',
        meaning: w.meaning, image: null, preview: null, imageUrl: w.imageUrl ?? null,
      }));
      const next = loaded.length ? loaded : [blank('card-1')];
      nextCardId.current = next.length + 1;
      setName(topic.name);
      setDescription(topic.description ?? '');
      setBookId(topic.bookId ?? '');
      setIsPublic(topic.isPublic);
      setCards(next);
    }).catch(() => {
      if (!cancelled) setLoadError('Mavzu topilmadi yoki sizga tegishli emas.');
    }).finally(() => {
      if (!cancelled) setLoadingTopic(false);
    });
    return () => { cancelled = true; };
  }, [isAuthenticated, topicId]);
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  useEffect(() => { if (error) errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, [error]);

  const update = (id: string, patch: Partial<Card>) => setCards((old) => old.map((c) => c.id === id ? { ...c, ...patch } : c));
  const clearPreview = (card: Card) => {
    if (card.preview) { URL.revokeObjectURL(card.preview); previews.current.delete(card.preview); }
  };
  const chooseImage = (card: Card, file: File | null) => {
    const problem = file && cardImageError(file);
    if (problem) { setError(problem); return; }
    clearPreview(card);
    const preview = file ? URL.createObjectURL(file) : null;
    if (preview) previews.current.add(preview);
    update(card.id, { image: file, preview, imageUrl: null });
    setError(null);
  };
  const remove = (card: Card) => {
    clearPreview(card);
    // The last card is cleared rather than removed, so there is always one to type into.
    if (cards.length === 1) { setCards([blank(`card-${nextCardId.current++}`)]); return; }
    setCards((old) => old.filter((c) => c.id !== card.id));
  };

  const save = async () => {
    if (saving) return;
    setError(null); setQuota(false);
    // An existing card that was emptied is an error, not a silent delete; the bin removes it.
    const filled = cards.filter((c) => c.wordId || hasContent(c));
    if (!name.trim()) { setError('Mavzu nomini kiriting.'); return; }
    if (!topicId && !filled.length) { setError('Kamida bitta so‘z kartasini to‘ldiring.'); return; }
    if (filled.some((c) => !c.japaneseWord.trim() || !c.meaning.trim())) {
      setError('Har bir kartada yaponcha so‘z va ma’no bo‘lishi kerak.'); return;
    }
    const max = entitlements?.limits.maxWordsPerTopic;
    if (max !== null && max !== undefined && filled.length > max) {
      setQuota(true); setError(`Tarifingizda bitta mavzuga ko‘pi bilan ${max} ta so‘z sig‘adi.`); return;
    }
    if (!isPremium && filled.some((c) => c.image)) {
      setQuota(true); setError('Kartaga rasm qo‘shish Premium imkoniyati.'); return;
    }
    setSaving(true);
    try {
      const words: Array<{ id?: string; japaneseWord: string; hiragana: string | null; meaning: string; imageUrl: string | null }> = [];
      for (const card of filled) {
        let imageUrl = card.imageUrl;
        if (card.image && !imageUrl) {
          // Remembered on the card, so a retry after a failed save does not upload twice.
          imageUrl = await uploadCardImage(card.image);
          update(card.id, { imageUrl });
        }
        words.push({
          ...(card.wordId ? { id: card.wordId } : {}),
          japaneseWord: card.japaneseWord.trim(), hiragana: card.hiragana.trim() || null, meaning: card.meaning.trim(), imageUrl,
        });
      }
      const details = { name: name.trim(), description: description.trim() || null, bookId: bookId || null, isPublic };
      if (topicId) {
        await api.put(`/library/topics/${topicId}/with-words`, { ...details, words });
        router.push(`/library/topics/${topicId}`);
        return;
      }
      const { data } = await api.post<{ id: string }>('/library/topics/with-words', { ...details, words });
      router.push(`/library/topics/${data.id}`);
    } catch (err) {
      setQuota(isQuotaError(err));
      setError(err instanceof Error && !('response' in err) ? err.message : errorMessage(err, 'Mavzuni saqlab bo‘lmadi. Qayta urinib ko‘ring.'));
    } finally { setSaving(false); }
  };

  if (isLoading || loadingTopic) return <div className="page-container py-16 flex justify-center"><Loader2 className="animate-spin text-primary" /></div>;
  if (!isAuthenticated) return <div className="page-container py-24 text-center"><h1 className="text-xl font-bold mb-4">{topicId ? 'Mavzuni tahrirlash uchun tizimga kiring' : 'Mavzu yaratish uchun tizimga kiring'}</h1><Link href="/auth/login" className="btn-primary inline-block">Kirish</Link></div>;
  if (loadError) return <div className="page-container py-24 text-center"><h1 className="text-xl font-bold mb-4">{loadError}</h1><Link href="/library" className="btn-ghost inline-block">{"Mening lug'atim"}</Link></div>;

  return <div className="page-container max-w-5xl py-6 sm:py-10 pb-24 animate-fade-in">
    <header className="flex items-center justify-between gap-3 mb-8">
      <Link href={closeHref} className="btn-ghost inline-flex items-center gap-2 text-sm"><X size={17} /><span className="hidden sm:inline">Yopish</span></Link>
      <h1 className="text-xl sm:text-2xl font-extrabold text-text-primary text-center">{topicId ? 'Mavzuni tahrirlash' : 'Yangi mavzu yaratish'}</h1>
      <button onClick={save} disabled={saving} className="btn-primary text-sm inline-flex items-center gap-2 disabled:opacity-60">{saving && <Loader2 size={16} className="animate-spin" />}Saqlash</button>
    </header>

    {error && <div ref={errorRef} className="mb-5">{quota ? <UpgradeNotice message={error} /> : <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">{error}</p>}</div>}

    <div className="card-glass p-5 sm:p-7 space-y-5">
      <div><label htmlFor="topic-name" className="text-sm font-bold text-text-primary">Mavzu nomi *</label>
        <input id="topic-name" autoFocus={!topicId} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Masalan: Kundalik suhbat, 1-dars, Sayohat" className="input-field mt-2 text-lg font-semibold" /></div>
      <div><label htmlFor="topic-description" className="text-sm font-bold text-text-primary">Qisqa tavsif <span className="font-normal text-text-muted">(ixtiyoriy)</span></label>
        <textarea id="topic-description" maxLength={500} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Bu mavzuda nimalarni o‘rganasiz?" className="input-field mt-2 resize-y" /></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label htmlFor="topic-book" className="text-sm font-bold text-text-primary">Kitobga joylash <span className="font-normal text-text-muted">(ixtiyoriy)</span></label>
          <select id="topic-book" value={bookId} onChange={(e) => setBookId(e.target.value)} className="input-field mt-2"><option value="">Kitobsiz mavzu</option>{books.map((book) => <option key={book.id} value={book.id}>{book.title}</option>)}</select></div>
        <div className="flex flex-col justify-end"><VisibilityToggle isPublic={isPublic} onChange={setIsPublic} /></div>
      </div>
    </div>

    <div className="flex flex-wrap justify-between items-center gap-3 mt-8 mb-4"><div><h2 className="text-xl font-extrabold text-text-primary">So‘z kartalari</h2><p className="text-sm text-text-muted">Yaponcha so‘z va uning ma’nosini kiriting. O‘qilishi ixtiyoriy.</p></div><span className="text-xs font-bold text-text-muted">{cards.length} ta karta</span></div>
    <div className="space-y-4">{cards.map((card, index) => <div key={card.id} className="card-glass overflow-hidden">
      <div className="px-4 sm:px-6 py-3 flex items-center justify-between bg-surface-2/50 border-b border-border/60"><span className="text-sm font-bold text-text-secondary">{index + 1}-karta</span><button onClick={() => remove(card)} disabled={saving || (cards.length === 1 && !card.wordId && !hasContent(card))} className="p-1 text-text-muted hover:text-danger disabled:opacity-30" aria-label={`${index + 1}-kartani o‘chirish`}><Trash2 size={16} /></button></div>
      <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="space-y-3"><div><label htmlFor={`word-${card.id}`} className="text-xs font-bold text-text-muted uppercase">Yaponcha so‘z *</label><input id={`word-${card.id}`} lang="ja" maxLength={100} value={card.japaneseWord} onChange={(e) => update(card.id, { japaneseWord: e.target.value })} placeholder="例: 食べる" className="input-field mt-1" /></div><div><label htmlFor={`reading-${card.id}`} className="text-xs font-bold text-text-muted uppercase">O‘qilishi</label><input id={`reading-${card.id}`} lang="ja" maxLength={100} value={card.hiragana} onChange={(e) => update(card.id, { hiragana: e.target.value })} placeholder="例: たべる" className="input-field mt-1" /></div></div>
        <div><label htmlFor={`meaning-${card.id}`} className="text-xs font-bold text-text-muted uppercase">Ma’nosi *</label><textarea id={`meaning-${card.id}`} maxLength={500} rows={3} value={card.meaning} onChange={(e) => update(card.id, { meaning: e.target.value })} placeholder="Masalan: yemoq" className="input-field mt-1 resize-y" />
          <div className="mt-3">{isPremium ? <>
            <input id={`image-${card.id}`} type="file" accept={CARD_IMAGE_ACCEPT} onChange={(e) => { chooseImage(card, e.target.files?.[0] ?? null); e.target.value = ''; }} className="sr-only" />
            <label htmlFor={`image-${card.id}`} className="inline-flex items-center gap-2 text-sm font-semibold text-primary cursor-pointer hover:underline"><ImagePlus size={17} />{card.image || card.imageUrl ? 'Rasmni almashtirish' : 'Rasm qo‘shish'}</label>
          </> : <button type="button" onClick={() => openPremium('images')} className="inline-flex items-center gap-2 text-sm font-semibold text-accent hover:underline"><Crown size={16} />Rasm qo‘shish · Premium</button>}
            {(card.preview || card.imageUrl) && <div className="mt-3 flex items-start gap-2">
              {card.preview
                ? <img src={card.preview} alt="Karta rasmi" className="w-24 h-24 rounded-xl object-cover border border-border" />
                : <PrivateCardImage imageUrl={card.imageUrl!} alt="Karta rasmi" className="w-24 h-24 rounded-xl object-cover border border-border" />}
              <button onClick={() => chooseImage(card, null)} className="p-1 text-text-muted hover:text-danger" aria-label="Rasmni olib tashlash"><X size={16} /></button>
            </div>}
          </div>
        </div>
      </div>
    </div>)}</div>
    <div className="flex flex-col sm:flex-row gap-3 mt-5"><button onClick={() => { const id = `card-${nextCardId.current++}`; setCards((old) => [...old, blank(id)]); }} disabled={saving || cards.length >= 200} className="btn-ghost inline-flex items-center justify-center gap-2 font-semibold disabled:opacity-50"><Plus size={17} />Yana karta qo‘shish</button><div className="btn-ghost inline-flex items-center justify-center gap-2 text-text-muted opacity-60 cursor-not-allowed" aria-disabled="true" title="Keyingi bosqichda qo‘shiladi"><Sparkles size={17} />Avto qo‘shish · tez orada</div></div>
    <div className="mt-8 flex justify-end"><button onClick={save} disabled={saving} className="btn-primary min-w-36 inline-flex items-center justify-center gap-2 disabled:opacity-60">{saving && <Loader2 size={16} className="animate-spin" />}{topicId ? 'O‘zgarishlarni saqlash' : 'Mavzuni saqlash'}</button></div>
  </div>;
}
