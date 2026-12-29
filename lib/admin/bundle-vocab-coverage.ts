export type VocabLevelBand = 'all' | 'beginner_a1' | 'a2_b1' | 'b2_plus';

export interface VocabWordEntry {
  id: number;
  word: string;
  pos: string[];
  difficulty: number | null;
  sentenceCount: number;
}

export const DEFAULT_UNDERUSED_LIMIT = 60;
export const DEFAULT_OVERUSED_LIMIT = 300;

export const VOCAB_LEVEL_BAND_OPTIONS: { value: VocabLevelBand; label: string }[] = [
  { value: 'all', label: '전체 난이도' },
  { value: 'beginner_a1', label: '입문~A1' },
  { value: 'a2_b1', label: 'A2~B1' },
  { value: 'b2_plus', label: 'B2+' },
];

export const FUNCTION_ONLY_POS = new Set(['det', 'prep', 'conj', 'pron']);

const SPANISH_STOPWORDS = new Set([
  'para', 'como', 'pero', 'más', 'este', 'esta', 'estos', 'estas', 'esto',
  'ese', 'esa', 'esos', 'esas', 'eso', 'aquel', 'aquella', 'algo', 'nada',
  'todo', 'toda', 'todos', 'todas', 'otro', 'otra', 'otros', 'otras', 'mismo',
  'sobre', 'entre', 'hasta', 'desde', 'donde', 'dónde', 'cuando', 'cuándo',
  'porque', 'porqué', 'quien', 'quién', 'cual', 'cuál', 'nosotros', 'nosotras',
  'vosotros', 'vosotras', 'ellos', 'ellas', 'usted', 'ustedes', 'nuestro',
  'nuestra', 'vuestro', 'vuestra', 'también', 'tampoco', 'aquí', 'allí',
  'ahora', 'entonces', 'muy', 'bien', 'mal', 'tiene', 'tengo', 'estoy', 'está',
  'están', 'soy', 'eres', 'son', 'fue', 'sido', 'hay', 'hace', 'hacer', 'puede',
  'puedo', 'quiero', 'quiere', 'voy', 'vas', 'vamos', 'van', 'dice', 'dijo',
]);

function matchesLevelBand(difficulty: number | null, levelBand: VocabLevelBand): boolean {
  if (levelBand === 'all') return true;
  if (difficulty === null || !Number.isFinite(difficulty)) return false;
  if (levelBand === 'beginner_a1') return difficulty <= 2;
  if (levelBand === 'a2_b1') return difficulty >= 3 && difficulty <= 4;
  return difficulty >= 5;
}

function isFunctionOnlyWord(pos: string[]): boolean {
  return pos.length > 0 && pos.every((item) => FUNCTION_ONLY_POS.has(item));
}

