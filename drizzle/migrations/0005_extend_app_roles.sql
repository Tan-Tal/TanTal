-- Run this migration BEFORE 0006_tantal_platform.sql so PostgreSQL commits
-- the new app_role enum values before policies and functions reference them.

ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'domain_lead';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'mentor';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'applicant';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'alumni';
