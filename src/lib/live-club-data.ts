import { useQuery } from "@tanstack/react-query";
import { useLiveQuery } from "@/hooks/use-live";
import { supabase } from "@/integrations/supabase/client";
import {
  contactEmail as defaultContactEmail,
  events as fallbackEvents,
  members as fallbackMembers,
  problems as fallbackProblems,
  projects as fallbackProjects,
  type ClubEvent,
  type Member,
  type Problem,
  type Project,
} from "@/lib/club-data";
import { dbFrom, dbQuery, dbRpc } from "@/lib/db";
import type {
  AnnouncementRow,
  DomainRow,
  EventKind,
  ExtendedEventRow,
  ExtendedProblemRow,
  ExtendedProjectRow,
  LearningModuleRow,
  LearningPathRow,
  OpportunityRow,
  ProblemStatus,
  ProjectStatus,
  PublicClubStats,
} from "@/lib/platform-types";

export type LiveProject = Project & {
  id?: string;
  objectives?: string;
  domainId?: string | null;
  leadId?: string | null;
  ownerId?: string;
  demoUrl?: string | null;
  coverUrl?: string | null;
  isRecruiting?: boolean;
  isPublished?: boolean;
  achievements?: string[];
  isFallback?: boolean;
};

export type LiveProblem = {
  id: string;
  dbId: string | null;
  title: string;
  brief: string;
  deliverables: string;
  difficulty: Problem["difficulty"];
  tags: string[];
  requiredSkills: string[];
  points: number;
  status: ProblemStatus;
  domainId: string | null;
  deadline: string | null;
  participationMode: "individual" | "team";
  isExclusive: boolean;
  isFallback?: boolean;
};

export type LiveEvent = {
  id: string | null;
  title: string;
  description: string | null;
  date: string;
  endsAt: string | null;
  registrationDeadline: string | null;
  kind: EventKind;
  location: string;
  organizer: string | null;
  capacity: number | null;
  eligibility: string | null;
  registrationUrl: string | null;
  resourcesUrl: string | null;
  upcoming: boolean;
  result?: string;
  isWin: boolean;
  domainId: string | null;
  isFallback?: boolean;
};

export type LiveMember = Member & {
  userId?: string;
  avatarUrl?: string | null;
  githubUrl?: string | null;
  portfolioUrl?: string | null;
  linkedinUrl?: string | null;
  memberCode?: string | null;
  domainName?: string | null;
  joinedAt?: string;
  isFallback?: boolean;
};

export type HeroContent = {
  eyebrow: string;
  headline: string;
  headline_accent: string;
  subheadline: string;
  cta_primary: string;
  cta_secondary: string;
};

export type AboutContent = {
  eyebrow: string;
  title: string;
  intro: string;
  mission: string;
  vision: string;
};

export type RecruitmentSettings = {
  is_open: boolean;
  season: string;
  challenge_title: string;
  challenge_prompt: string;
};

export type ContactSettings = {
  email: string;
  discord_invite: string;
  campus_office: string;
};

const DEFAULT_HERO: HeroContent = {
  eyebrow: "$ ./tantal --recruit --season 2027",
  headline: "Build. Compete.",
  headline_accent: "Dominate.",
  subheadline:
    "Tantal is a student-led innovation community where builders form teams, ship meaningful projects, earn mentorship, and compete nationally.",
  cta_primary: "Join Tantal",
  cta_secondary: "Browse open problems",
};

const DEFAULT_ABOUT: AboutContent = {
  eyebrow: "about",
  title: "We train builders who win.",
  intro:
    "Tantal Club started as a small student builder collective. Today it operates as a structured ecosystem connecting projects, mentorship, technical challenges, and hackathon squads.",
  mission:
    "Help ambitious students develop technical, professional, entrepreneurial, and leadership abilities through practical building, mentoring, and competition.",
  vision:
    "An elite student-led innovation ecosystem whose members ship production work and excel in internships, research, hackathons, and startups.",
};

const DEFAULT_RECRUITMENT: RecruitmentSettings = {
  is_open: true,
  season: "2026-27",
  challenge_title: "Systems Diagnostics & Resilience Challenge",
  challenge_prompt:
    "Our campus fest website crashed when 5,000 students opened ticket sales simultaneously. Describe how you would find the root cause across frontend, backend, database, and caching — and what changes you would ship before next year.",
};

const DEFAULT_CONTACT: ContactSettings = {
  email: defaultContactEmail,
  discord_invite: "https://discord.com/channels/1578489440966287443/1578489625037504522",
  campus_office: "Student Innovation Center",
};

