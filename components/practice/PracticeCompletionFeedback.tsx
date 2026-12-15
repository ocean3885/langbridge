'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Star, Target } from 'lucide-react';
import type { LearningGoalSummary } from '@/lib/supabase/services/learning-goal-preferences';

export function PracticeCompletionFeedback({
  language,
  isLoggedIn,
  earnedNewStars = 0,
}: {
  language: 'ko' | 'en';
  isLoggedIn: boolean;
  earnedNewStars?: number;
}) {
  const [goalSummary, setGoalSummary] = useState<LearningGoalSummary | null>(null);
  const ko = language === 'ko';

  useEffect(() => {
    if (!isLoggedIn || typeof window === 'undefined') return;
    let active = true;
    const timer = setTimeout(() => {
      fetch('/api/learning-goal', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: LearningGoalSummary | null) => {
          if (active && data && typeof data.todayCount === 'number') {
            setGoalSummary(data);
          }
        })
        .catch(() => {});
    }, 350);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isLoggedIn]);

  if (earnedNewStars <= 0 && !goalSummary) {
    return null;
  }

  const progressWidth = goalSummary ? Math.min(100, Math.max(0, goalSummary.progressPercent)) : 0;

  return (
    <div className="w-full max-w-md space-y-2.5 rounded-2xl border border-zinc-200/80 bg-white p-4 text-left shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
      {earnedNewStars > 0 && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-50/90 px-3.5 py-2.5 text-sm font-bold text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <span className="inline-flex items-center gap-1.5">
            <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
            {ko ? '이번 세션에서 새로 모은 스타' : 'New stars earned this session'}
          </span>
          <span className="tabular-nums font-black text-amber-700 dark:text-amber-300">+{earnedNewStars}</span>
        </div>
      )}

      {goalSummary && (
        <div className="rounded-xl bg-zinc-50 px-3.5 py-3 dark:bg-zinc-800/60">
          <div className="flex items-center justify-between gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-200">
              <Target className="h-3.5 w-3.5 text-[#2f7d4a] dark:text-emerald-400" />
              {ko ? '오늘의 학습 목표' : "Today's Goal"}
            </span>
            <div className="flex items-center gap-2">
              {goalSummary.goalMet && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  {ko ? '목표 달성!' : 'Goal met!'}
                </span>
              )}
              <span className="tabular-nums text-zinc-900 dark:text-zinc-100">
                {goalSummary.todayCount} / {goalSummary.dailyGoalCount}
                {ko ? '문제' : ''} ({goalSummary.progressPercent}%)
              </span>
            </div>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
            <div
              className="h-full rounded-full bg-[#3f8d54] transition-all duration-500 dark:bg-emerald-500"
              style={{ width: `${progressWidth}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
