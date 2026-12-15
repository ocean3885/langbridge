import { formatWordMeaningByPos } from '@/lib/word-meaning';
import type { SentenceMappedWord } from '@/lib/supabase/services/word-sentence-map';

export type InteractiveSentenceSegment =
  | { type: 'text'; text: string }
  | { type: 'word'; text: string; mapping: SentenceMappedWord };

type RawWordRecord = {
  id?: number | string | null;
  word?: string | null;
  meaning_ko?: unknown;
  meaning_en?: unknown;
  pos?: unknown;
};

type RawWordSentenceMap = {
  word_id?: number | string | null;
  used_as?: string | null;
  words?: RawWordRecord | RawWordRecord[] | null;
};

function unwrapWord(value: RawWordRecord | RawWordRecord[] | null | undefined): RawWordRecord | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export function extractSentenceMappedWords(sentenceId: number, rawMaps: unknown): SentenceMappedWord[] {
  if (!Array.isArray(rawMaps) || !Number.isFinite(sentenceId)) return [];

  const byWordId = new Map<number, SentenceMappedWord>();

  for (const raw of rawMaps) {
    if (!raw || typeof raw !== 'object') continue;
    const mapping = raw as RawWordSentenceMap;
    const word = unwrapWord(mapping.words);
    const wordId = Number(mapping.word_id ?? word?.id);
    const wordText = typeof word?.word === 'string' ? word.word.trim() : '';

    if (!Number.isFinite(wordId) || wordId <= 0 || !wordText || byWordId.has(wordId)) {
      continue;
    }

    const pos = Array.isArray(word?.pos)
      ? word.pos.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : [];

    byWordId.set(wordId, {
      sentence_id: sentenceId,
      word_id: wordId,
      used_as: typeof mapping.used_as === 'string' && mapping.used_as.trim() ? mapping.used_as.trim() : null,
      word: wordText,
      meaning_ko: formatWordMeaningByPos(word?.meaning_ko, pos),
      meaning_en: formatWordMeaningByPos(word?.meaning_en, pos),
      pos,
    });
  }

  return Array.from(byWordId.values());
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

type MatchSpan = {
  start: number;
  end: number;
  mapping: SentenceMappedWord;
};

function findWordMatches(sentence: string, terms: string[], occupied: Array<[number, number]>, mapping: SentenceMappedWord): MatchSpan[] {
  for (const term of terms) {
    const trimmed = term.trim();
    if (!trimmed) continue;

    const regex = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(trimmed)}(?![\\p{L}\\p{N}])`, 'giu');
    const spans: MatchSpan[] = [];
    let match: RegExpExecArray | null;

    while ((match = regex.exec(sentence)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      const overlaps = occupied.some(([oStart, oEnd]) => start < oEnd && end > oStart);
      if (!overlaps) {
        spans.push({ start, end, mapping });
      }
    }

    if (spans.length > 0) {
      return spans;
    }
  }

  return [];
}

export function tokenizeInteractiveSentence(
  sentence: string,
  mappedWords: SentenceMappedWord[],
): { segments: InteractiveSentenceSegment[]; unmatchedWords: SentenceMappedWord[] } {
  if (!sentence || !mappedWords.length) {
    return {
      segments: sentence ? [{ type: 'text', text: sentence }] : [],
      unmatchedWords: mappedWords.length ? Array.from(new Map(mappedWords.map((w) => [w.word_id, w])).values()) : [],
    };
  }

  const uniqueWords = Array.from(new Map(mappedWords.map((word) => [word.word_id, word])).values());

  const candidates = uniqueWords
    .map((mapping) => {
      const terms: string[] = [];
      if (mapping.used_as?.trim()) terms.push(mapping.used_as.trim());
      if (mapping.word?.trim() && mapping.word.trim().toLowerCase() !== mapping.used_as?.trim().toLowerCase()) {
        terms.push(mapping.word.trim());
      }
      const maxLength = terms.reduce((max, term) => Math.max(max, term.length), 0);
      return { mapping, terms, maxLength };
    })
    .filter((candidate) => candidate.terms.length > 0)
    .sort((a, b) => b.maxLength - a.maxLength);

  const occupied: Array<[number, number]> = [];
  const allMatches: MatchSpan[] = [];
  const matchedWordIds = new Set<number>();

  for (const candidate of candidates) {
    const spans = findWordMatches(sentence, candidate.terms, occupied, candidate.mapping);
    if (spans.length > 0) {
      matchedWordIds.add(candidate.mapping.word_id);
      for (const span of spans) {
        occupied.push([span.start, span.end]);
        allMatches.push(span);
      }
    }
  }

  allMatches.sort((a, b) => a.start - b.start);

  const segments: InteractiveSentenceSegment[] = [];
  let cursor = 0;

  for (const span of allMatches) {
    if (span.start > cursor) {
      segments.push({ type: 'text', text: sentence.slice(cursor, span.start) });
    }
    segments.push({
      type: 'word',
      text: sentence.slice(span.start, span.end),
      mapping: span.mapping,
    });
    cursor = span.end;
  }

  if (cursor < sentence.length) {
    segments.push({ type: 'text', text: sentence.slice(cursor) });
  }

  const unmatchedWords = uniqueWords.filter((word) => !matchedWordIds.has(word.word_id));

  return { segments, unmatchedWords };
}
