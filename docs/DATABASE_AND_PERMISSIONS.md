# Database Architecture & Permission System

Tantal Club uses **Supabase managed PostgreSQL** with Row Level Security (RLS), column-level `UPDATE` privileges, `SECURITY DEFINER` stored procedures, and automatic synchronization triggers.

## Migration Sequence

1. `0000_migration.sql` — Public `applications` and `contact_messages` intake tables.
2. `0001_tighten_contact_messages_policy.sql` — Input validation constraints for contact submissions.
3. `0002_phase1_schema_roles_rls.sql` — Core identity (`profiles`, `user_roles`, `member_directory`), recruitment links, `skills`, `events`, `teams`, `projects`, `tasks`, `problems`, `submissions`, `badges`, `user_badges`, `posts`, `comments`, `notifications`, and `audit_log`.
4. `0003_owner_admin_bootstrap.sql` — Bootstraps the owner admin email cleanly.
5. `0004_staff_read_contact_messages.sql` — Grants `SELECT` on `contact_messages` exclusively to staff (`admin` / `core`).
6. `0005_extend_app_roles.sql` — Extends `public.app_role` enum with `domain_lead`, `mentor`, `applicant`, and `alumni` *(must commit before `0006`)*.
7. `0006_tantal_platform.sql` — Full-stack normalized schema extensions, RLS guards, atomic RPCs, and live stats/analytics functions.

---

## Core Relational Entities (`0005` + `0006`)

| Area | Tables | Purpose |
| --- | --- | --- |
| Identity & Lifecycle | `profiles`, `user_roles`, `domains`, `membership_records`, `member_directory` | Member IDs (`TNT-YYYY-NNNN`), primary domain, privacy controls, and audited lifecycle (`applicant` -> `accepted` -> `active` -> `inactive` / `alumni`). |
| Recruitment | `applications`, `application_reviews` | Draft/submit lifecycle, duplicate-active unique partial indexes, consent flag, and private 6-criteria rubric reviews (`admin`/`core`/`domain_lead` only). |
| Career & Skills | `skills`, `member_skills`, `learning_paths`, `learning_modules`, `learning_enrollments`, `learning_progress`, `mentor_assignments`, `mentorship_requests`, `mentorship_sessions`, `opportunities` | Evidence-tagged skills (`self_reported` vs `mentor_verified`), pathways & milestones, 1-on-1 mentorship tracking, and verified opportunities. |
| Operations | `projects`, `project_join_requests`, `milestones`, `tasks`, `project_documents`, `teams`, `team_members` | Multi-stage project collaboration workspaces with owner/lead task & milestone management. |
| Challenges | `problems`, `problem_claims`, `submissions`, `submission_reviews` | Exclusive concurrency-safe claims and reviewed submissions. |
| Events | `events`, `event_registrations`, `attendance`, `event_feedback` | Capacity-aware registration with waitlists, check-in code verification, and feedback. |
| Engagement | `announcements`, `discussions`, `discussion_comments`, `notifications`, `notification_preferences`, `points_ledger`, `badges`, `user_badges`, `newsletter_subscribers`, `platform_settings`, `audit_log` | Targeted broadcasts, team discussions, deduped ledger points, CMS settings, and immutable audit trail. |

---

## Security & Anti-Escalation Guarantees

- **No self-promotion**: Authenticated users can update personal profile fields only via explicit column-level `GRANT UPDATE (...) ON public.profiles`. Sensitive fields (`points`, `member_code`, `membership_status`) and `user_roles` are blocked from client mutation.
- **Role checks in DB**: Postgres helper functions (`is_admin`, `is_staff`, `is_domain_lead`, `is_mentor_or_staff`, `is_member`) are `SECURITY DEFINER` with locked `search_path = public`.
- **Reviewer privacy**: `application_reviews.private_notes` and reviewer scores are readable strictly by staff/domain leads.
- **Anonymous form privacy**: Visitors can `INSERT` to `contact_messages`, `newsletter_subscribers`, and `applications` (with `consent_given = true`), while anonymous `SELECT` on personal submissions stays disabled.
- **Concurrent exclusive claims**: `claim_problem()` uses `SELECT ... FOR UPDATE` combined with partial unique index `problem_claims_exclusive_uidx` so two users can never doubly claim an exclusive challenge.
- **Immutable points integrity**: Direct edits to `profiles.points` are forbidden. Points flow exclusively through `points_ledger` via `award_points()` / `reverse_points_entry()` RPCs with partial unique index `points_ledger_dedup_uidx` preventing duplicate qualifying awards.
