-- Tantal Club Full-Stack Platform Schema Migration (0006)
-- Prerequisite: 0005_extend_app_roles.sql must be applied first.
-- Safe & idempotent additive migration preserving existing 0000-0004 records.

-- ============================================================================
-- 1. ROLE HELPERS & UTILITY FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'admin')
$$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('admin','core'))
$$;

CREATE OR REPLACE FUNCTION public.is_domain_lead(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role IN ('admin','core','domain_lead')
  )
$$;

CREATE OR REPLACE FUNCTION public.is_mentor_or_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role IN ('admin','core','domain_lead','mentor')
  )
$$;

CREATE OR REPLACE FUNCTION public.is_member(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role IN ('member','team_lead','domain_lead','mentor','core','admin','alumni')
  )
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.is_domain_lead(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.is_mentor_or_staff(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_domain_lead(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_mentor_or_staff(uuid) TO authenticated, service_role;

CREATE SEQUENCE IF NOT EXISTS public.member_code_seq START 1001;

-- ============================================================================
-- 2. DOMAINS & PROFILE / MEMBERSHIP EXTENSIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{2,60}$'),
  name text NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 1 AND 80),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
  lead_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  color text NOT NULL DEFAULT '#a3e635',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.domains TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.domains TO authenticated;
GRANT ALL ON public.domains TO service_role;
ALTER TABLE public.domains ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone reads domains" ON public.domains;
CREATE POLICY "Anyone reads domains" ON public.domains FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Staff manage domains" ON public.domains;
CREATE POLICY "Staff manage domains" ON public.domains FOR ALL TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

INSERT INTO public.domains (slug, name, description, color) VALUES
  ('web-dev', 'Web Development', 'Full-stack web applications, APIs, distributed systems, and developer tooling.', '#a3e635'),
  ('ai-ml', 'AI & Machine Learning', 'Applied ML, LLMs, computer vision, and edge inference systems.', '#22d3ee'),
  ('competitive-programming', 'Competitive Programming', 'Algorithms, data structures, ICPC training, and contest engineering.', '#facc15'),
  ('hardware-iot', 'Hardware & IoT', 'Embedded systems, robotics, PCB design, and telemetry networks.', '#fb923c'),
  ('cybersecurity', 'Cybersecurity', 'CTF training, vulnerability research, cryptography, and secure infra.', '#f87171'),
  ('design', 'Product & Design', 'UI/UX architecture, design systems, prototyping, and visual storytelling.', '#e879f9'),
  ('research', 'Research & Innovation', 'Technical papers, experimental systems, and R&D initiatives.', '#60a5fa'),
  ('entrepreneurship', 'Entrepreneurship', 'Product discovery, MVP validation, pitching, and venture building.', '#34d399')
ON CONFLICT (slug) DO NOTHING;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS member_code text UNIQUE,
  ADD COLUMN IF NOT EXISTS membership_status text NOT NULL DEFAULT 'applicant',
  ADD COLUMN IF NOT EXISTS joined_club_at timestamptz,
  ADD COLUMN IF NOT EXISTS department text CHECK (department IS NULL OR char_length(department) <= 80),
  ADD COLUMN IF NOT EXISTS primary_domain_id uuid REFERENCES public.domains(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS interests text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS career_interests text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS learning_objectives text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS certifications text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS competitions text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS headline text CHECK (headline IS NULL OR char_length(headline) <= 160),
  ADD COLUMN IF NOT EXISTS is_portfolio_public boolean NOT NULL DEFAULT false;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_membership_status_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_membership_status_check
  CHECK (membership_status IN ('applicant','accepted','active','inactive','alumni'));

REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (
  display_name, avatar_url, bio, year_branch, department, primary_domain_id,
  skills, interests, career_interests, learning_objectives, certifications, competitions,
  headline, github_url, portfolio_url, linkedin_url,
  show_name, show_photo, show_links, is_portfolio_public, updated_at
) ON public.profiles TO authenticated;

DROP POLICY IF EXISTS "Mentors and leads read club profiles" ON public.profiles;
CREATE POLICY "Mentors and leads read club profiles" ON public.profiles FOR SELECT TO authenticated
  USING (public.is_mentor_or_staff(auth.uid()));

ALTER TABLE public.user_roles
  ADD COLUMN IF NOT EXISTS domain_id uuid REFERENCES public.domains(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_by uuid;

DROP POLICY IF EXISTS "Staff read all roles" ON public.user_roles;
CREATE POLICY "Staff read all roles" ON public.user_roles FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()) OR public.is_domain_lead(auth.uid()));

CREATE TABLE IF NOT EXISTS public.membership_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  previous_status text,
  new_status text NOT NULL CHECK (new_status IN ('applicant','accepted','active','inactive','alumni')),
  changed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason text CHECK (reason IS NULL OR char_length(reason) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS membership_records_user_idx ON public.membership_records(user_id, created_at DESC);
GRANT SELECT, INSERT ON public.membership_records TO authenticated;
GRANT ALL ON public.membership_records TO service_role;
ALTER TABLE public.membership_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own membership records" ON public.membership_records;
CREATE POLICY "Users read own membership records" ON public.membership_records FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Staff insert membership records" ON public.membership_records;
CREATE POLICY "Staff insert membership records" ON public.membership_records FOR INSERT TO authenticated
  WITH CHECK (changed_by = auth.uid() AND public.is_staff(auth.uid()));

-- Extend member_directory with member_code & domain name while respecting privacy flags
ALTER TABLE public.member_directory
  ADD COLUMN IF NOT EXISTS member_code text,
  ADD COLUMN IF NOT EXISTS domain_name text;

CREATE OR REPLACE FUNCTION public.refresh_member_directory(_uid uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  p public.profiles;
  top_role text;
  dom_name text;
BEGIN
  SELECT * INTO p FROM public.profiles WHERE id = _uid;
  SELECT r.role::text INTO top_role FROM public.user_roles r
    WHERE r.user_id = _uid AND r.role IN ('admin','core','domain_lead','team_lead','mentor','member','alumni')
    ORDER BY CASE r.role
      WHEN 'admin' THEN 1
      WHEN 'core' THEN 2
      WHEN 'domain_lead' THEN 3
      WHEN 'team_lead' THEN 4
      WHEN 'mentor' THEN 5
      WHEN 'member' THEN 6
      ELSE 7
    END LIMIT 1;

  IF p.id IS NULL OR top_role IS NULL OR p.membership_status = 'inactive' THEN
    DELETE FROM public.member_directory WHERE user_id = _uid;
    RETURN;
  END IF;

  SELECT d.name INTO dom_name FROM public.domains d WHERE d.id = p.primary_domain_id;

  INSERT INTO public.member_directory AS d (
    user_id, display_name, avatar_url, github_url, portfolio_url, linkedin_url,
    skills, role_label, points, member_code, domain_name, joined_at
  )
  VALUES (
    p.id,
    CASE WHEN p.show_name THEN NULLIF(p.display_name,'') END,
    CASE WHEN p.show_photo THEN p.avatar_url END,
    CASE WHEN p.show_links THEN p.github_url END,
    CASE WHEN p.show_links THEN p.portfolio_url END,
    CASE WHEN p.show_links THEN p.linkedin_url END,
    p.skills,
    top_role,
    p.points,
    p.member_code,
    dom_name,
    COALESCE(p.joined_club_at, now())
  )
  ON CONFLICT (user_id) DO UPDATE SET
    display_name = EXCLUDED.display_name,
    avatar_url = EXCLUDED.avatar_url,
    github_url = EXCLUDED.github_url,
    portfolio_url = EXCLUDED.portfolio_url,
    linkedin_url = EXCLUDED.linkedin_url,
    skills = EXCLUDED.skills,
    role_label = EXCLUDED.role_label,
    points = EXCLUDED.points,
    member_code = EXCLUDED.member_code,
    domain_name = EXCLUDED.domain_name;
END $$;

-- ============================================================================
-- 3. EVIDENCE-BASED SKILLS TRACKING
-- ============================================================================

ALTER TABLE public.skills
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Technical',
  ADD COLUMN IF NOT EXISTS domain_id uuid REFERENCES public.domains(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';

INSERT INTO public.skills (name, category) VALUES
  ('TypeScript', 'Programming'), ('React', 'Web'), ('Node.js', 'Backend'), ('Python', 'Programming'),
  ('PyTorch', 'AI/ML'), ('PostgreSQL', 'Database'), ('Docker', 'DevOps'), ('Rust', 'Systems'),
  ('Go', 'Backend'), ('ESP32', 'Hardware'), ('C++', 'Systems'), ('Cybersecurity', 'Security'),
  ('UI/UX Design', 'Design'), ('System Design', 'Architecture')
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.member_skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  skill_id uuid NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  proficiency text NOT NULL DEFAULT 'beginner' CHECK (proficiency IN ('beginner','intermediate','advanced')),
  evidence_type text NOT NULL DEFAULT 'self_reported' CHECK (
    evidence_type IN ('self_reported','project','challenge','certification','competition','mentor_verified')
  ),
  evidence_url text CHECK (evidence_url IS NULL OR char_length(evidence_url) <= 400),
  evidence_notes text CHECK (evidence_notes IS NULL OR char_length(evidence_notes) <= 500),
  verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, skill_id)
);
CREATE INDEX IF NOT EXISTS member_skills_user_idx ON public.member_skills(user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.member_skills TO authenticated;
GRANT ALL ON public.member_skills TO service_role;
ALTER TABLE public.member_skills ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members read skills" ON public.member_skills;
CREATE POLICY "Members read skills" ON public.member_skills FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_mentor_or_staff(auth.uid()));
DROP POLICY IF EXISTS "Users insert own skills" ON public.member_skills;
CREATE POLICY "Users insert own skills" ON public.member_skills FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Users or mentors update skills" ON public.member_skills;
CREATE POLICY "Users or mentors update skills" ON public.member_skills FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_mentor_or_staff(auth.uid()))
  WITH CHECK (user_id = auth.uid() OR public.is_mentor_or_staff(auth.uid()));
DROP POLICY IF EXISTS "Users delete own skills" ON public.member_skills;
CREATE POLICY "Users delete own skills" ON public.member_skills FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.trg_member_skills_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_mentor_or_staff(auth.uid()) THEN
    IF NEW.evidence_type = 'mentor_verified' THEN
      RAISE EXCEPTION 'Only mentors or domain leads can mark a skill as mentor verified';
    END IF;
    NEW.verified_by := NULL;
    NEW.verified_at := NULL;
  ELSIF NEW.verified_by IS NOT NULL AND NEW.verified_at IS NULL THEN
    NEW.verified_at := now();
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS member_skills_guard ON public.member_skills;
CREATE TRIGGER member_skills_guard BEFORE INSERT OR UPDATE ON public.member_skills FOR EACH ROW EXECUTE FUNCTION public.trg_member_skills_guard();

-- ============================================================================
-- 4. RECRUITMENT, APPLICATIONS & RUBRIC REVIEWS
-- ============================================================================

ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS department text CHECK (department IS NULL OR char_length(department) <= 80),
  ADD COLUMN IF NOT EXISTS preferred_domain_id uuid REFERENCES public.domains(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS interests text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS learning_goals text CHECK (learning_goals IS NULL OR char_length(learning_goals) <= 2000),
  ADD COLUMN IF NOT EXISTS previous_work text CHECK (previous_work IS NULL OR char_length(previous_work) <= 2000),
  ADD COLUMN IF NOT EXISTS consent_given boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS challenge_prompt text CHECK (challenge_prompt IS NULL OR char_length(challenge_prompt) <= 1000),
  ADD COLUMN IF NOT EXISTS interview_at timestamptz,
  ADD COLUMN IF NOT EXISTS interview_link text CHECK (interview_link IS NULL OR char_length(interview_link) <= 300),
  ADD COLUMN IF NOT EXISTS reviewer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.applications'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE public.applications DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;
ALTER TABLE public.applications ADD CONSTRAINT applications_status_check CHECK (
  status IN ('draft','pending','submitted','under_review','shortlisted','interview_scheduled','accepted','waitlisted','rejected','withdrawn')
);

-- Allow drafts with shorter answers; enforce quality lengths on submitted applications
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.applications'::regclass AND contype = 'c'
      AND (pg_get_constraintdef(oid) LIKE '%why_join%' OR pg_get_constraintdef(oid) LIKE '%challenge_answer%')
  LOOP
    EXECUTE format('ALTER TABLE public.applications DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;
ALTER TABLE public.applications ADD CONSTRAINT applications_why_join_check CHECK (
  (status = 'draft' AND char_length(why_join) <= 2000) OR char_length(why_join) BETWEEN 20 AND 2000
);
ALTER TABLE public.applications ADD CONSTRAINT applications_challenge_answer_check CHECK (
  (status = 'draft' AND char_length(challenge_answer) <= 4000) OR char_length(challenge_answer) BETWEEN 20 AND 4000
);

CREATE UNIQUE INDEX IF NOT EXISTS applications_one_active_per_user_uidx
  ON public.applications(user_id)
  WHERE user_id IS NOT NULL AND status IN ('draft','pending','submitted','under_review','shortlisted','interview_scheduled','waitlisted');
CREATE UNIQUE INDEX IF NOT EXISTS applications_one_active_per_email_uidx
  ON public.applications(lower(email))
  WHERE status IN ('pending','submitted','under_review','shortlisted','interview_scheduled','waitlisted');

GRANT INSERT ON public.applications TO anon;
GRANT SELECT, INSERT, UPDATE ON public.applications TO authenticated;
DROP POLICY IF EXISTS "Users submit own application" ON public.applications;
DROP POLICY IF EXISTS "Anyone can submit an application" ON public.applications;
DROP POLICY IF EXISTS "Users read own applications" ON public.applications;
DROP POLICY IF EXISTS "Staff read applications" ON public.applications;
DROP POLICY IF EXISTS "Staff review applications" ON public.applications;
DROP POLICY IF EXISTS "Anon submit application" ON public.applications;
DROP POLICY IF EXISTS "Users update own draft or withdraw" ON public.applications;

CREATE POLICY "Anon submit application" ON public.applications FOR INSERT TO anon
  WITH CHECK (
    user_id IS NULL AND status = 'submitted' AND consent_given = true
    AND review_notes IS NULL AND score IS NULL AND reviewed_by IS NULL
    AND reviewer_id IS NULL AND interview_at IS NULL AND interview_link IS NULL
  );

CREATE POLICY "Users submit own application" ON public.applications FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND status IN ('draft','submitted') AND consent_given = true
    AND review_notes IS NULL AND score IS NULL AND reviewed_by IS NULL
    AND reviewer_id IS NULL AND interview_at IS NULL AND interview_link IS NULL
  );

CREATE POLICY "Users read own applications" ON public.applications FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Staff read applications" ON public.applications FOR SELECT TO authenticated
  USING (public.is_domain_lead(auth.uid()));

CREATE POLICY "Users update own draft or withdraw" ON public.applications FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND status IN ('draft','pending','submitted','under_review','shortlisted','interview_scheduled','waitlisted'))
  WITH CHECK (user_id = auth.uid() AND status IN ('draft','submitted','withdrawn'));

CREATE POLICY "Staff review applications" ON public.applications FOR UPDATE TO authenticated
  USING (public.is_domain_lead(auth.uid()))
  WITH CHECK (public.is_domain_lead(auth.uid()));

CREATE OR REPLACE FUNCTION public.trg_applications_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_domain_lead(auth.uid()) THEN
    -- Prevent applicants from tampering with staff fields
    NEW.score := OLD.score;
    NEW.review_notes := OLD.review_notes;
    NEW.reviewed_by := OLD.reviewed_by;
    NEW.reviewed_at := OLD.reviewed_at;
    NEW.reviewer_id := OLD.reviewer_id;
    NEW.interview_at := OLD.interview_at;
    NEW.interview_link := OLD.interview_link;
    IF OLD.status NOT IN ('draft','pending','submitted') AND NEW.status <> 'withdrawn' THEN
      RAISE EXCEPTION 'Application can no longer be edited once under review';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS applications_guard ON public.applications;
CREATE TRIGGER applications_guard BEFORE UPDATE ON public.applications FOR EACH ROW EXECUTE FUNCTION public.trg_applications_guard();

CREATE TABLE IF NOT EXISTS public.application_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  problem_solving integer NOT NULL DEFAULT 5 CHECK (problem_solving BETWEEN 1 AND 10),
  creativity integer NOT NULL DEFAULT 5 CHECK (creativity BETWEEN 1 AND 10),
  learning_potential integer NOT NULL DEFAULT 5 CHECK (learning_potential BETWEEN 1 AND 10),
  communication integer NOT NULL DEFAULT 5 CHECK (communication BETWEEN 1 AND 10),
  collaboration integer NOT NULL DEFAULT 5 CHECK (collaboration BETWEEN 1 AND 10),
  relevant_skills integer NOT NULL DEFAULT 5 CHECK (relevant_skills BETWEEN 1 AND 10),
  total_score integer GENERATED ALWAYS AS (
    ROUND(((problem_solving + creativity + learning_potential + communication + collaboration + relevant_skills)::numeric / 60.0) * 100)::integer
  ) STORED,
  recommendation text NOT NULL DEFAULT 'consider' CHECK (recommendation IN ('strong_yes','yes','consider','no')),
  private_notes text CHECK (private_notes IS NULL OR char_length(private_notes) <= 2000),
  public_feedback text CHECK (public_feedback IS NULL OR char_length(public_feedback) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (application_id, reviewer_id)
);
CREATE INDEX IF NOT EXISTS app_reviews_app_idx ON public.application_reviews(application_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.application_reviews TO authenticated;
GRANT ALL ON public.application_reviews TO service_role;
ALTER TABLE public.application_reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Staff manage application reviews" ON public.application_reviews;
CREATE POLICY "Staff manage application reviews" ON public.application_reviews FOR ALL TO authenticated
  USING (public.is_domain_lead(auth.uid()))
  WITH CHECK (public.is_domain_lead(auth.uid()) AND reviewer_id = auth.uid());

CREATE OR REPLACE FUNCTION public.claim_my_applications()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  uemail text := lower(COALESCE(auth.jwt() ->> 'email', ''));
  updated_count integer := 0;
BEGIN
  IF uid IS NULL OR uemail = '' THEN
    RETURN 0;
  END IF;
  UPDATE public.applications
  SET user_id = uid
  WHERE user_id IS NULL AND lower(email) = uemail;
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END $$;
REVOKE EXECUTE ON FUNCTION public.claim_my_applications() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.claim_my_applications() TO authenticated;

-- ============================================================================
-- 5. PROJECTS, MILESTONES, TASKS, JOIN REQUESTS & TEAMS
-- ============================================================================

ALTER TABLE public.teams
  ADD COLUMN IF NOT EXISTS domain_id uuid REFERENCES public.domains(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS max_size integer NOT NULL DEFAULT 5 CHECK (max_size BETWEEN 1 AND 50),
  ADD COLUMN IF NOT EXISTS is_recruiting boolean NOT NULL DEFAULT true;

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS domain_id uuid REFERENCES public.domains(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS lead_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS objectives text NOT NULL DEFAULT '' CHECK (char_length(objectives) <= 3000),
  ADD COLUMN IF NOT EXISTS is_recruiting boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS achievements text[] NOT NULL DEFAULT '{}';

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.projects'::regclass AND contype = 'c'
      AND (pg_get_constraintdef(oid) LIKE '%status%' OR pg_get_constraintdef(oid) LIKE '%category%')
  LOOP
    EXECUTE format('ALTER TABLE public.projects DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;
ALTER TABLE public.projects ADD CONSTRAINT projects_status_check CHECK (
  status IN ('Proposed','Planning','Active','Completed','Shipped','Seeking contributors','Archived')
);
ALTER TABLE public.projects ADD CONSTRAINT projects_category_check CHECK (
  category IN ('Web','AI/ML','Hardware','Security','Mobile','Design','Research','Other')
);

CREATE OR REPLACE FUNCTION public.is_project_owner(_project uuid, _uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.projects WHERE id = _project AND (owner_id = _uid OR lead_id = _uid)
  )
$$;

CREATE OR REPLACE FUNCTION public.is_project_member(_project uuid, _uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_project_owner(_project, _uid)
      OR EXISTS (SELECT 1 FROM public.project_contributors WHERE project_id = _project AND user_id = _uid)
$$;

CREATE TABLE IF NOT EXISTS public.project_join_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  desired_role text CHECK (desired_role IS NULL OR char_length(desired_role) <= 60),
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 5 AND 1000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined')),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS project_join_requests_pending_uidx
  ON public.project_join_requests(project_id, user_id) WHERE status = 'pending';
GRANT SELECT, INSERT, UPDATE ON public.project_join_requests TO authenticated;
GRANT ALL ON public.project_join_requests TO service_role;
ALTER TABLE public.project_join_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Read own or managed join requests" ON public.project_join_requests;
CREATE POLICY "Read own or managed join requests" ON public.project_join_requests FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_project_owner(project_id, auth.uid())
    OR public.is_domain_lead(auth.uid())
  );
DROP POLICY IF EXISTS "Members request to join project" ON public.project_join_requests;
CREATE POLICY "Members request to join project" ON public.project_join_requests FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_member(auth.uid()) AND status = 'pending');
DROP POLICY IF EXISTS "Owners or leads decide join requests" ON public.project_join_requests;
CREATE POLICY "Owners or leads decide join requests" ON public.project_join_requests FOR UPDATE TO authenticated
  USING (public.is_project_owner(project_id, auth.uid()) OR public.is_domain_lead(auth.uid()))
  WITH CHECK (public.is_project_owner(project_id, auth.uid()) OR public.is_domain_lead(auth.uid()));

CREATE TABLE IF NOT EXISTS public.milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 150),
  description text CHECK (description IS NULL OR char_length(description) <= 1000),
  due_date timestamptz,
  status text NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming','in_progress','completed')),
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS milestones_project_idx ON public.milestones(project_id, position);
GRANT SELECT ON public.milestones TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.milestones TO authenticated;
GRANT ALL ON public.milestones TO service_role;
ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Read published or member milestones" ON public.milestones;
CREATE POLICY "Read published or member milestones" ON public.milestones FOR SELECT TO anon, authenticated
  USING (
    public.is_project_published(project_id)
    OR (auth.uid() IS NOT NULL AND (public.is_project_member(project_id, auth.uid()) OR public.is_staff(auth.uid())))
  );
DROP POLICY IF EXISTS "Project leads manage milestones" ON public.milestones;
CREATE POLICY "Project leads manage milestones" ON public.milestones FOR ALL TO authenticated
  USING (public.is_project_member(project_id, auth.uid()) OR public.is_domain_lead(auth.uid()))
  WITH CHECK (public.is_project_member(project_id, auth.uid()) OR public.is_domain_lead(auth.uid()));

CREATE TABLE IF NOT EXISTS public.project_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  doc_url text NOT NULL CHECK (char_length(doc_url) <= 400),
  doc_type text NOT NULL DEFAULT 'spec' CHECK (doc_type IN ('spec','design','repo','demo','notes','other')),
  added_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.project_documents TO anon, authenticated;
GRANT INSERT, DELETE ON public.project_documents TO authenticated;
GRANT ALL ON public.project_documents TO service_role;
ALTER TABLE public.project_documents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Read published or member docs" ON public.project_documents;
CREATE POLICY "Read published or member docs" ON public.project_documents FOR SELECT TO anon, authenticated
  USING (
    public.is_project_published(project_id)
    OR (auth.uid() IS NOT NULL AND (public.is_project_member(project_id, auth.uid()) OR public.is_staff(auth.uid())))
  );
DROP POLICY IF EXISTS "Project members manage docs" ON public.project_documents;
CREATE POLICY "Project members manage docs" ON public.project_documents FOR ALL TO authenticated
  USING (public.is_project_member(project_id, auth.uid()) OR public.is_domain_lead(auth.uid()))
  WITH CHECK (public.is_project_member(project_id, auth.uid()) OR public.is_domain_lead(auth.uid()));

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS milestone_id uuid REFERENCES public.milestones(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'medium',
  ADD COLUMN IF NOT EXISTS due_at timestamptz,
  ADD COLUMN IF NOT EXISTS submission_notes text CHECK (submission_notes IS NULL OR char_length(submission_notes) <= 2000),
  ADD COLUMN IF NOT EXISTS submission_url text CHECK (submission_url IS NULL OR char_length(submission_url) <= 400),
  ADD COLUMN IF NOT EXISTS feedback text CHECK (feedback IS NULL OR char_length(feedback) <= 1000);

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.tasks'::regclass AND contype = 'c'
      AND (pg_get_constraintdef(oid) LIKE '%status%' OR pg_get_constraintdef(oid) LIKE '%priority%')
  LOOP
    EXECUTE format('ALTER TABLE public.tasks DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;
ALTER TABLE public.tasks ADD CONSTRAINT tasks_status_check CHECK (
  status IN ('todo','doing','in_progress','in_review','done','completed')
);
ALTER TABLE public.tasks ADD CONSTRAINT tasks_priority_check CHECK (
  priority IN ('low','medium','high','urgent')
);

-- ============================================================================
-- 6. PROBLEM BOARD, ATOMIC CLAIMS & SUBMISSION REVIEWS
-- ============================================================================

ALTER TABLE public.problems
  ADD COLUMN IF NOT EXISTS problem_code text UNIQUE,
  ADD COLUMN IF NOT EXISTS domain_id uuid REFERENCES public.domains(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS deliverables text NOT NULL DEFAULT '' CHECK (char_length(deliverables) <= 2000),
  ADD COLUMN IF NOT EXISTS required_skills text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS deadline timestamptz,
  ADD COLUMN IF NOT EXISTS participation_mode text NOT NULL DEFAULT 'individual',
  ADD COLUMN IF NOT EXISTS reviewer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_exclusive boolean NOT NULL DEFAULT true;

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.problems'::regclass AND contype = 'c'
      AND (pg_get_constraintdef(oid) LIKE '%status%' OR pg_get_constraintdef(oid) LIKE '%participation_mode%')
  LOOP
    EXECUTE format('ALTER TABLE public.problems DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;
ALTER TABLE public.problems ADD CONSTRAINT problems_status_check CHECK (
  status IN ('Open','Claimed','In Progress','Submitted','Under Review','Solved','Archived')
);
ALTER TABLE public.problems ADD CONSTRAINT problems_mode_check CHECK (
  participation_mode IN ('individual','team')
);

DROP POLICY IF EXISTS "Staff manage problems" ON public.problems;
CREATE POLICY "Staff and domain leads manage problems" ON public.problems FOR ALL TO authenticated
  USING (public.is_domain_lead(auth.uid()))
  WITH CHECK (public.is_domain_lead(auth.uid()));

CREATE TABLE IF NOT EXISTS public.problem_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  problem_id uuid NOT NULL REFERENCES public.problems(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  is_exclusive boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','released','submitted','completed')),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS problem_claims_problem_idx ON public.problem_claims(problem_id);
CREATE INDEX IF NOT EXISTS problem_claims_user_idx ON public.problem_claims(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS problem_claims_one_per_user_active_uidx
  ON public.problem_claims(problem_id, user_id) WHERE status IN ('active','submitted');
-- Enforces database-level concurrency safety: exclusive problems cannot be doubly claimed simultaneously.
CREATE UNIQUE INDEX IF NOT EXISTS problem_claims_exclusive_uidx
  ON public.problem_claims(problem_id) WHERE is_exclusive = true AND status IN ('active','submitted');

GRANT SELECT ON public.problem_claims TO anon, authenticated;
GRANT UPDATE ON public.problem_claims TO authenticated;
GRANT ALL ON public.problem_claims TO service_role;
ALTER TABLE public.problem_claims ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone reads active problem claims" ON public.problem_claims;
CREATE POLICY "Anyone reads active problem claims" ON public.problem_claims FOR SELECT TO anon, authenticated USING (true);

ALTER TABLE public.submissions
  ADD COLUMN IF NOT EXISTS team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS claim_id uuid REFERENCES public.problem_claims(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS deliverable_url text CHECK (deliverable_url IS NULL OR char_length(deliverable_url) <= 400),
  ADD COLUMN IF NOT EXISTS feedback text CHECK (feedback IS NULL OR char_length(feedback) <= 2000);

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.submissions'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE public.submissions DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;
ALTER TABLE public.submissions ADD CONSTRAINT submissions_status_check CHECK (
  status IN ('pending','under_review','accepted','rejected')
);

DROP POLICY IF EXISTS "Own or staff read submissions" ON public.submissions;
CREATE POLICY "Own or leads read submissions" ON public.submissions FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_domain_lead(auth.uid()));
DROP POLICY IF EXISTS "Staff review submissions" ON public.submissions;
CREATE POLICY "Leads review submissions" ON public.submissions FOR UPDATE TO authenticated
  USING (public.is_domain_lead(auth.uid())) WITH CHECK (public.is_domain_lead(auth.uid()));

CREATE TABLE IF NOT EXISTS public.submission_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  decision text NOT NULL CHECK (decision IN ('under_review','accepted','rejected')),
  feedback text CHECK (feedback IS NULL OR char_length(feedback) <= 2000),
  points_awarded integer NOT NULL DEFAULT 0 CHECK (points_awarded >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.submission_reviews TO authenticated;
GRANT ALL ON public.submission_reviews TO service_role;
ALTER TABLE public.submission_reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Submitter or leads read submission reviews" ON public.submission_reviews;
CREATE POLICY "Submitter or leads read submission reviews" ON public.submission_reviews FOR SELECT TO authenticated
  USING (
    public.is_domain_lead(auth.uid())
    OR EXISTS (SELECT 1 FROM public.submissions s WHERE s.id = submission_id AND s.user_id = auth.uid())
  );
DROP POLICY IF EXISTS "Leads insert submission reviews" ON public.submission_reviews;
CREATE POLICY "Leads insert submission reviews" ON public.submission_reviews FOR INSERT TO authenticated
  WITH CHECK (reviewer_id = auth.uid() AND public.is_domain_lead(auth.uid()));

-- ============================================================================
-- 7. EVENTS, WAITLISTS, CHECK-IN ATTENDANCE & FEEDBACK
-- ============================================================================

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS domain_id uuid REFERENCES public.domains(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS organizer text CHECK (organizer IS NULL OR char_length(organizer) <= 120),
  ADD COLUMN IF NOT EXISTS ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS registration_deadline timestamptz,
  ADD COLUMN IF NOT EXISTS capacity integer CHECK (capacity IS NULL OR capacity BETWEEN 1 AND 5000),
  ADD COLUMN IF NOT EXISTS eligibility text CHECK (eligibility IS NULL OR char_length(eligibility) <= 200),
  ADD COLUMN IF NOT EXISTS resources_url text CHECK (resources_url IS NULL OR char_length(resources_url) <= 400),
  ADD COLUMN IF NOT EXISTS checkin_code text CHECK (checkin_code IS NULL OR char_length(checkin_code) <= 32),
  ADD COLUMN IF NOT EXISTS is_published boolean NOT NULL DEFAULT true;

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.events'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%kind%'
  LOOP
    EXECUTE format('ALTER TABLE public.events DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;
ALTER TABLE public.events ADD CONSTRAINT events_kind_check CHECK (
  kind IN ('Hackathon','Workshop','CTF','Talk','Seminar','Training','Meeting','Competition','Networking','Mentorship','Other')
);

ALTER TABLE public.event_registrations
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'registered',
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.event_registrations'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE public.event_registrations DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;
ALTER TABLE public.event_registrations ADD CONSTRAINT event_registrations_status_check CHECK (
  status IN ('registered','waitlisted','cancelled')
);

CREATE TABLE IF NOT EXISTS public.attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  method text NOT NULL DEFAULT 'code' CHECK (method IN ('code','manual')),
  checked_in_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  checked_in_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_id)
);
GRANT SELECT, INSERT ON public.attendance TO authenticated;
GRANT ALL ON public.attendance TO service_role;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Read own or staff attendance" ON public.attendance;
CREATE POLICY "Read own or staff attendance" ON public.attendance FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Staff record manual attendance" ON public.attendance;
CREATE POLICY "Staff record manual attendance" ON public.attendance FOR INSERT TO authenticated
  WITH CHECK (public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.event_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comments text CHECK (comments IS NULL OR char_length(comments) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_id)
);
GRANT SELECT, INSERT, UPDATE ON public.event_feedback TO authenticated;
GRANT ALL ON public.event_feedback TO service_role;
ALTER TABLE public.event_feedback ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Read own or staff event feedback" ON public.event_feedback;
CREATE POLICY "Read own or staff event feedback" ON public.event_feedback FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Members submit own event feedback" ON public.event_feedback;
CREATE POLICY "Members submit own event feedback" ON public.event_feedback FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- 8. CAREER GROWTH: MENTORSHIP, LEARNING PATHWAYS & OPPORTUNITIES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.mentor_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mentee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  domain_id uuid REFERENCES public.domains(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','completed')),
  goals text CHECK (goals IS NULL OR char_length(goals) <= 1500),
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (mentor_id <> mentee_id),
  UNIQUE (mentor_id, mentee_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mentor_assignments TO authenticated;
GRANT ALL ON public.mentor_assignments TO service_role;
ALTER TABLE public.mentor_assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Read own or staff mentor assignments" ON public.mentor_assignments;
CREATE POLICY "Read own or staff mentor assignments" ON public.mentor_assignments FOR SELECT TO authenticated
  USING (mentor_id = auth.uid() OR mentee_id = auth.uid() OR public.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Staff manage mentor assignments" ON public.mentor_assignments;
CREATE POLICY "Staff manage mentor assignments" ON public.mentor_assignments FOR ALL TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.mentorship_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  domain_id uuid REFERENCES public.domains(id) ON DELETE SET NULL,
  goals text NOT NULL CHECK (char_length(btrim(goals)) BETWEEN 10 AND 1500),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','matched','declined')),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.mentorship_requests TO authenticated;
GRANT ALL ON public.mentorship_requests TO service_role;
ALTER TABLE public.mentorship_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Read own or staff mentorship requests" ON public.mentorship_requests;
CREATE POLICY "Read own or staff mentorship requests" ON public.mentorship_requests FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Members request mentorship" ON public.mentorship_requests;
CREATE POLICY "Members request mentorship" ON public.mentorship_requests FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_member(auth.uid()) AND status = 'pending');
DROP POLICY IF EXISTS "Staff manage mentorship requests" ON public.mentorship_requests;
CREATE POLICY "Staff manage mentorship requests" ON public.mentorship_requests FOR UPDATE TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.learning_paths (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{2,80}$'),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 3000),
  domain_id uuid REFERENCES public.domains(id) ON DELETE SET NULL,
  difficulty text NOT NULL DEFAULT 'Intermediate' CHECK (difficulty IN ('Beginner','Intermediate','Advanced')),
  required_skills text[] NOT NULL DEFAULT '{}',
  completion_criteria text NOT NULL DEFAULT '' CHECK (char_length(completion_criteria) <= 1000),
  is_published boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.learning_paths TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.learning_paths TO authenticated;
GRANT ALL ON public.learning_paths TO service_role;
ALTER TABLE public.learning_paths ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone reads published learning paths" ON public.learning_paths;
CREATE POLICY "Anyone reads published learning paths" ON public.learning_paths FOR SELECT TO anon, authenticated
  USING (is_published OR (auth.uid() IS NOT NULL AND public.is_domain_lead(auth.uid())));
DROP POLICY IF EXISTS "Domain leads manage learning paths" ON public.learning_paths;
CREATE POLICY "Domain leads manage learning paths" ON public.learning_paths FOR ALL TO authenticated
  USING (public.is_domain_lead(auth.uid())) WITH CHECK (public.is_domain_lead(auth.uid()));

CREATE TABLE IF NOT EXISTS public.learning_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  path_id uuid NOT NULL REFERENCES public.learning_paths(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 150),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 2000),
  module_type text NOT NULL DEFAULT 'milestone' CHECK (module_type IN ('resource','milestone','assignment')),
  resource_url text CHECK (resource_url IS NULL OR char_length(resource_url) <= 400),
  position integer NOT NULL DEFAULT 0,
  points_reward integer NOT NULL DEFAULT 25 CHECK (points_reward BETWEEN 0 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS learning_modules_path_idx ON public.learning_modules(path_id, position);
GRANT SELECT ON public.learning_modules TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.learning_modules TO authenticated;
GRANT ALL ON public.learning_modules TO service_role;
ALTER TABLE public.learning_modules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone reads modules of visible paths" ON public.learning_modules;
CREATE POLICY "Anyone reads modules of visible paths" ON public.learning_modules FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.learning_paths p
      WHERE p.id = path_id AND (p.is_published OR (auth.uid() IS NOT NULL AND public.is_domain_lead(auth.uid())))
    )
  );
DROP POLICY IF EXISTS "Domain leads manage modules" ON public.learning_modules;
CREATE POLICY "Domain leads manage modules" ON public.learning_modules FOR ALL TO authenticated
  USING (public.is_domain_lead(auth.uid())) WITH CHECK (public.is_domain_lead(auth.uid()));

CREATE TABLE IF NOT EXISTS public.mentorship_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES public.mentor_assignments(id) ON DELETE CASCADE,
  mentor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mentee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scheduled_at timestamptz NOT NULL,
  topic text NOT NULL CHECK (char_length(topic) BETWEEN 1 AND 150),
  meeting_link text CHECK (meeting_link IS NULL OR char_length(meeting_link) <= 300),
  feedback text CHECK (feedback IS NULL OR char_length(feedback) <= 2000),
  recommended_path_id uuid REFERENCES public.learning_paths(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','completed','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.mentorship_sessions TO authenticated;
GRANT ALL ON public.mentorship_sessions TO service_role;
ALTER TABLE public.mentorship_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Participants or staff read sessions" ON public.mentorship_sessions;
CREATE POLICY "Participants or staff read sessions" ON public.mentorship_sessions FOR SELECT TO authenticated
  USING (mentor_id = auth.uid() OR mentee_id = auth.uid() OR public.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Mentors or staff manage sessions" ON public.mentorship_sessions;
CREATE POLICY "Mentors or staff manage sessions" ON public.mentorship_sessions FOR ALL TO authenticated
  USING (mentor_id = auth.uid() OR public.is_staff(auth.uid()))
  WITH CHECK (mentor_id = auth.uid() OR public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.learning_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  path_id uuid NOT NULL REFERENCES public.learning_paths(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed')),
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  UNIQUE (path_id, user_id)
);
GRANT SELECT, INSERT, UPDATE ON public.learning_enrollments TO authenticated;
GRANT ALL ON public.learning_enrollments TO service_role;
ALTER TABLE public.learning_enrollments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Own or mentor read enrollments" ON public.learning_enrollments;
CREATE POLICY "Own or mentor read enrollments" ON public.learning_enrollments FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_mentor_or_staff(auth.uid()));
DROP POLICY IF EXISTS "Members enroll themselves" ON public.learning_enrollments;
CREATE POLICY "Members enroll themselves" ON public.learning_enrollments FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Update own or staff enrollment" ON public.learning_enrollments;
CREATE POLICY "Update own or staff enrollment" ON public.learning_enrollments FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_mentor_or_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.learning_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL REFERENCES public.learning_enrollments(id) ON DELETE CASCADE,
  module_id uuid NOT NULL REFERENCES public.learning_modules(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  completed boolean NOT NULL DEFAULT false,
  submission_url text CHECK (submission_url IS NULL OR char_length(submission_url) <= 400),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 1000),
  completed_at timestamptz,
  UNIQUE (user_id, module_id)
);
GRANT SELECT, INSERT, UPDATE ON public.learning_progress TO authenticated;
GRANT ALL ON public.learning_progress TO service_role;
ALTER TABLE public.learning_progress ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Own or mentor read progress" ON public.learning_progress;
CREATE POLICY "Own or mentor read progress" ON public.learning_progress FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_mentor_or_staff(auth.uid()));
DROP POLICY IF EXISTS "Members manage own progress" ON public.learning_progress;
CREATE POLICY "Members manage own progress" ON public.learning_progress FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.is_mentor_or_staff(auth.uid()))
  WITH CHECK (user_id = auth.uid() OR public.is_mentor_or_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 150),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 3000),
  organizer text NOT NULL CHECK (char_length(organizer) BETWEEN 1 AND 120),
  category text NOT NULL CHECK (
    category IN ('Internship','Hackathon','Competition','Research','Workshop','Scholarship','Entrepreneurship','Other')
  ),
  eligibility text NOT NULL DEFAULT 'Open to students' CHECK (char_length(eligibility) <= 250),
  deadline timestamptz,
  apply_url text NOT NULL CHECK (char_length(apply_url) <= 400),
  domain_id uuid REFERENCES public.domains(id) ON DELETE SET NULL,
  is_verified boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT false,
  posted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS opportunities_pub_idx ON public.opportunities(is_published, is_verified, deadline);
GRANT SELECT ON public.opportunities TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.opportunities TO authenticated;
GRANT ALL ON public.opportunities TO service_role;
ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone reads verified opportunities" ON public.opportunities;
CREATE POLICY "Anyone reads verified opportunities" ON public.opportunities FOR SELECT TO anon, authenticated
  USING (
    (is_published AND is_verified)
    OR (auth.uid() IS NOT NULL AND (posted_by = auth.uid() OR public.is_staff(auth.uid())))
  );
DROP POLICY IF EXISTS "Members propose or staff post opportunities" ON public.opportunities;
CREATE POLICY "Members propose or staff post opportunities" ON public.opportunities FOR INSERT TO authenticated
  WITH CHECK (
    (posted_by = auth.uid() AND public.is_member(auth.uid()) AND is_verified = false AND is_published = false)
    OR public.is_staff(auth.uid())
  );
DROP POLICY IF EXISTS "Staff manage opportunities" ON public.opportunities;
CREATE POLICY "Staff manage opportunities" ON public.opportunities FOR UPDATE TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Staff delete opportunities" ON public.opportunities;
CREATE POLICY "Staff delete opportunities" ON public.opportunities FOR DELETE TO authenticated
  USING (public.is_staff(auth.uid()));

-- ============================================================================
-- 9. ANNOUNCEMENTS, DISCUSSIONS, NOTIFICATIONS, POINTS LEDGER & ACHIEVEMENTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 5000),
  target_scope text NOT NULL DEFAULT 'everyone' CHECK (
    target_scope IN ('everyone','core','domain','team','project','cohort')
  ),
  target_id uuid,
  target_cohort text CHECK (target_cohort IS NULL OR char_length(target_cohort) <= 60),
  author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_pinned boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT true,
  published_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS announcements_pub_idx ON public.announcements(is_published, is_pinned DESC, published_at DESC);
GRANT SELECT ON public.announcements TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.announcements TO authenticated;
GRANT ALL ON public.announcements TO service_role;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Read scoped announcements" ON public.announcements;
CREATE POLICY "Read scoped announcements" ON public.announcements FOR SELECT TO anon, authenticated
  USING (
    (is_published AND target_scope = 'everyone')
    OR (
      auth.uid() IS NOT NULL AND is_published AND (
        public.is_staff(auth.uid())
        OR (target_scope = 'core' AND public.is_staff(auth.uid()))
        OR (target_scope = 'domain' AND public.is_member(auth.uid()))
        OR (target_scope = 'cohort' AND public.is_member(auth.uid()))
        OR (target_scope = 'project' AND (target_id IS NULL OR public.is_project_member(target_id, auth.uid())))
        OR (target_scope = 'team' AND (target_id IS NULL OR EXISTS (SELECT 1 FROM public.team_members tm WHERE tm.team_id = target_id AND tm.user_id = auth.uid())))
      )
    )
    OR (auth.uid() IS NOT NULL AND public.is_staff(auth.uid()))
  );
DROP POLICY IF EXISTS "Staff manage announcements" ON public.announcements;
CREATE POLICY "Staff manage announcements" ON public.announcements FOR ALL TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.discussions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  context_type text NOT NULL DEFAULT 'general' CHECK (
    context_type IN ('project','domain','event','learning_path','general')
  ),
  context_id uuid,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 180),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 5000),
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS discussions_ctx_idx ON public.discussions(context_type, context_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.discussions TO authenticated;
GRANT ALL ON public.discussions TO service_role;
ALTER TABLE public.discussions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members read discussions" ON public.discussions;
CREATE POLICY "Members read discussions" ON public.discussions FOR SELECT TO authenticated
  USING (public.is_member(auth.uid()));
DROP POLICY IF EXISTS "Members create discussions" ON public.discussions;
CREATE POLICY "Members create discussions" ON public.discussions FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid() AND public.is_member(auth.uid()));
DROP POLICY IF EXISTS "Author or staff update discussion" ON public.discussions;
CREATE POLICY "Author or staff update discussion" ON public.discussions FOR UPDATE TO authenticated
  USING (author_id = auth.uid() OR public.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Author or staff delete discussion" ON public.discussions;
CREATE POLICY "Author or staff delete discussion" ON public.discussions FOR DELETE TO authenticated
  USING (author_id = auth.uid() OR public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.discussion_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  discussion_id uuid NOT NULL REFERENCES public.discussions(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS discussion_comments_disc_idx ON public.discussion_comments(discussion_id, created_at ASC);
GRANT SELECT, INSERT, DELETE ON public.discussion_comments TO authenticated;
GRANT ALL ON public.discussion_comments TO service_role;
ALTER TABLE public.discussion_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members read discussion comments" ON public.discussion_comments;
CREATE POLICY "Members read discussion comments" ON public.discussion_comments FOR SELECT TO authenticated
  USING (public.is_member(auth.uid()));
DROP POLICY IF EXISTS "Members comment on discussions" ON public.discussion_comments;
CREATE POLICY "Members comment on discussions" ON public.discussion_comments FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid() AND public.is_member(auth.uid()));
DROP POLICY IF EXISTS "Author or staff delete discussion comments" ON public.discussion_comments;
CREATE POLICY "Author or staff delete discussion comments" ON public.discussion_comments FOR DELETE TO authenticated
  USING (author_id = auth.uid() OR public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  announcements boolean NOT NULL DEFAULT true,
  tasks boolean NOT NULL DEFAULT true,
  events boolean NOT NULL DEFAULT true,
  applications boolean NOT NULL DEFAULT true,
  projects boolean NOT NULL DEFAULT true,
  mentorship boolean NOT NULL DEFAULT true,
  achievements boolean NOT NULL DEFAULT true,
  email_enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.notification_preferences TO authenticated;
GRANT ALL ON public.notification_preferences TO service_role;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own notification preferences" ON public.notification_preferences;
CREATE POLICY "Users manage own notification preferences" ON public.notification_preferences FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.points_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  points integer NOT NULL CHECK (points BETWEEN -10000 AND 10000),
  source_type text NOT NULL CHECK (
    source_type IN (
      'problem_solve','project_ship','competition','mentoring',
      'event_org','knowledge_share','leadership','learning_module','admin_adjustment'
    )
  ),
  source_id uuid,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 400),
  season text NOT NULL DEFAULT '2026-27' CHECK (char_length(season) <= 20),
  domain_id uuid REFERENCES public.domains(id) ON DELETE SET NULL,
  awarded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_reversed boolean NOT NULL DEFAULT false,
  reversed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reversal_reason text CHECK (reversal_reason IS NULL OR char_length(reversal_reason) <= 400),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS points_ledger_user_idx ON public.points_ledger(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS points_ledger_season_idx ON public.points_ledger(season, domain_id);
CREATE UNIQUE INDEX IF NOT EXISTS points_ledger_dedup_uidx
  ON public.points_ledger(user_id, source_type, source_id)
  WHERE source_id IS NOT NULL AND is_reversed = false AND source_type <> 'admin_adjustment';

GRANT SELECT ON public.points_ledger TO authenticated;
GRANT ALL ON public.points_ledger TO service_role;
ALTER TABLE public.points_ledger ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Authenticated users read points ledger" ON public.points_ledger;
CREATE POLICY "Authenticated users read points ledger" ON public.points_ledger FOR SELECT TO authenticated
  USING (true);

CREATE OR REPLACE FUNCTION public.trg_points_ledger_sync() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := COALESCE(NEW.user_id, OLD.user_id);
  new_total integer;
BEGIN
  SELECT GREATEST(0, COALESCE(SUM(points) FILTER (WHERE NOT is_reversed), 0))::integer
    INTO new_total
    FROM public.points_ledger
    WHERE user_id = uid;
  UPDATE public.profiles SET points = new_total, updated_at = now() WHERE id = uid;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS points_ledger_sync ON public.points_ledger;
CREATE TRIGGER points_ledger_sync AFTER INSERT OR UPDATE OR DELETE ON public.points_ledger FOR EACH ROW EXECUTE FUNCTION public.trg_points_ledger_sync();

-- Backfill existing profile points cleanly if ledger has no entries for that user yet
INSERT INTO public.points_ledger (user_id, points, source_type, reason, season)
SELECT p.id, p.points, 'admin_adjustment', 'Initial balance migrated from phase 1 profile points', '2026-27'
FROM public.profiles p
WHERE p.points > 0
  AND NOT EXISTS (SELECT 1 FROM public.points_ledger pl WHERE pl.user_id = p.id);

ALTER TABLE public.badges
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Achievement',
  ADD COLUMN IF NOT EXISTS points_bonus integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS criteria text NOT NULL DEFAULT '';

INSERT INTO public.badges (code, name, description, category, points_bonus, criteria) VALUES
  ('community_builder', 'Community Builder', 'Organized workshops, onboarding, or club community drives', 'Leadership', 50, 'Host 1+ club session or mentorship cycle'),
  ('innovation_award', 'Innovation Award', 'Recognized for outstanding technical creativity or research', 'Excellence', 100, 'Awarded by club presidency / jury')
ON CONFLICT (code) DO NOTHING;

ALTER TABLE public.user_badges
  ADD COLUMN IF NOT EXISTS awarded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reason text;

-- ============================================================================
-- 10. NEWSLETTER SUBSCRIBERS, CONTENT MANAGEMENT & CONTACT READ POLICY
-- ============================================================================

GRANT SELECT ON public.contact_messages TO authenticated;
DROP POLICY IF EXISTS "Staff read contact messages" ON public.contact_messages;
CREATE POLICY "Staff read contact messages" ON public.contact_messages FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name text NOT NULL CHECK (char_length(btrim(first_name)) BETWEEN 1 AND 50),
  last_name text NOT NULL DEFAULT '' CHECK (char_length(last_name) <= 50),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 255),
  consent_given boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'subscribed' CHECK (status IN ('subscribed','unsubscribed')),
  unsubscribe_token uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  unsubscribed_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS newsletter_subscribers_email_uidx ON public.newsletter_subscribers(lower(email));
GRANT SELECT ON public.newsletter_subscribers TO authenticated;
GRANT INSERT ON public.newsletter_subscribers TO anon, authenticated;
GRANT ALL ON public.newsletter_subscribers TO service_role;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff read newsletter subscribers" ON public.newsletter_subscribers;
CREATE POLICY "Staff read newsletter subscribers" ON public.newsletter_subscribers FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Anyone subscribes to newsletter" ON public.newsletter_subscribers;
CREATE POLICY "Anyone subscribes to newsletter" ON public.newsletter_subscribers FOR INSERT TO anon, authenticated
  WITH CHECK (
    consent_given = true
    AND status = 'subscribed'
    AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    AND char_length(btrim(first_name)) BETWEEN 1 AND 50
  );

CREATE TABLE IF NOT EXISTS public.platform_settings (
  key text PRIMARY KEY CHECK (key ~ '^[a-z0-9_]{2,60}$'),
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  description text NOT NULL DEFAULT '',
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.platform_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON public.platform_settings TO authenticated;
GRANT ALL ON public.platform_settings TO service_role;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone reads platform settings" ON public.platform_settings;
CREATE POLICY "Anyone reads platform settings" ON public.platform_settings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Staff update platform settings" ON public.platform_settings;
CREATE POLICY "Staff update platform settings" ON public.platform_settings FOR ALL TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

INSERT INTO public.platform_settings (key, value, description) VALUES
  ('hero', '{"eyebrow":"$ ./tantal --recruit --season 2027","headline":"Build. Compete.","headline_accent":"Dominate.","subheadline":"Tantal is a student-led engineering and innovation community where ambitious builders ship meaningful projects, solve real challenges, earn mentorship, and compete nationally.","cta_primary":"Join Tantal","cta_secondary":"Browse open problems"}'::jsonb, 'Homepage hero copy and call-to-action labels'),
  ('about', '{"eyebrow":"about","title":"We train builders who win.","intro":"Tantal Club started as a small builder collective and operates as an integrated ecosystem for technical projects, competitions, mentorship, and career readiness.","mission":"Help ambitious students develop technical, professional, entrepreneurial, and leadership abilities through practical building, mentoring, and competition.","vision":"An elite student-led innovation ecosystem whose members ship production work and excel in internships, research, hackathons, and startups."}'::jsonb, 'About page mission, vision, and story'),
  ('recruitment', '{"is_open":true,"season":"2026-27","challenge_title":"Systems Diagnostics & Resilience Challenge","challenge_prompt":"Our campus fest platform crashed when 5,000 students opened ticket sales simultaneously. Describe how you would diagnose the bottlenecks across frontend, API, database, and caching—and what architectural changes you would ship before next year."}'::jsonb, 'Recruitment window configuration and technical challenge prompt'),
  ('contact', '{"email":"savibhash9342@gmail.com","discord_invite":"https://discord.com/channels/1578489440966287443/1578489625037504522","campus_office":"Student Innovation Center"}'::jsonb, 'Public contact details')
ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- 11. ATOMIC POSTGRES RPCS & REALTIME PUBLICATION
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_public_club_stats()
RETURNS TABLE (
  active_members integer,
  published_projects integer,
  shipped_projects integer,
  solved_problems integer,
  hackathon_wins integer,
  upcoming_events integer
) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    (SELECT COUNT(*)::integer FROM public.member_directory),
    (SELECT COUNT(*)::integer FROM public.projects WHERE is_published = true AND status <> 'Archived'),
    (SELECT COUNT(*)::integer FROM public.projects WHERE is_published = true AND status IN ('Shipped','Completed')),
    (SELECT COUNT(*)::integer FROM public.problems WHERE status = 'Solved'),
    (SELECT COUNT(*)::integer FROM public.events WHERE is_published = true AND is_win = true),
    (SELECT COUNT(*)::integer FROM public.events WHERE is_published = true AND starts_at >= now());
$$;
GRANT EXECUTE ON FUNCTION public.get_public_club_stats() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.accept_application(
  _application_id uuid,
  _review_notes text DEFAULT NULL,
  _domain_id uuid DEFAULT NULL,
  _assign_member_id boolean DEFAULT true
)
RETURNS TABLE (member_code text, promoted_member boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  actor uuid := auth.uid();
  app_row public.applications;
  generated_code text;
  prev_status text;
  existing_code text;
BEGIN
  IF actor IS NULL OR NOT public.is_staff(actor) THEN
    RAISE EXCEPTION 'Unauthorized: only core team or admins can accept applications';
  END IF;

  SELECT * INTO app_row FROM public.applications WHERE id = _application_id FOR UPDATE;
  IF app_row.id IS NULL THEN
    RAISE EXCEPTION 'Application not found';
  END IF;

  UPDATE public.applications
  SET status = 'accepted',
      review_notes = COALESCE(NULLIF(btrim(_review_notes), ''), review_notes),
      reviewed_by = actor,
      reviewed_at = now(),
      updated_at = now()
  WHERE id = _application_id;

  IF app_row.user_id IS NOT NULL THEN
    SELECT p.member_code, p.membership_status INTO existing_code, prev_status
    FROM public.profiles p WHERE p.id = app_row.user_id;

    generated_code := COALESCE(
      existing_code,
      CASE WHEN _assign_member_id THEN 'TNT-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.member_code_seq')::text, 4, '0') ELSE NULL END
    );

    UPDATE public.profiles
    SET membership_status = 'active',
        member_code = generated_code,
        joined_club_at = COALESCE(joined_club_at, now()),
        primary_domain_id = COALESCE(_domain_id, app_row.preferred_domain_id, primary_domain_id),
        department = COALESCE(app_row.department, department),
        interests = CASE WHEN array_length(app_row.interests, 1) > 0 THEN app_row.interests ELSE interests END,
        updated_at = now()
    WHERE id = app_row.user_id;

    INSERT INTO public.user_roles (user_id, role, domain_id, assigned_by)
    VALUES (app_row.user_id, 'member', COALESCE(_domain_id, app_row.preferred_domain_id), actor)
    ON CONFLICT (user_id, role) DO NOTHING;

    INSERT INTO public.membership_records (user_id, previous_status, new_status, changed_by, reason)
    VALUES (app_row.user_id, prev_status, 'active', actor, 'Application accepted');

    INSERT INTO public.notifications (user_id, title, body, link)
    VALUES (
      app_row.user_id,
      'Welcome to Tantal Club!',
      'Your application was accepted' || COALESCE(' (Member ID: ' || generated_code || ')', '') || '. Complete your career goals & learning pathway in Dashboard.',
      '/dashboard'
    );

    INSERT INTO public.audit_log (actor_id, action, entity, entity_id, details)
    VALUES (actor, 'application_accepted', 'applications', _application_id, jsonb_build_object('applicant_email', app_row.email, 'member_code', generated_code));

    RETURN QUERY SELECT generated_code, true;
  ELSE
    INSERT INTO public.audit_log (actor_id, action, entity, entity_id, details)
    VALUES (actor, 'application_accepted_unlinked', 'applications', _application_id, jsonb_build_object('applicant_email', app_row.email));
    RETURN QUERY SELECT NULL::text, false;
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.accept_application(uuid, text, uuid, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.accept_application(uuid, text, uuid, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.claim_problem(_problem_id uuid, _team_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  prob public.problems;
  claim_id uuid;
BEGIN
  IF uid IS NULL OR NOT public.is_member(uid) THEN
    RAISE EXCEPTION 'Only signed-in club members can claim problems';
  END IF;

  SELECT * INTO prob FROM public.problems WHERE id = _problem_id FOR UPDATE;
  IF prob.id IS NULL THEN
    RAISE EXCEPTION 'Problem not found';
  END IF;
  IF prob.status NOT IN ('Open','Claimed','In Progress') THEN
    RAISE EXCEPTION 'This problem is no longer open for claiming (status: %)', prob.status;
  END IF;
  IF prob.is_exclusive AND EXISTS (
    SELECT 1 FROM public.problem_claims pc WHERE pc.problem_id = _problem_id AND pc.status IN ('active','submitted')
  ) THEN
    RAISE EXCEPTION 'Problem is already claimed by another solver';
  END IF;

  INSERT INTO public.problem_claims (problem_id, user_id, team_id, is_exclusive, status)
  VALUES (_problem_id, uid, _team_id, prob.is_exclusive, 'active')
  RETURNING id INTO claim_id;

  IF prob.status = 'Open' THEN
    UPDATE public.problems SET status = 'Claimed', updated_at = now() WHERE id = _problem_id;
  END IF;

  INSERT INTO public.audit_log (actor_id, action, entity, entity_id, details)
  VALUES (uid, 'problem_claimed', 'problems', _problem_id, jsonb_build_object('claim_id', claim_id, 'team_id', _team_id));

  RETURN claim_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.claim_problem(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.claim_problem(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.release_problem_claim(_problem_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  UPDATE public.problem_claims
  SET status = 'released', updated_at = now()
  WHERE problem_id = _problem_id AND status = 'active' AND (user_id = uid OR public.is_domain_lead(uid));

  IF NOT EXISTS (
    SELECT 1 FROM public.problem_claims WHERE problem_id = _problem_id AND status IN ('active','submitted','completed')
  ) THEN
    UPDATE public.problems SET status = 'Open', updated_at = now() WHERE id = _problem_id AND status IN ('Claimed','In Progress');
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.release_problem_claim(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.release_problem_claim(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.award_points(
  _user_id uuid,
  _points integer,
  _source_type text,
  _source_id uuid,
  _reason text,
  _season text DEFAULT '2026-27',
  _domain_id uuid DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  actor uuid := auth.uid();
  ledger_id uuid;
BEGIN
  IF actor IS NULL OR NOT public.is_domain_lead(actor) THEN
    RAISE EXCEPTION 'Unauthorized: only domain leads, core, or admins can award points';
  END IF;
  IF _source_type = 'admin_adjustment' AND NOT public.is_staff(actor) THEN
    RAISE EXCEPTION 'Unauthorized: only core or admin can record manual point adjustments';
  END IF;
  IF _points = 0 THEN
    RAISE EXCEPTION 'Points value cannot be zero';
  END IF;

  INSERT INTO public.points_ledger (user_id, points, source_type, source_id, reason, season, domain_id, awarded_by)
  VALUES (_user_id, _points, _source_type, _source_id, btrim(_reason), COALESCE(NULLIF(_season,''), '2026-27'), _domain_id, actor)
  RETURNING id INTO ledger_id;

  INSERT INTO public.notifications (user_id, title, body, link)
  VALUES (_user_id, format('Points awarded: %s pts', _points), btrim(_reason), '/dashboard');

  INSERT INTO public.audit_log (actor_id, action, entity, entity_id, details)
  VALUES (actor, 'award_points', 'points_ledger', ledger_id, jsonb_build_object('target_user', _user_id, 'points', _points, 'source_type', _source_type));

  RETURN ledger_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.award_points(uuid, integer, text, uuid, text, text, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.award_points(uuid, integer, text, uuid, text, text, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.reverse_points_entry(_ledger_id uuid, _reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  actor uuid := auth.uid();
BEGIN
  IF actor IS NULL OR NOT public.is_staff(actor) THEN
    RAISE EXCEPTION 'Unauthorized: only core or admin can reverse points awards';
  END IF;
  IF char_length(btrim(COALESCE(_reason,''))) < 3 THEN
    RAISE EXCEPTION 'A reversal explanation is required';
  END IF;
  UPDATE public.points_ledger
  SET is_reversed = true, reversed_by = actor, reversal_reason = btrim(_reason)
  WHERE id = _ledger_id AND is_reversed = false;

  INSERT INTO public.audit_log (actor_id, action, entity, entity_id, details)
  VALUES (actor, 'reverse_points', 'points_ledger', _ledger_id, jsonb_build_object('reason', btrim(_reason)));
END $$;
REVOKE EXECUTE ON FUNCTION public.reverse_points_entry(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.reverse_points_entry(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.review_problem_submission(
  _submission_id uuid,
  _decision text,
  _points integer DEFAULT NULL,
  _feedback text DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  actor uuid := auth.uid();
  sub_row public.submissions;
  prob_row public.problems;
  final_points integer;
BEGIN
  IF actor IS NULL OR NOT public.is_domain_lead(actor) THEN
    RAISE EXCEPTION 'Unauthorized: only reviewers/leads can review submissions';
  END IF;
  IF _decision NOT IN ('under_review','accepted','rejected') THEN
    RAISE EXCEPTION 'Invalid review decision';
  END IF;

  SELECT * INTO sub_row FROM public.submissions WHERE id = _submission_id FOR UPDATE;
  IF sub_row.id IS NULL THEN RAISE EXCEPTION 'Submission not found'; END IF;
  SELECT * INTO prob_row FROM public.problems WHERE id = sub_row.problem_id;

  final_points := CASE WHEN _decision = 'accepted' THEN COALESCE(_points, prob_row.points) ELSE 0 END;

  UPDATE public.submissions
  SET status = _decision,
      awarded_points = final_points,
      feedback = NULLIF(btrim(COALESCE(_feedback,'')), ''),
      reviewed_by = actor,
      reviewed_at = now()
  WHERE id = _submission_id;

  INSERT INTO public.submission_reviews (submission_id, reviewer_id, decision, feedback, points_awarded)
  VALUES (_submission_id, actor, _decision, NULLIF(btrim(COALESCE(_feedback,'')), ''), final_points);

  IF _decision = 'accepted' THEN
    UPDATE public.problems SET status = 'Solved', updated_at = now() WHERE id = sub_row.problem_id;
    UPDATE public.problem_claims SET status = 'completed', updated_at = now()
    WHERE problem_id = sub_row.problem_id AND user_id = sub_row.user_id AND status IN ('active','submitted');

    IF final_points > 0 THEN
      PERFORM public.award_points(
        sub_row.user_id,
        final_points,
        'problem_solve',
        _submission_id,
        'Solved problem: ' || prob_row.title,
        '2026-27',
        prob_row.domain_id
      );
    END IF;
  ELSIF _decision = 'rejected' THEN
    UPDATE public.problem_claims SET status = 'active', updated_at = now()
    WHERE problem_id = sub_row.problem_id AND user_id = sub_row.user_id AND status = 'submitted';
    INSERT INTO public.notifications (user_id, title, body, link)
    VALUES (sub_row.user_id, 'Submission feedback received', COALESCE(_feedback, 'Your solution needs revisions before approval.'), '/problems');
  ELSE
    UPDATE public.problems SET status = 'Under Review', updated_at = now() WHERE id = sub_row.problem_id;
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.review_problem_submission(uuid, text, integer, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.review_problem_submission(uuid, text, integer, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.register_for_event(_event_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  ev public.events;
  reg_count integer;
  next_status text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Please sign in to register for events'; END IF;
  SELECT * INTO ev FROM public.events WHERE id = _event_id FOR UPDATE;
  IF ev.id IS NULL THEN RAISE EXCEPTION 'Event not found'; END IF;
  IF ev.registration_deadline IS NOT NULL AND now() > ev.registration_deadline THEN
    RAISE EXCEPTION 'Registration deadline has passed';
  END IF;

  SELECT COUNT(*)::integer INTO reg_count
  FROM public.event_registrations
  WHERE event_id = _event_id AND status = 'registered';

  IF ev.capacity IS NOT NULL AND reg_count >= ev.capacity THEN
    next_status := 'waitlisted';
  ELSE
    next_status := 'registered';
  END IF;

  INSERT INTO public.event_registrations (event_id, user_id, status)
  VALUES (_event_id, uid, next_status)
  ON CONFLICT (event_id, user_id) DO UPDATE
    SET status = EXCLUDED.status, updated_at = now();

  RETURN next_status;
END $$;
REVOKE EXECUTE ON FUNCTION public.register_for_event(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.register_for_event(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.cancel_event_registration(_event_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  promoted_uid uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  UPDATE public.event_registrations
  SET status = 'cancelled', updated_at = now()
  WHERE event_id = _event_id AND user_id = uid;

  SELECT user_id INTO promoted_uid
  FROM public.event_registrations
  WHERE event_id = _event_id AND status = 'waitlisted'
  ORDER BY created_at ASC LIMIT 1 FOR UPDATE;

  IF promoted_uid IS NOT NULL THEN
    UPDATE public.event_registrations
    SET status = 'registered', updated_at = now()
    WHERE event_id = _event_id AND user_id = promoted_uid;

    INSERT INTO public.notifications (user_id, title, body, link)
    VALUES (promoted_uid, 'Spot opened! Event registration confirmed', 'You have been promoted from the waitlist to registered.', '/events');
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.cancel_event_registration(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.cancel_event_registration(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.checkin_event(_event_id uuid, _code text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  ev public.events;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO ev FROM public.events WHERE id = _event_id;
  IF ev.id IS NULL THEN RAISE EXCEPTION 'Event not found'; END IF;
  IF ev.checkin_code IS NULL OR btrim(ev.checkin_code) = '' THEN
    RAISE EXCEPTION 'Check-in code is not enabled for this event yet';
  END IF;
  IF upper(btrim(_code)) <> upper(btrim(ev.checkin_code)) THEN
    RAISE EXCEPTION 'Invalid event check-in code';
  END IF;

  INSERT INTO public.event_registrations (event_id, user_id, status)
  VALUES (_event_id, uid, 'registered')
  ON CONFLICT (event_id, user_id) DO NOTHING;

  INSERT INTO public.attendance (event_id, user_id, method)
  VALUES (_event_id, uid, 'code')
  ON CONFLICT (event_id, user_id) DO NOTHING;
END $$;
REVOKE EXECUTE ON FUNCTION public.checkin_event(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.checkin_event(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.subscribe_newsletter(
  _first_name text,
  _last_name text,
  _email text,
  _consent boolean
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  clean_email text := lower(btrim(COALESCE(_email, '')));
  clean_first text := btrim(COALESCE(_first_name, ''));
  clean_last text := btrim(COALESCE(_last_name, ''));
BEGIN
  IF NOT _consent THEN RAISE EXCEPTION 'Consent is required'; END IF;
  IF char_length(clean_first) < 1 OR char_length(clean_first) > 50 THEN RAISE EXCEPTION 'Invalid first name'; END IF;
  IF clean_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN RAISE EXCEPTION 'Invalid email address'; END IF;

  INSERT INTO public.newsletter_subscribers (first_name, last_name, email, consent_given, status, unsubscribed_at)
  VALUES (clean_first, clean_last, clean_email, true, 'subscribed', NULL)
  ON CONFLICT (lower(email)) DO UPDATE
    SET first_name = EXCLUDED.first_name,
        last_name = EXCLUDED.last_name,
        consent_given = true,
        status = 'subscribed',
        unsubscribed_at = NULL;
END $$;
GRANT EXECUTE ON FUNCTION public.subscribe_newsletter(text, text, text, boolean) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.unsubscribe_newsletter(_token uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE affected integer := 0;
BEGIN
  UPDATE public.newsletter_subscribers
  SET status = 'unsubscribed', unsubscribed_at = now()
  WHERE unsubscribe_token = _token AND status = 'subscribed';
  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected > 0;
END $$;
GRANT EXECUTE ON FUNCTION public.unsubscribe_newsletter(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_public_portfolio(_identifier text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  p public.profiles;
  dom_name text;
  res jsonb;
BEGIN
  SELECT * INTO p FROM public.profiles
  WHERE is_portfolio_public = true
    AND (id::text = _identifier OR lower(member_code) = lower(_identifier))
  LIMIT 1;

  IF p.id IS NULL OR NOT public.is_member(p.id) THEN
    RETURN NULL;
  END IF;

  SELECT name INTO dom_name FROM public.domains WHERE id = p.primary_domain_id;

  SELECT jsonb_build_object(
    'id', p.id,
    'member_code', p.member_code,
    'display_name', COALESCE(NULLIF(p.display_name,''), 'Tantal Member'),
    'headline', p.headline,
    'bio', p.bio,
    'department', p.department,
    'year_branch', p.year_branch,
    'domain_name', dom_name,
    'membership_status', p.membership_status,
    'points', p.points,
    'skills', p.skills,
    'certifications', p.certifications,
    'competitions', p.competitions,
    'career_interests', p.career_interests,
    'github_url', CASE WHEN p.show_links THEN p.github_url ELSE NULL END,
    'portfolio_url', CASE WHEN p.show_links THEN p.portfolio_url ELSE NULL END,
    'linkedin_url', CASE WHEN p.show_links THEN p.linkedin_url ELSE NULL END,
    'badges', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('code', b.code, 'name', b.name, 'description', b.description, 'awarded_at', ub.awarded_at))
      FROM public.user_badges ub JOIN public.badges b ON b.id = ub.badge_id
      WHERE ub.user_id = p.id
    ), '[]'::jsonb),
    'verified_skills', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('name', s.name, 'proficiency', ms.proficiency, 'evidence_type', ms.evidence_type, 'evidence_url', ms.evidence_url))
      FROM public.member_skills ms JOIN public.skills s ON s.id = ms.skill_id
      WHERE ms.user_id = p.id
    ), '[]'::jsonb),
    'projects', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('slug', pr.slug, 'title', pr.title, 'summary', pr.summary, 'category', pr.category, 'status', pr.status, 'github_url', pr.github_url))
      FROM public.projects pr
      WHERE pr.is_published = true AND (
        pr.owner_id = p.id OR pr.lead_id = p.id
        OR EXISTS (SELECT 1 FROM public.project_contributors pc WHERE pc.project_id = pr.id AND pc.user_id = p.id)
      )
    ), '[]'::jsonb),
    'completed_paths', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('slug', lp.slug, 'title', lp.title, 'completed_at', le.completed_at))
      FROM public.learning_enrollments le JOIN public.learning_paths lp ON lp.id = le.path_id
      WHERE le.user_id = p.id AND le.status = 'completed'
    ), '[]'::jsonb)
  ) INTO res;

  RETURN res;
END $$;
GRANT EXECUTE ON FUNCTION public.get_public_portfolio(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_club_analytics()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  res jsonb;
BEGIN
  IF uid IS NULL OR NOT public.is_staff(uid) THEN
    RAISE EXCEPTION 'Unauthorized: analytics require staff privileges';
  END IF;

  SELECT jsonb_build_object(
    'total_accounts', (SELECT COUNT(*) FROM public.profiles),
    'active_members', (SELECT COUNT(*) FROM public.profiles WHERE membership_status = 'active'),
    'alumni_count', (SELECT COUNT(*) FROM public.profiles WHERE membership_status = 'alumni'),
    'pending_applications', (SELECT COUNT(*) FROM public.applications WHERE status IN ('pending','submitted','under_review','shortlisted','interview_scheduled')),
    'total_applications', (SELECT COUNT(*) FROM public.applications WHERE status <> 'draft'),
    'accepted_applications', (SELECT COUNT(*) FROM public.applications WHERE status = 'accepted'),
    'active_projects', (SELECT COUNT(*) FROM public.projects WHERE status IN ('Proposed','Planning','Active','Seeking contributors')),
    'completed_projects', (SELECT COUNT(*) FROM public.projects WHERE status IN ('Completed','Shipped')),
    'upcoming_events', (SELECT COUNT(*) FROM public.events WHERE starts_at >= now()),
    'total_registrations', (SELECT COUNT(*) FROM public.event_registrations WHERE status = 'registered'),
    'total_attendance', (SELECT COUNT(*) FROM public.attendance),
    'solved_problems', (SELECT COUNT(*) FROM public.problems WHERE status = 'Solved'),
    'open_problems', (SELECT COUNT(*) FROM public.problems WHERE status = 'Open'),
    'completed_enrollments', (SELECT COUNT(*) FROM public.learning_enrollments WHERE status = 'completed'),
    'domain_breakdown', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'name', d.name,
        'members', (SELECT COUNT(*) FROM public.profiles pr WHERE pr.primary_domain_id = d.id),
        'projects', (SELECT COUNT(*) FROM public.projects pj WHERE pj.domain_id = d.id)
      ) ORDER BY d.name)
      FROM public.domains d WHERE d.is_active = true
    ), '[]'::jsonb),
    'application_funnel', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('status', s.status, 'count', s.cnt))
      FROM (SELECT status, COUNT(*)::integer AS cnt FROM public.applications WHERE status <> 'draft' GROUP BY status) s
    ), '[]'::jsonb)
  ) INTO res;

  RETURN res;
END $$;
REVOKE EXECUTE ON FUNCTION public.get_club_analytics() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_club_analytics() TO authenticated;

-- Idempotently extend realtime publication
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'member_directory', 'projects', 'problems', 'problem_claims', 'submissions',
    'events', 'event_registrations', 'tasks', 'milestones', 'announcements',
    'discussions', 'discussion_comments', 'notifications', 'opportunities',
    'points_ledger', 'platform_settings'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END LOOP;
END $$;

-- Sync profiles.membership_status + directory whenever staff logs a membership_records transition
CREATE OR REPLACE FUNCTION public.trg_membership_record_sync()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.profiles
  SET membership_status = NEW.new_status,
      joined_club_at = CASE
        WHEN NEW.new_status = 'active' AND joined_club_at IS NULL THEN now()
        ELSE joined_club_at
      END,
      updated_at = now()
  WHERE id = NEW.user_id;

  IF NEW.new_status = 'alumni' THEN
    INSERT INTO public.user_roles (user_id, role, assigned_by)
    VALUES (NEW.user_id, 'alumni', NEW.changed_by)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  PERFORM public.refresh_member_directory(NEW.user_id);
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS membership_records_sync ON public.membership_records;
CREATE TRIGGER membership_records_sync
  AFTER INSERT ON public.membership_records
  FOR EACH ROW EXECUTE FUNCTION public.trg_membership_record_sync();
