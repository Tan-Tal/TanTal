
CREATE TYPE public.app_role AS ENUM ('guest','member','team_lead','core','admin');

-- PROFILES
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '' CHECK (char_length(display_name) <= 100),
  avatar_url text CHECK (avatar_url IS NULL OR char_length(avatar_url) <= 500),
  bio text CHECK (bio IS NULL OR char_length(bio) <= 1000),
  year_branch text CHECK (year_branch IS NULL OR char_length(year_branch) <= 60),
  skills text[] NOT NULL DEFAULT '{}',
  github_url text CHECK (github_url IS NULL OR char_length(github_url) <= 300),
  portfolio_url text CHECK (portfolio_url IS NULL OR char_length(portfolio_url) <= 300),
  linkedin_url text CHECK (linkedin_url IS NULL OR char_length(linkedin_url) <= 300),
  show_name boolean NOT NULL DEFAULT true,
  show_photo boolean NOT NULL DEFAULT false,
  show_links boolean NOT NULL DEFAULT false,
  points integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (display_name, avatar_url, bio, year_branch, skills, github_url, portfolio_url, linkedin_url, show_name, show_photo, show_links, updated_at) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ROLES
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
CREATE INDEX user_roles_user_id_idx ON public.user_roles(user_id);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('admin','core'))
$$;
CREATE OR REPLACE FUNCTION public.is_member(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('member','team_lead','core','admin'))
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.is_staff(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.is_member(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_staff(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_member(uuid) TO authenticated, service_role;

CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Staff read all profiles" ON public.profiles FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins read all roles" ON public.user_roles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins add roles" ON public.user_roles FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins remove roles" ON public.user_roles FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
GRANT INSERT, DELETE ON public.user_roles TO authenticated;

-- PUBLIC MEMBER DIRECTORY (only fields members chose to show)
CREATE TABLE public.member_directory (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  display_name text,
  avatar_url text,
  github_url text,
  portfolio_url text,
  linkedin_url text,
  skills text[] NOT NULL DEFAULT '{}',
  role_label text NOT NULL,
  points integer NOT NULL DEFAULT 0,
  joined_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX member_directory_points_idx ON public.member_directory(points DESC);
GRANT SELECT ON public.member_directory TO anon, authenticated;
GRANT ALL ON public.member_directory TO service_role;
ALTER TABLE public.member_directory ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads member directory" ON public.member_directory FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.refresh_member_directory(_uid uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.profiles; top_role text;
BEGIN
  SELECT * INTO p FROM public.profiles WHERE id = _uid;
  SELECT r.role::text INTO top_role FROM public.user_roles r
    WHERE r.user_id = _uid AND r.role IN ('admin','core','team_lead','member')
    ORDER BY CASE r.role WHEN 'admin' THEN 1 WHEN 'core' THEN 2 WHEN 'team_lead' THEN 3 ELSE 4 END LIMIT 1;
  IF p.id IS NULL OR top_role IS NULL THEN
    DELETE FROM public.member_directory WHERE user_id = _uid;
    RETURN;
  END IF;
  INSERT INTO public.member_directory AS d (user_id, display_name, avatar_url, github_url, portfolio_url, linkedin_url, skills, role_label, points, joined_at)
  VALUES (p.id,
    CASE WHEN p.show_name THEN NULLIF(p.display_name,'') END,
    CASE WHEN p.show_photo THEN p.avatar_url END,
    CASE WHEN p.show_links THEN p.github_url END,
    CASE WHEN p.show_links THEN p.portfolio_url END,
    CASE WHEN p.show_links THEN p.linkedin_url END,
    p.skills, top_role, p.points, now())
  ON CONFLICT (user_id) DO UPDATE SET display_name = EXCLUDED.display_name, avatar_url = EXCLUDED.avatar_url,
    github_url = EXCLUDED.github_url, portfolio_url = EXCLUDED.portfolio_url, linkedin_url = EXCLUDED.linkedin_url,
    skills = EXCLUDED.skills, role_label = EXCLUDED.role_label, points = EXCLUDED.points;
END $$;
REVOKE EXECUTE ON FUNCTION public.refresh_member_directory(uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.trg_profile_directory() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN PERFORM public.refresh_member_directory(NEW.id); RETURN NEW; END $$;
CREATE TRIGGER profiles_directory_sync AFTER INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.trg_profile_directory();

CREATE OR REPLACE FUNCTION public.trg_role_directory() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN PERFORM public.refresh_member_directory(COALESCE(NEW.user_id, OLD.user_id)); RETURN NULL; END $$;
CREATE TRIGGER user_roles_directory_sync AFTER INSERT OR DELETE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.trg_role_directory();

-- New signups: profile + guest role, privacy choices from signup form
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url, show_name, show_photo, show_links)
  VALUES (NEW.id,
    left(COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''), 100),
    left(NEW.raw_user_meta_data->>'avatar_url', 500),
    COALESCE((NEW.raw_user_meta_data->>'show_name')::boolean, true),
    COALESCE((NEW.raw_user_meta_data->>'show_photo')::boolean, false),
    COALESCE((NEW.raw_user_meta_data->>'show_links')::boolean, false));
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'guest');
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- APPLICATIONS: now tied to a signed-in user, reviewed by staff
ALTER TABLE public.applications
  ADD COLUMN user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  ADD COLUMN resume_path text,
  ADD COLUMN review_notes text,
  ADD COLUMN score integer CHECK (score IS NULL OR score BETWEEN 0 AND 100),
  ADD COLUMN reviewed_by uuid,
  ADD COLUMN reviewed_at timestamptz;
CREATE INDEX applications_user_id_idx ON public.applications(user_id);
CREATE INDEX applications_status_idx ON public.applications(status);
DROP POLICY "Anyone can submit an application" ON public.applications;
REVOKE INSERT ON public.applications FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.applications TO authenticated;
CREATE POLICY "Users submit own application" ON public.applications FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND status = 'pending' AND review_notes IS NULL AND score IS NULL AND reviewed_by IS NULL);
CREATE POLICY "Users read own applications" ON public.applications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Staff read applications" ON public.applications FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff review applications" ON public.applications FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- SKILLS
CREATE TABLE public.skills (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL UNIQUE CHECK (char_length(name) <= 60), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.skills TO anon, authenticated; GRANT INSERT, UPDATE, DELETE ON public.skills TO authenticated; GRANT ALL ON public.skills TO service_role;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads skills" ON public.skills FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Staff manage skills" ON public.skills FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- EVENTS
CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 150),
  description text CHECK (description IS NULL OR char_length(description) <= 5000),
  kind text NOT NULL DEFAULT 'Hackathon' CHECK (kind IN ('Hackathon','Workshop','CTF','Talk','Other')),
  starts_at timestamptz NOT NULL,
  location text CHECK (location IS NULL OR char_length(location) <= 200),
  registration_url text CHECK (registration_url IS NULL OR char_length(registration_url) <= 300),
  result text CHECK (result IS NULL OR char_length(result) <= 300),
  is_win boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX events_starts_at_idx ON public.events(starts_at);
GRANT SELECT ON public.events TO anon, authenticated; GRANT INSERT, UPDATE, DELETE ON public.events TO authenticated; GRANT ALL ON public.events TO service_role;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads events" ON public.events FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Staff manage events" ON public.events FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE TABLE public.event_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_id)
);
CREATE INDEX event_registrations_user_idx ON public.event_registrations(user_id);
GRANT SELECT, INSERT, DELETE ON public.event_registrations TO authenticated; GRANT ALL ON public.event_registrations TO service_role;
ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own registrations" ON public.event_registrations FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY "Users register themselves" ON public.event_registrations FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users cancel own registration" ON public.event_registrations FOR DELETE TO authenticated USING (user_id = auth.uid() OR public.is_staff(auth.uid()));

