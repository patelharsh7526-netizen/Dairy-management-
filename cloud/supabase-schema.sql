-- Run this SQL once in your Supabase Project -> SQL Editor
-- Enables secure per-user multi-device sync with Row Level Security (RLS)

CREATE TABLE IF NOT EXISTS public.dairy_snapshots (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  snapshot_key TEXT NOT NULL DEFAULT 'main',
  device_id TEXT NOT NULL,
  client_uuid TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, snapshot_key)
);

ALTER TABLE public.dairy_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own dairy snapshots" ON public.dairy_snapshots;
CREATE POLICY "Users manage own dairy snapshots"
  ON public.dairy_snapshots
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
