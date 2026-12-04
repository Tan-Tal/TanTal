<div align="center">

# ⚡ Tantal Club

**Build. Compete. Dominate.**

*The official hub for Tantal Club — where student builders ship real projects, solve open challenges, and train for hackathons.*

![TanStack Start](https://img.shields.io/badge/TanStack_Start-000000?style=flat-square&logo=react&logoColor=white)
![React 19](https://img.shields.io/badge/React_19-149ECA?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)

</div>

---

## ✨ What's Inside

- **Project Showcase** — Browse active club builds across Web, AI/ML, Hardware, and Security (`/projects`)
- **Problem Board** — Open engineering challenges with difficulty tiers and points (`/problems`)
- **Events & Leaderboard** — Upcoming workshops, hackathons, and member rankings (`/events`, `/team`)
- **Applications & Auth** — Multi-step club recruitment form, contact form, and Supabase Google/Email sign-in (`/apply`, `/auth`)
- **Real-Time Sync** — Live updates via Supabase Realtime with automatic fallback to `src/lib/club-data.ts`

---

## 🚀 Quick Start

```sh
# 1. Install dependencies
bun install

# 2. Configure environment variables
cp .env.example .env

# 3. Run the dev server
bun run dev
```

<details>
<summary>Available scripts</summary>

| Command | Action |
| --- | --- |
| `bun run dev` | Start local development server |
| `bun run build` | Build production bundle (Nitro + Vercel ready) |
| `bun run preview` | Preview production build locally |
| `bun run lint` | Run ESLint |
| `bun run test` | Run Vitest test suite |

</details>

---

## 🤝 Contributing

1. Fork or create a feature branch from `main`
2. Keep showcase data in `src/lib/club-data.ts` and validate with `bun run test` & `bun run build`
3. Open a pull request — feel free to jump in and build!
