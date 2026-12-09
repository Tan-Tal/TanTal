<div align="center">

# ⚡ Tantal Club

**Build. Compete. Dominate.**

*Full-stack student club operating system & career development platform.*

![TanStack Start](https://img.shields.io/badge/TanStack_Start-000000?style=flat-square&logo=react&logoColor=white)
![React 19](https://img.shields.io/badge/React_19-149ECA?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)

</div>

---

## ✨ Platform Capabilities

- **Public Showcase & Live CMS** — Dynamic Hero, About, Projects (`/projects`), Leaderboard (`/team`), and Public Portfolios (`/portfolio/$id`) powered by Supabase + live stats (`get_public_club_stats`).
- **Recruitment ATS** — 4-step `/apply` intake with draft saving, consent, duplicate guard, 6-criteria review rubrics, interview scheduling, and one-click member onboarding (`TNT-YYYY-NNNN`).
- **Project Workspaces & Squads** — Propose projects, request to join, collaborate on milestones, tasks, documents, and hackathon teams (`/projects/$slug`, `/events`).
- **Problem Board & Points Ledger** — Database-locked exclusive challenge claims (`claim_problem`), solution submissions, lead reviews, and deduplicated points ledger awards (`/problems`).
- **Events & Check-In** — IST (`Asia/Kolkata`) scheduling, capacity waitlists, `.ics` calendar export, event check-in codes, and post-event feedback (`/events`).
- **Career Ecosystem** — Domain learning pathways, evidence-tagged skill tracking (`self_reported` vs `mentor_verified`), 1-on-1 mentorship, and verified opportunities (`/career`).
- **Member Dashboard & Admin Console** — Role-based console (`/dashboard`) with analytics charts, member lifecycle transitions, CSV export, notifications, discussions, and immutable audit logs.

---

## 📚 Documentation

- Setup, Supabase migrations (`0005` + `0006`), Vercel deployment, and Admin Onboarding: [docs/SETUP_AND_DEPLOYMENT.md](docs/SETUP_AND_DEPLOYMENT.md)
- Database Schema, RLS, Atomic RPCs, and Permission Model: [docs/DATABASE_AND_PERMISSIONS.md](docs/DATABASE_AND_PERMISSIONS.md)

---

## 🚀 Quick Start

```sh
# 1. Install dependencies
bun install

# 2. Configure environment variables
cp .env.example .env

# 3. Run checks and development server
bun run test
bun run dev
```
