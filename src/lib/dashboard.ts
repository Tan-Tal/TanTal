import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLiveQuery } from "@/hooks/use-live";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { ApplicationReviewInput, ProfileInput } from "@/lib/forms";

export type AppRole = Database["public"]["Enums"]["app_role"];
export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type ApplicationRow = Database["public"]["Tables"]["applications"]["Row"];
export type ContactMessageRow = Database["public"]["Tables"]["contact_messages"]["Row"];
export type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"];

export type EarnedBadge = {
  id: string;
  awarded_at: string;
  code: string;
  name: string;
  description: string;
};

export type AdminMember = {
  profile: ProfileRow;
  roles: AppRole[];
};

const ROLE_ORDER: Record<AppRole, number> = {
  admin: 0,
  core: 1,
  team_lead: 2,
  member: 3,
  guest: 4,
};

export function highestRole(roles: AppRole[] | undefined): AppRole {
  if (!roles || roles.length === 0) return "guest";
  return [...roles].sort((a, b) => ROLE_ORDER[a] - ROLE_ORDER[b])[0] ?? "guest";
}

export function useMyProfile(userId: string | undefined) {
  return useQuery({
    queryKey: ["my-profile", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useUpdateProfile(userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: ProfileInput) => {
      if (!userId) throw new Error("You must be signed in.");
      const { data, error } = await supabase
        .from("profiles")
        .update({
          display_name: input.display_name,
          year_branch: input.year_branch || null,
          bio: input.bio || null,
          skills: input.skills,
          github_url: input.github_url || null,
          portfolio_url: input.portfolio_url || null,
          linkedin_url: input.linkedin_url || null,
          show_name: input.show_name,
          show_photo: input.show_photo,
          show_links: input.show_links,
          updated_at: new Date().toISOString(),
        })
        .eq("id", userId)
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-profile", userId] });
      qc.invalidateQueries({ queryKey: ["live-members"] });
      qc.invalidateQueries({ queryKey: ["admin-members"] });
    },
  });
}

export function useMyBadges(userId: string | undefined) {
  return useQuery({
    queryKey: ["my-badges", userId],
    enabled: !!userId,
    queryFn: async (): Promise<EarnedBadge[]> => {
      const { data, error } = await supabase
        .from("user_badges")
        .select("id, awarded_at, badges(code, name, description)")
        .eq("user_id", userId!)
        .order("awarded_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((row) => {
        const b = row.badges as { code: string; name: string; description: string } | null;
        return {
          id: row.id,
          awarded_at: row.awarded_at,
          code: b?.code ?? "badge",
          name: b?.name ?? "Club Badge",
          description: b?.description ?? "",
        };
      });
    },
  });
}

export function useMyApplications(userId: string | undefined) {
  return useQuery({
    queryKey: ["my-applications", userId],
    enabled: !!userId,
    queryFn: async (): Promise<ApplicationRow[]> => {
      const { data, error } = await supabase
        .from("applications")
        .select("*")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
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

export function useAllApplications(enabled: boolean) {
  return useQuery({
    queryKey: ["admin-applications"],
    enabled,
    queryFn: async (): Promise<ApplicationRow[]> => {
      const { data, error } = await supabase
        .from("applications")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useReviewApplication(reviewerId: string | undefined, isAdmin: boolean) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      application,
      review,
    }: {
      application: ApplicationRow;
      review: ApplicationReviewInput;
    }) => {
      if (!reviewerId) throw new Error("Missing reviewer session.");

      const { error: updateErr } = await supabase
        .from("applications")
        .update({
          status: review.status,
          score: review.score ?? null,
          review_notes: review.review_notes || null,
          reviewed_by: reviewerId,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", application.id);
      if (updateErr) throw updateErr;

      let promotedMember = false;
      if (review.status === "accepted" && application.user_id) {
        if (isAdmin) {
          const { error: roleErr } = await supabase
            .from("user_roles")
            .insert({ user_id: application.user_id, role: "member" });
          // 23505 = already has 'member' role
          if (!roleErr || roleErr.code === "23505") promotedMember = true;
        }
        await supabase.from("notifications").insert({
          user_id: application.user_id,
          title: "Welcome to Tantal Club!",
          body: "Your application was accepted. Update your profile & skills in your Dashboard.",
          link: "/dashboard",
        });
      } else if (review.status === "rejected" && application.user_id) {
        await supabase.from("notifications").insert({
          user_id: application.user_id,
          title: "Application update",
          body: review.review_notes
            ? `Your application was reviewed: ${review.review_notes}`
            : "Your application was reviewed. Keep building and feel free to reapply next cycle.",
          link: "/dashboard",
        });
      }

      await supabase.from("audit_log").insert({
        actor_id: reviewerId,
        action: `application_${review.status}`,
        entity: "applications",
        entity_id: application.id,
        details: {
          applicant_email: application.email,
          score: review.score ?? null,
          promoted_member: promotedMember,
        },
      });

      return { promotedMember };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-applications"] });
      qc.invalidateQueries({ queryKey: ["admin-members"] });
      qc.invalidateQueries({ queryKey: ["live-members"] });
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

export function useAdminMembers(enabled: boolean, isAdmin: boolean) {
  return useQuery({
    queryKey: ["admin-members", isAdmin],
    enabled,
    queryFn: async (): Promise<AdminMember[]> => {
      const { data: profiles, error: pErr } = await supabase
        .from("profiles")
        .select("*")
        .order("points", { ascending: false });
      if (pErr) throw pErr;

      let rolesByUser = new Map<string, AppRole[]>();
      if (isAdmin) {
        const { data: roles, error: rErr } = await supabase
          .from("user_roles")
          .select("user_id, role");
        if (!rErr && roles) {
          rolesByUser = roles.reduce((acc, row) => {
            const list = acc.get(row.user_id) ?? [];
            list.push(row.role);
            acc.set(row.user_id, list);
            return acc;
          }, new Map<string, AppRole[]>());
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
      role: AppRole;
      grant: boolean;
    }) => {
      if (grant) {
        const { error } = await supabase.from("user_roles").insert({ user_id: targetUserId, role });
        if (error && error.code !== "23505") throw error;
      } else {
        const { error } = await supabase
          .from("user_roles")
          .delete()
          .eq("user_id", targetUserId)
          .eq("role", role);
        if (error) throw error;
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
