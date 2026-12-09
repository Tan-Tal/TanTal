import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLiveQuery } from "@/hooks/use-live";
import { supabase } from "@/integrations/supabase/client";
import { dbFrom, dbQuery, dbRpc } from "@/lib/db";
import type {
  AttendanceRow,
  EventFeedbackRow,
  EventRegistrationRow,
  ExtendedProblemRow,
  ExtendedProjectRow,
  ExtendedSubmissionRow,
  ExtendedTaskRow,
  MilestoneRow,
  ProblemClaimRow,
  ProjectDocumentRow,
  ProjectJoinRequestRow,
  TeamMemberRow,
  TeamRow,
} from "@/lib/platform-types";

// ============================================================================
// PROJECTS WORKSPACE
// ============================================================================

export function useProjectWorkspace(projectId: string | undefined) {
  return useLiveQuery(
    ["project-workspace", projectId],
    ["tasks", "milestones", "projects"],
    async () => {
      if (!projectId) {
        return {
          milestones: [] as MilestoneRow[],
          tasks: [] as ExtendedTaskRow[],
          docs: [] as ProjectDocumentRow[],
          joinRequests: [] as ProjectJoinRequestRow[],
        };
      }
      const [milestones, tasks, docs, joinRequests] = await Promise.all([
        dbQuery<MilestoneRow[]>(
          dbFrom("milestones")
            .select("*")
            .eq("project_id", projectId)
            .order("position", { ascending: true }),
        ).catch(() => []),
        dbQuery<ExtendedTaskRow[]>(
          dbFrom("tasks")
            .select("*")
            .eq("project_id", projectId)
            .order("position", { ascending: true }),
        ).catch(() => []),
        dbQuery<ProjectDocumentRow[]>(
          dbFrom("project_documents")
            .select("*")
            .eq("project_id", projectId)
            .order("created_at", { ascending: false }),
        ).catch(() => []),
        dbQuery<ProjectJoinRequestRow[]>(
          dbFrom("project_join_requests")
            .select("*")
            .eq("project_id", projectId)
            .order("created_at", { ascending: false }),
        ).catch(() => []),
      ]);
      return { milestones, tasks, docs, joinRequests };
    },
    !!projectId,
  );
}

export function useMyAssignedTasks(userId: string | undefined) {
  return useLiveQuery<ExtendedTaskRow[]>(
    ["my-assigned-tasks", userId],
    ["tasks"],
    async () => {
      if (!userId) return [];
      return await dbQuery<ExtendedTaskRow[]>(
        dbFrom("tasks")
          .select("*")
          .eq("assignee_id", userId)
          .order("created_at", { ascending: false }),
      );
    },
    !!userId,
  );
}

export function useProposeProject(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      slug: string;
      title: string;
      summary: string;
      description: string;
      objectives: string;
      category: string;
      domain_id: string;
      status: string;
      stack: string[];
      github_url: string;
      demo_url: string;
      is_recruiting: boolean;
      publishImmediately?: boolean;
    }) => {
      if (!userId) throw new Error("Sign in to create or propose a project.");
      await dbQuery(
        dbFrom("projects").insert({
          slug: input.slug,
          title: input.title,
          summary: input.summary,
          description: input.description,
          objectives: input.objectives,
          category: input.category,
          domain_id: input.domain_id || null,
          status: input.status,
          stack: input.stack,
          github_url: input.github_url || null,
          demo_url: input.demo_url || null,
          is_recruiting: input.is_recruiting,
          owner_id: userId,
          lead_id: userId,
          is_published: Boolean(input.publishImmediately),
        }),
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["live-projects"] });
      qc.invalidateQueries({ queryKey: ["admin-projects"] });
    },
  });
}

export function useRequestJoinProject(userId: string | undefined, projectId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { desired_role: string; message: string }) => {
      if (!userId || !projectId) throw new Error("Sign in required.");
      await dbQuery(
        dbFrom("project_join_requests").insert({
          project_id: projectId,
          user_id: userId,
          desired_role: input.desired_role || null,
          message: input.message,
        }),
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["project-workspace", projectId] }),
  });
}

