import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const nodeRequire = createRequire(import.meta.url);
const testDirectory = fileURLToPath(new URL('.', import.meta.url));

function loadTestModules(mocks = {}) {
  const cache = new Map();
  function load(filename) {
    filename = path.resolve(testDirectory, '..', filename);
    if (!path.extname(filename)) filename += fs.existsSync(filename + '.ts') ? '.ts' : '.tsx';
    if (cache.has(filename)) return cache.get(filename).exports;
    const loadedModule = { exports: {} };
    cache.set(filename, loadedModule);
    const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    const localRequire = name => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name.startsWith('@/')) return load(name.slice(2));
      if (name.startsWith('.')) return load(path.resolve(path.dirname(filename), name));
      return nodeRequire(name);
    };
    new Function('require', 'module', 'exports', code)(localRequire, loadedModule, loadedModule.exports);
    return loadedModule.exports;
  }
  return load;
}

function createMockSupabase(dailyRows, profiles = []) {
  return {
    from: (table) => {
      if (table === 'user_learning_daily_activity') {
        let rangeStart = 0;
        let rangeEnd = Infinity;
        let filtered = [...dailyRows];
        const builder = {
          select() { return builder; },
          order() { return builder; },
          range(from, to) {
            rangeStart = from;
            rangeEnd = to;
            return builder;
          },
          gte(field, value) {
            filtered = filtered.filter((row) => row[field] >= value);
            return builder;
          },
          lte(field, value) {
            filtered = filtered.filter((row) => row[field] <= value);
            return builder;
          },
          in(field, values) {
            filtered = filtered.filter((row) => values.includes(row[field]));
            return builder;
          },
          then(resolve, reject) {
            return Promise.resolve({
              data: filtered.slice(rangeStart, rangeEnd + 1),
              error: null,
            }).then(resolve, reject);
          },
        };
        return builder;
      }

      if (table === 'user_profiles') {
        return {
          select() {
            return {
              in(field, ids) {
                return Promise.resolve({
                  data: profiles.filter((profile) => ids.includes(profile[field])),
                  error: null,
                });
              },
            };
          },
        };
      }

      return {};
    },
  };
}

function loadLeaderboardService(dailyRows, profiles = []) {
  const load = loadTestModules({
    '@/lib/supabase/admin': {
      createAdminClient: () => createMockSupabase(dailyRows, profiles),
    },
  });
  return load('lib/supabase/services/leaderboard');
}

test('leaderboard aggregates daily activities, masks email domain, and ranks by stars', async () => {
  const { getLeaderboard } = loadLeaderboardService(
    [
      {
        user_id: 'user-1',
        activity_date: '2026-06-01',
        earned_stars: 10,
        completed_sentences: 5,
        mastered_sentences: 2,
        practiced_words: 15,
        mastered_words: 3,
        total_correct_count: 20,
        total_incorrect_count: 5,
        study_seconds: 300,
      },
      {
        user_id: 'user-1',
        activity_date: '2026-06-02',
        earned_stars: 15,
        completed_sentences: 8,
        mastered_sentences: 3,
        practiced_words: 20,
        mastered_words: 4,
        total_correct_count: 25,
        total_incorrect_count: 5,
        study_seconds: 400,
      },
      {
        user_id: 'user-2',
        activity_date: '2026-06-02',
        earned_stars: 30,
        completed_sentences: 12,
        mastered_sentences: 1,
        practiced_words: 30,
        mastered_words: 2,
        total_correct_count: 40,
        total_incorrect_count: 10,
        study_seconds: 500,
      },
    ],
    [
      { id: 'user-1', email: 'alice@example.com' },
      { id: 'user-2', email: 'bob@example.com' },
    ],
  );

  const result = await getLeaderboard({
    period: 'all',
    metric: 'stars',
    currentUserId: 'user-1',
  });

  assert.equal(result.entries.length, 2);
  assert.equal(result.totalParticipants, 2);
  assert.equal(result.entries[0].userId, 'user-2');
  assert.equal(result.entries[0].score, 30);
  assert.equal(result.entries[0].rank, 1);
  assert.equal(result.entries[0].displayName, 'bo***');
  assert.equal(result.entries[0].accuracy, 80);

  assert.equal(result.entries[1].userId, 'user-1');
  assert.equal(result.entries[1].score, 25);
  assert.equal(result.entries[1].rank, 2);
  assert.equal(result.entries[1].displayName, 'ali***');
  assert.equal(result.entries[1].accuracy, 82);
  assert.equal(result.entries[1].isCurrentUser, true);
  assert.equal(result.entries[1].displayName.includes('@'), false);

  assert.equal(result.currentUserRank?.rank, 2);
  assert.equal(result.currentUserSummary?.rank, 2);
  assert.equal(result.currentUserSummary?.percentile, 100);
  assert.equal(result.currentUserSummary?.pointsToNextRank, 5);
  assert.equal(result.currentUserSummary?.nextRankTarget, 1);
});

