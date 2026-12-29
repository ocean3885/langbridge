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
  const cache = new Map();
  function load(filename) {
    filename = path.resolve(testDirectory, '..', filename);
    if (!path.extname(filename)) filename += fs.existsSync(filename + '.ts') ? '.ts' : '.tsx';
    if (cache.has(filename)) return cache.get(filename).exports;
    const loadedModule = { exports: {} };
    cache.set(filename, loadedModule);
    const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const localRequire = name => {
      if (name.startsWith('@/')) return load(name.slice(2));
      if (name.startsWith('.')) return load(path.resolve(path.dirname(filename), name));
      return nodeRequire(name);
    };
    new Function('require', 'module', 'exports', code)(localRequire, loadedModule, loadedModule.exports);
    return loadedModule.exports;
  }
  return load(entryPath);
}

const { evaluateAdminBillingHealth } = loadModule('lib/paddle/billing-health.ts');
const {
  getPricingDisplayPrices,
  fallbackMonthlyDisplayPrice,
} = loadModule('lib/paddle/prices.ts');
const {
  matchPaddleApiKey,
  getCurrentPaddleApiKeyStatus,
} = loadModule('lib/paddle/api-keys.ts');

const healthyInput = {
  environment: 'production',
  hasClientToken: true,
  hasApiKey: true,
  hasWebhookSecret: true,
  hasMonthlyPriceId: true,
  hasYearlyPriceId: true,
  priceCheck: {
    monthlyOk: true,
    yearlyOk: true,
    monthlyCycleValid: true,
    yearlyCycleValid: true,
  },
};

test('evaluateAdminBillingHealth returns ready when production config and prices are healthy', () => {
  const result = evaluateAdminBillingHealth(healthyInput);
  assert.deepEqual(result, {
    state: 'ready',
    environment: 'production',
    issues: [],
    apiKeyExpiry: null,
  });
});

test('evaluateAdminBillingHealth returns sandbox when sandbox config and prices are healthy', () => {
  const result = evaluateAdminBillingHealth({
    ...healthyInput,
    environment: 'sandbox',
  });
  assert.deepEqual(result, {
    state: 'sandbox',
    environment: 'sandbox',
    issues: [],
    apiKeyExpiry: null,
  });
});

test('evaluateAdminBillingHealth reports missing env vars without cascading API/cycle errors', () => {
  const result = evaluateAdminBillingHealth({
    environment: 'sandbox',
    hasClientToken: false,
    hasApiKey: false,
    hasWebhookSecret: false,
    hasMonthlyPriceId: false,
    hasYearlyPriceId: false,
    priceCheck: {
      monthlyOk: false,
      yearlyOk: false,
      monthlyCycleValid: false,
      yearlyCycleValid: false,
    },
  });
  assert.equal(result.state, 'error');
  assert.equal(result.environment, 'sandbox');
  assert.equal(result.apiKeyExpiry, null);
  assert.deepEqual(result.issues, [
    'missing_client_token',
    'missing_api_key',
    'missing_webhook_secret',
    'missing_monthly_price_id',
    'missing_yearly_price_id',
  ]);
});

test('evaluateAdminBillingHealth reports API failures and billing cycle mismatches independently', () => {
  const apiFailureResult = evaluateAdminBillingHealth({
    ...healthyInput,
    priceCheck: {
      monthlyOk: false,
      yearlyOk: true,
      monthlyCycleValid: false,
      yearlyCycleValid: true,
    },
  });
  assert.equal(apiFailureResult.state, 'error');
  assert.deepEqual(apiFailureResult.issues, ['monthly_price_api_failed']);

  const cycleMismatchResult = evaluateAdminBillingHealth({
    ...healthyInput,
    priceCheck: {
      monthlyOk: true,
      yearlyOk: true,
      monthlyCycleValid: false,
      yearlyCycleValid: false,
    },
  });
  assert.equal(cycleMismatchResult.state, 'error');
  assert.deepEqual(cycleMismatchResult.issues, [
    'monthly_cycle_mismatch',
    'yearly_cycle_mismatch',
  ]);
});