export function useDecideJoinRequest(
  reviewerId: string | undefined,
  projectId: string | undefined,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ req, approve }: { req: ProjectJoinRequestRow; approve: boolean }) => {
      if (!reviewerId) throw new Error("Sign in required.");
      await dbQuery(
        dbFrom("project_join_requests")
          .update({
            status: approve ? "approved" : "declined",
            reviewed_by: reviewerId,
            updated_at: new Date().toISOString(),
          })
          .eq("id", req.id),
      );
      if (approve) {
        await supabase
          .from("project_contributors")
          .insert({ project_id: req.project_id, user_id: req.user_id, role: req.desired_role });
        await supabase.from("notifications").insert({
          user_id: req.user_id,
          title: "Project join request approved!",
          body: "You now have contributor access to this project workspace.",
          link: "/projects",
        });
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["project-workspace", projectId] });
      qc.invalidateQueries({ queryKey: ["live-project"] });
    },
  });
}

export function useManageTasksAndMilestones(
  projectId: string | undefined,
  userId: string | undefined,
) {
  const qc = useQueryClient();
  const inv = () => qc.invalidateQueries({ queryKey: ["project-workspace", projectId] });

  const addMilestone = useMutation({
    mutationFn: async (input: { title: string; description: string; due_date: string }) => {
      if (!projectId) throw new Error("Missing project ID");
      await dbQuery(
        dbFrom("milestones").insert({
          project_id: projectId,
          title: input.title,
          description: input.description || null,
          due_date: input.due_date ? new Date(input.due_date).toISOString() : null,
        }),
      );
    },
    onSuccess: inv,
  });

  const updateMilestoneStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: MilestoneRow["status"] }) => {
      await dbQuery(
        dbFrom("milestones").update({ status, updated_at: new Date().toISOString() }).eq("id", id),
      );
    },
    onSuccess: inv,
  });

  const addTask = useMutation({
    mutationFn: async (input: {
      title: string;
      details: string;
      priority: ExtendedTaskRow["priority"];
      due_at: string;
    }) => {
      if (!projectId || !userId) throw new Error("Missing context");
      await dbQuery(
        dbFrom("tasks").insert({
          project_id: projectId,
          title: input.title,
          details: input.details || null,
          priority: input.priority,
          due_at: input.due_at ? new Date(input.due_at).toISOString() : null,
          status: "todo",
          created_by: userId,
        }),
      );
    },
    onSuccess: inv,
  });

  const updateTaskStatus = useMutation({
    mutationFn: async ({
      id,
      status,
      submission_url,
      feedback,
    }: {
      id: string;
      status: ExtendedTaskRow["status"];
      submission_url?: string;
      feedback?: string;
    }) => {
      await dbQuery(
        dbFrom("tasks")
          .update({
            status,
            ...(submission_url !== undefined ? { submission_url: submission_url || null } : {}),
            ...(feedback !== undefined ? { feedback: feedback || null } : {}),
            updated_at: new Date().toISOString(),
          })
          .eq("id", id),
      );
    },
    onSuccess: () => {
      inv();
      qc.invalidateQueries({ queryKey: ["my-assigned-tasks"] });
    },
  });

  const addDocument = useMutation({
    mutationFn: async (input: {
      title: string;
      doc_url: string;
      doc_type: ProjectDocumentRow["doc_type"];
    }) => {
      if (!projectId || !userId) throw new Error("Missing context");
      await dbQuery(
        dbFrom("project_documents").insert({
          project_id: projectId,
          title: input.title,
          doc_url: input.doc_url,
          doc_type: input.doc_type,
          added_by: userId,
        }),
      );
    },
    onSuccess: inv,
  });

  return { addMilestone, updateMilestoneStatus, addTask, updateTaskStatus, addDocument };
}

// ============================================================================
// PROBLEM BOARD CLAIMS & SUBMISSIONS
// ============================================================================

