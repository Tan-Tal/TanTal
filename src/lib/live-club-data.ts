import { useLiveQuery } from "@/hooks/use-live";
import { supabase } from "@/integrations/supabase/client";
import {
  events as fallbackEvents,
  members as fallbackMembers,
  problems as fallbackProblems,
  projects as fallbackProjects,
  type ClubEvent,
  type Member,
  type Problem,
  type Project,
} from "@/lib/club-data";

const projectCategories = new Set<Project["category"]>(["Web", "AI/ML", "Hardware", "Security"]);
const projectStatuses = new Set<Project["status"]>(["Active", "Shipped", "Seeking contributors"]);
const problemDifficulties = new Set<Problem["difficulty"]>(["Easy", "Medium", "Hard"]);
const problemStatuses = new Set<Problem["status"]>(["Open", "In Progress", "Solved"]);
const eventKinds = new Set<ClubEvent["kind"]>(["Hackathon", "Workshop", "CTF", "Talk"]);

function asProjectCategory(value: string): Project["category"] {
  return projectCategories.has(value as Project["category"])
    ? (value as Project["category"])
    : "Web";
}

function asProjectStatus(value: string): Project["status"] {
  return projectStatuses.has(value as Project["status"]) ? (value as Project["status"]) : "Active";
}

function asProblemDifficulty(value: string): Problem["difficulty"] {
  return problemDifficulties.has(value as Problem["difficulty"])
    ? (value as Problem["difficulty"])
    : "Medium";
}

function asProblemStatus(value: string): Problem["status"] {
  return problemStatuses.has(value as Problem["status"]) ? (value as Problem["status"]) : "Open";
}

function asEventKind(value: string): ClubEvent["kind"] {
  return eventKinds.has(value as ClubEvent["kind"]) ? (value as ClubEvent["kind"]) : "Hackathon";
}

export function useLiveProjects(): Project[] {
  const { data } = useLiveQuery<Project[]>(["live-projects"], ["projects"], async () => {
    const { data: rows, error } = await supabase
      .from("projects")
      .select("slug, title, summary, description, stack, status, category, github_url")
      .eq("is_published", true)
      .order("created_at", { ascending: false });

    if (error || !rows || rows.length === 0) return fallbackProjects;

    return rows.map((row) => ({
      slug: row.slug,
      title: row.title,
      summary: row.summary,
      description: row.description,
      stack: row.stack,
      status: asProjectStatus(row.status),
      category: asProjectCategory(row.category),
      github: row.github_url ?? "https://github.com/",
      contributors: [],
    }));
  });

  return data ?? fallbackProjects;
}

export function useLiveProject(
  slug: string,
  initialProject: Project | null,
): { project: Project | null; loading: boolean } {
  const { data, isLoading } = useLiveQuery<Project | null>(
    ["live-project", slug],
    ["projects"],
    async () => {
      const { data: row, error } = await supabase
        .from("projects")
        .select("slug, title, summary, description, stack, status, category, github_url")
        .eq("slug", slug)
        .eq("is_published", true)
        .maybeSingle();

      if (error || !row) return initialProject;

      return {
        slug: row.slug,
        title: row.title,
        summary: row.summary,
        description: row.description,
        stack: row.stack,
        status: asProjectStatus(row.status),
        category: asProjectCategory(row.category),
        github: row.github_url ?? "https://github.com/",
        contributors: initialProject?.contributors ?? [],
      };
    },
  );

  return {
    project: data !== undefined ? data : initialProject,
    loading: initialProject === null && isLoading,
  };
}

export function useLiveProblems(): Problem[] {
  const { data } = useLiveQuery<Problem[]>(["live-problems"], ["problems"], async () => {
    const { data: rows, error } = await supabase
      .from("problems")
      .select("id, title, brief, difficulty, tags, points, status")
      .order("created_at", { ascending: false });

    if (error || !rows || rows.length === 0) return fallbackProblems;

    return rows.map((row, idx) => ({
      id: `P-${101 + idx}`,
      title: row.title,
      brief: row.brief,
      difficulty: asProblemDifficulty(row.difficulty),
      tags: row.tags,
      points: row.points,
      status: asProblemStatus(row.status),
    }));
  });

  return data ?? fallbackProblems;
}

export function useLiveEvents(): ClubEvent[] {
  const { data } = useLiveQuery<ClubEvent[]>(["live-events"], ["events"], async () => {
    const { data: rows, error } = await supabase
      .from("events")
      .select("title, starts_at, kind, location, result")
      .order("starts_at", { ascending: true });

    if (error || !rows || rows.length === 0) return fallbackEvents;

    const now = Date.now();
    return rows.map((row) => ({
      title: row.title,
      date: row.starts_at,
      kind: asEventKind(row.kind),
      location: row.location ?? "TBA",
      upcoming: new Date(row.starts_at).getTime() >= now,
      ...(row.result ? { result: row.result } : {}),
    }));
  });

  return data ?? fallbackEvents;
}

export function useLiveMembers(): Member[] {
  const { data } = useLiveQuery<Member[]>(["live-members"], ["member_directory"], async () => {
    const { data: rows, error } = await supabase
      .from("member_directory")
      .select("display_name, role_label, skills, points")
      .order("points", { ascending: false });

    if (error || !rows || rows.length === 0) return fallbackMembers;

    return rows.map((row) => ({
      name: row.display_name ?? "Tantal Member",
      role: row.role_label,
      skills: row.skills,
      points: row.points,
    }));
  });

  return data ?? fallbackMembers;
}
