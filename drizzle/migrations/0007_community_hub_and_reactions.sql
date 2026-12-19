-- 0007: Interactive Community Hub, Discussion Reactions & Safe Author Profiles
-- Idempotent migration layered on top of 0006_tantal_platform.sql

-- ============================================================================
-- 1. OPEN DISCUSSIONS & REPLIES TO ALL AUTHENTICATED USERS
-- ============================================================================

DROP POLICY IF EXISTS "Members read discussions" ON public.discussions;
DROP POLICY IF EXISTS "Authenticated users read discussions" ON public.discussions;
CREATE POLICY "Authenticated users read discussions"
  ON public.discussions FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Members create discussions" ON public.discussions;
DROP POLICY IF EXISTS "Authenticated users create discussions" ON public.discussions;
CREATE POLICY "Authenticated users create discussions"
  ON public.discussions FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid());

DROP POLICY IF EXISTS "Members read discussion comments" ON public.discussion_comments;
DROP POLICY IF EXISTS "Authenticated users read discussion comments" ON public.discussion_comments;
CREATE POLICY "Authenticated users read discussion comments"
  ON public.discussion_comments FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Members comment on discussions" ON public.discussion_comments;
DROP POLICY IF EXISTS "Authenticated users comment on discussions" ON public.discussion_comments;
CREATE POLICY "Authenticated users comment on discussions"
  ON public.discussion_comments FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid());

-- ============================================================================
-- 2. SAFE PUBLIC AUTHOR PROFILES RPC (NO PRIVATE EMAILS/FIELDS)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_author_profiles(author_ids uuid[])
RETURNS TABLE (
  id uuid,
  display_name text,
  avatar_url text,
  top_role text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id,
    CASE
      WHEN p.show_name AND NULLIF(btrim(p.display_name), '') IS NOT NULL THEN p.display_name
      ELSE 'Club Member'
    END AS display_name,
    CASE
      WHEN p.show_photo THEN p.avatar_url
      ELSE NULL
    END AS avatar_url,
    COALESCE((
      SELECT r.role::text
      FROM public.user_roles r
      WHERE r.user_id = p.id
      ORDER BY CASE r.role
        WHEN 'admin' THEN 1
        WHEN 'core' THEN 2
        WHEN 'domain_lead' THEN 3
        WHEN 'team_lead' THEN 4
        WHEN 'mentor' THEN 5
        WHEN 'member' THEN 6
        WHEN 'alumni' THEN 7
        WHEN 'applicant' THEN 8
        ELSE 9
      END
      LIMIT 1
    ), 'guest') AS top_role
  FROM public.profiles p
  WHERE p.id = ANY(COALESCE(author_ids, ARRAY[]::uuid[]));
$$;

REVOKE EXECUTE ON FUNCTION public.get_author_profiles(uuid[]) FROM public;
GRANT EXECUTE ON FUNCTION public.get_author_profiles(uuid[]) TO anon, authenticated, service_role;

-- ============================================================================
-- 3. DISCUSSION LIKES / UPVOTES TABLE + RLS + REALTIME
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.discussion_likes (
  discussion_id uuid NOT NULL REFERENCES public.discussions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (discussion_id, user_id)
);

CREATE INDEX IF NOT EXISTS discussion_likes_user_idx ON public.discussion_likes(user_id);

GRANT SELECT ON public.discussion_likes TO anon;
GRANT SELECT, INSERT, DELETE ON public.discussion_likes TO authenticated;
GRANT ALL ON public.discussion_likes TO service_role;

ALTER TABLE public.discussion_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone reads discussion likes" ON public.discussion_likes;
CREATE POLICY "Anyone reads discussion likes"
  ON public.discussion_likes FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated users like discussions" ON public.discussion_likes;
CREATE POLICY "Authenticated users like discussions"
  ON public.discussion_likes FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Authenticated users unlike own likes" ON public.discussion_likes;
CREATE POLICY "Authenticated users unlike own likes"
  ON public.discussion_likes FOR DELETE TO authenticated
  USING (user_id = auth.uid());

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.discussion_likes;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END $$;
