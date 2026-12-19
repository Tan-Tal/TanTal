import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { highestRole } from "@/hooks/use-auth";
import { useLiveQuery } from "@/hooks/use-live";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { dbFrom, dbQuery, dbRpc } from "@/lib/db";
import type { ProfileInput } from "@/lib/forms";
import type {
  AnnouncementRow,
  ApplicationReviewRow,
  AuditLogRow,
  AuthorBadge,
  ClubAnalyticsPayload,
  DiscussionCommentRow,
  DiscussionLikeRow,
  DiscussionRow,
  ExtendedAppRole,
  ExtendedApplicationRow,
  ExtendedProfileRow,
  LearningEnrollmentRow,
  LearningProgressRow,
  MemberSkillRow,
  MembershipStatus,
  MentorAssignmentRow,
  MentorshipRequestRow,
  MentorshipSessionRow,
  NewsletterSubscriberRow,
  NotificationPreferenceRow,
  PointsLedgerRow,
  SkillCatalogRow,
} from "@/lib/platform-types";

export type AppRole = ExtendedAppRole;
export type ProfileRow = ExtendedProfileRow;
export type ApplicationRow = ExtendedApplicationRow;
export type ContactMessageRow = Database["public"]["Tables"]["contact_messages"]["Row"];
export type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"];
export { highestRole };

export type EarnedBadge = {
  id: string;
  awarded_at: string;
  code: string;
  name: string;
  description: string;
  reason?: string | null;
};

export type AdminMember = {
  profile: ExtendedProfileRow;
  roles: ExtendedAppRole[];
};

export function useMyProfile(userId: string | undefined) {
  return useQuery({
    queryKey: ["my-profile", userId],
    enabled: !!userId,
    queryFn: async () => {
      return await dbQuery<ExtendedProfileRow | null>(
        dbFrom("profiles").select("*").eq("id", userId!).maybeSingle(),
      );
    },
  });
}

export function useUpdateProfile(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: ProfileInput & { avatar_url?: string | null }) => {
      if (!userId) throw new Error("You must be signed in.");
      return await dbQuery<ExtendedProfileRow>(
        dbFrom("profiles")
          .update({
            display_name: input.display_name,
            headline: input.headline || null,
            year_branch: input.year_branch || null,
            department: input.department || null,
            primary_domain_id: input.primary_domain_id || null,
            bio: input.bio || null,
            skills: input.skills,
            interests: input.interests,
            career_interests: input.career_interests,
            learning_objectives: input.learning_objectives,
            certifications: input.certifications,
            competitions: input.competitions,
            github_url: input.github_url || null,
            portfolio_url: input.portfolio_url || null,
            linkedin_url: input.linkedin_url || null,
            show_name: input.show_name,
            show_photo: input.show_photo,
            show_links: input.show_links,
            is_portfolio_public: input.is_portfolio_public,
            ...(input.avatar_url !== undefined ? { avatar_url: input.avatar_url } : {}),
            updated_at: new Date().toISOString(),
          })
          .eq("id", userId)
          .select("*")
          .single(),
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-profile", userId] });
      qc.invalidateQueries({ queryKey: ["live-members"] });
      qc.invalidateQueries({ queryKey: ["admin-members"] });
      qc.invalidateQueries({ queryKey: ["public-portfolio"] });
    },
  });
}

export function useSkillCatalog() {
  return useQuery({
    queryKey: ["skill-catalog"],
    queryFn: async () =>
      await dbQuery<SkillCatalogRow[]>(
        dbFrom("skills").select("*").order("name", { ascending: true }),
      ),
  });
}

export function useMySkills(userId: string | undefined) {
  return useQuery({
    queryKey: ["member-skills", userId],
    enabled: !!userId,
    queryFn: async () =>
      await dbQuery<MemberSkillRow[]>(
        dbFrom("member_skills")
          .select("*, skills(id, name, category)")
          .eq("user_id", userId!)
          .order("created_at", { ascending: false }),
      ),
  });
}

