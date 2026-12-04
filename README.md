# Tantal Club

**Build. Compete. Dominate.**

Tantal Club is a student technology club where members build practical projects, tackle open problems, learn together, and form teams for events and hackathons. This repository contains the club's public website and its Supabase-backed forms and data services — feel free to start working on it!

## Features

- Club introduction, member application, and contact forms
- Project showcase with individual project pages
- Community problem board
- Events and hackathon information
- Team and leaderboard pages
- Google sign-in through Supabase Auth
- Live updates for supported Supabase tables
- Responsive dark interface

## Technology

- **Application:** React 19, TypeScript, TanStack Start, TanStack Router
- **Build and styling:** Vite, Tailwind CSS 4
- **Data and authentication:** Supabase (PostgreSQL, Auth, Realtime)
- **Database tooling:** Drizzle ORM and Drizzle Kit
- **UI:** Radix UI, Lucide, and shared components in `src/components/ui`
- **Quality:** ESLint, Prettier, Vitest, Testing Library

## Repository structure

```text
drizzle/                     Database schema and migrations
public/                      Static assets
src/
  components/                Site and reusable UI components
  hooks/                     Shared React hooks
  integrations/supabase/     Supabase clients and authentication helpers
  lib/                       Club content and application utilities
  routes/                    File-based pages and root application shell
  test/                      Test setup and routing tests
supabase/                    Supabase project configuration
```

## Local development

### Requirements

- [Bun](https://bun.sh/) (the repository's package manager)
- Node.js compatible with the versions required by the dependencies
- A Supabase project for database-backed forms, authentication, and realtime features

### Setup

1. Install dependencies:

   ```sh
   bun install
   ```

2. Copy `.env.example` to `.env` and set values for your Supabase project. Never commit `.env` or paste real keys into documentation.

   | Variable | Purpose |
   | --- | --- |
   | `VITE_SUPABASE_URL` | Supabase project URL exposed to the browser |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Public/publishable key exposed to the browser |
   | `SUPABASE_URL` | Supabase project URL used by server-side clients |
   | `SUPABASE_PUBLISHABLE_KEY` | Public/publishable key used by server-side clients and auth middleware |
   | `SUPABASE_SERVICE_ROLE_KEY` | Private server-only key for trusted administrative operations |
   | `DATABASE_URL` | PostgreSQL connection string used by Drizzle Kit |

   The example also includes optional server-only secrets for scheduled-request authentication and secret rotation. Keep service-role and scheduled-request secrets server-side. Configure Google as an enabled provider in Supabase Auth and allow your local application URL as a redirect URL.

3. Start the development server:

   ```sh
   bun run dev
   ```

4. Open the local URL printed by Vite.

### Project commands

```sh
bun run build       # Create a production build
bun run preview     # Preview the production build
bun run lint        # Run ESLint
bun run test        # Run the test suite
bun run format      # Format source files with Prettier
```

## Contributing

1. Create a focused branch for your change.
2. Keep changes scoped to the feature or fix, and add or update tests when behavior changes.
3. Run the relevant tests and `bun run lint`; run `bun run build` for application or configuration changes.
4. Open a pull request describing the change, validation performed, and any required environment or database setup.

Public showcase content is maintained in `src/lib/club-data.ts`. Public forms submit through the anonymous Supabase client; keep their privacy and database access policies intact. Coordinate database schema changes with the project maintainers and include reviewed migrations where appropriate.

## License

This project is distributed under **[choose a license]**. Until a license is selected and added to the repository, all rights are reserved by the copyright holder.
