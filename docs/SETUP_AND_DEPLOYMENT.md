# Tantal Club Platform — Setup, Deployment & Admin Onboarding

## 1. Local Setup

1. Clone the repository and install dependencies (`bun install` or `npm install`).
2. Copy `.env.example` to `.env`:
   ```sh
   cp .env.example .env
   ```
3. Configure your Supabase project credentials in `.env`:
   - `VITE_SUPABASE_URL` & `SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` & `SUPABASE_PUBLISHABLE_KEY`
   - `VITE_SUPABASE_PROJECT_ID` & `SUPABASE_PROJECT_ID`
4. Optional integrations in `.env`:
   - `SUPABASE_SERVICE_ROLE_KEY`: Enables privileged CRON reminder dispatching.
   - `RESEND_API_KEY`, `EMAIL_FROM`, `CONTACT_NOTIFY_EMAIL`: Enables transactional decision and contact alert emails via Resend.
   - `LOVABLE_CRON_SECRET`: Protects `runEventRemindersCronServer` scheduled jobs.
5. Start the development server:
   ```sh
   bun run dev
   ```

---

## 2. Database Migration Order (Supabase SQL Editor)

If upgrading an existing Supabase instance that already has `0000`–`0003` applied:

1. Run `drizzle/migrations/0004_staff_read_contact_messages.sql` (if not run yet).
2. Run `drizzle/migrations/0005_extend_app_roles.sql` **by itself first** so PostgreSQL commits the new `app_role` enum values (`domain_lead`, `mentor`, `applicant`, `alumni`).
3. Run `drizzle/migrations/0006_tantal_platform.sql` to create all platform tables, columns, RLS policies, RPC functions, and realtime publications.
4. *(Optional development demo data only)* Run `drizzle/seed_demo.sql` to populate sample challenges, learning paths, workshops, and opportunities prefixed with `[Demo]`.

---

## 3. Deploying to Vercel

This project uses **TanStack Start + Nitro** with `vercel.json` (`"framework": "tanstack-start"`).

1. Connect the GitHub repository to Vercel.
2. Add the environment variables from `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, plus optional `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`, `CONTACT_NOTIFY_EMAIL`).
3. In **Supabase -> Authentication -> URL Configuration**:
   - Set **Site URL** to your production Vercel URL (`https://tan-tal-a32d.vercel.app`).
   - Add Redirect URLs: `https://tan-tal-a32d.vercel.app/**` and `http://localhost:3000/**`.
4. Trigger a Vercel deployment (`git push` auto-deploys `main`).

---

## 4. Administrator Onboarding Guide

1. Sign up and confirm your email at `/auth` (the email in `0003_owner_admin_bootstrap.sql` automatically receives `admin`). To bootstrap another owner email later, run in Supabase SQL Editor:
   ```sql
   INSERT INTO public.user_roles (user_id, role)
   SELECT id, 'admin' FROM auth.users WHERE lower(email) = 'you@example.com'
   ON CONFLICT DO NOTHING;
   ```
2. Sign in and open `/dashboard` -> **Admin Console**:
   - **Analytics & Audit**: Review live counts, domain distributions, recruitment funnel, and immutable audit logs.
   - **Applications**: Score applicants with the 6-criteria rubric, schedule interviews, and click **Accept & Onboard** to auto-generate their `TNT-YYYY-NNNN` Member ID and `member` role.
   - **Members & Roles**: Manage member lifecycle (`applicant`, `accepted`, `active`, `inactive`, `alumni`), assign roles, match mentors, and export directory CSVs.
   - **Operations CMS**: Moderate/publish projects, create Problem Board challenges, review submitted solutions, schedule events with attendance codes, create learning pathways, and verify submitted opportunities.
   - **Comms, Points & Site CMS**: Publish targeted announcements, record or reverse verified points, view contact & newsletter lists, and edit public Hero/About/Recruitment/Contact copy directly from the UI.