export function useUpsertMemberSkill(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      skill_id: string;
      proficiency: MemberSkillRow["proficiency"];
      evidence_type: Exclude<MemberSkillRow["evidence_type"], "mentor_verified">;
      evidence_url: string;
      evidence_notes: string;
    }) => {
      if (!userId) throw new Error("Sign in required.");
      await dbQuery(
        dbFrom("member_skills").upsert(
          {
            user_id: userId,
            skill_id: input.skill_id,
            proficiency: input.proficiency,
            evidence_type: input.evidence_type,
            evidence_url: input.evidence_url || null,
            evidence_notes: input.evidence_notes || null,
          },
          { onConflict: "user_id,skill_id" },
        ),
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["member-skills", userId] }),
  });
}

export function useDeleteMemberSkill(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await dbQuery(dbFrom("member_skills").delete().eq("id", id));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["member-skills", userId] }),
  });
}

export function useVerifyMemberSkill() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      memberSkillId,
      verifierId,
    }: {
      memberSkillId: string;
      verifierId: string;
    }) => {
      await dbQuery(
        dbFrom("member_skills")
          .update({
            evidence_type: "mentor_verified",
            verified_by: verifierId,
            verified_at: new Date().toISOString(),
          })
          .eq("id", memberSkillId),
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["member-skills"] }),
  });
}

export function useMyBadges(userId: string | undefined) {
  return useQuery({
    queryKey: ["my-badges", userId],
    enabled: !!userId,
    queryFn: async (): Promise<EarnedBadge[]> => {
      const data = await dbQuery<
        Array<{
          id: string;
          awarded_at: string;
          reason?: string | null;
          badges: { code: string; name: string; description: string } | null;
        }>
      >(
        dbFrom("user_badges")
          .select("id, awarded_at, reason, badges(code, name, description)")
          .eq("user_id", userId!)
          .order("awarded_at", { ascending: false }),
      );
      return (data ?? []).map((row) => ({
        id: row.id,
        awarded_at: row.awarded_at,
        reason: row.reason ?? null,
        code: row.badges?.code ?? "badge",
        name: row.badges?.name ?? "Club Badge",
        description: row.badges?.description ?? "",
      }));
    },
  });
}

export function useMyPointsLedger(userId: string | undefined) {
  return useLiveQuery<PointsLedgerRow[]>(
    ["my-points-ledger", userId],
    ["points_ledger"],
    async () => {
      if (!userId) return [];
      return await dbQuery<PointsLedgerRow[]>(
        dbFrom("points_ledger")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
      );
    },
    !!userId,
  );
}

export function useMyApplications(userId: string | undefined) {
  return useQuery({
    queryKey: ["my-applications", userId],
    enabled: !!userId,
    queryFn: async (): Promise<ApplicationRow[]> => {
      return await dbQuery<ApplicationRow[]>(
        dbFrom("applications")
          .select("*")
          .eq("user_id", userId!)
          .order("created_at", { ascending: false }),
      );
    },
  });
}

export function useWithdrawApplication(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (applicationId: string) => {
      await dbQuery(dbFrom("applications").update({ status: "withdrawn" }).eq("id", applicationId));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-applications", userId] }),
  });
}

export function useMyNotifications(userId: string | undefined) {
  return useLiveQuery<NotificationRow[]>(
    ["my-notifications", userId],
    ["notifications"],
    async () => {
      if (!userId) return [];
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    !!userId,
  );
}

export function useMarkNotificationRead(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (notificationId: string) => {
      const { error } = await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", notificationId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-notifications", userId] }),
  });
}

export function useDeleteNotification(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (notificationId: string) => {
      const { error } = await supabase.from("notifications").delete().eq("id", notificationId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-notifications", userId] }),
  });
}

export function useNotificationPreferences(userId: string | undefined) {
  return useQuery({
    queryKey: ["notification-prefs", userId],
    enabled: !!userId,
    queryFn: async () =>
      await dbQuery<NotificationPreferenceRow | null>(
        dbFrom("notification_preferences").select("*").eq("user_id", userId!).maybeSingle(),
      ),
  });
}

