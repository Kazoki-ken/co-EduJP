'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Blocks,
  Layers3,
  Link2,
  ListChecks,
  Maximize2,
  PenLine,
  Rocket,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { isGameLocked } from '@/lib/gameAccess';
import { PrivateCardImage } from '@/components/library/PrivateCardImage';
import type { LibraryWord } from '@/lib/types';

const LEARNING_LEVELS: Record<number, string> = {
  1: 'Yangi',
  2: 'Tanish',
  3: 'Mashqda',
  4: 'Ilg‘or',
  5: 'Yodlangan',
};

/** Games opened from a topic carry the topic page's path, so their back button returns here. */
const gameHref = (href: string, topicId: string, from: string, topicName?: string) =>
  `${href}?topicId=${encodeURIComponent(topicId)}&from=${encodeURIComponent(from)}${topicName ? `&name=${encodeURIComponent(topicName)}` : ''}`;

export function TopicStudyCards({ words, topicId, topicName }: { words: LibraryWord[]; topicId?: string; topicName?: string }) {
  const pathname = usePathname();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [flipped, setFlipped] = useState<Set<string>>(new Set());

  useEffect(() => {
    setActiveIndex(0);
    setFlipped(new Set());
    scrollerRef.current?.scrollTo({ left: 0 });
  }, [words]);

  const toggleCard = (id: string) => {
    setFlipped((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const updateActiveCard = () => {
    const scroller = scrollerRef.current;
    if (!scroller || scroller.clientWidth === 0) return;
    const cardStep = scroller.clientWidth + 12;
    setActiveIndex(Math.min(words.length - 1, Math.max(0, Math.round(scroller.scrollLeft / cardStep))));
  };

  if (words.length === 0) {
    return (
      <div className="grid min-h-[270px] place-items-center rounded-[24px] border border-border bg-surface px-6 text-center shadow-sm sm:min-h-[360px]">
        <div>
          <Layers3 size={35} className="mx-auto text-primary/70" />
          <p className="mt-3 font-extrabold text-text-primary">Hali kartochka yo‘q</p>
          <p className="mt-1 text-sm text-text-muted">Pastdagi boshqaruvdan birinchi so‘zni qo‘shing.</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div
        ref={scrollerRef}
        onScroll={updateActiveCard}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {words.map((word) => {
          const isFlipped = flipped.has(word.id);
          return (
            <div key={word.id} className="relative min-w-full snap-center [perspective:1200px]">
              <button
                type="button"
                aria-label={isFlipped ? 'Asl so‘zni ko‘rsatish' : 'Tarjimasini ko‘rsatish'}
                onClick={() => toggleCard(word.id)}
                className={cn(
                  'relative block h-[270px] w-full rounded-[24px] text-left shadow-[0_12px_35px_rgba(30,37,55,0.08)] transition-transform duration-500 [transform-style:preserve-3d] sm:h-[350px]',
                  isFlipped && '[transform:rotateY(180deg)]',
                )}
              >
                <CardFace word={word} back={false} />
                <CardFace word={word} back />
              </button>
              {topicId && (
                <Link
                  href={gameHref('/games/cards', topicId, pathname, topicName)}
                  aria-label="Flashcard o‘yinini ochish"
                  title="Flashcard o‘yinini ochish"
                  className="absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full text-text-muted transition-colors hover:bg-surface-2 hover:text-primary"
                >
                  <Maximize2 size={18} />
                </Link>
              )}
            </div>
          );
        })}
      </div>

      <div className="relative mt-4 flex min-h-7 items-center justify-center px-10">
        <div className="flex max-w-full items-center justify-center gap-2 overflow-hidden">
          {words.map((word, index) => (
            <button
              key={word.id}
              type="button"
              aria-label={`${index + 1}-kartochkaga o‘tish`}
              onClick={() => scrollerRef.current?.scrollTo({ left: index * ((scrollerRef.current?.clientWidth ?? 0) + 12), behavior: 'smooth' })}
              className={cn(
                'h-2 rounded-full transition-all',
                index === activeIndex ? 'w-5 bg-primary' : 'w-2 bg-border',
              )}
            />
          ))}
        </div>
        <span className="absolute right-0 text-[11px] font-semibold text-text-muted">
          {activeIndex + 1}/{words.length}
        </span>
      </div>
    </div>
  );
}

function CardFace({ word, back }: { word: LibraryWord; back: boolean }) {
  return (
    <span
      className={cn(
        'absolute inset-0 overflow-hidden rounded-[24px] border border-border/80 bg-surface [backface-visibility:hidden]',
        back && '[transform:rotateY(180deg)]',
      )}
    >
      <span className="flex h-full w-full flex-col items-center justify-center px-7 py-8 text-center">
        <span className="absolute right-5 top-5 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-extrabold text-primary">
          {word.learningLevel ?? 1}-daraja · {LEARNING_LEVELS[word.learningLevel ?? 1]}
        </span>
        {word.imageUrl && !back && (
          <PrivateCardImage
            imageUrl={word.imageUrl}
            alt={`${word.japaneseWord} rasmi`}
            className="mb-5 max-h-32 max-w-full rounded-xl object-contain sm:max-h-44"
          />
        )}
        <span className={cn('block break-words font-extrabold text-text-primary', back ? 'text-2xl sm:text-4xl' : 'text-3xl sm:text-5xl')}>
          {back ? word.meaning : word.japaneseWord}
        </span>
        {!back && word.hiragana && word.hiragana !== word.japaneseWord && (
          <span className="mt-3 block text-base font-semibold text-text-muted sm:text-xl">{word.hiragana}</span>
        )}
        <span className="mt-5 block text-xs font-medium text-text-muted">
          {back ? 'Asl so‘zni ko‘rish uchun bosing' : 'Tarjimasini ko‘rish uchun bosing'}
        </span>
      </span>
    </span>
  );
}

const GAME_LINKS = [
  { label: 'Flashcard', Icon: Layers3, href: '/games/cards', minWords: 1 },
  { label: 'Variantli test', Icon: ListChecks, href: '/games/test', minWords: 4 },
  { label: 'Mos juftliklar', Icon: Link2, href: '/games/match', minWords: 4 },
  { label: 'Yozish amaliyoti', Icon: PenLine, href: '/games/write', minWords: 4 },
  { label: 'Kosmik otishma', Icon: Rocket, href: '/games/shooter', minWords: 4 },
  { label: 'Blok jumboq', Icon: Blocks, href: '/games/blocks', minWords: 4 },
] as const;

export function TopicGameLinks({ topicId, wordCount, topicName }: { topicId: string; wordCount: number; topicName?: string }) {
  const pathname = usePathname();
  const { user } = useAuth();
  return (
    <section className="mt-7">
      <h2 className="mb-3 text-xs font-extrabold uppercase tracking-[0.13em] text-text-muted">O‘yinlar</h2>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {GAME_LINKS.map((item) => {
          const { label, Icon, href, minWords } = item;
          const soon = isGameLocked(href, user?.role);
          const blocked = Boolean(soon || wordCount < minWords);
          const content = (
            <>
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
                <Icon size={18} />
              </span>
              <span className="min-w-0 text-left">
                <strong className="block truncate text-sm text-text-primary">{label}</strong>
                <small className="block text-[10px] font-medium text-text-muted">
                  {soon ? 'Tez orada' : wordCount < minWords ? `Kamida ${minWords} ta so‘z` : 'Boshlash'}
                </small>
              </span>
            </>
          );

          if (blocked) {
            return (
              <div key={label} aria-disabled="true" className="flex min-h-14 items-center gap-2.5 rounded-2xl border border-border bg-surface px-3 py-2 opacity-70">
                {content}
              </div>
            );
          }

          return (
            <Link
              key={label}
              href={gameHref(href, topicId, pathname, topicName)}
              className="flex min-h-14 items-center gap-2.5 rounded-2xl border border-border bg-surface px-3 py-2 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm active:translate-y-0"
            >
              {content}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
