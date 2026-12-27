export const NICKNAME_MIN_LENGTH = 2;
export const NICKNAME_MAX_LENGTH = 20;

export type NicknameValidationError = 'too_short' | 'too_long' | 'invalid_chars';

const INVALID_NICKNAME_CHARS = /[\u0000-\u001F\u007F<>]/;

export function normalizeNicknameInput(raw: string): {
  value: string | null;
  error: NicknameValidationError | null;
} {
  const normalized = raw.trim().replace(/\s+/g, ' ');

  if (!normalized) {
    return { value: null, error: null };
  }

  if (normalized.length < NICKNAME_MIN_LENGTH) {
    return { value: null, error: 'too_short' };
  }

  if (normalized.length > NICKNAME_MAX_LENGTH) {
    return { value: null, error: 'too_long' };
  }

  if (INVALID_NICKNAME_CHARS.test(normalized)) {
    return { value: null, error: 'invalid_chars' };
  }

  return { value: normalized, error: null };
}
