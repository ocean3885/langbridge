import type { PaddleApiKeyCheckResult } from './api-keys';
import type { PaddlePriceCheckResult } from './prices';

export const API_KEY_EXPIRY_WARNING_DAYS = 14;

export type AdminBillingHealthState = 'ready' | 'sandbox' | 'warning' | 'error';

export type AdminBillingIssueCode =
  | 'missing_client_token'
  | 'missing_api_key'
  | 'missing_webhook_secret'
  | 'missing_monthly_price_id'
  | 'missing_yearly_price_id'
  | 'monthly_price_api_failed'
  | 'yearly_price_api_failed'
  | 'monthly_cycle_mismatch'
  | 'yearly_cycle_mismatch'
  | 'api_key_expired'
  | 'api_key_revoked';

export type AdminApiKeyExpiry =
  | { state: 'never'; expiresAt: null; daysRemaining: null }
  | { state: 'ok'; expiresAt: string; daysRemaining: number }
  | { state: 'expiring_soon'; expiresAt: string; daysRemaining: number }
  | { state: 'expired'; expiresAt: string | null; daysRemaining: 0 }
  | { state: 'no_permission'; expiresAt: null; daysRemaining: null };

export type AdminBillingHealth = {
  state: AdminBillingHealthState;
  environment: 'sandbox' | 'production';
  issues: AdminBillingIssueCode[];
  apiKeyExpiry: AdminApiKeyExpiry | null;
};

export type AdminBillingHealthInput = {
  environment: 'sandbox' | 'production';
  hasClientToken: boolean;
  hasApiKey: boolean;
  hasWebhookSecret: boolean;
  hasMonthlyPriceId: boolean;
  hasYearlyPriceId: boolean;
  priceCheck: PaddlePriceCheckResult;
  apiKeyCheck?: PaddleApiKeyCheckResult | null;
  now?: Date;
};

const MS_PER_DAY = 86_400_000;

export function evaluateAdminBillingHealth(
  input: AdminBillingHealthInput
): AdminBillingHealth {
  const issues: AdminBillingIssueCode[] = [];

  if (!input.hasClientToken) {
    issues.push('missing_client_token');
  }
  if (!input.hasApiKey) {
    issues.push('missing_api_key');
  }
  if (!input.hasWebhookSecret) {
    issues.push('missing_webhook_secret');
  }
  if (!input.hasMonthlyPriceId) {
    issues.push('missing_monthly_price_id');
  }
  if (!input.hasYearlyPriceId) {
    issues.push('missing_yearly_price_id');
  }

  if (input.hasApiKey && input.hasMonthlyPriceId) {
    if (!input.priceCheck.monthlyOk) {
      issues.push('monthly_price_api_failed');
    } else if (!input.priceCheck.monthlyCycleValid) {
      issues.push('monthly_cycle_mismatch');
    }
  }

  if (input.hasApiKey && input.hasYearlyPriceId) {
    if (!input.priceCheck.yearlyOk) {
      issues.push('yearly_price_api_failed');
    } else if (!input.priceCheck.yearlyCycleValid) {
      issues.push('yearly_cycle_mismatch');
    }
  }

  let apiKeyExpiry: AdminApiKeyExpiry | null = null;

  if (input.hasApiKey && input.apiKeyCheck) {
    if (input.apiKeyCheck.status === 'forbidden') {
      apiKeyExpiry = { state: 'no_permission', expiresAt: null, daysRemaining: null };
    } else if (input.apiKeyCheck.status === 'matched') {
      const { keyStatus, expiresAt } = input.apiKeyCheck;

      if (keyStatus === 'revoked') {
        issues.push('api_key_revoked');
      } else if (keyStatus === 'expired') {
        issues.push('api_key_expired');
        apiKeyExpiry = { state: 'expired', expiresAt, daysRemaining: 0 };
      } else if (expiresAt) {
        const expiryMs = Date.parse(expiresAt);
        const nowMs = (input.now ?? new Date()).getTime();

        if (Number.isFinite(expiryMs)) {
          if (expiryMs <= nowMs) {
            issues.push('api_key_expired');
            apiKeyExpiry = { state: 'expired', expiresAt, daysRemaining: 0 };
          } else {
            const daysRemaining = Math.max(1, Math.ceil((expiryMs - nowMs) / MS_PER_DAY));
            apiKeyExpiry = {
              state: daysRemaining <= API_KEY_EXPIRY_WARNING_DAYS ? 'expiring_soon' : 'ok',
              expiresAt,
              daysRemaining,
            };
          }
        }
      } else {
        apiKeyExpiry = { state: 'never', expiresAt: null, daysRemaining: null };
      }
    }
  }

  const state: AdminBillingHealthState =
    issues.length > 0
      ? 'error'
      : input.environment === 'sandbox'
        ? 'sandbox'
        : apiKeyExpiry?.state === 'expiring_soon'
          ? 'warning'
          : 'ready';

  return {
    state,
    environment: input.environment,
    issues,
    apiKeyExpiry,
  };
}