test('leaderboard sentences and words metrics strictly count mastered items without score-drop fallback', async () => {
  const { getLeaderboard } = loadLeaderboardService([
    {
      user_id: 'user-1',
      activity_date: '2026-06-01',
      earned_stars: 10,
      completed_sentences: 5,
      mastered_sentences: 5,
      practiced_words: 10,
      mastered_words: 1,
      total_correct_count: 10,
      total_incorrect_count: 0,
      study_seconds: 100,
    },
    {
      user_id: 'user-2',
      activity_date: '2026-06-01',
      earned_stars: 50,
      completed_sentences: 20,
      mastered_sentences: 2,
      practiced_words: 50,
      mastered_words: 0, // Must NOT fall back to practiced_words = 50
      total_correct_count: 50,
      total_incorrect_count: 0,
      study_seconds: 100,
    },
  ]);

  const sentenceResult = await getLeaderboard({
    period: 'all',
    metric: 'sentences',
    currentUserId: 'user-2',
  });
  assert.equal(sentenceResult.entries[0].userId, 'user-1');
  assert.equal(sentenceResult.entries[0].score, 5);
  assert.equal(sentenceResult.entries[1].userId, 'user-2');
  assert.equal(sentenceResult.entries[1].score, 2);
  assert.equal(sentenceResult.currentUserRank?.rank, 2);

  const wordResult = await getLeaderboard({
    period: 'all',
    metric: 'words',
    currentUserId: 'user-2',
  });
  assert.equal(wordResult.entries.length, 1);
  assert.equal(wordResult.totalParticipants, 1);
  assert.equal(wordResult.entries[0].userId, 'user-1');
  assert.equal(wordResult.entries[0].score, 1);
  assert.equal(wordResult.currentUserRank, null);
  assert.equal(wordResult.currentUserSummary?.rank, null);
  assert.equal(wordResult.currentUserSummary?.score, 0);
});

test('leaderboard excludes zero-score users and applies competition ranking for ties', async () => {
  const { getLeaderboard } = loadLeaderboardService([
    {
      user_id: 'user-a',
      activity_date: '2026-06-01',
      earned_stars: 30,
      total_correct_count: 10,
    },
    {
      user_id: 'user-b',
      activity_date: '2026-06-01',
      earned_stars: 30,
      total_correct_count: 8,
    },
    {
      user_id: 'user-c',
      activity_date: '2026-06-01',
      earned_stars: 10,
      total_correct_count: 5,
    },
    {
      user_id: 'user-zero',
      activity_date: '2026-06-01',
      earned_stars: 0,
      total_correct_count: 0,
    },
  ]);

  const result = await getLeaderboard({
    period: 'all',
    metric: 'stars',
    currentUserId: 'user-c',
  });

  assert.equal(result.totalParticipants, 3);
  assert.deepEqual(
    result.entries.map((entry) => [entry.userId, entry.rank, entry.score]),
    [
      ['user-a', 1, 30],
      ['user-b', 1, 30],
      ['user-c', 3, 10],
    ],
  );
  assert.equal(result.currentUserSummary?.rank, 3);
  assert.equal(result.currentUserSummary?.nextRankTarget, 1);
  assert.equal(result.currentUserSummary?.pointsToNextRank, 20);
  assert.equal(result.currentUserSummary?.percentile, 100);

  const emptyUserResult = await getLeaderboard({
    period: 'all',
    metric: 'stars',
    currentUserId: 'brand-new-user',
  });
  assert.equal(emptyUserResult.totalParticipants, 3);
  assert.equal(emptyUserResult.currentUserRank, null);
  assert.equal(emptyUserResult.currentUserSummary?.rank, null);
  assert.equal(emptyUserResult.currentUserSummary?.score, 0);
});