export function useSaveNotificationPreferences(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (prefs: Omit<NotificationPreferenceRow, "user_id" | "updated_at">) => {
      if (!userId) throw new Error("Sign in required.");
      await dbQuery(
        dbFrom("notification_preferences").upsert({
          user_id: userId,
          ...prefs,
          updated_at: new Date().toISOString(),
        }),
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notification-prefs", userId] }),
  });
}

export function useScopedAnnouncements(enabled: boolean) {
  return useLiveQuery<AnnouncementRow[]>(
    ["scoped-announcements"],
    ["announcements"],
    async () =>
      await dbQuery<AnnouncementRow[]>(
        dbFrom("announcements")
          .select("*")
          .eq("is_published", true)
          .order("is_pinned", { ascending: false })
          .order("published_at", { ascending: false }),
      ),
    enabled,
  );
}

export function useCreateAnnouncement(actorId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      title: string;
      body: string;
      target_scope: AnnouncementRow["target_scope"];
      target_cohort?: string;
      is_pinned?: boolean;
    }) => {
      if (!actorId) throw new Error("Sign in required.");
      await dbQuery(
        dbFrom("announcements").insert({
          title: input.title,
          body: input.body,
          target_scope: input.target_scope,
          target_cohort: input.target_cohort || null,
          is_pinned: Boolean(input.is_pinned),
          is_published: true,
          author_id: actorId,
        }),
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["scoped-announcements"] });
      qc.invalidateQueries({ queryKey: ["public-announcements"] });
    },
  });
}

export function useDiscussions(contextType = "all", enabled = true) {
  return useLiveQuery<DiscussionRow[]>(
    ["discussions", contextType],
    ["discussions", "discussion_comments", "discussion_likes"],
    async () => {
      try {
        const q = dbFrom("discussions").select("*");
        if (contextType !== "all") q.eq("context_type", contextType);
        return await dbQuery<DiscussionRow[]>(
          q.order("is_pinned", { ascending: false }).order("created_at", { ascending: false }),
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message.toLowerCase() : "";
        if (msg.includes("permission denied") || msg.includes("42501")) {
          return [];
        }
        throw err;
      }
    },
    enabled,
  );
}

export function useDiscussionComments(discussionId: string | null) {
  return useLiveQuery<DiscussionCommentRow[]>(
    ["discussion-comments", discussionId],
    ["discussion_comments"],
    async () => {
      if (!discussionId) return [];
      try {
        return await dbQuery<DiscussionCommentRow[]>(
          dbFrom("discussion_comments")
            .select("*")
            .eq("discussion_id", discussionId)
            .order("created_at", { ascending: true }),
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message.toLowerCase() : "";
        if (msg.includes("permission denied") || msg.includes("42501")) {
          return [];
        }
        throw err;
      }
    },
    !!discussionId,
  );
}

export function useDiscussionCommentCounts(enabled = true) {
  return useLiveQuery<Record<string, number>>(
    ["discussion-comment-counts"],
    ["discussion_comments"],
    async () => {
      try {
        const rows = await dbQuery<Array<{ discussion_id: string }>>(
          dbFrom("discussion_comments").select("discussion_id"),
        );
        const counts: Record<string, number> = {};
        for (const r of rows ?? []) {
          counts[r.discussion_id] = (counts[r.discussion_id] ?? 0) + 1;
        }
        return counts;
      } catch {
        return {};
      }
    },
    enabled,
  );
}

export function useDiscussionLikes(enabled = true) {
  return useLiveQuery<DiscussionLikeRow[]>(
    ["discussion-likes"],
    ["discussion_likes"],
    async () => {
      try {
        return await dbQuery<DiscussionLikeRow[]>(dbFrom("discussion_likes").select("*"));
      } catch {
        return [];
      }
    },
    enabled,
  );
}

export function useToggleDiscussionLike(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ discussionId, liked }: { discussionId: string; liked?: boolean }) => {
      if (!userId) throw new Error("Sign in to upvote discussions.");
      let isCurrentlyLiked = liked;
      if (isCurrentlyLiked === undefined) {
        const existing = await dbQuery<DiscussionLikeRow | null>(
          dbFrom("discussion_likes")
            .select("*")
            .eq("discussion_id", discussionId)
            .eq("user_id", userId)
            .maybeSingle(),
        );
        isCurrentlyLiked = Boolean(existing);
      }

      if (isCurrentlyLiked) {
        await dbQuery(
          dbFrom("discussion_likes")
            .delete()
            .eq("discussion_id", discussionId)
            .eq("user_id", userId),
        );
      } else {
        await dbQuery(
          dbFrom("discussion_likes").insert({
            discussion_id: discussionId,
            user_id: userId,
          }),
        );
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["discussion-likes"] }),
  });
}

