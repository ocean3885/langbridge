'use server';

import { createAdminClient } from '@/lib/supabase/admin';

export type LeaderboardPeriod = 'daily' | 'weekly' | 'monthly' | 'all';
export type LeaderboardMetric = 'stars' | 'sentences' | 'words' | 'correct';

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  displayName: string;
  hasNickname: boolean;
  avatarSeed: string;
  score: number;
  earnedStars: number;
  completedSentences: number;
  masteredSentences: number;
  practicedWords: number;
  masteredWords: number;
  totalCorrect: number;
  totalIncorrect: number;
  accuracy: number | null;
  studySeconds: number;
  currentStreak: number;
  isCurrentUser?: boolean;
}

export interface LeaderboardCurrentUserSummary {
  rank: number | null;
  score: number;
  percentile: number | null;
  pointsToNextRank: number | null;
  nextRankTarget: number | null;
  entry: LeaderboardEntry;
}

export interface LeaderboardResult {
  period: LeaderboardPeriod;
  metric: LeaderboardMetric;
  entries: LeaderboardEntry[];
  nearbyEntries: LeaderboardEntry[];
  currentUserRank: LeaderboardEntry | null;
  currentUserSummary: LeaderboardCurrentUserSummary | null;
  currentUserNickname: string | null;
  totalParticipants: number;
  periodLabel: string;
  dateRange: {
    startDate: string | null;
    endDate: string | null;
    resetDate: string | null;
    daysRemaining: number | null;
  };
}

export interface GetLeaderboardOptions {
  period?: LeaderboardPeriod;
  metric?: LeaderboardMetric;
  currentUserId?: string | null;
  userIds?: string[]; // Optional filter for Friends / Leagues
  limit?: number;
  timeZone?: string;
  now?: Date;
}

const DEFAULT_TIME_ZONE = 'Asia/Seoul';
const DAILY_ACTIVITY_PAGE_SIZE = 1000;
const PROFILE_CHUNK_SIZE = 200;
const STREAK_LOOKBACK_DAYS = 60;
const NEARBY_WINDOW_RADIUS = 3;

function formatActivityDate(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function parseUtcDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function addCalendarDays(dateStr: string, days: number): string {
  const dateObj = parseUtcDate(dateStr);
  dateObj.setUTCDate(dateObj.getUTCDate() + days);
  return dateObj.toISOString().slice(0, 10);
}

function diffCalendarDays(fromDateStr: string, toDateStr: string): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.max(0, Math.round((parseUtcDate(toDateStr).getTime() - parseUtcDate(fromDateStr).getTime()) / msPerDay));
}

function getPeriodDateRange(
  period: LeaderboardPeriod,
  timeZone: string,
  now: Date,
): {
  startDate: string | null;
  endDate: string | null;
  resetDate: string | null;
  daysRemaining: number | null;
  label: string;
} {
  const today = formatActivityDate(now, timeZone);

  if (period === 'daily') {
    return {
      startDate: today,
      endDate: today,
      resetDate: today,
      daysRemaining: 0,
      label: 'daily',
    };
  }

  if (period === 'weekly') {
    const startObj = parseUtcDate(today);
    const dayOfWeek = startObj.getUTCDay(); // 0 = Sunday, 1 = Monday ...
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    startObj.setUTCDate(startObj.getUTCDate() + diffToMonday);
    const startOfWeek = startObj.toISOString().slice(0, 10);

    const endObj = new Date(startObj.getTime());
    endObj.setUTCDate(endObj.getUTCDate() + 6);
    const resetDate = endObj.toISOString().slice(0, 10);

    return {
      startDate: startOfWeek,
      endDate: today,
      resetDate,
      daysRemaining: diffCalendarDays(today, resetDate),
      label: 'weekly',
    };
  }

  if (period === 'monthly') {
    const [year, month] = today.split('-').map(Number);
    const startOfMonth = `${today.slice(0, 7)}-01`;
    const lastDayObj = new Date(Date.UTC(year, month, 0));
    const resetDate = lastDayObj.toISOString().slice(0, 10);

    return {
      startDate: startOfMonth,
      endDate: today,
      resetDate,
      daysRemaining: diffCalendarDays(today, resetDate),
      label: 'monthly',
    };
  }

  return {
    startDate: null,
    endDate: null,
    resetDate: null,
    daysRemaining: null,
    label: 'all',
  };
}

