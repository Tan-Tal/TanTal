import fs from "node:fs";
import path from "node:path";
import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { PUBLIC_EVENT_COLUMNS } from "@/lib/operations";
import { applyThemePreference } from "@/components/site/SiteHeader";
import {
  highestRole,
  isDomainLeadRole,
  isMemberRole,
  isMentorRole,
  isStaffRole,
} from "@/hooks/use-auth";
import { buildCsv, sanitizeCsvCell } from "@/lib/csv";
import { formatKolkataDateTime, generateIcsEvent } from "@/lib/datetime";
import {
  applicationDraftSchema,
  applicationSchema,
  eventSchema,
  memberSkillSchema,
  opportunitySchema,
  pointsAwardSchema,
  problemSchema,
  projectSchema,
  rubricReviewSchema,
} from "@/lib/forms";
import { routeTree } from "@/routeTree.gen";

describe("Platform Routes", () => {
  it("resolves all public, portal, portfolio, and auth routes", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    for (const url of [
      "/",
      "/about",
      "/projects",
      "/projects/campus-mesh",
      "/problems",
      "/events",
      "/career",
      "/team",
      "/portfolio/TNT-2026-1001",
      "/apply",
      "/contact",
      "/auth",
      "/reset-password",
      "/dashboard",
      "/unsubscribe",
    ]) {
      const matches = router.matchRoutes(url);
      expect(matches.length).toBeGreaterThan(1);
    }
  });
});

describe("RBAC Helpers", () => {
  it("resolves highest role in strict hierarchy order", () => {
    expect(highestRole(["guest", "member", "core"])).toBe("core");
    expect(highestRole(["member", "domain_lead", "admin"])).toBe("admin");
    expect(highestRole(["applicant", "alumni"])).toBe("alumni");
    expect(highestRole([])).toBe("guest");
  });

  it("enforces separation between guests, members, mentors, domain leads, and staff", () => {
    expect(isStaffRole(["admin"])).toBe(true);
    expect(isStaffRole(["core"])).toBe(true);
    expect(isStaffRole(["domain_lead"])).toBe(false);
    expect(isStaffRole(["member"])).toBe(false);
    expect(isStaffRole(["guest"])).toBe(false);

    expect(isDomainLeadRole(["domain_lead"])).toBe(true);
    expect(isDomainLeadRole(["mentor"])).toBe(false);

    expect(isMentorRole(["mentor"])).toBe(true);
    expect(isMentorRole(["member"])).toBe(false);

    expect(isMemberRole(["alumni"])).toBe(true);
    expect(isMemberRole(["applicant"])).toBe(false);
    expect(isMemberRole(["guest"])).toBe(false);
  });
});

describe("Validation & Anti-Tampering Schemas", () => {
  it("requires explicit consent and valid lengths on recruitment submissions", () => {
    const missingConsent = applicationSchema.safeParse({
      full_name: "Asha Rao",
      email: "asha@example.edu",
      year_of_study: "2nd year",
      department: "CSE",
      preferred_domain_id: "",
      skills: "TypeScript, PostgreSQL",
      interests: ["Systems"],
      github_url: "https://github.com/asha",
      portfolio_url: "",
      previous_work: "Built a CLI tool",
      why_join: "I want to build production open-source tools and compete with a strong team.",
      learning_goals: "Distributed systems",
      challenge_answer:
        "I would inspect connection pool exhaustion, add Redis read caching, and rate-limit bursts.",
      consent_given: false,
    });
    expect(missingConsent.success).toBe(false);

    const draftOk = applicationDraftSchema.safeParse({
      full_name: "Asha Rao",
      email: "asha@example.edu",
      year_of_study: "",
      department: "",
      preferred_domain_id: "",
      skills: "",
      interests: [],
      github_url: "",
      portfolio_url: "",
      previous_work: "",
      why_join: "",
      learning_goals: "",
      challenge_answer: "",
      consent_given: false,
    });
    expect(draftOk.success).toBe(true);
  });

  it("validates project slugs, problem points, rubric scores, and evidence skills", () => {
    expect(
      projectSchema.safeParse({
        slug: "Invalid Slug!",
        title: "Test",
        summary: "Valid summary here",
        description: "Detailed description of the project.",
        objectives: "",
        category: "Web",
        domain_id: "",
        status: "Proposed",
        stack: ["React"],
        github_url: "",
        demo_url: "",
        is_recruiting: true,
      }).success,
    ).toBe(false);

    expect(
      pointsAwardSchema.safeParse({
        user_id: "00000000-0000-0000-0000-000000000001",
        points: 0,
        source_type: "competition",
        reason: "Zero not allowed",
        season: "2026-27",
      }).success,
    ).toBe(false);

    expect(
      rubricReviewSchema.safeParse({
        problem_solving: 11,
        creativity: 5,
        learning_potential: 5,
        communication: 5,
        collaboration: 5,
        relevant_skills: 5,
        recommendation: "yes",
        private_notes: "",
        public_feedback: "",
      }).success,
    ).toBe(false);

    expect(
      memberSkillSchema.safeParse({
        skill_id: "00000000-0000-0000-0000-000000000001",
        proficiency: "advanced",
        evidence_type: "mentor_verified",
        evidence_url: "",
        evidence_notes: "",
      }).success,
    ).toBe(false);

    expect(
      problemSchema.safeParse({
        title: "Distributed Lock Lab",
        brief: "Implement lease-based distributed locking with fencing tokens.",
        deliverables: "Git repo + benchmark",
        difficulty: "Hard",
        points: 300,
        domain_id: "",
        participation_mode: "team",
        is_exclusive: false,
        tags: ["Systems"],
        required_skills: [],
        deadline: "",
      }).success,
    ).toBe(true);

    expect(
      eventSchema.safeParse({
        title: "Systems Design Workshop",
        description: "Deep dive into indexing",
        kind: "Workshop",
        organizer: "Tantal Core",
        starts_at: "2027-02-10T17:00",
        ends_at: "",
        registration_deadline: "",
        location: "Main Auditorium",
        capacity: 120,
        eligibility: "All",
        checkin_code: "TANTAL27",
        registration_url: "",
        resources_url: "",
        result: "",
        is_win: false,
      }).success,
    ).toBe(true);

    expect(
      opportunitySchema.safeParse({
        title: "Summer Fellowship",
        description: "Open-source engineering fellowship",
        organizer: "Tech Org",
        category: "Internship",
        eligibility: "Students",
        deadline: "",
        apply_url: "javascript:alert(1)",
        domain_id: "",
      }).success,
    ).toBe(false);
  });
});

