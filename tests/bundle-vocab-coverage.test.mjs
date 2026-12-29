import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const nodeRequire = createRequire(import.meta.url);
const testDirectory = fileURLToPath(new URL('.', import.meta.url));

function loadModule(entryPath) {
  const filename = path.resolve(testDirectory, '..', entryPath);
  const loadedModule = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  new Function('require', 'module', 'exports', code)(nodeRequire, loadedModule, loadedModule.exports);
  return loadedModule.exports;
}

const {
  filterUnderusedWords,
  selectUnderusedWordPool,
  selectOverusedWordPool,
  buildVocabularyGuidanceSuffix,
  upsertVocabularyGuidanceInPrompt,
  analyzeDraftVocabularyCoverage,
} = loadModule('lib/admin/bundle-vocab-coverage.ts');

const sampleWords = [
  { id: 1, word: 'el', pos: ['det'], difficulty: 1, sentenceCount: 1 },
  { id: 2, word: 'equipaje', pos: ['noun'], difficulty: 3, sentenceCount: 1 },
  { id: 3, word: 'café', pos: ['noun'], difficulty: 1, sentenceCount: 5 },
  { id: 4, word: 'reservar', pos: ['verb'], difficulty: 2, sentenceCount: 0 },
  { id: 5, word: 'maleta', pos: ['noun'], difficulty: 3, sentenceCount: 2 },
  { id: 6, word: 'presupuesto', pos: ['noun'], difficulty: 5, sentenceCount: 1 },
  { id: 7, word: 'fin de semana', pos: ['noun'], difficulty: 2, sentenceCount: 1 },
  { id: 8, word: 'madrugar', pos: ['verb'], difficulty: 4, sentenceCount: 1 },
  { id: 9, word: 'aeropuerto', pos: ['noun'], difficulty: 2, sentenceCount: 2 },
  { id: 10, word: 'tener', pos: ['verb'], difficulty: 1, sentenceCount: 12 },
  { id: 11, word: 'por', pos: ['prep'], difficulty: 1, sentenceCount: 20 },
  { id: 12, word: 'oficina', pos: ['noun'], difficulty: 3, sentenceCount: 7 },
];

test('filterUnderusedWords excludes 0-count, function-only, and high-count words, prioritizing 1-sentence over 2-sentence', () => {
  const allFiltered = filterUnderusedWords(sampleWords, { levelBand: 'all' });
  assert.deepEqual(
    allFiltered.map((w) => w.sentenceCount),
    [1, 1, 1, 1, 2, 2]
  );
  assert.deepEqual(
    new Set(allFiltered.map((w) => w.word)),
    new Set(['equipaje', 'fin de semana', 'madrugar', 'presupuesto', 'maleta', 'aeropuerto'])
  );

  assert.deepEqual(
    new Set(filterUnderusedWords(sampleWords, { levelBand: 'beginner_a1' }).map((w) => w.word)),
    new Set(['fin de semana', 'aeropuerto'])
  );

  assert.deepEqual(
    new Set(filterUnderusedWords(sampleWords, { levelBand: 'a2_b1' }).map((w) => w.word)),
    new Set(['equipaje', 'madrugar', 'maleta'])
  );

  assert.deepEqual(
    new Set(filterUnderusedWords(sampleWords, { levelBand: 'b2_plus' }).map((w) => w.word)),
    new Set(['presupuesto'])
  );
});

test('filterUnderusedWords spreads words across starting letters deterministically instead of alphabetical clumping', () => {
  const clumpedInput = [];
  let id = 1;
  for (const letter of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'm', 'p', 'r', 's', 't', 'v']) {
    for (let i = 0; i < 6; i += 1) {
      clumpedInput.push({
        id,
        word: `${letter}palabra${i}`,
        pos: ['noun'],
        difficulty: 2,
        sentenceCount: 1,
      });
      id += 1;
    }
  }

  const firstRun = filterUnderusedWords(clumpedInput, { levelBand: 'all' });
  const secondRun = filterUnderusedWords(clumpedInput, { levelBand: 'all' });
  assert.deepEqual(
    firstRun.map((w) => w.id),
    secondRun.map((w) => w.id)
  );

  const first20Letters = new Set(firstRun.slice(0, 20).map((w) => w.word[0]));
  assert.ok(first20Letters.size >= 8, `Expected diverse starting letters, got ${first20Letters.size}`);
});

test('selectUnderusedWordPool paginates into disjoint slices and wraps page index cleanly', () => {
  const firstPage = selectUnderusedWordPool(sampleWords, { levelBand: 'all', limit: 2, page: 0 });
  const secondPage = selectUnderusedWordPool(sampleWords, { levelBand: 'all', limit: 2, page: 1 });
  const thirdPage = selectUnderusedWordPool(sampleWords, { levelBand: 'all', limit: 2, page: 2 });
  const wrappedPage = selectUnderusedWordPool(sampleWords, { levelBand: 'all', limit: 2, page: 3 });

  assert.equal(firstPage.totalMatching, 6);
  assert.equal(firstPage.totalPages, 3);
  assert.equal(firstPage.currentPage, 0);
  assert.equal(wrappedPage.currentPage, 0);
  assert.deepEqual(
    wrappedPage.pool.map((w) => w.word),
    firstPage.pool.map((w) => w.word)
  );

  const combined = [...firstPage.pool, ...secondPage.pool, ...thirdPage.pool].map((w) => w.word);
  assert.equal(new Set(combined).size, 6);
  assert.deepEqual(firstPage.pool.map((w) => w.sentenceCount), [1, 1]);
  assert.deepEqual(thirdPage.pool.map((w) => w.sentenceCount), [2, 2]);
});