test('leaderboard paginates daily activity rows beyond 1000 rows', async () => {
  const rows = [];
  for (let i = 0; i < 1050; i++) {
    rows.push({
      id: `row-${i}`,
      user_id: 'user-big',
      activity_date: '2026-06-01',
      earned_stars: 1,
      total_correct_count: 1,
    });
  }

  const { getLeaderboard } = loadLeaderboardService(rows);
  const result = await getLeaderboard({
    period: 'all',
    metric: 'stars',
    currentUserId: 'user-big',
  });

  assert.equal(result.entries.length, 1);
  assert.equal(result.entries[0].score, 1050);
  assert.equal(result.currentUserSummary?.rank, 1);
  assert.equal(result.currentUserSummary?.pointsToNextRank, null);
});

test('normalizeNicknameInput validates, trims, and allows clearing to null', () => {
  const { normalizeNicknameInput } = loadTestModules()('lib/profile-nickname');

  assert.deepEqual(normalizeNicknameInput('  스페인어   왕  '), { value: '스페인어 왕', error: null });
  assert.deepEqual(normalizeNicknameInput('   '), { value: null, error: null });
  assert.deepEqual(normalizeNicknameInput('a'), { value: null, error: 'too_short' });
  assert.deepEqual(normalizeNicknameInput('a'.repeat(21)), { value: null, error: 'too_long' });
  assert.deepEqual(normalizeNicknameInput('<script>'), { value: null, error: 'invalid_chars' });
});

test('leaderboard prefers custom nickname, hydrates nearby ±3 rivals beyond limit, and computes streaks', async () => {
  const rows = [];
  const profiles = [];
  // Create 12 learners: user-01 score 120, user-02 score 110, ..., user-12 score 10
  for (let i = 1; i <= 12; i++) {
    const userId = `user-${String(i).padStart(2, '0')}`;
    const activityDate = i === 7 ? '2026-12-26' : i === 6 ? '2026-12-25' : '2026-12-27';
    rows.push({
      id: `base-${i}`,
      user_id: userId,
      activity_date: activityDate,
      earned_stars: (13 - i) * 10,
      total_correct_count: 10,
    });
    profiles.push({
      id: userId,
      email: `${userId}@example.com`,
      nickname: i === 8 ? '나의닉네임' : i === 7 ? '라이벌7' : null,
    });
  }
  // user-08: 3-day streak ending today (2026-12-27, 26, 25)
  rows.push(
    { id: 's8-1', user_id: 'user-08', activity_date: '2026-12-26', earned_stars: 0 },
    { id: 's8-2', user_id: 'user-08', activity_date: '2026-12-25', earned_stars: 0 },
  );
  // user-07: 2-day streak ending yesterday (2026-12-26, 25) -> still active
  rows.push(
    { id: 's7-1', user_id: 'user-07', activity_date: '2026-12-25', earned_stars: 0 },
  );
  // user-06: gap >= 2 days (2026-12-25, 24) -> streak 0
  rows.push(
    { id: 's6-1', user_id: 'user-06', activity_date: '2026-12-24', earned_stars: 0 },
  );

  const { getLeaderboard } = loadLeaderboardService(rows, profiles);
  const result = await getLeaderboard({
    period: 'all',
    metric: 'stars',
    currentUserId: 'user-08',
    limit: 5,
    now: new Date('2026-12-27T12:00:00Z'),
  });

  assert.equal(result.entries.length, 5);
  assert.equal(result.currentUserRank?.rank, 8);
  assert.equal(result.currentUserNickname, '나의닉네임');
  assert.equal(result.currentUserRank?.displayName, '나의닉네임');
  assert.equal(result.currentUserRank?.hasNickname, true);
  assert.equal(result.currentUserRank?.currentStreak, 3);

  // Nearby ±3 around rank 8 => ranks 5..11
  assert.deepEqual(
    result.nearbyEntries.map((entry) => entry.rank),
    [5, 6, 7, 8, 9, 10, 11],
  );
  const rival7 = result.nearbyEntries.find((entry) => entry.userId === 'user-07');
  assert.equal(rival7?.displayName, '라이벌7');
  assert.equal(rival7?.hasNickname, true);
  assert.equal(rival7?.currentStreak, 2);
  const rival6 = result.nearbyEntries.find((entry) => entry.userId === 'user-06');
  assert.equal(rival6?.displayName, 'use***');
  assert.equal(rival6?.hasNickname, false);
  assert.equal(rival6?.currentStreak, 0);
});