test('evaluateAdminBillingHealth handles API key expiry states accurately', () => {
  const now = new Date('2026-12-29T00:00:00.000Z');

  assert.deepEqual(
    evaluateAdminBillingHealth({
      ...healthyInput,
      now,
      apiKeyCheck: { status: 'matched', keyStatus: 'active', expiresAt: null },
    }),
    {
      state: 'ready',
      environment: 'production',
      issues: [],
      apiKeyExpiry: { state: 'never', expiresAt: null, daysRemaining: null },
    }
  );

  assert.deepEqual(
    evaluateAdminBillingHealth({
      ...healthyInput,
      now,
      apiKeyCheck: {
        status: 'matched',
        keyStatus: 'active',
        expiresAt: '2027-02-01T00:00:00.000Z',
      },
    }),
    {
      state: 'ready',
      environment: 'production',
      issues: [],
      apiKeyExpiry: {
        state: 'ok',
        expiresAt: '2027-02-01T00:00:00.000Z',
        daysRemaining: 34,
      },
    }
  );

  assert.deepEqual(
    evaluateAdminBillingHealth({
      ...healthyInput,
      now,
      apiKeyCheck: {
        status: 'matched',
        keyStatus: 'active',
        expiresAt: '2027-01-10T00:00:00.000Z',
      },
    }),
    {
      state: 'warning',
      environment: 'production',
      issues: [],
      apiKeyExpiry: {
        state: 'expiring_soon',
        expiresAt: '2027-01-10T00:00:00.000Z',
        daysRemaining: 12,
      },
    }
  );

  assert.deepEqual(
    evaluateAdminBillingHealth({
      ...healthyInput,
      environment: 'sandbox',
      now,
      apiKeyCheck: {
        status: 'matched',
        keyStatus: 'active',
        expiresAt: '2027-01-05T00:00:00.000Z',
      },
    }),
    {
      state: 'sandbox',
      environment: 'sandbox',
      issues: [],
      apiKeyExpiry: {
        state: 'expiring_soon',
        expiresAt: '2027-01-05T00:00:00.000Z',
        daysRemaining: 7,
      },
    }
  );

  assert.deepEqual(
    evaluateAdminBillingHealth({
      ...healthyInput,
      now,
      apiKeyCheck: {
        status: 'matched',
        keyStatus: 'active',
        expiresAt: '2026-12-28T00:00:00.000Z',
      },
    }),
    {
      state: 'error',
      environment: 'production',
      issues: ['api_key_expired'],
      apiKeyExpiry: {
        state: 'expired',
        expiresAt: '2026-12-28T00:00:00.000Z',
        daysRemaining: 0,
      },
    }
  );

  assert.deepEqual(
    evaluateAdminBillingHealth({
      ...healthyInput,
      now,
      apiKeyCheck: {
        status: 'matched',
        keyStatus: 'expired',
        expiresAt: '2026-12-01T00:00:00.000Z',
      },
    }),
    {
      state: 'error',
      environment: 'production',
      issues: ['api_key_expired'],
      apiKeyExpiry: {
        state: 'expired',
        expiresAt: '2026-12-01T00:00:00.000Z',
        daysRemaining: 0,
      },
    }
  );

  assert.deepEqual(
    evaluateAdminBillingHealth({
      ...healthyInput,
      now,
      apiKeyCheck: {
        status: 'matched',
        keyStatus: 'revoked',
        expiresAt: '2027-06-01T00:00:00.000Z',
      },
    }),
    {
      state: 'error',
      environment: 'production',
      issues: ['api_key_revoked'],
      apiKeyExpiry: null,
    }
  );

  assert.deepEqual(
    evaluateAdminBillingHealth({
      ...healthyInput,
      now,
      apiKeyCheck: { status: 'forbidden' },
    }),
    {
      state: 'ready',
      environment: 'production',
      issues: [],
      apiKeyExpiry: {
        state: 'no_permission',
        expiresAt: null,
        daysRemaining: null,
      },
    }
  );
});

