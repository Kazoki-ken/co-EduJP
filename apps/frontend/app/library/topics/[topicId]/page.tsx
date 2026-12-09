'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  Crown,
  Flag,
  Globe2,
  Loader2,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  Share2,
  Tag,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import api, { errorMessage, isQuotaError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { UpgradeNotice } from '@/components/premium/UpgradeNotice';
import { usePremiumSheet } from '@/components/premium/PremiumSheet';
import { VisibilityBadge } from '@/components/library/Visibility';
import { PrivateCardImage } from '@/components/library/PrivateCardImage';
import { TopicGameLinks, TopicStudyCards } from '@/components/library/TopicStudy';
import { CARD_IMAGE_ACCEPT, uploadCardImage } from '@/lib/cardImage';
import type { LibraryTopic, LibraryWord } from '@/lib/types';

export default function LibraryTopicPage() {
  const params = useParams();
  const router = useRouter();
  const topicId = String(params.topicId ?? '');
  const { isAuthenticated, isLoading: authLoading, isPremium, user } = useAuth();

  const [topic, setTopic] = useState<LibraryTopic | null>(null);
  const [words, setWords] = useState<LibraryWord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [visibilityBusy, setVisibilityBusy] = useState(false);
  const { openPremium } = usePremiumSheet();
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      // The words endpoint is the authoritative ownership check; the topic
      // list gives its name and book.
      const [w, t] = await Promise.all([
        api.get<{ data: LibraryWord[] }>(`/library/topics/${topicId}/words`),
        api.get<{ data: LibraryTopic[] }>('/library/topics'),
      ]);
      setWords(w.data.data);
      setTopic(t.data.data.find((x) => x.id === topicId) ?? null);
    } catch {
      setError('Mavzu topilmadi yoki sizga tegishli emas.');
    } finally {
      setIsLoading(false);
    }
  }, [topicId]);

  useEffect(() => {
    if (isAuthenticated) load();
    else if (!authLoading) setIsLoading(false);
  }, [isAuthenticated, authLoading, load]);

  if (authLoading || isLoading) {
    return (
      <div className="page-container py-16 flex justify-center">
        <Loader2 size={28} className="animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated || error) {
    return (
      <div className="page-container py-24 text-center">
        <Lock size={44} className="mx-auto mb-4 text-text-muted" />
        <h1 className="text-xl font-bold text-text-primary mb-2">
          {error ?? 'Tizimga kiring'}
        </h1>
        <Link href="/library" className="btn-ghost inline-block mt-4">
          {"Mening lug'atim"}
        </Link>
      </div>
    );
  }

  const shareTopic = async () => {
    if (!topic?.isPublic) {
      setActionMessage('Link orqali ulashish uchun mavzuni avval ochiq qiling.');
      setMenuOpen(false);
      return;
    }
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/dictionary/topics/${topic.id}`);
      setActionMessage('Mavzu havolasi nusxalandi.');
    } catch {
      setActionMessage('Havolani nusxalab bo‘lmadi. Qayta urinib ko‘ring.');
    }
    setMenuOpen(false);
  };

  const deleteTopic = async () => {
    if (!topic || !confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleting(true);
    try {
      await api.delete(`/library/topics/${topic.id}`);
      router.push('/library');
    } catch (e: unknown) {
      setActionMessage(errorMessage(e));
      setDeleting(false);
      setConfirmDelete(false);
      setMenuOpen(false);
    }
  };

  const toggleVisibility = async () => {
    if (!topic || visibilityBusy) return;
    const willBePublic = !topic.isPublic;
    if (willBePublic && !isPremium) {
      setMenuOpen(false);
      openPremium('share');
      return;
    }
    setVisibilityBusy(true);
    try {
      await api.patch(`/library/topics/${topic.id}`, { isPublic: willBePublic });
      await load();
      setActionMessage(willBePublic ? 'Mavzu odamlarga ochildi.' : 'Mavzu yopiq qilindi.');
    } catch (e: unknown) {
      setActionMessage(errorMessage(e));
    } finally {
      setVisibilityBusy(false);
      setMenuOpen(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-0 pb-10 pt-4 animate-fade-in sm:px-6 sm:pb-16 sm:pt-8">
      <div className="mb-5 flex items-center justify-between gap-3 px-0 sm:mb-7">
        <Link
          href={topic?.bookId ? `/library/books/${topic.bookId}` : '/library'}
          aria-label="Ortga qaytish"
          className="grid h-11 w-11 place-items-center rounded-full border border-border bg-surface text-text-primary shadow-sm transition-colors hover:border-primary/40 hover:text-primary sm:h-12 sm:w-12"
        >
          <ChevronLeft size={22} />
        </Link>

        <div className="relative">
          <button
            type="button"
            aria-label="Mavzu amallari"
            aria-expanded={menuOpen}
            onClick={() => { setMenuOpen((value) => !value); setConfirmDelete(false); }}
            className="grid h-11 min-w-14 place-items-center rounded-full border border-border bg-surface px-4 text-text-secondary shadow-sm transition-colors hover:text-text-primary sm:h-12"
          >
            <MoreHorizontal size={24} />
          </button>

          {menuOpen && (
            <>
              <button type="button" aria-label="Menyuni yopish" className="fixed inset-0 z-40 cursor-default" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-border bg-surface p-1.5 shadow-xl">
                <button type="button" onClick={() => router.push(`/library/topics/${topicId}/edit`)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-text-primary hover:bg-surface-2">
                  <Pencil size={16} className="text-primary" /> Tahrirlash
                </button>
                <button type="button" disabled={visibilityBusy} onClick={toggleVisibility} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-text-primary hover:bg-surface-2 disabled:opacity-60">
                  {topic?.isPublic ? <Lock size={16} className="text-primary" /> : <Globe2 size={16} className="text-primary" />}
                  {topic?.isPublic ? 'Yopiq qilish' : 'Odamlarga ochish'}
                  {!topic?.isPublic && <Crown size={14} className="ml-auto text-accent" aria-label="Premium" />}
                </button>
                <button type="button" onClick={shareTopic} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-text-primary hover:bg-surface-2">
                  <Share2 size={16} className="text-primary" /> Linkni nusxalash
                </button>
                <button type="button" disabled className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-text-muted opacity-65">
                  <Flag size={16} /> Report <span className="ml-auto text-[10px] uppercase">soon</span>
                </button>
                <div className="my-1 border-t border-border/60" />
                <button type="button" disabled={deleting} onClick={deleteTopic} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-danger hover:bg-danger/10">
                  <Trash2 size={16} /> {confirmDelete ? 'O‘chirishni tasdiqlash' : 'O‘chirish'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {actionMessage && (
        <button type="button" onClick={() => setActionMessage(null)} className="mb-4 w-full rounded-xl border border-primary/20 bg-primary/10 px-4 py-3 text-left text-sm font-medium text-text-primary">
          {actionMessage}
        </button>
      )}

      <TopicStudyCards topicName={topic?.name} words={words} topicId={topicId} />

      <section className="mt-7">
        <h1 className="break-words text-[27px] font-extrabold leading-tight tracking-tight text-text-primary sm:text-4xl">
          {topic?.name ?? 'Mavzu'}
        </h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-semibold text-text-secondary">
          {user && (
            <Link href={`/dictionary/users/${encodeURIComponent(user.username)}`} className="inline-flex items-center gap-2 hover:text-primary">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-xs font-extrabold uppercase text-white">
                {user.username[0]}
              </span>
              <span>{user.username}</span>
            </Link>
          )}
          <span className="h-5 w-px bg-border" />
          <span>{words.length} ta kartochka</span>
          {topic?.book && (
            <>
              <span className="h-5 w-px bg-border" />
              <Link href={`/library/books/${topic.bookId}`} className="inline-flex items-center gap-1.5 hover:text-primary">
                <BookOpen size={14} /> {topic.book.title}
              </Link>
            </>
          )}
        </div>
        {topic?.description && <p className="mt-3 max-w-2xl text-sm leading-6 text-text-muted">{topic.description}</p>}
        {user && (
          <Link href={`/dictionary/users/${encodeURIComponent(user.username)}`} className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-text-muted hover:text-primary">
            <UserRound size={13} /> Yaratuvchi profiliga kirish
          </Link>
        )}
      </section>

      <TopicGameLinks topicId={topicId} topicName={topic?.name} wordCount={words.length} />

      {words.length > 0 && words.length < 4 && (
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-accent/30 bg-accent/10 p-4 text-sm text-accent">
          <AlertCircle size={16} className="shrink-0" />
          {`Qolgan o‘yinlar uchun yana ${4 - words.length} ta so‘z qo‘shing.`}
        </div>
      )}

      <details className="group mt-9 rounded-2xl border border-border bg-surface">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 text-sm font-extrabold text-text-primary [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-2"><Tag size={16} className="text-primary" /> Kartochkalarni boshqarish</span>
          <Plus size={18} className="text-text-muted transition-transform group-open:rotate-45" />
        </summary>
        <div className="border-t border-border px-4 pb-5">
          {topic && (
            <div className="flex items-center justify-between gap-3 py-4">
              <span className="text-xs font-semibold text-text-muted">Mavzu ko‘rinishi</span>
              <VisibilityBadge
                isPublic={topic.isPublic}
                busy={visibilityBusy}
                onToggle={toggleVisibility}
              />
            </div>
          )}
          <AddWordForm topicId={topicId} onAdded={load} />
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {words.map((word) => <WordRow key={word.id} word={word} onChanged={load} />)}
          </div>
        </div>
      </details>
    </div>
  );
}

function AddWordForm({ topicId, onAdded }: { topicId: string; onAdded: () => void }) {
  const { isPremium } = useAuth();
  const { openPremium } = usePremiumSheet();
  const [japaneseWord, setJapaneseWord] = useState('');
  const [hiragana, setHiragana] = useState('');
  const [meaning, setMeaning] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [quota, setQuota] = useState(false);

  const canSubmit = japaneseWord.trim() && meaning.trim() && !saving;

  const submit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    setErr(null);
    try {
      const imageUrl = image ? await uploadCardImage(image) : null;
      await api.post(`/library/topics/${topicId}/words`, {
        japaneseWord: japaneseWord.trim(),
        hiragana: hiragana.trim() || null,
        meaning: meaning.trim(),
        imageUrl,
      });
      // Keep the form open and focused so several words can be added in a row.
      setJapaneseWord('');
      setHiragana('');
      setMeaning('');
      setImage(null);
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1500);
      onAdded();
    } catch (e: unknown) {
      setQuota(isQuotaError(e));
      setErr(e instanceof Error && !('response' in e) ? e.message : errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card-glass p-5 mt-8">
      <h2 className="font-bold text-text-primary mb-4 flex items-center gap-2">
        <Plus size={16} className="text-primary" />
        {"So'z qo'shish"}
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          autoFocus
          value={japaneseWord}
          onChange={(e) => setJapaneseWord(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder="日本語 *"
          className="input-field"
        />
        <input
          value={hiragana}
          onChange={(e) => setHiragana(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder="にほんご (ixtiyoriy)"
          className="input-field"
        />
        <input
          value={meaning}
          onChange={(e) => setMeaning(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder="Ma'nosi *"
          className="input-field"
        />
      </div>

      <div className="mt-3 text-sm">
        {isPremium ? (
          <label className="inline-flex items-center gap-2 text-primary font-semibold cursor-pointer hover:underline">
            Rasm qo‘shish (Premium)
            <input type="file" accept={CARD_IMAGE_ACCEPT} className="sr-only"
              onChange={(e) => { setImage(e.target.files?.[0] ?? null); e.target.value = ''; }} />
          </label>
        ) : <button type="button" onClick={() => openPremium('images')} className="text-accent font-semibold hover:underline">Rasm qo‘shish · Premium</button>}
        {image && <span className="ml-3 text-text-muted">{image.name} <button type="button" onClick={() => setImage(null)} className="text-danger">Olib tashlash</button></span>}
      </div>

      {err && (quota
        ? <div className="mt-3"><UpgradeNotice message={err} /></div>
        : <p className="text-danger text-sm mt-3">{err}</p>)}

      <div className="flex items-center gap-3 mt-4">
        <button onClick={submit} disabled={!canSubmit} className="btn-primary text-sm disabled:opacity-50">
          {saving ? <Loader2 size={14} className="animate-spin" /> : "Qo'shish"}
        </button>
        {justAdded && (
          <span className="flex items-center gap-1.5 text-success text-sm font-medium animate-fade-in">
            <Check size={14} /> {"Qo'shildi"}
          </span>
        )}
        <span className="text-xs text-text-muted ml-auto hidden sm:block">
          Enter bosib tez qo&rsquo;shishingiz mumkin
        </span>
      </div>
    </div>
  );
}

function WordRow({ word, onChanged }: { word: LibraryWord; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [editing, setEditing] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/library/words/${word.id}`);
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  if (editing) {
    return (
      <WordEditForm
        word={word}
        onCancel={() => setEditing(false)}
        onSaved={() => { setEditing(false); onChanged(); }}
      />
    );
  }

  return (
    <div className="card-glass p-4 flex flex-col">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-lg font-bold text-text-primary tracking-wide">
              {word.japaneseWord}
            </span>
            {word.hiragana && word.hiragana !== word.japaneseWord && (
              <span className="text-sm text-primary/80 font-medium">({word.hiragana})</span>
            )}
          </div>
          <p className="text-sm text-text-secondary mt-1 line-clamp-2">{word.meaning}</p>
          {word.imageUrl && <PrivateCardImage imageUrl={word.imageUrl} alt={`${word.japaneseWord} rasmi`} className="mt-3 w-full max-h-44 rounded-xl object-cover border border-border" />}
        </div>

        {confirm ? (
          <div className="flex flex-col gap-1 shrink-0">
            <button onClick={remove} disabled={busy} className="text-xs font-semibold text-danger hover:underline">
              {busy ? '...' : 'Tasdiq'}
            </button>
            <button onClick={() => setConfirm(false)} className="text-xs text-text-muted hover:text-text-primary">
              Bekor
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setEditing(true)}
              title="Tahrirlash"
              className="w-8 h-8 rounded-lg flex items-center justify-center
                         hover:bg-surface-2 text-text-muted hover:text-text-primary transition-all"
            >
              <Pencil size={14} />
            </button>
            <button
              onClick={() => setConfirm(true)}
              title="O'chirish"
              className="w-8 h-8 rounded-lg flex items-center justify-center
                         hover:bg-danger/10 text-text-muted hover:text-danger transition-all"
            >
              <Trash2 size={15} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function WordEditForm({
  word, onCancel, onSaved,
}: {
  word: LibraryWord;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { isPremium } = useAuth();
  const { openPremium } = usePremiumSheet();
  const [japaneseWord, setJapaneseWord] = useState(word.japaneseWord);
  const [hiragana, setHiragana] = useState(word.hiragana ?? '');
  const [meaning, setMeaning] = useState(word.meaning);
  const [image, setImage] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [quota, setQuota] = useState(false);

  const submit = async () => {
    if (!japaneseWord.trim() || !meaning.trim() || saving) return;
    setSaving(true);
    setErr(null);
    try {
      const imageUrl = image ? await uploadCardImage(image) : null;
      await api.patch(`/library/words/${word.id}`, {
        japaneseWord: japaneseWord.trim(),
        hiragana: hiragana.trim() || null,
        meaning: meaning.trim(),
        ...(image || removeImage ? { imageUrl } : {}),
      });
      onSaved();
    } catch (e: unknown) {
      setQuota(isQuotaError(e));
      setErr(e instanceof Error && !('response' in e) ? e.message : errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card-glass p-4 space-y-2 border-primary/40">
      <input
        autoFocus
        value={japaneseWord}
        onChange={(e) => setJapaneseWord(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
        placeholder="日本語 *"
        lang="ja"
        className="input-field"
      />
      <input
        value={hiragana}
        onChange={(e) => setHiragana(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
        placeholder="にほんご (ixtiyoriy)"
        lang="ja"
        className="input-field"
      />
      <input
        value={meaning}
        onChange={(e) => setMeaning(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
        placeholder="Ma'nosi *"
        className="input-field"
      />
      {word.imageUrl && !removeImage && !image && <PrivateCardImage imageUrl={word.imageUrl} alt={`${word.japaneseWord} rasmi`} className="w-full max-h-40 rounded-xl object-cover" />}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {isPremium ? <label className="text-primary font-semibold cursor-pointer hover:underline">
          {word.imageUrl ? 'Rasmni almashtirish' : 'Rasm qo‘shish'}
          <input type="file" accept={CARD_IMAGE_ACCEPT} className="sr-only"
            onChange={(e) => { setImage(e.target.files?.[0] ?? null); setRemoveImage(false); e.target.value = ''; }} />
        </label> : <button type="button" onClick={() => openPremium('images')} className="text-accent font-semibold hover:underline">Rasm qo‘shish · Premium</button>}
        {image && <span className="text-text-muted">{image.name}</span>}
        {(word.imageUrl || image) && <button type="button" onClick={() => { setImage(null); setRemoveImage(true); }} className="text-danger hover:underline">Rasmni olib tashlash</button>}
      </div>
      {err && (quota ? <UpgradeNotice message={err} /> : <p className="text-danger text-sm">{err}</p>)}
      <div className="flex gap-2 pt-1">
        <button
          onClick={submit}
          disabled={!japaneseWord.trim() || !meaning.trim() || saving}
          className="btn-primary text-sm disabled:opacity-50"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : 'Saqlash'}
        </button>
        <button onClick={onCancel} className="btn-ghost text-sm flex items-center gap-1.5">
          <X size={14} /> Bekor
        </button>
      </div>
    </div>
  );
}
