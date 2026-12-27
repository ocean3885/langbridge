-- Add optional display nickname column for leaderboards and user profiles.
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS nickname TEXT;

COMMENT ON COLUMN public.user_profiles.nickname IS 'Optional user-chosen display name shown on rankings and profile surfaces.';