describe("Timezone, Calendar ICS & Safe CSV Exports", () => {
  it("formats timestamps in Asia/Kolkata IST and generates valid ICS files", () => {
    const formatted = formatKolkataDateTime("2027-01-16T12:30:00.000Z");
    expect(formatted).toContain("IST");
    expect(formatted).toContain("06:00");

    const ics = generateIcsEvent({
      uid: "evt-1",
      title: "Tantal Hack, Night",
      description: "Build together",
      location: "Main Hall",
      startsAt: "2027-01-16T12:30:00.000Z",
    });
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("SUMMARY:Tantal Hack\\, Night");
    expect(ics).toContain("END:VCALENDAR");
  });

  it("prevents CSV formula injection cleanly", () => {
    expect(sanitizeCsvCell("=CMD('calc')")).toBe(`"'=CMD('calc')"`);
    const csv = buildCsv(["Name", "Formula"], [["Alice", "+1+1"]]);
    expect(csv).toContain(`"Alice","'+1+1"`);
  });
});

describe("Database Migration Security Constraints", () => {
  it("preserves database-level exclusivity, dedup points, and anti-escalation triggers in 0006", () => {
    const sqlPath = path.resolve(process.cwd(), "drizzle/migrations/0006_tantal_platform.sql");
    const sql = fs.readFileSync(sqlPath, "utf-8");
    expect(sql).toContain("problem_claims_exclusive_uidx");
    expect(sql).toContain("points_ledger_dedup_uidx");
    expect(sql).toContain("applications_one_active_per_user_uidx");
    expect(sql).toContain("trg_member_skills_guard");
    expect(sql).toContain("trg_applications_guard");
    expect(sql).toContain("REVOKE UPDATE ON public.profiles FROM authenticated");
    expect(sql).toContain("trg_membership_record_sync");

    const sql7 = fs.readFileSync(
      path.resolve(process.cwd(), "drizzle/migrations/0007_security_hardening_rls.sql"),
      "utf-8",
    );
    expect(sql7).toContain("REVOKE SELECT ON public.events FROM anon, authenticated");
    expect(sql7).toContain(
      "REVOKE INSERT, DELETE ON public.event_registrations FROM authenticated",
    );
    expect(sql7).toContain("membership_status");
    expect(PUBLIC_EVENT_COLUMNS).not.toContain("checkin_code");

    const sql8 = fs.readFileSync(
      path.resolve(process.cwd(), "drizzle/migrations/0008_workflow_integrity_rpcs.sql"),
      "utf-8",
    );
    expect(sql8).toContain("submit_problem_solution");
    expect(sql8).toContain("decide_project_join_request");
    expect(sql8).toContain("join_team");
  });
});

describe("UI & Accessibility Guards", () => {
  it("toggles dark/light classes cleanly and keeps skip-to-content / mobile nav attributes", () => {
    if (typeof document !== "undefined") {
      applyThemePreference("light");
      expect(document.documentElement.classList.contains("dark")).toBe(false);
      expect(document.documentElement.classList.contains("light")).toBe(true);
      applyThemePreference("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    }

    const rootSrc = fs.readFileSync(path.resolve(process.cwd(), "src/routes/__root.tsx"), "utf-8");
    expect(rootSrc).toContain('href="#main-content"');
    expect(rootSrc).toContain('id="main-content"');

    const headerSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/site/SiteHeader.tsx"),
      "utf-8",
    );
    expect(headerSrc).toContain('aria-controls="mobile-nav-menu"');
    expect(headerSrc).toContain('id="mobile-nav-menu"');

    const dashSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/routes/dashboard.tsx"),
      "utf-8",
    );
    expect(dashSrc).toContain('if (typeof window !== "undefined")');
    expect(dashSrc).toContain("beforeLoad");
  });
});