export function useAuthorProfiles(authorIds: string[]) {
  const uniqueIds = Array.from(new Set(authorIds.filter(Boolean))).sort();
  return useQuery({
    queryKey: ["author-profiles", uniqueIds.join(",")],
    enabled: uniqueIds.length > 0,
    queryFn: async (): Promise<Record<string, AuthorBadge>> => {
      const map: Record<string, AuthorBadge> = {};
      for (const id of uniqueIds) {
        map[id] = {
          id,
          display_name: "Club Member",
          avatar_url: null,
          top_role: "member",
        };
      }
      try {
        const rows = await dbRpc<AuthorBadge[]>("get_author_profiles", {
          author_ids: uniqueIds,
        });
        for (const r of rows ?? []) {
          map[r.id] = r;
        }
      } catch {
        // Fallback smoothly to generic "Club Member" badges when 0007 RPC is not migrated yet
      }
      return map;
    },
  });
}

export function useCreateDiscussion(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      title: string;
      body: string;
      context_type: DiscussionRow["context_type"];
      context_id?: string | null;
    }) => {
      if (!userId) throw new Error("Sign in required.");
      await dbQuery(
        dbFrom("discussions").insert({
          title: input.title,
          body: input.body,
          context_type: input.context_type,
          context_id: input.context_id ?? null,
          author_id: userId,
        }),
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["discussions"] }),
  });
}

export function useDeleteDiscussion(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (discussionId: string) => {
      if (!userId) throw new Error("Sign in required.");
      await dbQuery(dbFrom("discussions").delete().eq("id", discussionId));
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["discussions"] });
      qc.invalidateQueries({ queryKey: ["discussion-likes"] });
      qc.invalidateQueries({ queryKey: ["discussion-comment-counts"] });
    },
  });
}

export function useTogglePinDiscussion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ discussionId, isPinned }: { discussionId: string; isPinned: boolean }) => {
      await dbQuery(dbFrom("discussions").update({ is_pinned: !isPinned }).eq("id", discussionId));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["discussions"] }),
  });
}

export function useAddDiscussionComment(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ discussionId, body }: { discussionId: string; body: string }) => {
      if (!userId) throw new Error("Sign in required.");
      await dbQuery(
        dbFrom("discussion_comments").insert({
          discussion_id: discussionId,
          author_id: userId,
          body,
        }),
      );
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["discussion-comments", vars.discussionId] });
      qc.invalidateQueries({ queryKey: ["discussion-comment-counts"] });
    },
  });
}

export function useMyMentorship(userId: string | undefined) {
  return useQuery({
    queryKey: ["my-mentorship", userId],
    enabled: !!userId,
    queryFn: async () => {
      const [assignments, requests, sessions] = await Promise.all([
        dbQuery<MentorAssignmentRow[]>(dbFrom("mentor_assignments").select("*"))
          .then((all) => all.filter((a) => a.mentor_id === userId || a.mentee_id === userId))
          .catch(() => [] as MentorAssignmentRow[]),
        dbQuery<MentorshipRequestRow[]>(
          dbFrom("mentorship_requests")
            .select("*")
            .eq("user_id", userId!)
            .order("created_at", { ascending: false }),
        ),
        dbQuery<MentorshipSessionRow[]>(
          dbFrom("mentorship_sessions").select("*").order("scheduled_at", { ascending: true }),
        ),
      ]);
      return {
        assignments: assignments ?? [],
        requests: requests ?? [],
        sessions: (sessions ?? []).filter((s) => s.mentor_id === userId || s.mentee_id === userId),
      };
    },
  });
}

