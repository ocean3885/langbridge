import { NextRequest, NextResponse } from 'next/server';
import { getAppUserFromRequest } from '@/lib/auth/app-user';
import { isSuperAdmin } from '@/lib/auth/super-admin';
import { getBundleLevelDisplay } from '@/lib/bundle-level';
import { generateProviderJson, normalizeWordGenerationProvider } from '@/lib/generator';
import {
  buildStudyWordRecommendationPrompt,
  normalizeStudyWordRecommendationResult,
} from '@/lib/admin/bundle-postprocess';
import {
  getBundle,
  getBundleWords,
  getWordStudyUsageCountsInOtherBundles,
  listBundleItems,
} from '@/lib/supabase/services/bundles';

function formatShortMeaning(meaning: unknown): string {
  if (!meaning) return '';
  if (typeof meaning === 'string') {
    try {
      const parsed = JSON.parse(meaning);
      if (typeof parsed === 'object' && parsed !== null) {
        return formatShortMeaning(parsed);
      }
      return meaning;
    } catch {
      return meaning;
    }
  }
  if (typeof meaning !== 'object' || Array.isArray(meaning)) {
    return String(meaning);
  }

  const values = Object.values(meaning as Record<string, unknown>)
    .flatMap((entry) => (Array.isArray(entry) ? entry : [entry]))
    .map((item) => String(item || '').trim())
    .filter(Boolean);

  return Array.from(new Set(values)).slice(0, 4).join(', ');
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAppUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const isAdminUser = await isSuperAdmin({ userId: user.id, email: user.email ?? null });
    if (!isAdminUser) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const bundle = await getBundle(id);
    if (!bundle) {
      return NextResponse.json({ error: 'Bundle not found' }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const provider = normalizeWordGenerationProvider(body?.modelProvider || 'chatgpt');

    const [items, candidates] = await Promise.all([
      listBundleItems(id),
      getBundleWords(id),
    ]);

    if (!candidates || candidates.length === 0) {
      return NextResponse.json({
        recommendedWordIds: [],
        reasons: {},
        trimmedCount: 0,
        provider,
      });
    }

    const candidateIds = candidates
      .map((word: any) => Number(word.id))
      .filter((wordId: number) => Number.isInteger(wordId) && wordId > 0);
    const otherCounts = await getWordStudyUsageCountsInOtherBundles(id, candidateIds);

    const sentences = (items || [])
      .map((item: any) => String(item?.sentences?.sentence || '').trim())
      .filter(Boolean);

    const candidateInputs = candidates.map((word: any) => {
      const wordId = Number(word.id);
      return {
        id: wordId,
        word: String(word.word || ''),
        pos: Array.isArray(word.pos) ? word.pos.map((pos: unknown) => String(pos)) : [],
        meaningKo: formatShortMeaning(word.meaning_ko),
        meaningEn: formatShortMeaning(word.meaning_en),
        difficulty: typeof word.difficulty === 'number' ? word.difficulty : null,
        otherBundleCount: otherCounts[wordId] || 0,
      };
    });

    const prompt = buildStudyWordRecommendationPrompt({
      bundleTitle: String(bundle.title || ''),
      bundleTitleEn: bundle.title_en ?? null,
      bundleDescription: bundle.description ?? null,
      bundleLevel: Number(bundle.level) || 1,
      levelLabel: getBundleLevelDisplay(bundle.level, 'ko').label,
      sentences,
      candidates: candidateInputs,
    });

    const raw = await generateProviderJson(
      provider,
      prompt,
      '스페인어 학습 커리큘럼 전문가로서 JSON 형식으로만 응답하세요.'
    );
    const { recommendedWordIds, reasons, trimmedCount } = normalizeStudyWordRecommendationResult(
      raw,
      candidateInputs
    );

    return NextResponse.json({
      recommendedWordIds,
      reasons,
      trimmedCount,
      provider,
    });
  } catch (error) {
    console.error('Error in POST /api/admin/bundles/[id]/recommend-study-words:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal Server Error' },
      { status: 500 }
    );
  }
}