export function useProblemActivity(userId: string | undefined) {
  return useLiveQuery(
    ["problem-activity", userId],
    ["problem_claims", "submissions", "problems"],
    async () => {
      const claims = await dbQuery<ProblemClaimRow[]>(
        dbFrom("problem_claims").select("*").in("status", ["active", "submitted"]),
      ).catch(() => []);

      const mySubmissions = userId
        ? await dbQuery<ExtendedSubmissionRow[]>(
            dbFrom("submissions")
              .select("*")
              .eq("user_id", userId)
              .order("created_at", { ascending: false }),
          ).catch(() => [])
        : [];

      return { claims, mySubmissions };
    },
  );
}

export function useProblemActions(userId: string | undefined) {
  const qc = useQueryClient();
  const inv = () => {
    qc.invalidateQueries({ queryKey: ["live-problems"] });
    qc.invalidateQueries({ queryKey: ["problem-activity"] });
    qc.invalidateQueries({ queryKey: ["admin-submissions"] });
  };

  const claimProblem = useMutation({
    mutationFn: async ({ problemId, teamId }: { problemId: string; teamId?: string | null }) => {
      return await dbRpc<string>("claim_problem", {
        _problem_id: problemId,
        _team_id: teamId ?? null,
      });
    },
    onSuccess: inv,
  });

  const releaseClaim = useMutation({
    mutationFn: async (problemId: string) => {
      await dbRpc("release_problem_claim", { _problem_id: problemId });
    },
    onSuccess: inv,
  });

  const submitSolution = useMutation({
    mutationFn: async (input: {
      problemId: string;
      claimId?: string | null;
      content: string;
      repoUrl?: string;
      deliverableUrl?: string;
    }) => {
      if (!userId) throw new Error("Sign in required.");
      await dbQuery(
        dbFrom("submissions").insert({
          problem_id: input.problemId,
          user_id: userId,
          claim_id: input.claimId ?? null,
          content: input.content,
          repo_url: input.repoUrl || null,
          deliverable_url: input.deliverableUrl || null,
          status: "pending",
        }),
      );
      if (input.claimId) {
        await dbFrom("problem_claims").update({ status: "submitted" }).eq("id", input.claimId);
      }
    },
    onSuccess: inv,
  });

  return { claimProblem, releaseClaim, submitSolution };
}

// ============================================================================
// EVENTS, REGISTRATIONS, CHECK-IN, FEEDBACK & TEAMS
// ============================================================================

export function useMyEventState(userId: string | undefined) {
  return useLiveQuery(
    ["my-event-state", userId],
    ["event_registrations", "events"],
    async () => {
      if (!userId) {
        return {
          registrations: [] as EventRegistrationRow[],
          attendance: [] as AttendanceRow[],
          feedback: [] as EventFeedbackRow[],
        };
      }
      const [registrations, attendance, feedback] = await Promise.all([
        dbQuery<EventRegistrationRow[]>(
          dbFrom("event_registrations").select("*").eq("user_id", userId),
        ).catch(() => []),
        dbQuery<AttendanceRow[]>(dbFrom("attendance").select("*").eq("user_id", userId)).catch(
          () => [],
        ),
        dbQuery<EventFeedbackRow[]>(
          dbFrom("event_feedback").select("*").eq("user_id", userId),
        ).catch(() => []),
      ]);
      return { registrations, attendance, feedback };
    },
    !!userId,
  );
}