export function useRequestMentorship(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { domain_id: string; goals: string }) => {
      if (!userId) throw new Error("Sign in required.");
      await dbQuery(
        dbFrom("mentorship_requests").insert({
          user_id: userId,
          domain_id: input.domain_id || null,
          goals: input.goals,
        }),
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-mentorship", userId] }),
  });
}

export function useMyLearningState(userId: string | undefined) {
  return useQuery({
    queryKey: ["my-learning-state", userId],
    enabled: !!userId,
    queryFn: async () => {
      const [enrollments, progress] = await Promise.all([
        dbQuery<LearningEnrollmentRow[]>(
          dbFrom("learning_enrollments").select("*").eq("user_id", userId!),
        ),
        dbQuery<LearningProgressRow[]>(
          dbFrom("learning_progress").select("*").eq("user_id", userId!),
        ),
      ]);
      return { enrollments: enrollments ?? [], progress: progress ?? [] };
    },
  });
}

export function useToggleLearningModule(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      enrollmentId: string;
      moduleId: string;
      completed: boolean;
      submissionUrl?: string;
    }) => {
      if (!userId) throw new Error("Sign in required.");
      await dbQuery(
        dbFrom("learning_progress").upsert(
          {
            enrollment_id: input.enrollmentId,
            module_id: input.moduleId,
            user_id: userId,
            completed: input.completed,
            submission_url: input.submissionUrl || null,
            completed_at: input.completed ? new Date().toISOString() : null,
          },
          { onConflict: "user_id,module_id" },
        ),
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-learning-state", userId] });
      qc.invalidateQueries({ queryKey: ["my-enrollments", userId] });
    },
  });
}

export function useMarkPathwayCompleted(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (enrollmentId: string) => {
      await dbQuery(
        dbFrom("learning_enrollments")
          .update({ status: "completed", completed_at: new Date().toISOString() })
          .eq("id", enrollmentId),
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-learning-state", userId] });
      qc.invalidateQueries({ queryKey: ["public-portfolio"] });
    },
  });
}

// ============================================================================
// ADMIN & STAFF HOOKS
// ============================================================================

export function useAllApplications(enabled: boolean) {
  return useQuery({
    queryKey: ["admin-applications"],
    enabled,
    queryFn: async (): Promise<ApplicationRow[]> => {
      return await dbQuery<ApplicationRow[]>(
        dbFrom("applications").select("*").order("created_at", { ascending: false }),
      );
    },
  });
}

export function useApplicationRubrics(applicationId: string | null) {
  return useQuery({
    queryKey: ["app-rubrics", applicationId],
    enabled: !!applicationId,
    queryFn: async () =>
      await dbQuery<ApplicationReviewRow[]>(
        dbFrom("application_reviews")
          .select("*")
          .eq("application_id", applicationId!)
          .order("created_at", { ascending: false }),
      ),
  });
}

export function useSaveApplicationRubric(reviewerId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      applicationId,
      rubric,
    }: {
      applicationId: string;
      rubric: Omit<
        ApplicationReviewRow,
        "id" | "application_id" | "reviewer_id" | "total_score" | "created_at" | "updated_at"
      >;
    }) => {
      if (!reviewerId) throw new Error("Sign in required.");
      await dbQuery(
        dbFrom("application_reviews").upsert(
          {
            application_id: applicationId,
            reviewer_id: reviewerId,
            ...rubric,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "application_id,reviewer_id" },
        ),
      );
    },
    onSuccess: (_, vars) => qc.invalidateQueries({ queryKey: ["app-rubrics", vars.applicationId] }),
  });
}

