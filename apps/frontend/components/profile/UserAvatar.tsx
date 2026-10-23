import { cn } from '@/lib/utils';

/**
 * A learner's profile photo, or the first letter of their name when they have
 * none. Uploaded photos come from the backend's media path; Google sign-in
 * may also leave an https picture.
 */
export function UserAvatar({
  username,
  avatarUrl,
  className,
  textClassName,
}: {
  username: string;
  avatarUrl?: string | null;
  className?: string;
  textClassName?: string;
}) {
  const src = avatarUrl && (avatarUrl.startsWith('/api/profile/media/') || avatarUrl.startsWith('https://')) ? avatarUrl : null;
  return (
    <span className={cn('relative flex items-center justify-center overflow-hidden', className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className={cn('font-bold uppercase', textClassName)}>{username[0] ?? 'U'}</span>
      )}
    </span>
  );
}
