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
  evaluateBundlePublishChecklist,
  buildStudyWordRecommendationPrompt,
  normalizeStudyWordRecommendationResult,
} = loadModule('lib/admin/bundle-postprocess.ts');

test('evaluateBundlePublishChecklist evaluates readiness and pending labels accurately', () => {
  assert.deepEqual(
    evaluateBundlePublishChecklist({
      hasImage: true,
      unverifiedWordCount: 0,
      studyWordCount: 12,
      totalWordCount: 25,
    }),
    {
      imageReady: true,
      wordsVerified: true,
      studyWordsSelected: true,
      allReady: true,
      pendingLabels: [],
    }
  );

  assert.deepEqual(
    evaluateBundlePublishChecklist({
      hasImage: false,
      unverifiedWordCount: 3,
      studyWordCount: 0,
      totalWordCount: 10,
    }),
    {
      imageReady: false,
      wordsVerified: false,
      studyWordsSelected: false,
      allReady: false,
      pendingLabels: ['대표 이미지 미등록', '미검수 단어 3개', '학습 대상 단어 미선별'],
    }
  );

  assert.deepEqual(
    evaluateBundlePublishChecklist({
      hasImage: true,
      unverifiedWordCount: 0,
      studyWordCount: 0,
      totalWordCount: 0,
    }),
    {
      imageReady: true,
      wordsVerified: true,
      studyWordsSelected: true,
      allReady: true,
      pendingLabels: [],
    }
  );
});

test('normalizeStudyWordRecommendationResult filters invalid IDs, deduplicates, and scopes reasons', () => {
  const candidates = [
    { id: 10, otherBundleCount: 0, difficulty: 2 },
    { id: 20, otherBundleCount: 1, difficulty: 3 },
    { id: 30, otherBundleCount: 2, difficulty: 1 },
  ];

  assert.deepEqual(
    normalizeStudyWordRecommendationResult(
      {
        recommendedWordIds: [20, '10', 20, 999, -1, 1.5, 'abc'],
        reasons: {
          '10': '  핵심 동사  ',
          '20': '',
          '999': '후보 외 단어',
        },
      },
      candidates
    ),
    {
      recommendedWordIds: [20, 10],
      reasons: {
        10: '핵심 동사',
      },
      trimmedCount: 0,
    }
  );

  assert.deepEqual(normalizeStudyWordRecommendationResult(null, candidates), {
    recommendedWordIds: [],
    reasons: {},
    trimmedCount: 0,
  });
  assert.deepEqual(normalizeStudyWordRecommendationResult([], candidates), {
    recommendedWordIds: [],
    reasons: {},
    trimmedCount: 0,
  });
});

test('normalizeStudyWordRecommendationResult trims overflow by highest otherBundleCount then lowest difficulty', () => {
  const candidates = [
    { id: 1, otherBundleCount: 5, difficulty: 4 },
    { id: 2, otherBundleCount: 2, difficulty: 1 },
    { id: 3, otherBundleCount: 2, difficulty: 3 },
    { id: 4, otherBundleCount: 0, difficulty: 2 },
    { id: 5, otherBundleCount: 4, difficulty: 5 },
  ];

  const result = normalizeStudyWordRecommendationResult(
    {
      recommendedWordIds: [1, 2, 3, 4, 5],
      reasons: {
        '1': '자주 쓰임',
        '2': '중복 2 쉬움',
        '3': '중복 2 어려움',
        '4': '신규 단어',
        '5': '자주 쓰임 2',
      },
    },
    candidates,
    3
  );

  assert.deepEqual(result, {
    recommendedWordIds: [4, 3, 2],
    reasons: {
      4: '신규 단어',
      3: '중복 2 어려움',
      2: '중복 2 쉬움',
    },
    trimmedCount: 2,
  });
});

test('buildStudyWordRecommendationPrompt includes CEFR scale, bundle level, sentences, IDs, and otherBundleCount', () => {
  const prompt = buildStudyWordRecommendationPrompt({
    bundleTitle: '카페에서 주문하기',
    bundleTitleEn: 'Ordering at a cafe',
    bundleDescription: '커피와 빵 주문 표현',
    bundleLevel: 3,
    levelLabel: 'A2 초급',
    sentences: ['¿Me pone un café con leche?'],
    candidates: [
      {
        id: 101,
        word: 'café',
        pos: ['noun'],
        meaningKo: '커피',
        meaningEn: 'coffee',
        difficulty: 1,
        otherBundleCount: 4,
      },
    ],
  });

  assert.match(prompt, /카페에서 주문하기/);
  assert.match(prompt, /Ordering at a cafe/);
  assert.match(prompt, /A2 초급 \(레벨 3\/7\)/);
  assert.match(prompt, /1: 입문/);
  assert.match(prompt, /¿Me pone un café con leche\?/);
  assert.match(prompt, /"id": 101/);
  assert.match(prompt, /"otherBundleCount": 4/);
  assert.match(prompt, /최대 40개/);
});