export function useReviewApplication(reviewerId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      application,
      status,
      score,
      reviewNotes,
      interviewAt,
      interviewLink,
    }: {
      application: ApplicationRow;
      status: ApplicationRow["status"];
      score?: number | null;
      reviewNotes?: string;
      interviewAt?: string;
      interviewLink?: string;
    }) => {
      if (!reviewerId) throw new Error("Missing reviewer session.");

      if (status === "accepted") {
        const res = await dbRpc<Array<{ member_code: string | null; promoted_member: boolean }>>(
          "accept_application",
          {
            _application_id: application.id,
            _review_notes: reviewNotes || null,
            _domain_id: application.preferred_domain_id || null,
            _assign_member_id: true,
          },
        );
        return {
          promotedMember: res[0]?.promoted_member ?? false,
          memberCode: res[0]?.member_code ?? null,
        };
      }

      const { error: updateErr } = await dbFrom("applications")
        .update({
          status,
          score: score ?? null,
          review_notes: reviewNotes || null,
          interview_at: interviewAt ? new Date(interviewAt).toISOString() : null,
          interview_link: interviewLink || null,
          reviewed_by: reviewerId,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", application.id);
      if (updateErr) throw new Error(updateErr.message);

      if (application.user_id) {
        const { error: notifErr } = await supabase.from("notifications").insert({
          user_id: application.user_id,
          title: `Application status: ${status.replace("_", " ")}`,
          body:
            status === "interview_scheduled" && interviewAt
              ? `Your interview is scheduled. Check your Dashboard for link and timing.`
              : reviewNotes || "Your club application has a new review status update.",
          link: "/dashboard",
        });
        if (notifErr) throw new Error(notifErr.message);
      }

      const { error: auditErr } = await supabase.from("audit_log").insert({
        actor_id: reviewerId,
        action: `application_${status}`,
        entity: "applications",
        entity_id: application.id,
        details: { applicant_email: application.email, score: score ?? null },
      });
      if (auditErr) throw new Error(auditErr.message);

      return { promotedMember: false, memberCode: null };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-applications"] });
      qc.invalidateQueries({ queryKey: ["admin-members"] });
      qc.invalidateQueries({ queryKey: ["live-members"] });
      qc.invalidateQueries({ queryKey: ["club-analytics"] });
      qc.invalidateQueries({ queryKey: ["admin-audit-log"] });
    },
  });
}

export function useContactMessages(enabled: boolean) {
  return useQuery({
    queryKey: ["admin-contact-messages"],
    enabled,
    queryFn: async (): Promise<{ rows: ContactMessageRow[]; needsPolicy: boolean }> => {
      const { data, error } = await supabase
        .from("contact_messages")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) {
        if (error.code === "42501" || error.message.toLowerCase().includes("permission")) {
          return { rows: [], needsPolicy: true };
        }
        throw error;
      }
      return { rows: data ?? [], needsPolicy: false };
    },
  });
}

export function useNewsletterSubscribers(enabled: boolean) {
  return useQuery({
    queryKey: ["admin-newsletter-subscribers"],
    enabled,
    queryFn: async () =>
      await dbQuery<NewsletterSubscriberRow[]>(
        dbFrom("newsletter_subscribers").select("*").order("created_at", { ascending: false }),
      ),
  });
}

export function useAdminMembers(enabled: boolean, canReadRoles: boolean) {
  return useQuery({
    queryKey: ["admin-members", canReadRoles],
    enabled,
    queryFn: async (): Promise<AdminMember[]> => {
      const profiles = await dbQuery<ExtendedProfileRow[]>(
        dbFrom("profiles").select("*").order("points", { ascending: false }),
      );

      const rolesByUser = new Map<string, ExtendedAppRole[]>();
      if (canReadRoles) {
        const { data: roles } = await supabase.from("user_roles").select("user_id, role");
        for (const row of roles ?? []) {
          const list = rolesByUser.get(row.user_id) ?? [];
          list.push(row.role as ExtendedAppRole);
          rolesByUser.set(row.user_id, list);
        }
      }

      return (profiles ?? []).map((profile) => ({
        profile,
        roles: rolesByUser.get(profile.id) ?? [],
      }));
    },
  });
}