function maskDisplayName(email: string | null | undefined, userId: string): string {
  if (email && email.includes('@')) {
    const username = email.split('@')[0]?.trim() || '';
    if (username.length > 0) {
      if (username.length <= 2) {
        return `${username[0]}***`;
      }
      if (username.length <= 4) {
        return `${username.slice(0, 2)}***`;
      }
      return `${username.slice(0, 3)}***`;
    }
  }
  const shortId = userId.replace(/-/g, '').slice(0, 4).toUpperCase();
  return `Learner #${shortId}`;
}

function resolveDisplayName(
  profile: { email: string | null; nickname: string | null } | undefined,
  userId: string,
): { displayName: string; hasNickname: boolean } {
  const customNickname = profile?.nickname?.trim();
  if (customNickname) {
    return { displayName: customNickname, hasNickname: true };
  }
  return { displayName: maskDisplayName(profile?.email, userId), hasNickname: false };
}

function calculateAccuracy(totalCorrect: number, totalIncorrect: number): number | null {
  const attempts = totalCorrect + totalIncorrect;
  if (attempts <= 0) return null;
  return Math.round((totalCorrect / attempts) * 100);
}

function isMissingNicknameColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === '42703') return true;
  return typeof error.message === 'string' && error.message.toLowerCase().includes('nickname');
}

interface DailyActivityRow {
  user_id: string | null;
  earned_stars: number | null;
  completed_sentences: number | null;
  mastered_sentences: number | null;
  practiced_words: number | null;
  mastered_words: number | null;
  total_correct_count: number | null;
  total_incorrect_count: number | null;
  study_seconds: number | null;
}

interface UserAggregate {
  userId: string;
  earnedStars: number;
  completedSentences: number;
  masteredSentences: number;
  practicedWords: number;
  masteredWords: number;
  totalCorrect: number;
  totalIncorrect: number;
  studySeconds: number;
}

function createEmptyAggregate(userId: string): UserAggregate {
  return {
    userId,
    earnedStars: 0,
    completedSentences: 0,
    masteredSentences: 0,
    practicedWords: 0,
    masteredWords: 0,
    totalCorrect: 0,
    totalIncorrect: 0,
    studySeconds: 0,
  };
}

function computeMetricScore(aggregate: UserAggregate, metric: LeaderboardMetric): number {
  switch (metric) {
    case 'stars':
      return aggregate.earnedStars;
    case 'sentences':
      return aggregate.masteredSentences;
    case 'words':
      return aggregate.masteredWords;
    case 'correct':
      return aggregate.totalCorrect;
  }
}

async function fetchAllDailyActivityRows(
  supabase: ReturnType<typeof createAdminClient>,
  startDate: string | null,
  endDate: string | null,
  userIds?: string[],
): Promise<{ rows: DailyActivityRow[]; error: unknown }> {
  const rows: DailyActivityRow[] = [];

  for (let offset = 0; ; offset += DAILY_ACTIVITY_PAGE_SIZE) {
    let query = supabase
      .from('user_learning_daily_activity')
      .select('user_id, earned_stars, completed_sentences, mastered_sentences, practiced_words, mastered_words, total_correct_count, total_incorrect_count, study_seconds')
      .order('id')
      .range(offset, offset + DAILY_ACTIVITY_PAGE_SIZE - 1);

    if (startDate) {
      query = query.gte('activity_date', startDate);
    }
    if (endDate) {
      query = query.lte('activity_date', endDate);
    }
    if (userIds && userIds.length > 0) {
      query = query.in('user_id', userIds);
    }

    const { data, error } = await query;
    if (error) {
      return { rows: [], error };
    }

    const chunk = (data || []) as DailyActivityRow[];
    rows.push(...chunk);
    if (chunk.length < DAILY_ACTIVITY_PAGE_SIZE) {
      break;
    }
  }

  return { rows, error: null };
}

