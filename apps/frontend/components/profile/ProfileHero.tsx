'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { isAxiosError } from 'axios';
import { Camera, Coins, Crown, Flame, ImagePlus, Loader2, Trash2, Trophy, X, Zap } from 'lucide-react';
import { useAuth, type AuthUser } from '@/context/AuthContext';
import api from '@/lib/api';
import { cn, leagueColor } from '@/lib/utils';
import { PremiumBadge, PremiumMark, UpgradeChip } from '@/components/premium/PremiumBadge';
import { LeagueIcon } from '@/components/ui/LeagueIcon';
import { UserAvatar } from './UserAvatar';

type Kind = 'avatar' | 'cover';
interface DesignAccess { isPremium: boolean; profileGifEnabled: boolean; avatarUrl: string | null; coverUrl: string | null }

const LEAGUE_NAMES: Record<string, string> = {
  BRONZE: 'Bronza ligasi', SILVER: 'Kumush ligasi', GOLD: 'Oltin ligasi', PLATINUM: 'Platina ligasi', DIAMOND: 'Olmos ligasi',
};
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_GIF_BYTES = 4 * 1024 * 1024;
const LABEL: Record<Kind, string> = { avatar: 'Profil rasmi', cover: 'Muqova' };

/**
 * The top of the profile: a cover banner with the photo overlapping it, the
 * name and chips, and the four headline numbers. Photos are a Premium
 * feature (GIFs need the admin's separate permission) — the same rules the
 * mobile app follows, enforced again by the server.
 */