export function useToggleUserRole(actorId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      targetUserId,
      role,
      grant,
    }: {
      targetUserId: string;
      role: ExtendedAppRole;
      grant: boolean;
    }) => {
      if (grant) {
        const { error } = await dbFrom("user_roles").insert({
          user_id: targetUserId,
          role,
          assigned_by: actorId ?? null,
        });
        if (error && error.code !== "23505") throw new Error(error.message);
      } else {
        const { error } = await dbFrom("user_roles")
          .delete()
          .eq("user_id", targetUserId)
          .eq("role", role);
        if (error) throw new Error(error.message);
      }
      if (actorId) {
        await supabase.from("audit_log").insert({
          actor_id: actorId,
          action: grant ? `grant_role_${role}` : `revoke_role_${role}`,
          entity: "user_roles",
          entity_id: targetUserId,
          details: { role },
        });
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-members"] });
      qc.invalidateQueries({ queryKey: ["my-roles"] });
      qc.invalidateQueries({ queryKey: ["live-members"] });
    },
  });
}

export function useUpdateMembershipStatus(actorId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      userId,
      previousStatus,
      newStatus,
      reason,
    }: {
      userId: string;
      previousStatus: MembershipStatus;
      newStatus: MembershipStatus;
      reason: string;
    }) => {
      if (!actorId) throw new Error("Sign in required.");
      await dbQuery(
        dbFrom("membership_records").insert({
          user_id: userId,
          previous_status: previousStatus,
          new_status: newStatus,
          changed_by: actorId,
          reason,
        }),
      );
      await supabase.from("audit_log").insert({
        actor_id: actorId,
        action: `membership_${newStatus}`,
        entity: "profiles",
        entity_id: userId,
        details: { previousStatus, newStatus, reason },
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-members"] }),
  });
}

export function useAwardPoints() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      userId: string;
      points: number;
      sourceType: PointsLedgerRow["source_type"];
      sourceId?: string | null;
      reason: string;
      season?: string;
      domainId?: string | null;
    }) => {
      return await dbRpc<string>("award_points", {
        _user_id: input.userId,
        _points: input.points,
        _source_type: input.sourceType,
        _source_id: input.sourceId ?? null,
        _reason: input.reason,
        _season: input.season ?? "2026-27",
        _domain_id: input.domainId ?? null,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-points-ledger"] });
      qc.invalidateQueries({ queryKey: ["admin-members"] });
      qc.invalidateQueries({ queryKey: ["live-members"] });
      qc.invalidateQueries({ queryKey: ["my-points-ledger"] });
    },
  });
}

export function useReversePointsEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ ledgerId, reason }: { ledgerId: string; reason: string }) => {
      await dbRpc("reverse_points_entry", { _ledger_id: ledgerId, _reason: reason });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-points-ledger"] });
      qc.invalidateQueries({ queryKey: ["admin-members"] });
      qc.invalidateQueries({ queryKey: ["live-members"] });
    },
  });
}

export function useClubAnalytics(enabled: boolean) {
  return useQuery({
    queryKey: ["club-analytics"],
    enabled,
    queryFn: async () => await dbRpc<ClubAnalyticsPayload>("get_club_analytics"),
  });
}

export function useAuditLog(enabled: boolean) {
  return useQuery({
    queryKey: ["admin-audit-log"],
    enabled,
    queryFn: async () =>
      await dbQuery<AuditLogRow[]>(
        dbFrom("audit_log").select("*").order("created_at", { ascending: false }).limit(100),
      ),
  });
}

export function useSavePlatformSetting(actorId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ key, value }: { key: string; value: Record<string, unknown> }) => {
      if (!actorId) throw new Error("Sign in required.");
      await dbQuery(
        dbFrom("platform_settings").upsert({
          key,
          value,
          updated_by: actorId,
          updated_at: new Date().toISOString(),
        }),
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["platform-settings"] }),
  });
}
