import { Flame } from 'lucide-react';
import type { LearningStreakSummary } from '@/lib/supabase/services/learning-daily-activity';

export function RecentActivitySection({ summary, language }: { summary: LearningStreakSummary; language: 'ko' | 'en' }) {
  const ko = language === 'ko';
  const activeDays = summary.weekDates.filter(day => day.active).length;

  const dateLabel = (date: string) =>
    new Intl.DateTimeFormat(ko ? 'ko-KR' : 'en-US', {
      timeZone: 'UTC',
      month: 'numeric',
      day: 'numeric',
    }).format(new Date(`${date}T00:00:00Z`));

  const weekdayLabel = (date: string) =>
    new Intl.DateTimeFormat(ko ? 'ko-KR' : 'en-US', {
      timeZone: 'UTC',
      weekday: 'short',
    }).format(new Date(`${date}T00:00:00Z`));

  return (
    <section className="mt-7 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">{ko ? '최근 7일 학습 활동' : 'Learning activity · last 7 days'}</h2>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-300">
            {ko ? `최근 7일 중 ${activeDays}일 학습했어요.` : `You studied on ${activeDays} of the last 7 days.`}
          </p>
        </div>
        {summary.currentStreak > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-3 py-1 text-xs font-bold tabular-nums text-orange-700 ring-1 ring-orange-200/80 dark:bg-orange-950/50 dark:text-orange-300 dark:ring-orange-800/70">
            <Flame className="h-3.5 w-3.5 text-orange-500" aria-hidden="true" />
            {ko ? `${summary.currentStreak}일 연속 학습 중` : `${summary.currentStreak}-day streak`}
          </span>
        )}
      </div>

      <ul className="mt-5 grid grid-cols-7 gap-1.5 sm:gap-2.5">
        {summary.weekDates.map(({ date, active }, index) => {
          const isToday = index === summary.weekDates.length - 1;
          return (
            <li
              key={date}
              className={`flex flex-col items-center justify-between rounded-xl border px-1 py-3 text-center ${
                active
                  ? 'border-[#cde5d1] bg-[#f3fbf4] text-[#2f7f45] dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                  : 'border-zinc-200 bg-zinc-50/70 text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400'
              }`}
            >
              <span className="text-[10px] font-semibold opacity-80 sm:text-xs">{weekdayLabel(date)}</span>
              <time dateTime={date} className="mt-0.5 block text-[11px] font-bold tabular-nums sm:text-xs">
                {dateLabel(date)}
              </time>
              <span className="my-2 block text-base font-bold sm:text-lg" aria-hidden="true">
                {active ? '✓' : '—'}
              </span>
              <span className="sr-only">
                {active ? (ko ? '학습 기록 있음' : 'Learning recorded') : (ko ? '학습 기록 없음' : 'No learning recorded')}
              </span>
              <span className="h-3.5 text-[10px] font-bold leading-none">
                {isToday ? (ko ? '오늘' : 'Today') : ''}
              </span>
            </li>
          );
        })}
      </ul>

      {activeDays === 0 && (
        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-300">
          {ko ? '오늘은 가벼운 연습으로 시작해볼까요?' : 'Ready to get started? Try a little practice today.'}
        </p>
      )}
    </section>
  );
}