test('matchPaddleApiKey matches modern prefix, legacy prefix, id fallback, and returns null when unmatched', () => {
  const modern = {
    id: 'apikey_01modern',
    status: 'active',
    key: 'pdl_live_apikey_01modern_abcd****',
    expires_at: '2027-03-01T00:00:00.000Z',
  };
  const revokedDuplicate = {
    id: 'apikey_01old',
    status: 'revoked',
    key: 'pdl_live_apikey_01modern_abcd****',
    expires_at: '2026-01-01T00:00:00.000Z',
  };
  const legacy = {
    id: 'apikey_02legacy',
    status: 'active',
    key: 'abcdef1234567890••••',
    expires_at: null,
  };
  const idOnly = {
    id: 'apikey_03fallback',
    status: 'active',
    key: 'short***',
    expires_at: '2027-09-01T00:00:00.000Z',
  };

  assert.equal(
    matchPaddleApiKey('pdl_live_apikey_01modern_abcdefghij', [revokedDuplicate, modern]),
    modern
  );
  assert.equal(
    matchPaddleApiKey('abcdef1234567890xyz999', [modern, legacy]),
    legacy
  );
  assert.equal(
    matchPaddleApiKey('secret_with_apikey_03fallback_tail', [modern, idOnly]),
    idOnly
  );
  assert.equal(matchPaddleApiKey('totally_different_key', [modern, legacy, idOnly]), null);
  assert.equal(matchPaddleApiKey('   ', [modern]), null);
});