export function usePlatformSettings() {
  return useLiveQuery(["platform-settings"], ["platform_settings"], async () => {
    try {
      const rows = await dbQuery<Array<{ key: string; value: Record<string, unknown> }>>(
        dbFrom("platform_settings").select("key, value"),
      );
      const map = new Map(rows.map((r) => [r.key, r.value]));
      return {
        hero: { ...DEFAULT_HERO, ...(map.get("hero") ?? {}) } as HeroContent,
        about: { ...DEFAULT_ABOUT, ...(map.get("about") ?? {}) } as AboutContent,
        recruitment: {
          ...DEFAULT_RECRUITMENT,
          ...(map.get("recruitment") ?? {}),
        } as RecruitmentSettings,
        contact: { ...DEFAULT_CONTACT, ...(map.get("contact") ?? {}) } as ContactSettings,
      };
    } catch {
      return {
        hero: DEFAULT_HERO,
        about: DEFAULT_ABOUT,
        recruitment: DEFAULT_RECRUITMENT,
        contact: DEFAULT_CONTACT,
      };
    }
  });
}

export function usePublicStats() {
  return useQuery({
    queryKey: ["public-club-stats"],
    queryFn: async (): Promise<PublicClubStats | null> => {
      try {
        const rows = await dbRpc<PublicClubStats[]>("get_public_club_stats");
        return rows[0] ?? null;
      } catch {
        return null;
      }
    },
  });
}

export function useDomains() {
  return useQuery({
    queryKey: ["club-domains"],
    queryFn: async (): Promise<DomainRow[]> => {
      try {
        const rows = await dbQuery<DomainRow[]>(
          dbFrom("domains").select("*").eq("is_active", true).order("name", { ascending: true }),
        );
        return rows ?? [];
      } catch {
        return [];
      }
    },
  });
}

export function usePublicAnnouncements() {
  return useLiveQuery<AnnouncementRow[]>(["public-announcements"], ["announcements"], async () => {
    try {
      const rows = await dbQuery<AnnouncementRow[]>(
        dbFrom("announcements")
          .select("*")
          .eq("is_published", true)
          .eq("target_scope", "everyone")
          .order("is_pinned", { ascending: false })
          .order("published_at", { ascending: false })
          .limit(4),
      );
      return rows ?? [];
    } catch {
      return [];
    }
  });
}

export function usePublicOpportunities() {
  return useLiveQuery<OpportunityRow[]>(["public-opportunities"], ["opportunities"], async () => {
    try {
      const rows = await dbQuery<OpportunityRow[]>(
        dbFrom("opportunities")
          .select("*")
          .eq("is_published", true)
          .eq("is_verified", true)
          .order("deadline", { ascending: true }),
      );
      return rows ?? [];
    } catch {
      return [];
    }
  });
}

export function useLearningCatalog() {
  return useQuery({
    queryKey: ["learning-catalog"],
    queryFn: async (): Promise<{ paths: LearningPathRow[]; modules: LearningModuleRow[] }> => {
      try {
        const [paths, modules] = await Promise.all([
          dbQuery<LearningPathRow[]>(
            dbFrom("learning_paths")
              .select("*")
              .eq("is_published", true)
              .order("created_at", { ascending: false }),
          ),
          dbQuery<LearningModuleRow[]>(
            dbFrom("learning_modules").select("*").order("position", { ascending: true }),
          ),
        ]);
        return { paths: paths ?? [], modules: modules ?? [] };
      } catch {
        return { paths: [], modules: [] };
      }
    },
  });
}

export function useLiveProjects(): LiveProject[] {
  const { data } = useLiveQuery<LiveProject[]>(["live-projects"], ["projects"], async () => {
    try {
      const rows = await dbQuery<ExtendedProjectRow[]>(
        dbFrom("projects")
          .select("*")
          .eq("is_published", true)
          .neq("status", "Archived")
          .order("created_at", { ascending: false }),
      );

      if (!rows || rows.length === 0) {
        return fallbackProjects.map((p) => ({ ...p, isFallback: true }));
      }

      return rows.map((row) => ({
        id: row.id,
        slug: row.slug,
        title: row.title,
        summary: row.summary,
        description: row.description,
        objectives: row.objectives,
        stack: row.stack ?? [],
        status: row.status as Project["status"],
        category: row.category as Project["category"],
        domainId: row.domain_id,
        leadId: row.lead_id,
        ownerId: row.owner_id,
        github: row.github_url ?? "https://github.com/Tan-Tal",
        demoUrl: row.demo_url,
        coverUrl: row.cover_url,
        isRecruiting: row.is_recruiting,
        isPublished: row.is_published,
        achievements: row.achievements ?? [],
        contributors: [],
        isFallback: false,
      }));
    } catch {
      return fallbackProjects.map((p) => ({ ...p, isFallback: true }));
    }
  });

  return data ?? fallbackProjects.map((p) => ({ ...p, isFallback: true }));
}

