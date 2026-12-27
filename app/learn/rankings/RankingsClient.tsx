'use client';

import { useState, useTransition, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  Crown,
  Flame,
  Loader2,
  Medal,
  Pencil,
  RotateCcw,
  Sparkles,
  Star,
  Target,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { NICKNAME_MAX_LENGTH } from '@/lib/profile-nickname';
import type {
  LeaderboardEntry,
  LeaderboardMetric,
  LeaderboardPeriod,
  LeaderboardResult,
} from '@/lib/supabase/services/leaderboard';
import { getMyLeaderboardAction, updateMyNicknameAction } from './actions';

type DisplayLanguage = 'ko' | 'en';
type ListViewMode = 'all' | 'nearby';

interface RankingsClientProps {
  language: DisplayLanguage;
  initialData: LeaderboardResult;
}

const copy = {
  ko: {
    periods: {
      weekly: '이번 주',
      daily: '오늘',
      monthly: '이번 달',
      all: '전체 기간',
    },
    metrics: {
      stars: '스타',
      sentences: '마스터 문장',
      words: '마스터 단어',
      correct: '정답 수',
    },
    metricUnits: {
      stars: '스타',
      sentences: '문장',
      words: '단어',
      correct: '정답',
    },
    metricValue: (metric: LeaderboardMetric, score: number) => {
      const formatted = score.toLocaleString();
      switch (metric) {
        case 'stars':
          return `${formatted}개`;
        case 'sentences':
          return `${formatted}문장`;
        case 'words':
          return `${formatted}단어`;
        case 'correct':
          return `${formatted}회`;
      }
    },
    rankText: (rank: number) => `${rank}위`,
    totalLearners: (count: number) => `참여자 ${count.toLocaleString()}명`,
    resetToday: '오늘 자정 리셋',
    resetInDays: (days: number) => `리셋 D-${days}`,
    mySummaryLabel: '내 순위',
    topPercentile: (pct: number) => `상위 ${pct}%`,
    leadingMessage: '현재 1위를 지키고 있어요!',
    gapMessage: (targetRank: number, diff: number, unit: string) =>
      `${targetRank}위까지 ${diff.toLocaleString()} ${unit} 남았어요`,
    unrankedTitle: '아직 이 기간의 학습 기록이 없어요',
    unrankedSubtitle: '가볍게 학습이나 복습을 시작하면 바로 순위에 합류할 수 있어요.',
    startStudy: '학습 시작하기',
    startReview: '복습하기',
    keepGoing: '이어서 학습',
    podiumTitle: (periodLabel: string) => `${periodLabel} TOP 3`,
    emptyTitle: '아직 순위에 오른 학습자가 없어요',
    emptySubtitle: '지금 첫 학습을 마치고 이 기간의 첫 주인공이 되어보세요.',
    listTitle: '순위 목록',
    nearbyTitle: '내 주변 순위 (±3위)',
    viewAll: '전체 순위',
    viewNearby: '내 주변 ±3위',
    colRank: '순위',
    colLearner: '학습자',
    colSummary: '학습 요약',
    colScore: '기록',
    youBadge: '나',
    starsShort: (n: number) => `스타 ${n.toLocaleString()}`,
    sentencesShort: (n: number) => `문장 ${n.toLocaleString()}`,
    wordsShort: (n: number) => `단어 ${n.toLocaleString()}`,
    correctShort: (n: number) => `정답 ${n.toLocaleString()}`,
    accuracyShort: (pct: number) => `정답률 ${pct}%`,
    studyMinutes: (mins: number) => `${mins}분`,
    streakShort: (days: number) => `${days}일 연속`,
    deltaAhead: (diff: number, unit: string) => `+${diff.toLocaleString()} ${unit}`,
    deltaBehind: (diff: number, unit: string) => `-${diff.toLocaleString()} ${unit}`,
    deltaTied: '동점',
    loadError: '랭킹을 불러오지 못했어요. 잠시 후 다시 시도해주세요.',
    retry: '다시 시도',
    loading: '불러오는 중...',
    setNickname: '닉네임 설정',
    editNickname: '닉네임 변경',
    nicknamePlaceholder: '2~20자 닉네임',
    nicknameHint: '비워두고 저장하면 기본 마스킹 이름으로 돌아갑니다.',
    save: '저장',
    cancel: '취소',
    nicknameSaved: '닉네임을 저장했어요.',
    nicknameErrors: {
      unauthorized: '로그인이 필요합니다.',
      too_short: '2자 이상 입력해주세요.',
      too_long: '20자 이하로 입력해주세요.',
      invalid_chars: '사용할 수 없는 문자가 포함되어 있어요 (<, >).',
      schema_missing: '닉네임 DB 마이그레이션이 아직 적용되지 않았어요.',
      save_failed: '저장에 실패했어요. 잠시 후 다시 시도해주세요.',
    },
  },
  en: {
    periods: {
      weekly: 'This Week',
      daily: 'Today',
      monthly: 'This Month',
      all: 'All Time',
    },
    metrics: {
      stars: 'Stars',
      sentences: 'Mastered Sentences',
      words: 'Mastered Words',
      correct: 'Correct Answers',
    },
    metricUnits: {
      stars: 'stars',
      sentences: 'sentences',
      words: 'words',
      correct: 'correct',
    },
    metricValue: (metric: LeaderboardMetric, score: number) => {
      const formatted = score.toLocaleString();
      switch (metric) {
        case 'stars':
          return `${formatted} ★`;
        case 'sentences':
          return `${formatted}`;
        case 'words':
          return `${formatted}`;
        case 'correct':
          return `${formatted}`;
      }
    },
    rankText: (rank: number) => `#${rank}`,
    totalLearners: (count: number) => `${count.toLocaleString()} learners`,
    resetToday: 'Resets tonight',
    resetInDays: (days: number) => `Resets in ${days}d`,
    mySummaryLabel: 'Your standing',
    topPercentile: (pct: number) => `Top ${pct}%`,
    leadingMessage: 'You are holding 1st place!',
    gapMessage: (targetRank: number, diff: number, unit: string) =>
      `${diff.toLocaleString()} ${unit} away from #${targetRank}`,
    unrankedTitle: 'No activity recorded for this period yet',
    unrankedSubtitle: 'Complete a quick lesson or review to join the leaderboard.',
    startStudy: 'Start learning',
    startReview: 'Review due',
    keepGoing: 'Keep going',
    podiumTitle: (periodLabel: string) => `${periodLabel} TOP 3`,
    emptyTitle: 'No ranked learners yet',
    emptySubtitle: 'Finish a quick session now to claim the first spot for this period.',
    listTitle: 'Leaderboard',
    nearbyTitle: 'Nearby rivals (±3)',
    viewAll: 'All rankings',
    viewNearby: 'Nearby ±3',
    colRank: 'Rank',
    colLearner: 'Learner',
    colSummary: 'Highlights',
    colScore: 'Score',
    youBadge: 'YOU',
    starsShort: (n: number) => `Stars ${n.toLocaleString()}`,
    sentencesShort: (n: number) => `Sent. ${n.toLocaleString()}`,
    wordsShort: (n: number) => `Words ${n.toLocaleString()}`,
    correctShort: (n: number) => `Correct ${n.toLocaleString()}`,
    accuracyShort: (pct: number) => `${pct}% acc.`,
    studyMinutes: (mins: number) => `${mins}m`,
    streakShort: (days: number) => `${days}d streak`,
    deltaAhead: (diff: number, unit: string) => `+${diff.toLocaleString()} ${unit}`,
    deltaBehind: (diff: number, unit: string) => `-${diff.toLocaleString()} ${unit}`,
    deltaTied: 'Tied',
    loadError: 'Could not refresh the rankings. Please try again.',
    retry: 'Retry',
    loading: 'Updating...',
    setNickname: 'Set nickname',
    editNickname: 'Edit nickname',
    nicknamePlaceholder: '2–20 characters',
    nicknameHint: 'Save blank to revert to your default masked name.',
    save: 'Save',
    cancel: 'Cancel',
    nicknameSaved: 'Nickname saved.',
    nicknameErrors: {
      unauthorized: 'Please log in first.',
      too_short: 'Please enter at least 2 characters.',
      too_long: 'Please enter 20 characters or fewer.',
      invalid_chars: 'Contains unsupported characters (<, >).',
      schema_missing: 'Nickname database migration has not been applied yet.',
      save_failed: 'Failed to save nickname. Please try again.',
    },
  },
};

const AVATAR_GRADIENTS = [
  'from-emerald-500 to-teal-500',
  'from-sky-500 to-indigo-500',
  'from-amber-500 to-orange-500',
  'from-rose-500 to-pink-500',
  'from-violet-500 to-purple-500',
  'from-cyan-500 to-blue-500',
];

function getAvatarGradient(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

function formatShortDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[1]}.${parts[2]}`;
}

function formatDateRangeLabel(
  startDate: string | null,
  endDate: string | null,
): string | null {
  if (!startDate || !endDate) return null;
  if (startDate === endDate) return formatShortDate(startDate);
  return `${formatShortDate(startDate)} ~ ${formatShortDate(endDate)}`;
}

function formatStudyMinutes(seconds: number): number | null {
  if (seconds < 60) return null;
  return Math.max(1, Math.round(seconds / 60));
}

function getSecondaryBadges(
  entry: LeaderboardEntry,
  metric: LeaderboardMetric,
  t: (typeof copy)['ko'],
): string[] {
  const items: string[] = [];

  if (metric !== 'stars' && entry.earnedStars > 0) {
    items.push(t.starsShort(entry.earnedStars));
  }
  if (metric !== 'sentences' && entry.masteredSentences > 0) {
    items.push(t.sentencesShort(entry.masteredSentences));
  }
  if (metric !== 'words' && entry.masteredWords > 0) {
    items.push(t.wordsShort(entry.masteredWords));
  }
  if (metric !== 'correct' && entry.totalCorrect > 0) {
    items.push(t.correctShort(entry.totalCorrect));
  }
  if (entry.accuracy !== null) {
    items.push(t.accuracyShort(entry.accuracy));
  }
  const minutes = formatStudyMinutes(entry.studySeconds);
  if (minutes !== null) {
    items.push(t.studyMinutes(minutes));
  }

  return items.slice(0, 3);
}

const METRIC_ITEMS = [
  { id: 'stars', icon: Star, color: 'text-amber-500' },
  { id: 'sentences', icon: Target, color: 'text-[#3f9657]' },
  { id: 'words', icon: Sparkles, color: 'text-sky-500' },
  { id: 'correct', icon: CheckCircle2, color: 'text-violet-500' },
] as const;

export default function RankingsClient({
  language,
  initialData,
}: RankingsClientProps) {
  const [leaderboard, setLeaderboard] = useState<LeaderboardResult>(initialData);
  const [period, setPeriod] = useState<LeaderboardPeriod>(initialData.period);
  const [metric, setMetric] = useState<LeaderboardMetric>(initialData.metric);
  const [listView, setListView] = useState<ListViewMode>('all');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [isEditingNickname, setIsEditingNickname] = useState(false);
  const [nicknameInput, setNicknameInput] = useState(initialData.currentUserNickname ?? '');
  const [nicknameFeedback, setNicknameFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isSavingNickname, startSavingNickname] = useTransition();

  const t = copy[language];

  const loadLeaderboard = (newPeriod: LeaderboardPeriod, newMetric: LeaderboardMetric) => {
    setPeriod(newPeriod);
    setMetric(newMetric);
    setError(null);
    startTransition(async () => {
      try {
        const data = await getMyLeaderboardAction({
          period: newPeriod,
          metric: newMetric,
          limit: 50,
        });
        setLeaderboard(data);
        setNicknameInput(data.currentUserNickname ?? '');
      } catch (err) {
        console.error('Failed to update leaderboard:', err);
        setError(t.loadError);
      }
    });
  };

  const handleOpenNicknameEditor = () => {
    setNicknameInput(leaderboard.currentUserNickname ?? '');
    setNicknameFeedback(null);
    setIsEditingNickname(true);
  };

  const handleSaveNickname = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNicknameFeedback(null);
    startSavingNickname(async () => {
      const result = await updateMyNicknameAction(nicknameInput);
      if (!result.ok) {
        setNicknameFeedback({ type: 'error', message: t.nicknameErrors[result.errorCode] });
        return;
      }
      setIsEditingNickname(false);
      setNicknameFeedback({ type: 'success', message: t.nicknameSaved });
      setNicknameInput(result.nickname ?? '');
      loadLeaderboard(period, metric);
    });
  };

  const top3 = leaderboard.entries.slice(0, 3);
  const remaining = leaderboard.entries.slice(3);
  const summary = leaderboard.currentUserSummary;
  const dateRangeLabel = formatDateRangeLabel(
    leaderboard.dateRange.startDate,
    leaderboard.dateRange.endDate,
  );
  const resetDays = leaderboard.dateRange.daysRemaining;
  const isCurrentUserInDisplayedEntries = Boolean(
    summary?.rank && leaderboard.entries.some((entry) => entry.isCurrentUser),
  );
  const canToggleNearby = isCurrentUserInDisplayedEntries && leaderboard.nearbyEntries.length > 1;
  const showNearbyCardBelow = Boolean(
    summary?.rank && !isCurrentUserInDisplayedEntries && leaderboard.nearbyEntries.length > 0,
  );
  const effectiveListView: ListViewMode = canToggleNearby ? listView : 'all';
  const rowsToShow = effectiveListView === 'nearby' ? leaderboard.nearbyEntries : remaining;
  const currentUserScore = summary?.rank !== null && summary ? summary.score : null;

  // Build stepped podium slots by array index so tied ranks never disappear.
  const podiumSlots: Array<{ entry: LeaderboardEntry; slot: 'first' | 'second' | 'third' }> = [];
  if (top3[1]) podiumSlots.push({ entry: top3[1], slot: 'second' });
  if (top3[0]) podiumSlots.push({ entry: top3[0], slot: 'first' });
  if (top3[2]) podiumSlots.push({ entry: top3[2], slot: 'third' });

  return (
    <div className="space-y-6">
      {/* Filter & Context Bar */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-5">
        <div className="flex flex-col gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800 md:flex-row md:items-center md:justify-between">
          <div
            role="tablist"
            aria-label={t.periods[period]}
            className="flex flex-wrap items-center gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800"
          >
            {(['weekly', 'daily', 'monthly', 'all'] as LeaderboardPeriod[]).map((p) => {
              const active = period === p;
              return (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => loadLeaderboard(p, metric)}
                  disabled={isPending}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition sm:text-sm ${
                    active
                      ? 'bg-white text-[#2f7f45] shadow-sm dark:bg-zinc-700 dark:text-emerald-300'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  {t.periods[p]}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            {dateRangeLabel && (
              <span className="tabular-nums">{dateRangeLabel}</span>
            )}
            {resetDays !== null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                <Clock3 className="h-3 w-3" />
                {resetDays === 0 ? t.resetToday : t.resetInDays(resetDays)}
              </span>
            )}
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Users className="h-3.5 w-3.5 text-[#3f9657]" />
              {t.totalLearners(leaderboard.totalParticipants)}
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {METRIC_ITEMS.map(({ id, icon: Icon, color }) => {
              const active = metric === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => loadLeaderboard(period, id)}
                  disabled={isPending}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                    active
                      ? 'border-[#3f9657] bg-[#eef8ef] text-[#2f7f45] dark:border-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${color}`} />
                  {t.metrics[id]}
                </button>
              );
            })}
          </div>

          {isPending && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2f7f45] dark:text-emerald-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {t.loading}
            </span>
          )}
        </div>
      </div>

      {/* Inline Error Banner */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => loadLeaderboard(period, metric)}
            className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100 dark:border-amber-600 dark:bg-amber-900/40 dark:text-amber-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t.retry}
          </button>
        </div>
      )}

      {/* Top Personal Ranking Summary Banner */}
      {summary && (
        <div className="rounded-2xl border border-[#cde5d1] bg-gradient-to-r from-[#f3fbf4] to-white p-5 shadow-sm dark:border-emerald-900/70 dark:from-emerald-950/40 dark:to-zinc-900">
          {summary.rank !== null ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#3f9657] text-white shadow-sm">
                  <span className="text-base font-black tabular-nums leading-none">
                    {t.rankText(summary.rank)}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-[#2f7f45] dark:text-emerald-300">
                      {t.mySummaryLabel}
                    </span>
                    {summary.percentile !== null && (
                      <span className="rounded-full bg-[#3f9657]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#2f7f45] dark:bg-emerald-500/20 dark:text-emerald-200">
                        {t.topPercentile(summary.percentile)}
                      </span>
                    )}
                    {summary.entry.currentStreak > 0 && (
                      <StreakBadge days={summary.entry.currentStreak} label={t.streakShort(summary.entry.currentStreak)} />
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <p className="text-lg font-black tabular-nums text-zinc-900 dark:text-white">
                      {summary.entry.displayName}{' '}
                      <span className="text-sm font-bold text-zinc-500 dark:text-zinc-400">
                        · {t.metricValue(metric, summary.score)}
                      </span>
                    </p>
                    {!isEditingNickname && (
                      <button
                        type="button"
                        onClick={handleOpenNicknameEditor}
                        className="inline-flex items-center gap-1 rounded-full border border-[#cde5d1] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#2f7f45] transition hover:bg-[#eef8ef] dark:border-emerald-800 dark:bg-zinc-900 dark:text-emerald-300"
                      >
                        <Pencil className="h-3 w-3" />
                        {leaderboard.currentUserNickname ? t.editNickname : t.setNickname}
                      </button>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                    {summary.pointsToNextRank !== null && summary.nextRankTarget !== null
                      ? t.gapMessage(
                          summary.nextRankTarget,
                          summary.pointsToNextRank,
                          t.metricUnits[metric],
                        )
                      : t.leadingMessage}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/learn/review"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#cde5d1] bg-white px-3.5 py-2 text-xs font-bold text-[#2f7f45] transition hover:bg-[#eef8ef] dark:border-emerald-800 dark:bg-zinc-900 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
                >
                  {t.startReview}
                </Link>
                <Link
                  href="/learn"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3f9657] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#2f7d4a]"
                >
                  {t.keepGoing}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[#3f9657] shadow-sm ring-1 ring-[#cde5d1] dark:bg-zinc-900 dark:ring-emerald-900">
                  <Trophy className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-zinc-900 dark:text-white">
                      {t.unrankedTitle}
                    </p>
                    {!isEditingNickname && (
                      <button
                        type="button"
                        onClick={handleOpenNicknameEditor}
                        className="inline-flex items-center gap-1 rounded-full border border-[#cde5d1] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#2f7f45] transition hover:bg-[#eef8ef] dark:border-emerald-800 dark:bg-zinc-900 dark:text-emerald-300"
                      >
                        <Pencil className="h-3 w-3" />
                        {leaderboard.currentUserNickname ? t.editNickname : t.setNickname}
                      </button>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                    {t.unrankedSubtitle}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/learn/review"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-bold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                >
                  {t.startReview}
                </Link>
                <Link
                  href="/learn"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3f9657] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#2f7d4a]"
                >
                  {t.startStudy}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}

          {/* Inline Nickname Editor */}
          {isEditingNickname && (
            <form
              onSubmit={handleSaveNickname}
              className="mt-4 space-y-2 border-t border-[#cde5d1]/80 pt-4 dark:border-emerald-900/60"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={nicknameInput}
                  onChange={(event) => {
                    setNicknameInput(event.target.value);
                    if (nicknameFeedback) setNicknameFeedback(null);
                  }}
                  maxLength={NICKNAME_MAX_LENGTH}
                  placeholder={t.nicknamePlaceholder}
                  disabled={isSavingNickname}
                  autoFocus
                  className="h-9 w-full max-w-xs rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 outline-none transition focus:border-[#3f9657] focus:ring-2 focus:ring-[#3f9657]/20 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={isSavingNickname}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#3f9657] px-3.5 text-xs font-bold text-white transition hover:bg-[#2f7d4a] disabled:opacity-50"
                  >
                    {isSavingNickname && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {t.save}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingNickname(false);
                      setNicknameFeedback(null);
                    }}
                    disabled={isSavingNickname}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-bold text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                  >
                    <X className="h-3.5 w-3.5" />
                    {t.cancel}
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{t.nicknameHint}</p>
            </form>
          )}

          {nicknameFeedback && (
            <p
              role={nicknameFeedback.type === 'error' ? 'alert' : 'status'}
              className={`mt-2 flex items-center gap-1.5 text-xs font-semibold ${
                nicknameFeedback.type === 'success'
                  ? 'text-[#2f7f45] dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {nicknameFeedback.type === 'success' ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5" />
              )}
              {nicknameFeedback.message}
            </p>
          )}
        </div>
      )}

      {/* Main Content Area (smooth loading dim) */}
      <div className={`space-y-6 transition-opacity ${isPending ? 'opacity-60' : 'opacity-100'}`}>
        {/* Top 3 Stepped Podium */}
        {top3.length > 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-gradient-to-b from-zinc-50/70 via-white to-zinc-50 p-5 shadow-sm dark:border-zinc-800 dark:from-zinc-900/70 dark:via-zinc-950 dark:to-zinc-900/50 sm:p-7">
            <div className="mb-6 flex items-center justify-center gap-2">
              <Trophy className="h-4 w-4 text-amber-500" />
              <h2 className="text-base font-black tracking-tight text-zinc-900 dark:text-white sm:text-lg">
                {t.podiumTitle(t.periods[leaderboard.period])}
              </h2>
            </div>

            <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-3 sm:gap-5">
              {podiumSlots.map(({ entry, slot }) => {
                const isFirstSlot = slot === 'first';
                const isRankOne = entry.rank === 1;
                const isRankTwo = entry.rank === 2;

                const orderClass = isFirstSlot
                  ? 'order-1 sm:order-2'
                  : slot === 'second'
                    ? 'order-2 sm:order-1'
                    : 'order-3 sm:order-3';

                const pedestalHeightClass = isFirstSlot
                  ? 'h-16 sm:h-20'
                  : slot === 'second'
                    ? 'h-12 sm:h-14'
                    : 'h-9 sm:h-10';

                const pedestalColorClass = isRankOne
                  ? 'bg-gradient-to-b from-amber-300 to-amber-400/90 text-amber-950 dark:from-amber-500/80 dark:to-amber-600/80 dark:text-amber-50'
                  : isRankTwo
                    ? 'bg-gradient-to-b from-zinc-200 to-zinc-300 text-zinc-700 dark:from-zinc-600 dark:to-zinc-700 dark:text-zinc-100'
                    : 'bg-gradient-to-b from-orange-200 to-amber-700/40 text-amber-950 dark:from-amber-800/70 dark:to-amber-900/80 dark:text-amber-100';

                const badgeClass = isRankOne
                  ? 'bg-amber-500 text-white'
                  : isRankTwo
                    ? 'bg-zinc-500 text-white'
                    : 'bg-amber-700 text-white';

                const ringClass = isRankOne
                  ? 'ring-4 ring-amber-400/90 dark:ring-amber-500'
                  : isRankTwo
                    ? 'ring-2 ring-zinc-300 dark:ring-zinc-600'
                    : 'ring-2 ring-amber-700/50 dark:ring-amber-700';

                const cardPaddingClass = isFirstSlot ? 'p-5 sm:p-6' : 'p-4 sm:p-5';
                const avatarSizeClass = isFirstSlot ? 'h-16 w-16 text-xl sm:h-20 sm:w-20 sm:text-2xl' : 'h-14 w-14 text-lg sm:h-16 sm:w-16';
                const secondaryBadges = getSecondaryBadges(entry, metric, t);

                return (
                  <div key={entry.userId} className={`flex flex-col ${orderClass}`}>
                    <div
                      className={`relative flex flex-col items-center rounded-t-2xl border border-b-0 text-center transition ${cardPaddingClass} ${
                        entry.isCurrentUser
                          ? 'border-[#3f9657] bg-[#f3fbf4] dark:border-emerald-600 dark:bg-emerald-950/30'
                          : isRankOne
                            ? 'border-amber-200 bg-white dark:border-amber-800/60 dark:bg-zinc-900'
                            : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900'
                      }`}
                    >
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-black shadow-sm ${badgeClass}`}
                      >
                        {isRankOne ? <Crown className="h-3 w-3" /> : <Medal className="h-3 w-3" />}
                        {t.rankText(entry.rank)}
                      </span>

                      <div
                        className={`mt-3 flex items-center justify-center rounded-full bg-gradient-to-tr font-black text-white shadow-md ${getAvatarGradient(
                          entry.avatarSeed,
                        )} ${avatarSizeClass} ${ringClass}`}
                      >
                        {entry.displayName.slice(0, 1).toUpperCase()}
                      </div>

                      <div className="mt-3 flex max-w-full items-center justify-center gap-1.5">
                        <p className="truncate text-sm font-bold text-zinc-900 dark:text-white sm:text-base">
                          {entry.displayName}
                        </p>
                        {entry.isCurrentUser && (
                          <span className="shrink-0 rounded bg-[#3f9657] px-1.5 py-0.5 text-[10px] font-black text-white">
                            {t.youBadge}
                          </span>
                        )}
                      </div>

                      <p className={`mt-2 font-black tabular-nums text-zinc-900 dark:text-white ${isFirstSlot ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'}`}>
                        {t.metricValue(metric, entry.score)}
                      </p>

                      {(entry.currentStreak > 0 || secondaryBadges.length > 0) && (
                        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                          {entry.currentStreak > 0 && (
                            <StreakBadge days={entry.currentStreak} label={t.streakShort(entry.currentStreak)} />
                          )}
                          {secondaryBadges.slice(0, entry.currentStreak > 0 ? 1 : 2).map((badge) => (
                            <span
                              key={badge}
                              className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                            >
                              {badge}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div
                      className={`flex items-center justify-center rounded-b-2xl text-2xl font-black tabular-nums opacity-95 shadow-inner ${pedestalHeightClass} ${pedestalColorClass}`}
                      aria-hidden="true"
                    >
                      {entry.rank}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/50 px-6 py-14 text-center dark:border-zinc-700 dark:bg-zinc-900/40">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">
              <Trophy className="h-7 w-7 text-zinc-400 dark:text-zinc-500" />
            </div>
            <h3 className="mt-4 text-base font-bold text-zinc-900 dark:text-white">
              {t.emptyTitle}
            </h3>
            <p className="mx-auto mt-1.5 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
              {t.emptySubtitle}
            </p>
            <Link
              href="/learn"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#3f9657] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#2f7d4a]"
            >
              {t.startStudy}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}

        {/* Leaderboard Table (Rank 4+ or Nearby ±3 switcher) */}
        {(remaining.length > 0 || canToggleNearby) && (
          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 bg-zinc-50/70 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900 sm:px-6">
              <h3 className="text-xs font-bold text-zinc-600 dark:text-zinc-300 sm:text-sm">
                {effectiveListView === 'nearby' ? t.nearbyTitle : t.listTitle}
              </h3>

              {canToggleNearby && (
                <div className="flex items-center gap-1 rounded-lg bg-zinc-200/70 p-0.5 dark:bg-zinc-800">
                  <button
                    type="button"
                    aria-pressed={effectiveListView === 'all'}
                    onClick={() => setListView('all')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                      effectiveListView === 'all'
                        ? 'bg-white text-[#2f7f45] shadow-sm dark:bg-zinc-700 dark:text-emerald-300'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                    }`}
                  >
                    {t.viewAll}
                  </button>
                  <button
                    type="button"
                    aria-pressed={effectiveListView === 'nearby'}
                    onClick={() => setListView('nearby')}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                      effectiveListView === 'nearby'
                        ? 'bg-white text-[#2f7f45] shadow-sm dark:bg-zinc-700 dark:text-emerald-300'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                    }`}
                  >
                    {t.viewNearby}
                  </button>
                </div>
              )}
            </div>

            {rowsToShow.length > 0 && (
              <>
                <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-2 text-[11px] font-bold text-zinc-400 dark:border-zinc-800 dark:text-zinc-500 sm:px-6">
                  <div className="flex items-center gap-3 sm:gap-4">
                    <span className="w-8 text-center">{t.colRank}</span>
                    <span>{t.colLearner}</span>
                  </div>
                  <div className="flex items-center gap-6">
                    <span className="hidden md:inline">{t.colSummary}</span>
                    <span className="min-w-[80px] text-right">{t.colScore}</span>
                  </div>
                </div>

                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {rowsToShow.map((entry) => (
                    <RankingListRow
                      key={entry.userId}
                      entry={entry}
                      metric={metric}
                      t={t}
                      compareToScore={effectiveListView === 'nearby' ? currentUserScore : null}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Dedicated Nearby Rivals Card when current user is outside Top 50 */}
        {showNearbyCardBelow && (
          <div className="overflow-hidden rounded-2xl border border-[#cde5d1] bg-white shadow-sm dark:border-emerald-900/70 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-[#cde5d1]/70 bg-[#f3fbf4] px-4 py-3 dark:border-emerald-900/60 dark:bg-emerald-950/30 sm:px-6">
              <h3 className="text-xs font-bold text-[#2f7f45] dark:text-emerald-300 sm:text-sm">
                {t.nearbyTitle}
              </h3>
              <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                {summary?.rank ? t.rankText(summary.rank) : ''}
              </span>
            </div>
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {leaderboard.nearbyEntries.map((entry) => (
                <RankingListRow
                  key={entry.userId}
                  entry={entry}
                  metric={metric}
                  t={t}
                  compareToScore={currentUserScore}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StreakBadge({ days, label }: { days: number; label: string }) {
  return (
    <span
      className="inline-flex items-center gap-0.5 rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-bold text-orange-700 ring-1 ring-orange-200/80 tabular-nums dark:bg-orange-950/50 dark:text-orange-300 dark:ring-orange-800/70"
      title={label}
      aria-label={label}
    >
      <Flame className="h-3 w-3 text-orange-500" />
      {days}
    </span>
  );
}

function RankingListRow({
  entry,
  metric,
  t,
  compareToScore,
}: {
  entry: LeaderboardEntry;
  metric: LeaderboardMetric;
  t: (typeof copy)['ko'];
  compareToScore: number | null;
}) {
  const secondaryBadges = getSecondaryBadges(entry, metric, t);
  const delta =
    compareToScore !== null && !entry.isCurrentUser ? entry.score - compareToScore : null;

  return (
    <div
      className={`flex items-center justify-between gap-3 px-4 py-3.5 transition-colors sm:px-6 ${
        entry.isCurrentUser
          ? 'bg-[#eef8ef]/80 dark:bg-emerald-950/30'
          : 'hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40'
      }`}
    >
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-black tabular-nums ${
            entry.isCurrentUser
              ? 'bg-[#3f9657] text-white'
              : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
          }`}
        >
          {entry.rank}
        </span>

        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr text-xs font-black text-white shadow-sm ${getAvatarGradient(
            entry.avatarSeed,
          )}`}
        >
          {entry.displayName.slice(0, 1).toUpperCase()}
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-sm font-bold text-zinc-900 dark:text-white">
              {entry.displayName}
            </span>
            {entry.isCurrentUser && (
              <span className="shrink-0 rounded bg-[#3f9657] px-1.5 py-0.5 text-[10px] font-black text-white">
                {t.youBadge}
              </span>
            )}
            {entry.currentStreak > 0 && (
              <StreakBadge days={entry.currentStreak} label={t.streakShort(entry.currentStreak)} />
            )}
          </div>
          {secondaryBadges.length > 0 && (
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 md:hidden">
              {secondaryBadges.slice(0, 2).map((badge) => (
                <span key={badge}>{badge}</span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-4 sm:gap-5">
        {secondaryBadges.length > 0 && (
          <div className="hidden items-center gap-1.5 md:flex">
            {secondaryBadges.map((badge) => (
              <span
                key={badge}
                className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
              >
                {badge}
              </span>
            ))}
          </div>
        )}
        <div className="min-w-[80px] text-right">
          <span className="block text-sm font-black tabular-nums text-zinc-900 dark:text-white sm:text-base">
            {t.metricValue(metric, entry.score)}
          </span>
          {delta !== null && (
            <span
              className={`block text-[11px] font-bold tabular-nums ${
                delta > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : delta < 0
                    ? 'text-[#2f7f45] dark:text-emerald-400'
                    : 'text-zinc-400 dark:text-zinc-500'
              }`}
            >
              {delta > 0
                ? t.deltaAhead(delta, t.metricUnits[metric])
                : delta < 0
                  ? t.deltaBehind(Math.abs(delta), t.metricUnits[metric])
                  : t.deltaTied}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