-- TEAMS
CREATE TABLE public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  description text CHECK (description IS NULL OR char_length(description) <= 1000),
  event_id uuid REFERENCES public.events(id) ON DELETE SET NULL,
  lead_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  open_slots text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX teams_event_idx ON public.teams(event_id);
CREATE INDEX teams_lead_idx ON public.teams(lead_id);
GRANT SELECT ON public.teams TO anon, authenticated; GRANT INSERT, UPDATE, DELETE ON public.teams TO authenticated; GRANT ALL ON public.teams TO service_role;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads teams" ON public.teams FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Members create teams" ON public.teams FOR INSERT TO authenticated WITH CHECK (lead_id = auth.uid() AND public.is_member(auth.uid()));
CREATE POLICY "Lead or staff update team" ON public.teams FOR UPDATE TO authenticated USING (lead_id = auth.uid() OR public.is_staff(auth.uid())) WITH CHECK (lead_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY "Lead or staff delete team" ON public.teams FOR DELETE TO authenticated USING (lead_id = auth.uid() OR public.is_staff(auth.uid()));

CREATE TABLE public.team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  slot_role text CHECK (slot_role IS NULL OR char_length(slot_role) <= 40),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (team_id, user_id)
);
CREATE INDEX team_members_user_idx ON public.team_members(user_id);
GRANT SELECT ON public.team_members TO anon, authenticated; GRANT INSERT, UPDATE, DELETE ON public.team_members TO authenticated; GRANT ALL ON public.team_members TO service_role;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.is_team_lead(_team uuid, _uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.teams WHERE id = _team AND lead_id = _uid) $$;
REVOKE EXECUTE ON FUNCTION public.is_team_lead(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_team_lead(uuid, uuid) TO authenticated, service_role;
CREATE POLICY "Anyone reads team members" ON public.team_members FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Members join teams" ON public.team_members FOR INSERT TO authenticated WITH CHECK ((user_id = auth.uid() AND public.is_member(auth.uid())) OR public.is_team_lead(team_id, auth.uid()) OR public.is_staff(auth.uid()));
CREATE POLICY "Lead or staff update team members" ON public.team_members FOR UPDATE TO authenticated USING (public.is_team_lead(team_id, auth.uid()) OR public.is_staff(auth.uid()));
CREATE POLICY "Leave or remove team members" ON public.team_members FOR DELETE TO authenticated USING (user_id = auth.uid() OR public.is_team_lead(team_id, auth.uid()) OR public.is_staff(auth.uid()));

-- PROJECTS
CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{2,80}$'),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  summary text NOT NULL DEFAULT '' CHECK (char_length(summary) <= 300),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 10000),
  category text NOT NULL DEFAULT 'Web' CHECK (category IN ('Web','AI/ML','Hardware','Security','Mobile','Other')),
  stack text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','Shipped','Seeking contributors')),
  github_url text CHECK (github_url IS NULL OR char_length(github_url) <= 300),
  demo_url text CHECK (demo_url IS NULL OR char_length(demo_url) <= 300),
  cover_url text CHECK (cover_url IS NULL OR char_length(cover_url) <= 500),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX projects_owner_idx ON public.projects(owner_id);
CREATE INDEX projects_published_idx ON public.projects(is_published, created_at DESC);
GRANT SELECT ON public.projects TO anon, authenticated; GRANT INSERT, UPDATE, DELETE ON public.projects TO authenticated; GRANT ALL ON public.projects TO service_role;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.project_contributors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text CHECK (role IS NULL OR char_length(role) <= 40),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, user_id)
);
CREATE INDEX project_contributors_user_idx ON public.project_contributors(user_id);
GRANT SELECT ON public.project_contributors TO anon, authenticated; GRANT INSERT, DELETE ON public.project_contributors TO authenticated; GRANT ALL ON public.project_contributors TO service_role;
ALTER TABLE public.project_contributors ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_project_member(_project uuid, _uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.projects WHERE id = _project AND owner_id = _uid)
      OR EXISTS (SELECT 1 FROM public.project_contributors WHERE project_id = _project AND user_id = _uid) $$;
