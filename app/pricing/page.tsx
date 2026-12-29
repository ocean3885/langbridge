import { headers } from 'next/headers';
import { getDisplayLanguage, getAppUserFromServer } from '@/lib/auth/app-user';
import { isSuperAdmin } from '@/lib/auth/super-admin';
import { getCurrentPaddleApiKeyStatus } from '@/lib/paddle/api-keys';
import { evaluateAdminBillingHealth } from '@/lib/paddle/billing-health';
import {
  getCountryCodeFromHeaders,
  getPaddlePriceIdsForCountry,
  getPricingDisplayPrices,
} from '@/lib/paddle/prices';
import { getUserSubscriptionSummary } from '@/lib/supabase/services/subscriptions';
import { PricingClient } from './_components/PricingClient';

interface PricingPageProps {
  searchParams: Promise<{ billing?: string }>;
}

export default async function PricingPage({ searchParams }: PricingPageProps) {
  const { billing } = await searchParams;
  const requestHeaders = await headers();
  const language = await getDisplayLanguage();
  const user = await getAppUserFromServer();
  const { monthlyPriceId, yearlyPriceId } = getPaddlePriceIdsForCountry(
    getCountryCodeFromHeaders(requestHeaders)
  );
  const paddleEnvironment =
    process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT === 'sandbox' ? 'sandbox' : 'production';
  const isAdmin = user ? await isSuperAdmin({ userId: user.id, email: user.email }) : false;

  const [subscription, pricing, apiKeyCheck] = await Promise.all([
    user ? getUserSubscriptionSummary(user.id) : null,
    getPricingDisplayPrices({ monthlyPriceId, yearlyPriceId }),
    isAdmin && process.env.PADDLE_API_KEY
      ? getCurrentPaddleApiKeyStatus()
      : Promise.resolve(null),
  ]);

  const adminBillingHealth = isAdmin
    ? evaluateAdminBillingHealth({
        environment: paddleEnvironment,
        hasClientToken: Boolean(process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN),
        hasApiKey: Boolean(process.env.PADDLE_API_KEY),
        hasWebhookSecret: Boolean(process.env.PADDLE_WEBHOOK_SECRET),
        hasMonthlyPriceId: Boolean(monthlyPriceId),
        hasYearlyPriceId: Boolean(yearlyPriceId),
        priceCheck: pricing.check,
        apiKeyCheck,
      })
    : null;

  return (
    <PricingClient
      language={language}
      user={user}
      isActiveSubscription={Boolean(subscription?.isActive)}
      subscriptionStatus={subscription?.status || null}
      paddleEnvironment={paddleEnvironment}
      paddleClientToken={process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN || ''}
      monthlyPriceId={monthlyPriceId}
      yearlyPriceId={yearlyPriceId}
      monthlyPrice={pricing.monthlyPrice}
      yearlyPrice={pricing.yearlyPrice}
      initialBillingPeriod={billing === 'monthly' ? 'monthly' : 'annual'}
      adminBillingHealth={adminBillingHealth}
    />
  );
}