export function useLiveProject(
  slug: string,
  initialProject: Project | null,
): { project: LiveProject | null; loading: boolean } {
  const { data, isLoading } = useLiveQuery<LiveProject | null>(
    ["live-project", slug],
    ["projects"],
    async () => {
      try {
        const row = await dbQuery<ExtendedProjectRow | null>(
          dbFrom("projects").select("*").eq("slug", slug).maybeSingle(),
        );
        if (!row) return initialProject ? { ...initialProject, isFallback: true } : null;

        const { data: contribRows } = await supabase
          .from("project_contributors")
          .select("user_id, role")
          .eq("project_id", row.id);

        const userIds = Array.from(
          new Set(
            [row.owner_id, row.lead_id, ...(contribRows ?? []).map((c) => c.user_id)].filter(
              Boolean,
            ),
          ),
        ) as string[];

        const namesMap = new Map<string, string>();
        if (userIds.length > 0) {
          const { data: dirRows } = await supabase
            .from("member_directory")
            .select("user_id, display_name")
            .in("user_id", userIds);
          for (const d of dirRows ?? []) {
            namesMap.set(d.user_id, d.display_name || "Tantal Member");
          }
        }

        const contributors = (contribRows ?? []).map((c) => {
          const name = namesMap.get(c.user_id) || "Team Contributor";
          return c.role ? `${name} (${c.role})` : name;
        });

        return {
          id: row.id,
          slug: row.slug,
          title: row.title,
          summary: row.summary,
          description: row.description,
          objectives: row.objectives,
          stack: row.stack ?? [],
          status: row.status as Project["status"],
          category: row.category as Project["category"],
          domainId: row.domain_id,
          leadId: row.lead_id,
          ownerId: row.owner_id,
          github: row.github_url ?? "https://github.com/Tan-Tal",
          demoUrl: row.demo_url,
          coverUrl: row.cover_url,
          isRecruiting: row.is_recruiting,
          isPublished: row.is_published,
          achievements: row.achievements ?? [],
          contributors,
          isFallback: false,
        };
      } catch {
        return initialProject ? { ...initialProject, isFallback: true } : null;
      }
    },
  );

  return {
    project:
      data !== undefined ? data : initialProject ? { ...initialProject, isFallback: true } : null,
    loading: initialProject === null && isLoading,
  };
}

export function useLiveProblems(): LiveProblem[] {
  const { data } = useLiveQuery<LiveProblem[]>(
    ["live-problems"],
    ["problems", "problem_claims"],
    async () => {
      try {
        const rows = await dbQuery<ExtendedProblemRow[]>(
          dbFrom("problems")
            .select("*")
            .neq("status", "Archived")
            .order("created_at", { ascending: false }),
        );

        if (!rows || rows.length === 0) {
          return fallbackProblems.map((p) => ({
            id: p.id,
            dbId: null,
            title: p.title,
            brief: p.brief,
            deliverables: "",
            difficulty: p.difficulty,
            tags: p.tags,
            requiredSkills: [],
            points: p.points,
            status: p.status,
            domainId: null,
            deadline: null,
            participationMode: "individual",
            isExclusive: true,
            isFallback: true,
          }));
        }

        return rows.map((row, idx) => ({
          id: row.problem_code ?? `P-${101 + idx}`,
          dbId: row.id,
          title: row.title,
          brief: row.brief,
          deliverables: row.deliverables ?? "",
          difficulty: row.difficulty,
          tags: row.tags ?? [],
          requiredSkills: row.required_skills ?? [],
          points: row.points,
          status: row.status,
          domainId: row.domain_id,
          deadline: row.deadline,
          participationMode: row.participation_mode ?? "individual",
          isExclusive: row.is_exclusive ?? true,
          isFallback: false,
        }));
      } catch {
        return fallbackProblems.map((p) => ({
          id: p.id,
          dbId: null,
          title: p.title,
          brief: p.brief,
          deliverables: "",
          difficulty: p.difficulty,
          tags: p.tags,
          requiredSkills: [],
          points: p.points,
          status: p.status,
          domainId: null,
          deadline: null,
          participationMode: "individual",
          isExclusive: true,
          isFallback: true,
        }));
      }
    },
  );

  return (
    data ??
    fallbackProblems.map((p) => ({
      id: p.id,
      dbId: null,
      title: p.title,
      brief: p.brief,
      deliverables: "",
      difficulty: p.difficulty,
      tags: p.tags,
      requiredSkills: [],
      points: p.points,
      status: p.status,
      domainId: null,
      deadline: null,
      participationMode: "individual",
      isExclusive: true,
      isFallback: true,
    }))
  );
}

