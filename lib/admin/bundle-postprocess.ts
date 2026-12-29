export const MAX_RECOMMENDED_STUDY_WORDS = 40;

export interface BundlePublishChecklistInput {
  hasImage: boolean;
  unverifiedWordCount: number;
  studyWordCount: number;
  totalWordCount: number;
}

export interface BundlePublishChecklist {
  imageReady: boolean;
  wordsVerified: boolean;
  studyWordsSelected: boolean;
  allReady: boolean;
  pendingLabels: string[];
}

export function evaluateBundlePublishChecklist(
  input: BundlePublishChecklistInput
): BundlePublishChecklist {
  const imageReady = Boolean(input.hasImage);
  const wordsVerified = input.unverifiedWordCount === 0;
  const studyWordsSelected = input.totalWordCount === 0 || input.studyWordCount > 0;
  const pendingLabels: string[] = [];

  if (!imageReady) {
    pendingLabels.push('대표 이미지 미등록');
  }
  if (!wordsVerified) {
    pendingLabels.push(`미검수 단어 ${input.unverifiedWordCount}개`);
  }
  if (!studyWordsSelected) {
    pendingLabels.push('학습 대상 단어 미선별');
  }

  return {
    imageReady,
    wordsVerified,
    studyWordsSelected,
    allReady: imageReady && wordsVerified && studyWordsSelected,
    pendingLabels,
  };
}

export interface StudyWordCandidateInput {
  id: number;
  word: string;
  pos: string[];
  meaningKo: string;
  meaningEn: string;
  difficulty: number | null;
  otherBundleCount: number;
}

export interface BuildStudyWordRecommendationPromptInput {
  bundleTitle: string;
  bundleTitleEn?: string | null;
  bundleDescription?: string | null;
  bundleLevel: number;
  levelLabel: string;
  sentences: string[];
  candidates: StudyWordCandidateInput[];
}

export function buildStudyWordRecommendationPrompt(
  input: BuildStudyWordRecommendationPromptInput
): string {
  const sentenceLines = input.sentences
    .map((sentence, index) => `${index + 1}. ${sentence}`)
    .join('\n');

  const candidatePayload = [...input.candidates]
    .sort((a, b) => a.otherBundleCount - b.otherBundleCount || a.id - b.id)
    .map((candidate) => ({
      id: candidate.id,
      word: candidate.word,
      pos: candidate.pos,
      meaningKo: candidate.meaningKo,
      meaningEn: candidate.meaningEn,
      difficulty: candidate.difficulty,
      otherBundleCount: candidate.otherBundleCount,
    }));

  return `당신은 HolaLingo 스페인어 학습 커리큘럼 전문가입니다.
아래 번들의 주제, 난이도, 수록 문장을 바탕으로 **학습 대상 단어(study words)**로 남길 단어를 선별해 주세요.

### 난이도(CEFR) 기준
- 1: 입문 (Beginner)
- 2: A1 초급
- 3: A2 초급
- 4: B1 중급
- 5: B2 중상급
- 6: C1 고급
- 7: C2 최상급

### 번들 정보
- 제목: ${input.bundleTitle}${input.bundleTitleEn ? ` (${input.bundleTitleEn})` : ''}
- 설명: ${input.bundleDescription || '스페인어 회화 학습 번들'}
- 난이도: ${input.levelLabel} (레벨 ${input.bundleLevel}/7)

### 번들 문장 목록
${sentenceLines || '(문장 없음)'}

### 후보 단어 목록 (${input.candidates.length}개)
${JSON.stringify(candidatePayload, null, 2)}

### 선별 기준 (1단계 필터링)
1. 반복 학습의 가치가 있으므로 현재 번들 난이도보다 약간 쉽더라도 문맥상 학습 가치가 있는 일반 어휘(명사·동사·형용사·부사·표현)는 과도하게 제외하지 말고 포함하세요.
2. 대신 **기능어**(관사, 인칭/소유/지시 대명사, 기초 전치사·접속사 등)와 **현재 번들 난이도 대비 너무 쉬운 극기초 단어**(예: 인사·응답어 \`hola/gracias/sí/no\`, 극초급 부사·수사 \`muy/bien/aquí/uno\`, 또는 번들 레벨이 A2(3) 이상일 때 \`difficulty: 1\` 수준의 최빈도 기초 어휘)는 제외하세요.
3. 최종 개수 상한(최대 ${MAX_RECOMMENDED_STUDY_WORDS}개)과 타 번들 사용 횟수(\`otherBundleCount\`) 기반 정리는 서버에서 자동 처리하므로, 여기서는 개수 제한 없이 1~2번 기준을 통과한 학습 단어를 모두 \`recommendedWordIds\`에 포함하세요.
4. 반드시 후보 목록에 있는 \`id\`만 사용하세요.

### 출력 형식
설명이나 코드블록 없이 아래 JSON 객체만 반환하세요.
{
  "recommendedWordIds": [1, 2, 3],
  "reasons": {
    "1": "주제 핵심 동사 (20자 이내)"
  }
}`;
}

export function normalizeStudyWordRecommendationResult(
  raw: unknown,
  candidates: Pick<StudyWordCandidateInput, 'id' | 'otherBundleCount' | 'difficulty'>[],
  maxCount = MAX_RECOMMENDED_STUDY_WORDS
): { recommendedWordIds: number[]; reasons: Record<number, string>; trimmedCount: number } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { recommendedWordIds: [], reasons: {}, trimmedCount: 0 };
  }

  const candidateMap = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const record = raw as Record<string, unknown>;
  const rawIds = Array.isArray(record.recommendedWordIds) ? record.recommendedWordIds : [];
  const seen = new Set<number>();
  const validIds: number[] = [];

  for (const value of rawIds) {
    const id = typeof value === 'number' ? value : Number(value);
    if (!Number.isInteger(id) || id <= 0 || !candidateMap.has(id) || seen.has(id)) {
      continue;
    }
    seen.add(id);
    validIds.push(id);
  }

  let keptIds = validIds;
  let trimmedCount = 0;

  if (validIds.length > maxCount) {
    const originalOrder = new Map(validIds.map((id, index) => [id, index]));
    const sorted = [...validIds].sort((a, b) => {
      const candidateA = candidateMap.get(a)!;
      const candidateB = candidateMap.get(b)!;
      if (candidateA.otherBundleCount !== candidateB.otherBundleCount) {
        return candidateA.otherBundleCount - candidateB.otherBundleCount;
      }
      const difficultyA = candidateA.difficulty ?? 0;
      const difficultyB = candidateB.difficulty ?? 0;
      if (difficultyA !== difficultyB) {
        return difficultyB - difficultyA;
      }
      return (originalOrder.get(a) ?? 0) - (originalOrder.get(b) ?? 0);
    });
    keptIds = sorted.slice(0, maxCount);
    trimmedCount = validIds.length - keptIds.length;
  }

  const reasons: Record<number, string> = {};
  if (record.reasons && typeof record.reasons === 'object' && !Array.isArray(record.reasons)) {
    const rawReasons = record.reasons as Record<string, unknown>;
    for (const id of keptIds) {
      const value = rawReasons[String(id)];
      if (typeof value === 'string' && value.trim().length > 0) {
        reasons[id] = value.trim();
      }
    }
  }

  return { recommendedWordIds: keptIds, reasons, trimmedCount };
}
