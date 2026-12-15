import { PRACTICE_REGISTRY, type PracticeMode } from './registry';

export const DIRECT_PRACTICE_DEFAULT_LIMIT = 10;

export function buildDirectPracticeHref(
  bundleId: string,
  mode: PracticeMode,
  options: {
    remainingCount: number;
    totalCount?: number;
    isLoggedIn?: boolean;
  },
): string {
  const path = PRACTICE_REGISTRY[mode].path;
  const isLoggedIn = options.isLoggedIn ?? true;
  const useIncomplete = isLoggedIn && options.remainingCount > 0;
  const sessionMode = useIncomplete ? 'incomplete' : 'all';
  const countBasis = useIncomplete ? options.remainingCount : (options.totalCount ?? options.remainingCount);
  const countParam = countBasis > DIRECT_PRACTICE_DEFAULT_LIMIT ? `&count=${DIRECT_PRACTICE_DEFAULT_LIMIT}` : '';

  return `/bundles/${bundleId}/${path}?mode=${sessionMode}${countParam}`;
}