test('selectOverusedWordPool filters out function words, respects level band, sorts descending, and caps limit', () => {
  const allOverused = selectOverusedWordPool(sampleWords, { levelBand: 'all', limit: 2 });
  assert.equal(allOverused.totalMatching, 3);
  assert.deepEqual(
    allOverused.pool.map((w) => w.word),
    ['tener', 'oficina']
  );

  const a2b1Overused = selectOverusedWordPool(sampleWords, { levelBand: 'a2_b1' });
  assert.deepEqual(a2b1Overused.pool.map((w) => w.word), ['oficina']);

  const strictOverused = selectOverusedWordPool(sampleWords, { levelBand: 'all', minSentenceCount: 10 });
  assert.deepEqual(strictOverused.pool.map((w) => w.word), ['tener']);
});

test('buildVocabularyGuidanceSuffix handles none, underused only, overused only, and both in Korean', () => {
  assert.equal(
    buildVocabularyGuidanceSuffix({
      includeUnderused: false,
      includeOverused: false,
      underusedCount: 60,
      overusedCount: 300,
    }),
    ''
  );

  const underusedOnly = buildVocabularyGuidanceSuffix({
    includeUnderused: true,
    includeOverused: false,
    underusedCount: 42,
    overusedCount: 300,
  });
  assert.match(underusedOnly, /^어휘 구성 가이드:/);
  assert.match(underusedOnly, /underusedWords/);
  assert.match(underusedOnly, /3~8개/);
  assert.match(underusedOnly, /신규 어휘/);
  assert.doesNotMatch(underusedOnly, /overusedWords/);

  const overusedOnly = buildVocabularyGuidanceSuffix({
    includeUnderused: false,
    includeOverused: true,
    underusedCount: 42,
    overusedCount: 180,
  });
  assert.match(overusedOnly, /^어휘 구성 가이드:/);
  assert.doesNotMatch(overusedOnly, /underusedWords/);
  assert.match(overusedOnly, /overusedWords/);
  assert.match(overusedOnly, /신규 어휘/);

  const both = buildVocabularyGuidanceSuffix({
    includeUnderused: true,
    includeOverused: true,
    underusedCount: 60,
    overusedCount: 300,
  });
  assert.match(both, /underusedWords/);
  assert.match(both, /overusedWords/);
  assert.match(both, /신규 어휘/);
});

test('upsertVocabularyGuidanceInPrompt replaces Korean/legacy blocks without duplicating or truncating trailing rules', () => {
  const guidance = buildVocabularyGuidanceSuffix({
    includeUnderused: true,
    includeOverused: false,
    underusedCount: 60,
    overusedCount: 0,
  });

  const withKoreanBlock = `Intro\n\n어휘 구성 가이드:\n- 이전 항목 1\n- 이전 항목 2\n\nGenerate exactly one bundle.`;
  const replacedKorean = upsertVocabularyGuidanceInPrompt(withKoreanBlock, guidance);
  assert.equal((replacedKorean.match(/어휘 구성 가이드:/g) || []).length, 1);
  assert.match(replacedKorean, /Intro/);
  assert.match(replacedKorean, /Generate exactly one bundle\./);
  assert.doesNotMatch(replacedKorean, /이전 항목 1/);

  const withLegacyEnglishBlock = `Intro\n\nVocabulary coverage guidance (when present in the attached reference JSON):\n- old line 1\n- old line 2\n\nGenerate exactly one bundle.`;
  const replacedLegacy = upsertVocabularyGuidanceInPrompt(withLegacyEnglishBlock, guidance);
  assert.equal((replacedLegacy.match(/어휘 구성 가이드:/g) || []).length, 1);
  assert.doesNotMatch(replacedLegacy, /Vocabulary coverage guidance/);
  assert.match(replacedLegacy, /Generate exactly one bundle\./);

  const withoutBlockWithAnchor = `Intro\n\nGenerate exactly one bundle.`;
  const insertedBeforeAnchor = upsertVocabularyGuidanceInPrompt(withoutBlockWithAnchor, guidance);
  assert.ok(insertedBeforeAnchor.indexOf('어휘 구성 가이드:') < insertedBeforeAnchor.indexOf('Generate exactly one bundle.'));

  const customPrompt = `Custom prompt without anchor.`;
  assert.equal(upsertVocabularyGuidanceInPrompt(customPrompt, guidance), `${customPrompt}\n\n${guidance}`);
});

test('analyzeDraftVocabularyCoverage matches 1-2 sentence underused words/phrases and estimates novel tokens', () => {
  const result = analyzeDraftVocabularyCoverage(
    [
      'Necesito preparar el equipaje para el fin de semana.',
      'También quiero reservar una mochila impermeable y café.',
    ],
    sampleWords
  );

  assert.deepEqual(result.matchedUnderusedWords, ['equipaje', 'fin de semana']);
  assert.deepEqual(result.estimatedNewTokens, ['impermeable', 'mochila', 'necesito', 'preparar']);
});
