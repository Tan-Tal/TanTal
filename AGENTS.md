# Tantal Club project guidance

- The application uses TanStack Start, React, TypeScript, and Supabase.
- Public showcase content (projects, problems, events, and members) is maintained in `src/lib/club-data.ts`.
- Public forms submit with the anonymous Supabase client. Preserve their privacy and the database policies that prevent anonymous reads.
- The default theme is dark; dark values live in `:root`, and the lime accent uses `--primary`.
- Keep changes focused, preserve existing routing and database behavior, and run relevant tests, lint, and builds.
- Do not hand-edit generated route trees or other generated files.
