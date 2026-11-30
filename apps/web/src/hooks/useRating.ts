import { useEffect, useState } from 'react';
import type { ProfileDTO } from '@sushi/shared';
import { useIdentity } from '../context/IdentityContext';
import { apiGet } from '../lib/api';

export const DEFAULT_RATING = 40;

/**
 * Your average WPM, used to pace the games (40 for guests and new accounts). `null` while it is
 * being fetched.
 */
export function useRating(): number | null {
  const { identity } = useIdentity();
  const who = identity?.id;
  const username = identity?.kind === 'user' ? identity.displayName : null;
  const [rating, setRating] = useState<number | null>(null);

  useEffect(() => {
    if (!who) return;
    if (!username) {
      setRating(DEFAULT_RATING);
      return;
    }
    let stale = false;
    apiGet<{ profile: ProfileDTO }>(`/api/users/${username}`)
      .then(({ profile }) => !stale && setRating(profile.avgWpmAll ?? DEFAULT_RATING))
      .catch(() => !stale && setRating(DEFAULT_RATING));
    return () => {
      stale = true;
    };
  }, [who, username]);

  return rating;
}
