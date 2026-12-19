-- 0008: Atomic Workflow Integrity RPCs Migration
-- Prerequisite: 0007_security_hardening_rls.sql

-- ============================================================================
-- 1. ATOMIC PROBLEM SOLUTION SUBMISSION
-- ============================================================================

CREATE OR REPLACE FUNCTION public.submit_problem_solution(
  _problem_id uuid,
  _content text,
  _repo_url text DEFAULT NULL,
  _deliverable_url text DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  prob public.problems;
  active_claim public.problem_claims;
  new_submission_id uuid;
  clean_content text := btrim(COALESCE(_content, ''));
BEGIN
  IF uid IS NULL OR NOT public.is_member(uid) THEN
    RAISE EXCEPTION 'Only active club members can submit solutions';
  END IF;

  IF char_length(clean_content) < 20 OR char_length(clean_content) > 10000 THEN
    RAISE EXCEPTION 'Solution explanation must be between 20 and 10000 characters';
  END IF;

  SELECT * INTO prob FROM public.problems WHERE id = _problem_id FOR UPDATE;
  IF prob.id IS NULL THEN
    RAISE EXCEPTION 'Problem not found';
  END IF;
  IF prob.status IN ('Solved','Archived') THEN
    RAISE EXCEPTION 'Submissions are closed for this challenge (status: %)', prob.status;
  END IF;

  SELECT * INTO active_claim
  FROM public.problem_claims
  WHERE problem_id = _problem_id AND user_id = uid AND status IN ('active','submitted')
  LIMIT 1
  FOR UPDATE;

  IF prob.is_exclusive AND active_claim.id IS NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.problem_claims pc
      WHERE pc.problem_id = _problem_id AND pc.status IN ('active','submitted')
    ) THEN
      RAISE EXCEPTION 'This exclusive problem is currently claimed by another solver';
    END IF;

    INSERT INTO public.problem_claims (problem_id, user_id, is_exclusive, status)
    VALUES (_problem_id, uid, true, 'submitted')
    RETURNING * INTO active_claim;
  END IF;

  INSERT INTO public.submissions (
    problem_id, user_id, team_id, claim_id, content, repo_url, deliverable_url, status
  )
  VALUES (
    _problem_id,
    uid,
    active_claim.team_id,
    active_claim.id,
    clean_content,
    NULLIF(btrim(COALESCE(_repo_url, '')), ''),
    NULLIF(btrim(COALESCE(_deliverable_url, '')), ''),
    'pending'
  )
  RETURNING id INTO new_submission_id;

  IF active_claim.id IS NOT NULL THEN
    UPDATE public.problem_claims
    SET status = 'submitted', updated_at = now()
    WHERE id = active_claim.id;
  END IF;

  UPDATE public.problems
  SET status = 'Submitted', updated_at = now()
  WHERE id = _problem_id AND status IN ('Open','Claimed','In Progress');

  INSERT INTO public.audit_log (actor_id, action, entity, entity_id, details)
  VALUES (
    uid,
    'problem_solution_submitted',
    'submissions',
    new_submission_id,
    jsonb_build_object('problem_id', _problem_id, 'claim_id', active_claim.id)
  );

  RETURN new_submission_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.submit_problem_solution(uuid, text, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.submit_problem_solution(uuid, text, text, text) TO authenticated;

-- ============================================================================
-- 2. ATOMIC PROJECT JOIN REQUEST DECISION
-- ============================================================================

CREATE OR REPLACE FUNCTION public.decide_project_join_request(
  _request_id uuid,
  _approve boolean
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  actor uuid := auth.uid();
  req_row public.project_join_requests;
  proj_title text;
  next_status text := CASE WHEN _approve THEN 'approved' ELSE 'declined' END;
BEGIN
  IF actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO req_row FROM public.project_join_requests WHERE id = _request_id FOR UPDATE;
  IF req_row.id IS NULL THEN
    RAISE EXCEPTION 'Join request not found';
  END IF;

  IF NOT (public.is_project_owner(req_row.project_id, actor) OR public.is_domain_lead(actor)) THEN
    RAISE EXCEPTION 'Unauthorized: only project leads or domain leads can decide join requests';
  END IF;

  IF req_row.status <> 'pending' THEN
    RAISE EXCEPTION 'Join request has already been %', req_row.status;
  END IF;

  SELECT title INTO proj_title FROM public.projects WHERE id = req_row.project_id;

  UPDATE public.project_join_requests
  SET status = next_status, reviewed_by = actor, updated_at = now()
  WHERE id = _request_id;

  IF _approve THEN
    INSERT INTO public.project_contributors (project_id, user_id, role)
    VALUES (req_row.project_id, req_row.user_id, req_row.desired_role)
    ON CONFLICT (project_id, user_id) DO NOTHING;

    INSERT INTO public.notifications (user_id, title, body, link)
    VALUES (
      req_row.user_id,
      'Project join request approved!',
      format('You are now a contributor on %s.', COALESCE(proj_title, 'a Tantal project')),
      '/projects'
    );
  ELSE
    INSERT INTO public.notifications (user_id, title, body, link)
    VALUES (
      req_row.user_id,
      'Project join request update',
      format('Your request to join %s was declined for this cycle.', COALESCE(proj_title, 'a Tantal project')),
      '/projects'
    );
  END IF;

  INSERT INTO public.audit_log (actor_id, action, entity, entity_id, details)
  VALUES (
    actor,
    'project_join_' || next_status,
    'project_join_requests',
    _request_id,
    jsonb_build_object('project_id', req_row.project_id, 'user_id', req_row.user_id)
  );
END $$;
REVOKE EXECUTE ON FUNCTION public.decide_project_join_request(uuid, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.decide_project_join_request(uuid, boolean) TO authenticated;

-- ============================================================================
-- 3. CONCURRENCY-SAFE TEAM JOIN RPC
-- ============================================================================

CREATE OR REPLACE FUNCTION public.join_team(
  _team_id uuid,
  _slot_role text DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  team_row public.teams;
  member_count integer;
BEGIN
  IF uid IS NULL OR NOT public.is_member(uid) THEN
    RAISE EXCEPTION 'Only active club members can join squads';
  END IF;

  SELECT * INTO team_row FROM public.teams WHERE id = _team_id FOR UPDATE;
  IF team_row.id IS NULL THEN
    RAISE EXCEPTION 'Squad not found';
  END IF;

  IF NOT team_row.is_recruiting THEN
    RAISE EXCEPTION 'This squad is currently closed for new members';
  END IF;

  IF EXISTS (SELECT 1 FROM public.team_members tm WHERE tm.team_id = _team_id AND tm.user_id = uid) THEN
    RETURN;
  END IF;

  SELECT COUNT(*)::integer INTO member_count FROM public.team_members WHERE team_id = _team_id;
  IF member_count >= team_row.max_size THEN
    RAISE EXCEPTION 'This squad is already at full capacity (% members)', team_row.max_size;
  END IF;

  INSERT INTO public.team_members (team_id, user_id, slot_role)
  VALUES (_team_id, uid, NULLIF(btrim(COALESCE(_slot_role, '')), ''))
  ON CONFLICT (team_id, user_id) DO NOTHING;

  INSERT INTO public.notifications (user_id, title, body, link)
  VALUES (
    team_row.lead_id,
    format('New member joined %s', team_row.name),
    'View your squad roster on the Events & Squads page.',
    '/events'
  );
END $$;
REVOKE EXECUTE ON FUNCTION public.join_team(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.join_team(uuid, text) TO authenticated;

-- Prevent direct inserts from bypassing join_team capacity / recruiting locks
DROP POLICY IF EXISTS "Members join teams" ON public.team_members;
CREATE POLICY "Leads and staff add team members directly"
  ON public.team_members FOR INSERT TO authenticated
  WITH CHECK (
    public.is_team_lead(team_id, auth.uid())
    OR public.is_staff(auth.uid())
  );
