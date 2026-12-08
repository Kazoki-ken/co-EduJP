'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, Loader2, UserRound } from 'lucide-react';
import api from '@/lib/api';
import { TopicGameLinks, TopicStudyCards } from '@/components/library/TopicStudy';
import type { LibraryWord } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { ReportMenu } from '@/components/report/ReportMenu';

interface PublicTopic {
  id: string;
  name: string;
  author: { id: string; username: string } | null;
  words: LibraryWord[];
}

export default function PublicTopicPage() {
  const { user: viewer } = useAuth();
  const params = useParams();
  const topicId = String(params.topicId ?? '');
  const [topic, setTopic] = useState<PublicTopic | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<PublicTopic>(`/community/topics/${topicId}/words`);
      setTopic(data);
    } catch {
      setError('Mavzu topilmadi yoki hammaga ochiq emas.');
    } finally {
      setLoading(false);
    }
  }, [topicId]);

  useEffect(() => { void load(); }, [load]);

  if (loading) {
    return <div className="grid min-h-[60vh] place-items-center"><Loader2 size={28} className="animate-spin text-primary" /></div>;
  }

  if (!topic || error) {
    return (
      <div className="page-container py-24 text-center">
        <h1 className="text-xl font-extrabold text-text-primary">{error ?? 'Mavzu topilmadi'}</h1>
        <Link href="/dictionary" className="btn-ghost mt-5 inline-flex">Lug‘atga qaytish</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-0 pb-10 pt-4 animate-fade-in sm:px-6 sm:pb-16 sm:pt-8">
      <div className="mb-5 flex items-center justify-between sm:mb-7">
        <Link
          href={topic.author ? `/dictionary/users/${encodeURIComponent(topic.author.username)}` : '/dictionary'}
          aria-label="Ortga qaytish"
          className="grid h-11 w-11 place-items-center rounded-full border border-border bg-surface text-text-primary shadow-sm transition-colors hover:border-primary/40 hover:text-primary sm:h-12 sm:w-12"
        >
          <ChevronLeft size={22} />
        </Link>
        {topic.author && topic.author.id !== viewer?.id && <ReportMenu targetType="TOPIC" targetId={topicId} />}
      </div>

      <TopicStudyCards topicName={topic.name} words={topic.words} topicId={topicId} />

      <section className="mt-7">
        <h1 className="break-words text-[27px] font-extrabold leading-tight tracking-tight text-text-primary sm:text-4xl">{topic.name}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-semibold text-text-secondary">
          {topic.author && (
            <Link href={`/dictionary/users/${encodeURIComponent(topic.author.username)}`} className="inline-flex items-center gap-2 hover:text-primary">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-xs font-extrabold uppercase text-white">{topic.author.username[0]}</span>
              <span>{topic.author.username}</span>
            </Link>
          )}
          <span className="h-5 w-px bg-border" />
          <span>{topic.words.length} ta kartochka</span>
        </div>
        {topic.author && (
          <Link href={`/dictionary/users/${encodeURIComponent(topic.author.username)}`} className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-text-muted hover:text-primary">
            <UserRound size={13} /> Yaratuvchi profiliga kirish
          </Link>
        )}
      </section>

      <TopicGameLinks topicId={topicId} topicName={topic.name} wordCount={topic.words.length} />
    </div>
  );
}