async function fetchProfileMap(
  supabase: ReturnType<typeof createAdminClient>,
  userIds: string[],
): Promise<Map<string, { email: string | null; nickname: string | null }>> {
  const profileMap = new Map<string, { email: string | null; nickname: string | null }>();
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  let includeNickname = true;

  for (let offset = 0; offset < uniqueIds.length; offset += PROFILE_CHUNK_SIZE) {
    const slice = uniqueIds.slice(offset, offset + PROFILE_CHUNK_SIZE);

    if (includeNickname) {
      const { data: profiles, error } = await supabase
        .from('user_profiles')
        .select('id, email, nickname')
        .in('id', slice);

      if (!error) {
        for (const profile of profiles || []) {
          profileMap.set(profile.id, {
            email: profile.email ?? null,
            nickname: typeof profile.nickname === 'string' ? profile.nickname : null,
          });
        }
        continue;
      }

      if (isMissingNicknameColumnError(error)) {
        includeNickname = false;
      } else {
        console.error('Error fetching leaderboard profiles:', error);
        continue;
      }
    }

    const { data: fallbackProfiles } = await supabase
      .from('user_profiles')
      .select('id, email')
      .in('id', slice);

    for (const profile of fallbackProfiles || []) {
      profileMap.set(profile.id, {
        email: profile.email ?? null,
        nickname: null,
      });
    }
  }

  return profileMap;
}

async function fetchStreakMap(
  supabase: ReturnType<typeof createAdminClient>,
  userIds: string[],
  timeZone: string,
  now: Date,
): Promise<Map<string, number>> {
  const streakMap = new Map<string, number>();
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueIds.length === 0) return streakMap;

  const today = formatActivityDate(now, timeZone);
  const yesterday = addCalendarDays(today, -1);
  const lookbackStart = addCalendarDays(today, -STREAK_LOOKBACK_DAYS);
  const datesByUser = new Map<string, Set<string>>();

  for (let userOffset = 0; userOffset < uniqueIds.length; userOffset += PROFILE_CHUNK_SIZE) {
    const userSlice = uniqueIds.slice(userOffset, userOffset + PROFILE_CHUNK_SIZE);

    for (let offset = 0; ; offset += DAILY_ACTIVITY_PAGE_SIZE) {
      const { data, error } = await supabase
        .from('user_learning_daily_activity')
        .select('user_id, activity_date')
        .in('user_id', userSlice)
        .gte('activity_date', lookbackStart)
        .order('id')
        .range(offset, offset + DAILY_ACTIVITY_PAGE_SIZE - 1);

      if (error) {
        console.error('Error fetching leaderboard streaks:', error);
        break;
      }

      const chunk = (data || []) as Array<{ user_id: string | null; activity_date: string | null }>;
      for (const row of chunk) {
        if (!row.user_id || !row.activity_date) continue;
        let dateSet = datesByUser.get(row.user_id);
        if (!dateSet) {
          dateSet = new Set<string>();
          datesByUser.set(row.user_id, dateSet);
        }
        dateSet.add(String(row.activity_date).slice(0, 10));
      }

      if (chunk.length < DAILY_ACTIVITY_PAGE_SIZE) {
        break;
      }
    }
  }

  for (const userId of uniqueIds) {
    const activeDates = datesByUser.get(userId);
    if (!activeDates || activeDates.size === 0) {
      streakMap.set(userId, 0);
      continue;
    }

    const startDate = activeDates.has(today) ? today : activeDates.has(yesterday) ? yesterday : null;
    if (!startDate) {
      streakMap.set(userId, 0);
      continue;
    }

    let streak = 0;
    let cursor = startDate;
    while (activeDates.has(cursor)) {
      streak += 1;
      cursor = addCalendarDays(cursor, -1);
    }
    streakMap.set(userId, streak);
  }

  return streakMap;
}