export function ProfileHero({ user, badgeCount }: { user: AuthUser; badgeCount: number }) {
  const { entitlements, refreshUser } = useAuth();
  const [access, setAccess] = useState<DesignAccess | null>(null);
  const [busy, setBusy] = useState<Kind | null>(null);
  const [menu, setMenu] = useState<Kind | null>(null);
  const [message, setMessage] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const pending = useRef<Kind>('avatar');

  useEffect(() => {
    api.get<DesignAccess>('/profile/design-access').then(({ data }) => setAccess(data)).catch(() => setAccess(null));
  }, []);

  const avatarUrl = access?.avatarUrl ?? user.avatarUrl ?? null;
  const coverUrl = access?.coverUrl ?? user.coverUrl ?? null;
  const canUpload = !!access && (access.isPremium || access.profileGifEnabled);
  const accept = access?.isPremium
    ? `image/jpeg,image/png,image/webp${access.profileGifEnabled ? ',image/gif' : ''}`
    : 'image/gif';
  const league = user.profile?.league ?? 'BRONZE';

  const pick = (kind: Kind) => {
    setMenu(null);
    setMessage(null);
    pending.current = kind;
    fileInput.current?.click();
  };

  const upload = async (file: File) => {
    const kind = pending.current;
    const gif = file.type === 'image/gif';
    if (gif && !access?.profileGifEnabled) return setMessage({ tone: 'error', text: 'GIF uchun adminning alohida ruxsati kerak.' });
    if (!gif && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      return setMessage({ tone: 'error', text: 'Rasm JPG, PNG yoki WebP formatida bo‘lsin.' });
    }
    if (file.size > (gif ? MAX_GIF_BYTES : MAX_IMAGE_BYTES)) {
      return setMessage({ tone: 'error', text: gif ? 'GIF ko‘pi bilan 4 MB bo‘lishi mumkin.' : 'Rasm ko‘pi bilan 5 MB bo‘lishi mumkin.' });
    }
    setBusy(kind);
    try {
      const form = new FormData();
      form.append('file', file);
      const { data } = await api.post<{ avatarUrl: string | null; coverUrl: string | null }>(`/profile/images/${kind}`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60_000,
      });
      setAccess((current) => (current ? { ...current, ...data } : current));
      setMessage({ tone: 'info', text: `${LABEL[kind]} yangilandi.` });
      void refreshUser();
    } catch (error) {
      setMessage({
        tone: 'error',
        text: isAxiosError<{ error?: string }>(error) && error.response?.data?.error
          ? error.response.data.error
          : 'Rasmni yuklab bo‘lmadi. Qayta urinib ko‘ring.',
      });
    } finally {
      setBusy(null);
    }
  };

  const remove = async (kind: Kind) => {
    setMenu(null);
    setMessage(null);
    setBusy(kind);
    try {
      const { data } = await api.delete<{ avatarUrl: string | null; coverUrl: string | null }>(`/profile/images/${kind}`);
      setAccess((current) => (current ? { ...current, ...data } : current));
      setMessage({ tone: 'info', text: kind === 'avatar' ? 'Profil rasmi olib tashlandi.' : 'Standart muqova qaytarildi.' });
      void refreshUser();
    } catch {
      setMessage({ tone: 'error', text: 'Rasmni olib tashlab bo‘lmadi.' });
    } finally {
      setBusy(null);
    }
  };

  /** The camera button: opens the menu, or points free learners at Premium. */
  const editButton = (kind: Kind, className: string) => {
    const current = kind === 'avatar' ? avatarUrl : coverUrl;
    if (!access) return null;
    if (!canUpload) {
      return (
        <Link
          href="/premium"
          className={cn('flex items-center gap-1.5 rounded-full bg-stone-950/55 px-3 py-1.5 text-xs font-bold text-white backdrop-blur hover:bg-stone-950/70', className)}
        >
          <Crown size={13} /> Premium bilan o‘zgartirish
        </Link>
      );
    }
    return (
      <div className={cn('relative', className)}>
        <button
          type="button"
          aria-label={`${LABEL[kind]}ni o‘zgartirish`}
          disabled={!!busy}
          onClick={() => (current ? setMenu(menu === kind ? null : kind) : pick(kind))}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/40 bg-stone-950/55 text-white backdrop-blur transition hover:bg-stone-950/75 disabled:opacity-60"
        >
          {busy === kind ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
        </button>
        {menu === kind && (
          <div className="absolute right-0 top-11 z-20 w-48 overflow-hidden rounded-xl border border-border bg-background py-1 text-sm shadow-xl">
            <button type="button" onClick={() => pick(kind)} className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-text-primary hover:bg-surface-2">
              <ImagePlus size={15} /> Yangi rasm tanlash
            </button>
            <button type="button" onClick={() => void remove(kind)} className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-danger hover:bg-danger/10">
              <Trash2 size={15} /> Olib tashlash
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="card-glass overflow-hidden p-0 animate-fade-in">
      <input
        ref={fileInput}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void upload(file);
        }}
      />

      {/* Cover */}
      <div className="relative h-36 sm:h-48 bg-gradient-to-br from-primary/70 via-primary/40 to-accent/40">
        {coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        )}
        {editButton('cover', 'absolute right-3 top-3')}
      </div>

      <div className="px-5 pb-6 sm:px-7">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-end sm:gap-6">
          {/* Photo, overlapping the cover */}
          <div className="relative -mt-14 shrink-0 sm:-mt-16">
            <UserAvatar
              username={user.username}
              avatarUrl={avatarUrl}
              className="h-28 w-28 rounded-3xl border-4 border-background bg-primary/20 shadow-lg sm:h-32 sm:w-32"
              textClassName="text-5xl font-black text-primary"
            />
            <span className="absolute -bottom-2 -left-2 flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface shadow-sm">
              <LeagueIcon league={league} size={18} />
            </span>
            {editButton('avatar', 'absolute -bottom-2 -right-2')}
          </div>

          <div className="min-w-0 flex-1 pb-1 text-center sm:text-left">
            <div className="flex items-center justify-center gap-2.5 sm:justify-start">
              <h1 className="truncate text-2xl font-extrabold text-text-primary">{user.username}</h1>
              {entitlements?.isPremium && <PremiumMark size={18} />}
            </div>
            {user.email && <p className="truncate text-sm text-text-muted">{user.email}</p>}
            <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
              <span className={cn('badge-chip border', leagueColor(league))}>
                <LeagueIcon league={league} size={12} /> {LEAGUE_NAMES[league] ?? league}
              </span>
              <span className="badge-chip border border-border bg-surface-2 text-text-muted">
                {new Date(user.createdAt).getFullYear()} yildan beri a‘zo
              </span>
              {entitlements?.isPremium ? <PremiumBadge /> : <UpgradeChip />}
            </div>
          </div>
        </div>

        {message && (
          <div
            role={message.tone === 'error' ? 'alert' : 'status'}
            className={cn(
              'mt-5 flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm',
              message.tone === 'error' ? 'border-danger/30 bg-danger/10 text-danger' : 'border-primary/30 bg-primary/10 text-text-primary',
            )}
          >
            <span>{message.text}</span>
            <button type="button" aria-label="Yopish" onClick={() => setMessage(null)} className="shrink-0 opacity-70 hover:opacity-100">
              <X size={15} />
            </button>
          </div>
        )}

        {/* Headline numbers */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { icon: <Flame size={17} className="text-orange-400" />, val: user.profile?.streak ?? 0, label: 'Kunlik zanjir' },
            { icon: <Zap size={17} className="text-primary" />, val: user.profile?.xp ?? 0, label: 'Umumiy XP' },
            { icon: <Coins size={17} className="text-accent" />, val: user.profile?.coins ?? 0, label: 'Tangalar' },
            { icon: <Trophy size={17} className="text-accent" />, val: badgeCount, label: 'Nishonlar' },
          ].map(({ icon, val, label }) => (
            <div key={label} className="rounded-xl border border-border bg-surface-2 p-3 text-center">
              <div className="mb-1 flex justify-center">{icon}</div>
              <p className="text-lg font-extrabold text-text-primary">{val.toLocaleString()}</p>
              <p className="text-xs text-text-muted">{label}</p>
            </div>
          ))}
        </div>

        {access && canUpload && (
          <p className="mt-4 text-center text-xs text-text-muted sm:text-left">
            {access.isPremium
              ? `Rasm: JPG, PNG yoki WebP, ko‘pi bilan 5 MB${access.profileGifEnabled ? ' · GIF: 4 MB gacha' : ''}. Rasmlar avtomatik siqiladi.`
              : 'Sizga GIF ruxsati berilgan: profil rasmi va muqova uchun 4 MB gacha GIF yuklashingiz mumkin.'}
          </p>
        )}
      </div>
    </section>
  );
}