const PUBLIC_EVENT_COLUMNS =
  "id, title, description, kind, domain_id, organizer, starts_at, ends_at, registration_deadline, location, capacity, eligibility, registration_url, resources_url, result, is_win, is_published, created_by, created_at, updated_at";

export function useLiveEvents(): LiveEvent[] {
  const { data } = useLiveQuery<LiveEvent[]>(["live-events"], ["events"], async () => {
    try {
      const rows = await dbQuery<ExtendedEventRow[]>(
        dbFrom("events")
          .select(PUBLIC_EVENT_COLUMNS)
          .eq("is_published", true)
          .order("starts_at", { ascending: true }),
      );

      if (!rows || rows.length === 0) {
        return fallbackEvents.map((e) => ({
          id: null,
          title: e.title,
          description: null,
          date: e.date,
          endsAt: null,
          registrationDeadline: null,
          kind: e.kind,
          location: e.location,
          organizer: "Tantal Club",
          capacity: null,
          eligibility: null,
          registrationUrl: null,
          resourcesUrl: null,
          upcoming: e.upcoming,
          ...(e.result ? { result: e.result } : {}),
          isWin: Boolean(e.result),
          domainId: null,
          isFallback: true,
        }));
      }

      const now = Date.now();
      return rows.map((row) => ({
        id: row.id,
        title: row.title,
        description: row.description,
        date: row.starts_at,
        endsAt: row.ends_at,
        registrationDeadline: row.registration_deadline,
        kind: row.kind,
        location: row.location ?? "TBA",
        organizer: row.organizer,
        capacity: row.capacity,
        eligibility: row.eligibility,
        registrationUrl: row.registration_url,
        resourcesUrl: row.resources_url,
        upcoming: new Date(row.starts_at).getTime() >= now,
        ...(row.result ? { result: row.result } : {}),
        isWin: row.is_win,
        domainId: row.domain_id,
        isFallback: false,
      }));
    } catch {
      return fallbackEvents.map((e) => ({
        id: null,
        title: e.title,
        description: null,
        date: e.date,
        endsAt: null,
        registrationDeadline: null,
        kind: e.kind,
        location: e.location,
        organizer: "Tantal Club",
        capacity: null,
        eligibility: null,
        registrationUrl: null,
        resourcesUrl: null,
        upcoming: e.upcoming,
        ...(e.result ? { result: e.result } : {}),
        isWin: Boolean(e.result),
        domainId: null,
        isFallback: true,
      }));
    }
  });

  return (
    data ??
    fallbackEvents.map((e) => ({
      id: null,
      title: e.title,
      description: null,
      date: e.date,
      endsAt: null,
      registrationDeadline: null,
      kind: e.kind,
      location: e.location,
      organizer: "Tantal Club",
      capacity: null,
      eligibility: null,
      registrationUrl: null,
      resourcesUrl: null,
      upcoming: e.upcoming,
      ...(e.result ? { result: e.result } : {}),
      isWin: Boolean(e.result),
      domainId: null,
      isFallback: true,
    }))
  );
}

export function useLiveMembers(): LiveMember[] {
  const { data } = useLiveQuery<LiveMember[]>(["live-members"], ["member_directory"], async () => {
    try {
      const rows = await dbQuery<
        Array<{
          user_id: string;
          display_name: string | null;
          avatar_url: string | null;
          github_url: string | null;
          portfolio_url: string | null;
          linkedin_url: string | null;
          skills: string[];
          role_label: string;
          points: number;
          member_code?: string | null;
          domain_name?: string | null;
          joined_at: string;
        }>
      >(dbFrom("member_directory").select("*").order("points", { ascending: false }));

      if (!rows || rows.length === 0) {
        return fallbackMembers.map((m) => ({ ...m, isFallback: true }));
      }

      return rows.map((row) => ({
        userId: row.user_id,
        name: row.display_name ?? "Tantal Member",
        role: row.role_label,
        skills: row.skills ?? [],
        points: row.points,
        avatarUrl: row.avatar_url,
        githubUrl: row.github_url,
        portfolioUrl: row.portfolio_url,
        linkedinUrl: row.linkedin_url,
        memberCode: row.member_code ?? null,
        domainName: row.domain_name ?? null,
        joinedAt: row.joined_at,
        isFallback: false,
      }));
    } catch {
      return fallbackMembers.map((m) => ({ ...m, isFallback: true }));
    }
  });

  return data ?? fallbackMembers.map((m) => ({ ...m, isFallback: true }));
}

export { fallbackEvents, fallbackMembers, fallbackProblems, fallbackProjects, type ClubEvent };
