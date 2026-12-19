-- 0007: Security Hardening & RLS Defense-in-Depth Migration
-- Prerequisite: 0006_tantal_platform.sql

-- ============================================================================
-- 1. PROTECT EVENT CHECK-IN CODES & GATE UNPUBLISHED EVENTS
-- ============================================================================

REVOKE SELECT ON public.events FROM anon, authenticated;
GRANT SELECT (
  id, title, description, kind, domain_id, organizer, starts_at, ends_at,
  registration_deadline, location, capacity, eligibility, registration_url,
  resources_url, result, is_win, is_published, created_by, created_at, updated_at
) ON public.events TO anon, authenticated;

DROP POLICY IF EXISTS "Anyone reads events" ON public.events;
CREATE POLICY "Anyone reads published events or staff drafts"
  ON public.events FOR SELECT TO anon, authenticated
  USING (is_published = true OR (auth.uid() IS NOT NULL AND public.is_staff(auth.uid())));

CREATE OR REPLACE FUNCTION public.get_event_checkin_code(_event_id uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  code text;
BEGIN
  IF uid IS NULL OR NOT public.is_staff(uid) THEN
    RAISE EXCEPTION 'Unauthorized: only core team or admins can read check-in codes';
  END IF;
  SELECT e.checkin_code INTO code FROM public.events e WHERE e.id = _event_id;
  RETURN code;
END $$;
REVOKE EXECUTE ON FUNCTION public.get_event_checkin_code(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_event_checkin_code(uuid) TO authenticated;

-- ============================================================================
-- 2. GATE PROBLEM ARCHIVES & FORCE ATOMIC EVENT REGISTRATION RPCS
-- ============================================================================

DROP POLICY IF EXISTS "Anyone reads problems" ON public.problems;
CREATE POLICY "Anyone reads active problems or leads read all"
  ON public.problems FOR SELECT TO anon, authenticated
  USING (status <> 'Archived' OR (auth.uid() IS NOT NULL AND public.is_domain_lead(auth.uid())));

-- Enforce waitlist/deadline locks by disallowing raw direct INSERT/DELETE on event_registrations
REVOKE INSERT, DELETE ON public.event_registrations FROM authenticated;

-- ============================================================================
-- 3. EXCLUDE INACTIVE MEMBERS IN is_member()
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_member(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = _user_id
      AND ur.role IN ('member','team_lead','domain_lead','mentor','core','admin','alumni')
      AND COALESCE(p.membership_status, 'active') <> 'inactive'
  )
$$;

-- ============================================================================
-- 4. EXPLICIT WITH CHECK GUARDS ON DISCUSSIONS, ENROLLMENTS & TEAM MEMBERS
-- ============================================================================

DROP POLICY IF EXISTS "Author or staff update discussion" ON public.discussions;
CREATE POLICY "Author or staff update discussion"
  ON public.discussions FOR UPDATE TO authenticated
  USING (author_id = auth.uid() OR public.is_staff(auth.uid()))
  WITH CHECK ((author_id = auth.uid() AND public.is_member(auth.uid())) OR public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "Update own or staff enrollment" ON public.learning_enrollments;
CREATE POLICY "Update own or staff enrollment"
  ON public.learning_enrollments FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_mentor_or_staff(auth.uid()))
  WITH CHECK (user_id = auth.uid() OR public.is_mentor_or_staff(auth.uid()));

DROP POLICY IF EXISTS "Lead or staff update team members" ON public.team_members;
CREATE POLICY "Lead or staff update team members"
  ON public.team_members FOR UPDATE TO authenticated
  USING (public.is_team_lead(team_id, auth.uid()) OR public.is_staff(auth.uid()))
  WITH CHECK (public.is_team_lead(team_id, auth.uid()) OR public.is_staff(auth.uid()));