function stableSpreadHash(id: number, word: string): number {
  const input = `${id}:${word.trim().toLowerCase()}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function filterUnderusedWords(
  words: VocabWordEntry[],
  options: { levelBand: VocabLevelBand; maxSentenceCount?: number }
): VocabWordEntry[] {
  const maxSentenceCount = options.maxSentenceCount ?? 2;

  return words
    .filter((entry) => {
      if (entry.sentenceCount < 1 || entry.sentenceCount > maxSentenceCount) return false;
      if (isFunctionOnlyWord(entry.pos)) return false;
      return matchesLevelBand(entry.difficulty, options.levelBand);
    })
    .sort((a, b) => {
      // Strictly prioritize 1-sentence words ahead of 2-sentence words.
      if (a.sentenceCount !== b.sentenceCount) {
        return a.sentenceCount - b.sentenceCount;
      }
      const hashDiff = stableSpreadHash(a.id, a.word) - stableSpreadHash(b.id, b.word);
      if (hashDiff !== 0) {
        return hashDiff;
      }
      return a.id - b.id;
    });
}

export function selectUnderusedWordPool(
  words: VocabWordEntry[],
  options: { levelBand: VocabLevelBand; maxSentenceCount?: number; limit?: number; page?: number }
): {
  pool: VocabWordEntry[];
  totalMatching: number;
  totalPages: number;
  currentPage: number;
} {
  const filtered = filterUnderusedWords(words, {
    levelBand: options.levelBand,
    maxSentenceCount: options.maxSentenceCount,
  });
  const limit = Math.max(1, options.limit ?? DEFAULT_UNDERUSED_LIMIT);
  const totalMatching = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalMatching / limit));
  const rawPage = options.page ?? 0;
  const currentPage = totalMatching === 0 ? 0 : ((rawPage % totalPages) + totalPages) % totalPages;
  const start = currentPage * limit;

  return {
    pool: filtered.slice(start, start + limit),
    totalMatching,
    totalPages,
    currentPage,
  };
}

export function selectOverusedWordPool(
  words: VocabWordEntry[],
  options: { levelBand: VocabLevelBand; minSentenceCount?: number; limit?: number }
): {
  pool: VocabWordEntry[];
  totalMatching: number;
} {
  const minSentenceCount = options.minSentenceCount ?? 3;
  const limit = Math.max(1, options.limit ?? DEFAULT_OVERUSED_LIMIT);

  const filtered = words
    .filter((entry) => {
      if (entry.sentenceCount < minSentenceCount) return false;
      if (isFunctionOnlyWord(entry.pos)) return false;
      return matchesLevelBand(entry.difficulty, options.levelBand);
    })
    .sort((a, b) => {
      if (b.sentenceCount !== a.sentenceCount) {
        return b.sentenceCount - a.sentenceCount;
      }
      return a.word.localeCompare(b.word, 'es', { sensitivity: 'base' });
    });

  return {
    pool: filtered.slice(0, limit),
    totalMatching: filtered.length,
  };
}

export function buildVocabularyGuidanceSuffix(options: {
  includeUnderused: boolean;
  includeOverused: boolean;
  underusedCount: number;
  overusedCount: number;
}): string {
  const rules: string[] = [];

  if (options.includeUnderused && options.underusedCount > 0) {
    rules.push(
      '- 첨부 JSON에 "underusedWords"가 있으면, 이번 번들 주제와 자연스럽게 어울리는 단어를 골라 문장에 녹여 주세요(가능하면 3~8개, 어울리는 단어가 적으면 더 적어도 되며 억지 문장은 절대 만들지 마세요). 시제·인칭·성수 등 자연스러운 스페인어 활용형으로 사용하면 됩니다.'
    );
  }

  if (options.includeOverused && options.overusedCount > 0) {
    rules.push(
      '- 첨부 JSON에 "overusedWords"가 있으면, 문법상 필요할 때 쓰는 것은 괜찮지만 이번 번들의 핵심 학습 어휘로 반복 사용하지는 마세요.'
    );
  }

  if (rules.length === 0) {
    return '';
  }

  rules.push(
    '- 번들 난이도와 주제에 맞는 구체적이고 신선한 스페인어 표현·신규 어휘를 적극 활용해 주세요.'
  );

  return `어휘 구성 가이드:\n${rules.join('\n')}`;
}

const EXISTING_VOCAB_GUIDANCE_PATTERN =
  /(?:어휘 구성 가이드:|Vocabulary coverage guidance[^\n]*:)(?:\n- [^\n]*)*/;

export function upsertVocabularyGuidanceInPrompt(prompt: string, guidance: string): string {
  const trimmedGuidance = guidance.trim();
  if (!trimmedGuidance) {
    return prompt;
  }

  if (EXISTING_VOCAB_GUIDANCE_PATTERN.test(prompt)) {
    return prompt.replace(EXISTING_VOCAB_GUIDANCE_PATTERN, trimmedGuidance);
  }

  const anchor = 'Generate exactly one bundle';
  const anchorIndex = prompt.indexOf(anchor);
  if (anchorIndex >= 0) {
    const before = prompt.slice(0, anchorIndex).trimEnd();
    const after = prompt.slice(anchorIndex);
    return before ? `${before}\n\n${trimmedGuidance}\n\n${after}` : `${trimmedGuidance}\n\n${after}`;
  }

  const trimmedPrompt = prompt.trim();
  return trimmedPrompt ? `${trimmedPrompt}\n\n${trimmedGuidance}` : trimmedGuidance;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function analyzeDraftVocabularyCoverage(
  sentences: string[],
  words: Pick<VocabWordEntry, 'word' | 'sentenceCount' | 'pos'>[]
): {
  matchedUnderusedWords: string[];
  estimatedNewTokens: string[];
} {
  const normalizedText = sentences.join(' ').toLowerCase();
  const tokens = normalizedText.match(/[a-záéíóúüñ]+/g) || [];
  const tokenSet = new Set(tokens);

  const existingWordSet = new Set<string>();
  const matchedUnderusedSet = new Set<string>();
  const coveredPhraseTokenSet = new Set<string>();

  for (const entry of words) {
    const normalizedWord = entry.word.trim().toLowerCase();
    if (!normalizedWord) continue;
    existingWordSet.add(normalizedWord);

    const isMultiWord = normalizedWord.includes(' ');
    const isMatchedPhrase =
      isMultiWord &&
      new RegExp(`(^|[^a-záéíóúüñ])${escapeRegExp(normalizedWord)}([^a-záéíóúüñ]|$)`).test(
        normalizedText
      );

    if (isMatchedPhrase) {
      for (const phraseToken of normalizedWord.match(/[a-záéíóúüñ]+/g) || []) {
        coveredPhraseTokenSet.add(phraseToken);
      }
    }

    const functionOnly = Array.isArray(entry.pos) && isFunctionOnlyWord(entry.pos);

    if (entry.sentenceCount >= 1 && entry.sentenceCount <= 2 && !functionOnly) {
      if (isMultiWord) {
        if (isMatchedPhrase) {
          matchedUnderusedSet.add(normalizedWord);
        }
      } else if (tokenSet.has(normalizedWord)) {
        matchedUnderusedSet.add(normalizedWord);
      }
    }
  }

  const estimatedNewSet = new Set<string>();
  for (const token of tokenSet) {
    if (token.length < 4) continue;
    if (existingWordSet.has(token) || coveredPhraseTokenSet.has(token) || SPANISH_STOPWORDS.has(token)) {
      continue;
    }
    estimatedNewSet.add(token);
  }

  return {
    matchedUnderusedWords: Array.from(matchedUnderusedSet).sort((a, b) =>
      a.localeCompare(b, 'es', { sensitivity: 'base' })
    ),
    estimatedNewTokens: Array.from(estimatedNewSet).sort((a, b) =>
      a.localeCompare(b, 'es', { sensitivity: 'base' })
    ),
  };
}
