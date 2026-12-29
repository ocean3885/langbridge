import { getPaddleApiConfig } from './prices';

export type PaddleApiKeyRecord = {
  id?: string;
  status?: string;
  key?: string;
  expires_at?: string | null;
};

export type PaddleApiKeyCheckResult =
  | { status: 'matched'; keyStatus: string; expiresAt: string | null }
  | { status: 'forbidden' }
  | { status: 'not_found' }
  | { status: 'unavailable' };

type PaddleApiKeysResponse = {
  data?: PaddleApiKeyRecord[];
  meta?: {
    pagination?: {
      has_more?: boolean;
      next?: string | null;
    };
  };
};

const MAX_API_KEY_PAGES = 5;

export function matchPaddleApiKey(
  rawApiKey: string,
  records: PaddleApiKeyRecord[]
): PaddleApiKeyRecord | null {
  const trimmedKey = rawApiKey.trim();
  if (!trimmedKey) {
    return null;
  }

  const prefixMatches = records
    .map((record) => {
      const prefix = (record.key ?? '').replace(/[*•]+$/g, '');
      return { record, prefix };
    })
    .filter(({ prefix }) => prefix.length >= 8 && trimmedKey.startsWith(prefix));

  if (prefixMatches.length > 0) {
    prefixMatches.sort((a, b) => {
      const aActive = a.record.status === 'active' ? 1 : 0;
      const bActive = b.record.status === 'active' ? 1 : 0;
      if (aActive !== bActive) return bActive - aActive;
      return b.prefix.length - a.prefix.length;
    });
    return prefixMatches[0].record;
  }

  const idMatches = records.filter(
    (record) => Boolean(record.id) && trimmedKey.includes(record.id as string)
  );

  if (idMatches.length > 0) {
    idMatches.sort((a, b) => {
      const aActive = a.status === 'active' ? 1 : 0;
      const bActive = b.status === 'active' ? 1 : 0;
      return bActive - aActive;
    });
    return idMatches[0];
  }

  return null;
}

export async function getCurrentPaddleApiKeyStatus(): Promise<PaddleApiKeyCheckResult> {
  const rawApiKey = process.env.PADDLE_API_KEY?.trim() || '';
  if (!rawApiKey) {
    return { status: 'unavailable' };
  }

  try {
    const config = getPaddleApiConfig();
    let nextUrl: string | null = `${config.apiBaseUrl}/api-keys?per_page=200`;

    for (let page = 0; page < MAX_API_KEY_PAGES && nextUrl; page += 1) {
      if (!nextUrl.startsWith(config.apiBaseUrl)) {
        break;
      }

      const response = await fetch(nextUrl, {
        headers: config.headers,
        cache: 'no-store',
      });

      if (response.status === 403) {
        return { status: 'forbidden' };
      }

      if (!response.ok) {
        return { status: 'unavailable' };
      }

      const payload = (await response.json().catch(() => null)) as PaddleApiKeysResponse | null;
      const records = Array.isArray(payload?.data) ? payload.data : [];
      const matched = matchPaddleApiKey(rawApiKey, records);

      if (matched) {
        return {
          status: 'matched',
          keyStatus: matched.status || 'active',
          expiresAt: matched.expires_at ?? null,
        };
      }

      const pagination = payload?.meta?.pagination;
      nextUrl = pagination?.has_more && pagination.next ? pagination.next : null;
    }

    return { status: 'not_found' };
  } catch (error) {
    console.error('Could not inspect Paddle API key status:', error);
    return { status: 'unavailable' };
  }
}