export function useEventActions(userId: string | undefined) {
  const qc = useQueryClient();
  const inv = () => {
    qc.invalidateQueries({ queryKey: ["my-event-state", userId] });
    qc.invalidateQueries({ queryKey: ["live-events"] });
    qc.invalidateQueries({ queryKey: ["admin-events"] });
  };

  const register = useMutation({
    mutationFn: async (eventId: string) =>
      await dbRpc<"registered" | "waitlisted">("register_for_event", { _event_id: eventId }),
    onSuccess: inv,
  });

  const cancel = useMutation({
    mutationFn: async (eventId: string) => {
      await dbRpc("cancel_event_registration", { _event_id: eventId });
    },
    onSuccess: inv,
  });

  const checkin = useMutation({
    mutationFn: async ({ eventId, code }: { eventId: string; code: string }) => {
      await dbRpc("checkin_event", { _event_id: eventId, _code: code });
    },
    onSuccess: inv,
  });

  const submitFeedback = useMutation({
    mutationFn: async ({
      eventId,
      rating,
      comments,
    }: {
      eventId: string;
      rating: number;
      comments: string;
    }) => {
      if (!userId) throw new Error("Sign in required.");
      await dbQuery(
        dbFrom("event_feedback").upsert(
          {
            event_id: eventId,
            user_id: userId,
            rating,
            comments: comments || null,
          },
          { onConflict: "event_id,user_id" },
        ),
      );
    },
    onSuccess: inv,
  });

  return { register, cancel, checkin, submitFeedback };
}

export function useLiveTeams() {
  return useQuery({
    queryKey: ["club-teams"],
    queryFn: async () => {
      const [teams, members] = await Promise.all([
        dbQuery<TeamRow[]>(
          dbFrom("teams").select("*").order("created_at", { ascending: false }),
        ).catch(() => []),
        dbQuery<TeamMemberRow[]>(dbFrom("team_members").select("*")).catch(() => []),
      ]);
      return { teams, members };
    },
  });
}

export function useTeamActions(userId: string | undefined) {
  const qc = useQueryClient();
  const inv = () => qc.invalidateQueries({ queryKey: ["club-teams"] });

  const createTeam = useMutation({
    mutationFn: async (input: { name: string; description: string; open_slots: string[] }) => {
      if (!userId) throw new Error("Sign in required.");
      const created = await dbQuery<TeamRow>(
        dbFrom("teams")
          .insert({
            name: input.name,
            description: input.description || null,
            lead_id: userId,
            open_slots: input.open_slots,
          })
          .select("*")
          .single(),
      );
      await supabase
        .from("team_members")
        .insert({ team_id: created.id, user_id: userId, slot_role: "Lead" });
    },
    onSuccess: inv,
  });

  const joinTeam = useMutation({
    mutationFn: async (teamId: string) => {
      if (!userId) throw new Error("Sign in required.");
      await dbQuery(dbFrom("team_members").insert({ team_id: teamId, user_id: userId }));
    },
    onSuccess: inv,
  });

  const leaveTeam = useMutation({
    mutationFn: async (teamId: string) => {
      if (!userId) throw new Error("Sign in required.");
      await dbQuery(dbFrom("team_members").delete().eq("team_id", teamId).eq("user_id", userId));
    },
    onSuccess: inv,
  });

  return { createTeam, joinTeam, leaveTeam };
}

// ============================================================================
// ADMIN OPERATIONS QUERIES
// ============================================================================

export function useAdminOperationsLists(enabled: boolean) {
  return useQuery({
    queryKey: ["admin-operations-lists"],
    enabled,
    queryFn: async () => {
      const [projects, problems, submissions, events, opportunities] = await Promise.all([
        dbQuery<ExtendedProjectRow[]>(
          dbFrom("projects").select("*").order("created_at", { ascending: false }),
        ).catch(() => []),
        dbQuery<ExtendedProblemRow[]>(
          dbFrom("problems").select("*").order("created_at", { ascending: false }),
        ).catch(() => []),
        dbQuery<ExtendedSubmissionRow[]>(
          dbFrom("submissions").select("*").order("created_at", { ascending: false }),
        ).catch(() => []),
        dbQuery<EventRowAlias[]>(
          dbFrom("events").select("*").order("starts_at", { ascending: false }),
        ).catch(() => []),
        dbQuery<Array<Record<string, unknown>>>(
          dbFrom("opportunities").select("*").order("created_at", { ascending: false }),
        ).catch(() => []),
      ]);
      return { projects, problems, submissions, events, opportunities };
    },
  });
}

type EventRowAlias = import("@/lib/platform-types").ExtendedEventRow;