export async function getLeaderboard(options: GetLeaderboardOptions = {}): Promise<LeaderboardResult> {
  const period = options.period || 'weekly';
  const metric = options.metric || 'stars';
  const limit = Math.min(Math.max(1, options.limit || 50), 100);
  const timeZone = options.timeZone || DEFAULT_TIME_ZONE;
  const currentUserId = options.currentUserId || null;
  const now = options.now || new Date();

  const { startDate, endDate, resetDate, daysRemaining, label: periodLabel } = getPeriodDateRange(period, timeZone, now);
  const supabase = createAdminClient();

  const { rows, error } = await fetchAllDailyActivityRows(supabase, startDate, endDate, options.userIds);

  if (error) {
    console.error('Error fetching leaderboard data:', error);
    return {
      period,
      metric,
      entries: [],
      nearbyEntries: [],
      currentUserRank: null,
      currentUserSummary: null,
      currentUserNickname: null,
      totalParticipants: 0,
      periodLabel,
      dateRange: { startDate, endDate, resetDate, daysRemaining },
    };
  }

  // Aggregate stats per user
  const userAggregates = new Map<string, UserAggregate>();

  for (const row of rows) {
    const userId = row.user_id;
    if (!userId) continue;

    const existing = userAggregates.get(userId) || createEmptyAggregate(userId);
    existing.earnedStars += Number(row.earned_stars || 0);
    existing.completedSentences += Number(row.completed_sentences || 0);
    existing.masteredSentences += Number(row.mastered_sentences || 0);
    existing.practicedWords += Number(row.practiced_words || 0);
    existing.masteredWords += Number(row.mastered_words || 0);
    existing.totalCorrect += Number(row.total_correct_count || 0);
    existing.totalIncorrect += Number(row.total_incorrect_count || 0);
    existing.studySeconds += Number(row.study_seconds || 0);
    userAggregates.set(userId, existing);
  }

  // Only include users with positive score on the active metric
  const rankedUsers = Array.from(userAggregates.values())
    .map((aggregate) => ({
      ...aggregate,
      score: computeMetricScore(aggregate, metric),
    }))
    .filter((user) => user.score > 0);

  // Sort descending by score, tie-breaker: earnedStars -> totalCorrect -> userId
  rankedUsers.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.earnedStars !== a.earnedStars) return b.earnedStars - a.earnedStars;
    if (b.totalCorrect !== a.totalCorrect) return b.totalCorrect - a.totalCorrect;
    return a.userId.localeCompare(b.userId);
  });

  // Assign standard competition ranks (e.g., 1, 1, 3)
  const competitionRanks: number[] = [];
  let currentUserIndex = -1;
  for (let i = 0; i < rankedUsers.length; i++) {
    if (i === 0) {
      competitionRanks.push(1);
    } else if (rankedUsers[i].score === rankedUsers[i - 1].score) {
      competitionRanks.push(competitionRanks[i - 1]);
    } else {
      competitionRanks.push(i + 1);
    }
    if (currentUserId && rankedUsers[i].userId === currentUserId) {
      currentUserIndex = i;
    }
  }

  // Determine displayed entries and nearby rival window (±3)
  const displayedUsers = rankedUsers.slice(0, limit);
  const nearbyStart = currentUserIndex >= 0 && rankedUsers.length > 1
    ? Math.max(0, currentUserIndex - NEARBY_WINDOW_RADIUS)
    : -1;
  const nearbyEnd = currentUserIndex >= 0 && rankedUsers.length > 1
    ? Math.min(rankedUsers.length, currentUserIndex + NEARBY_WINDOW_RADIUS + 1)
    : -1;
  const nearbyUsers = nearbyStart >= 0 ? rankedUsers.slice(nearbyStart, nearbyEnd) : [];

  // Hydrate profiles and streaks in parallel for displayed + nearby + current user
  const userIdsToFetch = [
    ...displayedUsers.map((u) => u.userId),
    ...nearbyUsers.map((u) => u.userId),
    ...(currentUserId ? [currentUserId] : []),
  ];
  const [profileMap, streakMap] = await Promise.all([
    fetchProfileMap(supabase, userIdsToFetch),
    fetchStreakMap(supabase, userIdsToFetch, timeZone, now),
  ]);

  const toEntry = (aggregate: UserAggregate & { score: number }, rank: number): LeaderboardEntry => {
    const profile = profileMap.get(aggregate.userId);
    const { displayName, hasNickname } = resolveDisplayName(profile, aggregate.userId);
    return {
      rank,
      userId: aggregate.userId,
      displayName,
      hasNickname,
      avatarSeed: aggregate.userId,
      score: aggregate.score,
      earnedStars: aggregate.earnedStars,
      completedSentences: aggregate.completedSentences,
      masteredSentences: aggregate.masteredSentences,
      practicedWords: aggregate.practicedWords,
      masteredWords: aggregate.masteredWords,
      totalCorrect: aggregate.totalCorrect,
      totalIncorrect: aggregate.totalIncorrect,
      accuracy: calculateAccuracy(aggregate.totalCorrect, aggregate.totalIncorrect),
      studySeconds: aggregate.studySeconds,
      currentStreak: streakMap.get(aggregate.userId) ?? 0,
      isCurrentUser: currentUserId === aggregate.userId,
    };
  };

  const entries = displayedUsers.map((user, index) => toEntry(user, competitionRanks[index]));
  const nearbyEntries = nearbyStart >= 0
    ? nearbyUsers.map((user, offset) => toEntry(user, competitionRanks[nearbyStart + offset]))
    : [];

  const currentUserNickname = currentUserId
    ? profileMap.get(currentUserId)?.nickname?.trim() || null
    : null;

  const totalParticipants = rankedUsers.length;
  let currentUserRank: LeaderboardEntry | null = null;
  let currentUserSummary: LeaderboardCurrentUserSummary | null = null;

  if (currentUserId) {
    if (currentUserIndex >= 0) {
      const rank = competitionRanks[currentUserIndex];
      const currentScore = rankedUsers[currentUserIndex].score;
      currentUserRank = toEntry(rankedUsers[currentUserIndex], rank);
      const percentile = totalParticipants > 0 ? Math.max(1, Math.ceil((rank / totalParticipants) * 100)) : null;

      let pointsToNextRank: number | null = null;
      let nextRankTarget: number | null = null;
      for (let i = currentUserIndex - 1; i >= 0; i--) {
        if (rankedUsers[i].score > currentScore) {
          pointsToNextRank = rankedUsers[i].score - currentScore;
          nextRankTarget = competitionRanks[i];
          break;
        }
      }

      currentUserSummary = {
        rank,
        score: currentScore,
        percentile,
        pointsToNextRank,
        nextRankTarget,
        entry: currentUserRank,
      };
    } else {
      const aggregate = userAggregates.get(currentUserId) || createEmptyAggregate(currentUserId);
      const entry = toEntry({ ...aggregate, score: 0 }, 0);
      currentUserSummary = {
        rank: null,
        score: 0,
        percentile: null,
        pointsToNextRank: null,
        nextRankTarget: null,
        entry,
      };
    }
  }

  return {
    period,
    metric,
    entries,
    nearbyEntries,
    currentUserRank,
    currentUserSummary,
    currentUserNickname,
    totalParticipants,
    periodLabel,
    dateRange: {
      startDate,
      endDate,
      resetDate,
      daysRemaining,
    },
  };
}
