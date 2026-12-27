'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { updateMyNicknameAction } from '@/app/learn/rankings/actions';
import { NICKNAME_MAX_LENGTH } from '@/lib/profile-nickname';

interface ProfileNicknameFormProps {
  initialNickname: string | null;
  language: 'ko' | 'en';
}

const copy = {
  ko: {
    label: '닉네임 (랭킹 표시명)',
    placeholder: '2~20자 닉네임 입력',
    helper: '랭킹 페이지에 이메일 대신 표시됩니다. 비워두고 저장하면 기본 마스킹 이름으로 돌아갑니다.',
    save: '저장',
    saved: '닉네임이 저장되었습니다.',
    errors: {
      unauthorized: '로그인이 필요합니다.',
      too_short: '닉네임은 2자 이상 입력해주세요.',
      too_long: '닉네임은 20자 이하로 입력해주세요.',
      invalid_chars: '사용할 수 없는 문자가 포함되어 있습니다 (<, > 등).',
      schema_missing: '닉네임 DB 마이그레이션이 아직 적용되지 않았습니다.',
      save_failed: '닉네임 저장에 실패했습니다. 잠시 후 다시 시도해주세요.',
    },
  },
  en: {
    label: 'Nickname (Leaderboard display name)',
    placeholder: 'Enter 2–20 characters',
    helper: 'Shown on rankings instead of your masked email. Save blank to revert to the default masked name.',
    save: 'Save',
    saved: 'Nickname saved.',
    errors: {
      unauthorized: 'Please log in first.',
      too_short: 'Nickname must be at least 2 characters.',
      too_long: 'Nickname must be 20 characters or fewer.',
      invalid_chars: 'Nickname contains unsupported characters (<, >).',
      schema_missing: 'Nickname database migration has not been applied yet.',
      save_failed: 'Failed to save nickname. Please try again.',
    },
  },
};

export function ProfileNicknameForm({ initialNickname, language }: ProfileNicknameFormProps) {
  const t = copy[language];
  const [nickname, setNickname] = useState(initialNickname ?? '');
  const [savedNickname, setSavedNickname] = useState<string | null>(initialNickname);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const isDirty = nickname.trim() !== (savedNickname ?? '');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus(null);
    startTransition(async () => {
      const result = await updateMyNicknameAction(nickname);
      if (!result.ok) {
        setStatus({ type: 'error', message: t.errors[result.errorCode] });
        return;
      }
      setSavedNickname(result.nickname);
      setNickname(result.nickname ?? '');
      setStatus({ type: 'success', message: t.saved });
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
      <label htmlFor="profile-nickname" className="block text-sm font-medium text-gray-500">
        {t.label}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          id="profile-nickname"
          type="text"
          value={nickname}
          onChange={(event) => {
            setNickname(event.target.value);
            if (status) setStatus(null);
          }}
          maxLength={NICKNAME_MAX_LENGTH}
          placeholder={t.placeholder}
          disabled={isPending}
          className="h-10 w-full max-w-xs rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 outline-none transition focus:border-[#3f9657] focus:ring-2 focus:ring-[#3f9657]/20 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        <button
          type="submit"
          disabled={isPending || !isDirty}
          className="inline-flex h-10 w-fit items-center justify-center gap-1.5 rounded-lg bg-[#3f9657] px-4 text-sm font-bold text-white transition hover:bg-[#2f7d4a] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {t.save}
        </button>
      </div>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">{t.helper}</p>
      {status && (
        <p
          role={status.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center gap-1.5 text-xs font-semibold ${
            status.type === 'success'
              ? 'text-[#2f7f45] dark:text-emerald-400'
              : 'text-rose-600 dark:text-rose-400'
          }`}
        >
          {status.type === 'success' && <Check className="h-3.5 w-3.5" />}
          {status.message}
        </p>
      )}
    </form>
  );
}
