-- ============================================================================
-- OPTIONAL DEVELOPMENT / DEMO SEED DATA FOR TANTAL CLUB
-- Clearly isolated from production migrations. Do NOT claim demo entries as
-- genuine club historical accomplishments.
-- Requires: 0000 - 0006 migrations applied.
-- ============================================================================

-- Demo Problem Board Challenges (Open / Solved)
INSERT INTO public.problems (problem_code, title, brief, deliverables, difficulty, tags, required_skills, points, status, participation_mode, is_exclusive)
VALUES
  ('P-201', '[Demo] Campus Queue Time Forecaster', 'Estimate real-time dining & service queue wait times from anonymized check-in bursts.', 'Git repo + benchmark notebook + REST API spec', 'Medium', ARRAY['ML','Time Series'], ARRAY['Python'], 150, 'Open', 'individual', true),
  ('P-202', '[Demo] Offline-First Event Check-In Sync', 'Build an IndexedDB queue that reconciles QR event attendance offline and resolves conflicts.', 'Working React hook + test suite', 'Hard', ARRAY['Web','Local-First'], ARRAY['TypeScript','React'], 250, 'Open', 'team', false),
  ('P-203', '[Demo] Lab Equipment Scheduler Bot', 'Prevent double-booking lab hardware slots via conflict checks and Discord/web alerts.', 'Design doc + MVP script', 'Easy', ARRAY['Automation','Backend'], ARRAY['Node.js'], 90, 'Open', 'individual', true)
ON CONFLICT (problem_code) DO NOTHING;

-- Demo Learning Pathways & Starter Modules
WITH inserted_paths AS (
  INSERT INTO public.learning_paths (slug, title, description, difficulty, required_skills, completion_criteria, is_published)
  VALUES
    ('fullstack-systems-demo', '[Demo] Full-Stack Systems Builder', 'Go from TypeScript React UI patterns to relational PostgreSQL schemas, RLS security, and production Vercel deployments.', 'Intermediate', ARRAY['TypeScript','React','PostgreSQL'], 'Complete all 3 modules and link a shipped project PR.', true),
    ('applied-ai-engineering-demo', '[Demo] Applied AI & Evaluation', 'Design reliable retrieval pipelines, model evaluation harnesses, and latency-budgeted inference services.', 'Intermediate', ARRAY['Python','PyTorch'], 'Build and evaluate a benchmark dataset pipeline.', true)
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
  RETURNING id, slug
)
INSERT INTO public.learning_modules (path_id, title, description, module_type, position, points_reward)
SELECT p.id, m.title, m.description, m.module_type, m.pos, m.pts
FROM inserted_paths p
JOIN (
  VALUES
    ('fullstack-systems-demo', 'Relational Schema & RLS Foundations', 'Design normalized tables and test row-level isolation.', 'resource', 1, 20),
    ('fullstack-systems-demo', 'Atomic Concurrency & Optimistic UI', 'Implement lock-safe problem claims and live realtime invalidation.', 'milestone', 2, 40),
    ('fullstack-systems-demo', 'Ship Your Capstone Feature', 'Submit a repository PR implementing a real user workflow.', 'assignment', 3, 60),
    ('applied-ai-engineering-demo', 'Evaluation Harness Basics', 'Build deterministic accuracy checks before prompt tuning.', 'resource', 1, 20),
    ('applied-ai-engineering-demo', 'Structured Retrieval Lab', 'Chunk, index, and cite real technical documents cleanly.', 'assignment', 2, 50)
) AS m(slug, title, description, module_type, pos, pts)
  ON p.slug = m.slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.learning_modules lm WHERE lm.path_id = p.id AND lm.title = m.title
);

-- Demo Upcoming Event (IST Asia/Kolkata friendly timestamp)
INSERT INTO public.events (title, description, kind, organizer, starts_at, location, capacity, eligibility, checkin_code, is_published)
SELECT
  '[Demo] Tantal Architecture & Security Workshop',
  'Hands-on walkthrough of PostgreSQL RLS policies, TanStack Start server functions, and production debugging.',
  'Workshop',
  'Tantal Core Engineering',
  now() + interval '14 days',
  'Innovation Hub · Room 204',
  100,
  'Open to all students & applicants',
  'TANTALDEMO',
  true
WHERE NOT EXISTS (
  SELECT 1 FROM public.events WHERE title = '[Demo] Tantal Architecture & Security Workshop'
);

-- Demo Verified Opportunity
INSERT INTO public.opportunities (title, description, organizer, category, eligibility, deadline, apply_url, is_verified, is_published)
SELECT
  '[Demo] Open Source Systems Fellowship',
  'Summer mentorship stipend working alongside maintainers on developer infrastructure.',
  'Demo Foundation',
  'Internship',
  'Undergraduate & postgraduate students',
  now() + interval '30 days',
  'https://summerofcode.withgoogle.com/',
  true,
  true
WHERE NOT EXISTS (
  SELECT 1 FROM public.opportunities WHERE title = '[Demo] Open Source Systems Fellowship'
);