test('getCurrentPaddleApiKeyStatus handles match, null expiry, 403, pagination, and failures', async () => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.PADDLE_API_KEY;
  const originalEnv = process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT;
  const originalConsoleError = console.error;

  process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT = 'production';
  console.error = () => {};

  try {
    process.env.PADDLE_API_KEY = 'pdl_live_apikey_01match_secretvalue';
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          data: [
            {
              id: 'apikey_01match',
              status: 'active',
              key: 'pdl_live_apikey_01match_****',
              expires_at: '2027-05-01T00:00:00.000Z',
            },
          ],
          meta: { pagination: { has_more: false, next: null } },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    assert.deepEqual(await getCurrentPaddleApiKeyStatus(), {
      status: 'matched',
      keyStatus: 'active',
      expiresAt: '2027-05-01T00:00:00.000Z',
    });

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          data: [
            {
              id: 'apikey_01match',
              status: 'active',
              key: 'pdl_live_apikey_01match_****',
              expires_at: null,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    assert.deepEqual(await getCurrentPaddleApiKeyStatus(), {
      status: 'matched',
      keyStatus: 'active',
      expiresAt: null,
    });

    globalThis.fetch = async () =>
      new Response(JSON.stringify({ error: { detail: 'forbidden' } }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    assert.deepEqual(await getCurrentPaddleApiKeyStatus(), { status: 'forbidden' });

    const requestedUrls = [];
    process.env.PADDLE_API_KEY = 'pdl_live_apikey_page2_secret';
    globalThis.fetch = async (url) => {
      requestedUrls.push(String(url));
      if (requestedUrls.length === 1) {
        return new Response(
          JSON.stringify({
            data: [{ id: 'apikey_other', status: 'active', key: 'pdl_live_apikey_other_****' }],
            meta: {
              pagination: {
                has_more: true,
                next: 'https://api.paddle.com/api-keys?after=apikey_other&per_page=200',
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          data: [
            {
              id: 'apikey_page2',
              status: 'active',
              key: 'pdl_live_apikey_page2_****',
              expires_at: '2027-08-15T00:00:00.000Z',
            },
          ],
          meta: { pagination: { has_more: false, next: null } },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };
    assert.deepEqual(await getCurrentPaddleApiKeyStatus(), {
      status: 'matched',
      keyStatus: 'active',
      expiresAt: '2027-08-15T00:00:00.000Z',
    });
    assert.equal(requestedUrls.length, 2);

    globalThis.fetch = async () =>
      new Response(JSON.stringify({ error: { detail: 'server error' } }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    assert.deepEqual(await getCurrentPaddleApiKeyStatus(), { status: 'unavailable' });

    globalThis.fetch = async () => {
      throw new Error('network down');
    };
    assert.deepEqual(await getCurrentPaddleApiKeyStatus(), { status: 'unavailable' });
  } finally {
    globalThis.fetch = originalFetch;
    console.error = originalConsoleError;
    if (originalApiKey === undefined) delete process.env.PADDLE_API_KEY;
    else process.env.PADDLE_API_KEY = originalApiKey;
    if (originalEnv === undefined) delete process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT;
    else process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT = originalEnv;
  }
});

test('getPricingDisplayPrices handles partial failure with fallback monthly and real yearly price', async () => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.PADDLE_API_KEY;
  const originalEnv = process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT;
  const originalConsoleError = console.error;

  process.env.PADDLE_API_KEY = 'test-key';
  process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT = 'production';
  console.error = () => {};

  globalThis.fetch = async (url) => {
    if (String(url).includes('pri_monthly')) {
      return new Response(JSON.stringify({ error: { detail: 'not found' } }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(
      JSON.stringify({
        data: {
          id: 'pri_yearly',
          status: 'active',
          unit_price: { amount: '4800', currency_code: 'USD' },
          billing_cycle: { interval: 'year', frequency: 1 },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  try {
    const result = await getPricingDisplayPrices({
      monthlyPriceId: 'pri_monthly',
      yearlyPriceId: 'pri_yearly',
    });

    assert.deepEqual(result.monthlyPrice, fallbackMonthlyDisplayPrice);
    assert.deepEqual(result.yearlyPrice, {
      amount: '$48',
      minorAmount: '4800',
      currencyCode: 'USD',
    });
    assert.deepEqual(result.check, {
      monthlyOk: false,
      yearlyOk: true,
      monthlyCycleValid: false,
      yearlyCycleValid: true,
    });
  } finally {
    globalThis.fetch = originalFetch;
    console.error = originalConsoleError;
    if (originalApiKey === undefined) delete process.env.PADDLE_API_KEY;
    else process.env.PADDLE_API_KEY = originalApiKey;
    if (originalEnv === undefined) delete process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT;
    else process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT = originalEnv;
  }
});

test('getPricingDisplayPrices flags billing cycle mismatch even when Paddle API returns 200 active', async () => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.PADDLE_API_KEY;
  const originalEnv = process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT;

  process.env.PADDLE_API_KEY = 'test-key';
  process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT = 'sandbox';

  globalThis.fetch = async (url) => {
    const isMonthly = String(url).includes('pri_monthly');
    return new Response(
      JSON.stringify({
        data: {
          id: isMonthly ? 'pri_monthly' : 'pri_yearly',
          status: 'active',
          unit_price: { amount: isMonthly ? '500' : '5000', currency_code: 'USD' },
          billing_cycle: { interval: 'year', frequency: 1 },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  try {
    const result = await getPricingDisplayPrices({
      monthlyPriceId: 'pri_monthly',
      yearlyPriceId: 'pri_yearly',
    });

    assert.deepEqual(result.check, {
      monthlyOk: true,
      yearlyOk: true,
      monthlyCycleValid: false,
      yearlyCycleValid: true,
    });
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.PADDLE_API_KEY;
    else process.env.PADDLE_API_KEY = originalApiKey;
    if (originalEnv === undefined) delete process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT;
    else process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT = originalEnv;
  }
});