CREATE OR REPLACE FUNCTION public.is_project_published(_project uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.projects WHERE id = _project AND is_published) $$;
CREATE OR REPLACE FUNCTION public.is_project_owner(_project uuid, _uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.projects WHERE id = _project AND owner_id = _uid) $$;
REVOKE EXECUTE ON FUNCTION public.is_project_member(uuid, uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.is_project_owner(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_project_member(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_project_owner(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_project_published(uuid) TO anon, authenticated, service_role;

CREATE POLICY "Anyone reads published projects" ON public.projects FOR SELECT TO anon, authenticated USING (is_published);
CREATE POLICY "Owners and staff read projects" ON public.projects FOR SELECT TO authenticated USING (owner_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY "Members propose projects" ON public.projects FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid() AND public.is_member(auth.uid()) AND (is_published = false OR public.is_staff(auth.uid())));
CREATE POLICY "Owners and staff update projects" ON public.projects FOR UPDATE TO authenticated USING (owner_id = auth.uid() OR public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()) OR (owner_id = auth.uid()));
CREATE POLICY "Owners and staff delete projects" ON public.projects FOR DELETE TO authenticated USING (owner_id = auth.uid() OR public.is_staff(auth.uid()));

-- owners cannot self-publish; only staff flip is_published
CREATE OR REPLACE FUNCTION public.trg_projects_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.is_published IS DISTINCT FROM OLD.is_published AND NOT public.is_staff(auth.uid()) AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'Only core or admin can publish projects';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER projects_guard BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.trg_projects_guard();

CREATE POLICY "Anyone reads contributors of published projects" ON public.project_contributors FOR SELECT TO anon, authenticated USING (public.is_project_published(project_id));
CREATE POLICY "Project members and staff read contributors" ON public.project_contributors FOR SELECT TO authenticated USING (public.is_project_member(project_id, auth.uid()) OR public.is_staff(auth.uid()));
CREATE POLICY "Owner or staff add contributors" ON public.project_contributors FOR INSERT TO authenticated WITH CHECK (public.is_project_owner(project_id, auth.uid()) OR public.is_staff(auth.uid()));
CREATE POLICY "Owner, staff or self remove contributor" ON public.project_contributors FOR DELETE TO authenticated USING (user_id = auth.uid() OR public.is_project_owner(project_id, auth.uid()) OR public.is_staff(auth.uid()));

-- TASKS (kanban)
CREATE TABLE public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  details text CHECK (details IS NULL OR char_length(details) <= 2000),
  status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','doing','done')),
  assignee_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  position integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tasks_project_idx ON public.tasks(project_id, status, position);
CREATE INDEX tasks_assignee_idx ON public.tasks(assignee_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tasks TO authenticated; GRANT ALL ON public.tasks TO service_role;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Project members manage tasks" ON public.tasks FOR ALL TO authenticated
  USING (public.is_project_member(project_id, auth.uid()) OR public.is_staff(auth.uid()))
  WITH CHECK (public.is_project_member(project_id, auth.uid()) OR public.is_staff(auth.uid()));

-- PROBLEMS
CREATE TABLE public.problems (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 150),
  brief text NOT NULL DEFAULT '' CHECK (char_length(brief) <= 5000),
  difficulty text NOT NULL DEFAULT 'Medium' CHECK (difficulty IN ('Easy','Medium','Hard')),
  tags text[] NOT NULL DEFAULT '{}',
  points integer NOT NULL DEFAULT 100 CHECK (points BETWEEN 0 AND 10000),
  status text NOT NULL DEFAULT 'Open' CHECK (status IN ('Open','In Progress','Solved')),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX problems_status_idx ON public.problems(status);
GRANT SELECT ON public.problems TO anon, authenticated; GRANT INSERT, UPDATE, DELETE ON public.problems TO authenticated; GRANT ALL ON public.problems TO service_role;
ALTER TABLE public.problems ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads problems" ON public.problems FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Staff manage problems" ON public.problems FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE TABLE public.submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  problem_id uuid NOT NULL REFERENCES public.problems(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 10000),
  repo_url text CHECK (repo_url IS NULL OR char_length(repo_url) <= 300),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected')),
  awarded_points integer NOT NULL DEFAULT 0,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX submissions_problem_idx ON public.submissions(problem_id);
CREATE INDEX submissions_user_idx ON public.submissions(user_id);
GRANT SELECT, INSERT, UPDATE ON public.submissions TO authenticated; GRANT ALL ON public.submissions TO service_role;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or staff read submissions" ON public.submissions FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY "Members submit solutions" ON public.submissions FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND public.is_member(auth.uid()) AND status = 'pending' AND awarded_points = 0 AND reviewed_by IS NULL);
CREATE POLICY "Staff review submissions" ON public.submissions FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- BADGES
CREATE TABLE public.badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.badges TO anon, authenticated; GRANT INSERT, UPDATE, DELETE ON public.badges TO authenticated; GRANT ALL ON public.badges TO service_role;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads badges" ON public.badges FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage badges" ON public.badges FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
INSERT INTO public.badges (code, name, description) VALUES
  ('first_solve','First Solve','Solved a first problem on the Problem Board'),
  ('problem_hunter','Problem Hunter','Solved 10 problems'),
  ('shipper','Shipper','Contributed to a shipped project'),
  ('team_player','Team Player','Competed in a hackathon with a Tantal team'),
  ('hackathon_winner','Hackathon Winner','Won a hackathon with a Tantal team'),
  ('mentor','Mentor','Ran a workshop or mentored new members');

CREATE TABLE public.user_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  badge_id uuid NOT NULL REFERENCES public.badges(id) ON DELETE CASCADE,
  awarded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, badge_id)
);
CREATE INDEX user_badges_badge_idx ON public.user_badges(badge_id);
GRANT SELECT ON public.user_badges TO anon, authenticated; GRANT INSERT, DELETE ON public.user_badges TO authenticated; GRANT ALL ON public.user_badges TO service_role;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads badges of listed members" ON public.user_badges FOR SELECT TO anon, authenticated USING (EXISTS (SELECT 1 FROM public.member_directory d WHERE d.user_id = user_badges.user_id));
CREATE POLICY "Users read own badges" ON public.user_badges FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Staff award badges" ON public.user_badges FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff revoke badges" ON public.user_badges FOR DELETE TO authenticated USING (public.is_staff(auth.uid()));

-- POSTS (blog/resources) and COMMENTS
CREATE TABLE public.posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{2,100}$'),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 150),
  excerpt text NOT NULL DEFAULT '' CHECK (char_length(excerpt) <= 300),
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 50000),
  kind text NOT NULL DEFAULT 'post' CHECK (kind IN ('post','roadmap','tutorial','announcement')),
  author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_published boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX posts_published_idx ON public.posts(is_published, published_at DESC);
CREATE INDEX posts_author_idx ON public.posts(author_id);
GRANT SELECT ON public.posts TO anon, authenticated; GRANT INSERT, UPDATE, DELETE ON public.posts TO authenticated; GRANT ALL ON public.posts TO service_role;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads published posts" ON public.posts FOR SELECT TO anon, authenticated USING (is_published);
CREATE POLICY "Staff read all posts" ON public.posts FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff manage posts" ON public.posts FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE TABLE public.comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type text NOT NULL CHECK (target_type IN ('problem','post')),
  target_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX comments_target_idx ON public.comments(target_type, target_id, created_at);
CREATE INDEX comments_user_idx ON public.comments(user_id);
GRANT SELECT ON public.comments TO anon, authenticated; GRANT INSERT, DELETE ON public.comments TO authenticated; GRANT ALL ON public.comments TO service_role;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads comments" ON public.comments FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Members comment as themselves" ON public.comments FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND public.is_member(auth.uid()));
CREATE POLICY "Authors and staff delete comments" ON public.comments FOR DELETE TO authenticated USING (user_id = auth.uid() OR public.is_staff(auth.uid()));

-- NOTIFICATIONS
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 150),
  body text CHECK (body IS NULL OR char_length(body) <= 1000),
  link text CHECK (link IS NULL OR char_length(link) <= 300),
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON public.notifications(user_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.notifications TO authenticated; GRANT UPDATE (read_at) ON public.notifications TO authenticated; GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own notifications" ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users mark own notifications read" ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users delete own notifications" ON public.notifications FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Staff send notifications" ON public.notifications FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));

-- AUDIT LOG
CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL,
  action text NOT NULL CHECK (char_length(action) <= 100),
  entity text NOT NULL CHECK (char_length(entity) <= 60),
  entity_id uuid,
  details jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_created_idx ON public.audit_log(created_at DESC);
CREATE INDEX audit_log_actor_idx ON public.audit_log(actor_id);
GRANT SELECT, INSERT ON public.audit_log TO authenticated; GRANT ALL ON public.audit_log TO service_role;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read audit log" ON public.audit_log FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Staff write own audit entries" ON public.audit_log FOR INSERT TO authenticated WITH CHECK (actor_id = auth.uid() AND public.is_staff(auth.uid()));

-- Live updates for public content and own notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.member_directory, public.projects, public.problems, public.events, public.posts, public.comments, public.notifications;
