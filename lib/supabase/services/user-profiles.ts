import { createAdminClient } from '@/lib/supabase/admin';

export type SupabaseUserProfile = {
  id: string;
  email: string | null;
  nickname?: string | null;
  created_at: string | null;
  updated_at: string;
};

function isMissingNicknameColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === '42703') return true;
  return typeof error.message === 'string' && error.message.toLowerCase().includes('nickname');
}

export async function upsertUserProfile(input: {
  id: string;
  email?: string | null;
  createdAt?: string | null;
}): Promise<void> {
  const supabase = createAdminClient();
  
  const { error } = await supabase
    .from('user_profiles')
    .upsert({
      id: input.id,
      email: input.email ?? undefined,
      created_at: input.createdAt ?? undefined,
      updated_at: new Date().toISOString()
    }, { onConflict: 'id' });

  if (error) {
    throw new Error(`사용자 프로필 업서트 실패: ${error.message}`);
  }
}

export async function getUserProfileById(userId: string): Promise<SupabaseUserProfile | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('user_profiles')
    .select('id, email, nickname, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    if (isMissingNicknameColumnError(error)) {
      const fallback = await supabase
        .from('user_profiles')
        .select('id, email, created_at, updated_at')
        .eq('id', userId)
        .maybeSingle();
      if (fallback.error) {
        console.error('getUserProfileById fallback error:', fallback.error);
        return null;
      }
      return fallback.data ? { ...fallback.data, nickname: null } : null;
    }
    console.error('getUserProfileById error:', error);
    return null;
  }
  return data;
}

export async function updateUserNickname(
  userId: string,
  nickname: string | null,
  email?: string | null,
): Promise<{ ok: true; nickname: string | null } | { ok: false; errorCode: 'schema_missing' | 'save_failed' }> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from('user_profiles')
    .upsert(
      {
        id: userId,
        ...(email ? { email } : {}),
        nickname,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' },
    );

  if (error) {
    if (isMissingNicknameColumnError(error)) {
      return { ok: false, errorCode: 'schema_missing' };
    }
    console.error('updateUserNickname error:', error);
    return { ok: false, errorCode: 'save_failed' };
  }

  return { ok: true, nickname };
}
