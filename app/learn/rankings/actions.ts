'use server';

import { revalidatePath } from 'next/cache';
import { getAppUserFromServer } from '@/lib/auth/app-user';
import { normalizeNicknameInput, type NicknameValidationError } from '@/lib/profile-nickname';
import {
  getLeaderboard,
  type LeaderboardMetric,
  type LeaderboardPeriod,
  type LeaderboardResult,
} from '@/lib/supabase/services/leaderboard';
import { updateUserNickname } from '@/lib/supabase/services/user-profiles';

const ALLOWED_PERIODS: LeaderboardPeriod[] = ['daily', 'weekly', 'monthly', 'all'];
const ALLOWED_METRICS: LeaderboardMetric[] = ['stars', 'sentences', 'words', 'correct'];

export type UpdateNicknameActionResult =
  | { ok: true; nickname: string | null }
  | {
      ok: false;
      errorCode: 'unauthorized' | NicknameValidationError | 'schema_missing' | 'save_failed';
    };

export async function getMyLeaderboardAction(options: {
  period: LeaderboardPeriod;
  metric: LeaderboardMetric;
  limit?: number;
}): Promise<LeaderboardResult> {
  const user = await getAppUserFromServer();
  const period = ALLOWED_PERIODS.includes(options.period) ? options.period : 'weekly';
  const metric = ALLOWED_METRICS.includes(options.metric) ? options.metric : 'stars';

  return getLeaderboard({
    period,
    metric,
    limit: options.limit ?? 50,
    currentUserId: user?.id ?? null,
  });
}

export async function updateMyNicknameAction(rawNickname: string): Promise<UpdateNicknameActionResult> {
  const user = await getAppUserFromServer();
  if (!user) {
    return { ok: false, errorCode: 'unauthorized' };
  }

  const normalized = normalizeNicknameInput(rawNickname);
  if (normalized.error) {
    return { ok: false, errorCode: normalized.error };
  }

  const result = await updateUserNickname(user.id, normalized.value, user.email);
  if (!result.ok) {
    return result;
  }

  revalidatePath('/learn/rankings');
  revalidatePath('/profile');
  return result;
}
