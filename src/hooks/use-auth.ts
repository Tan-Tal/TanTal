import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { dbRpc } from "@/lib/db";
import type { ExtendedAppRole } from "@/lib/platform-types";

const ROLE_PRIORITY: Record<ExtendedAppRole, number> = {
  admin: 0,
  core: 1,
  domain_lead: 2,
  team_lead: 3,
  mentor: 4,
  member: 5,
  alumni: 6,
  applicant: 7,
  guest: 8,
};

export const ROLE_LABELS: Record<ExtendedAppRole, string> = {
  admin: "President / Super Admin",
  core: "Core Team / Admin",
  domain_lead: "Domain Lead",
  team_lead: "Team Lead",
  mentor: "Mentor",
  member: "Member",
  alumni: "Alumni",
  applicant: "Applicant",
  guest: "Account",
};

export function highestRole(roles: ExtendedAppRole[] | undefined): ExtendedAppRole {
  if (!roles || roles.length === 0) return "guest";
  return (
    [...roles].sort((a, b) => (ROLE_PRIORITY[a] ?? 99) - (ROLE_PRIORITY[b] ?? 99))[0] ?? "guest"
  );
}

export function isStaffRole(roles: ExtendedAppRole[] | undefined): boolean {
  return Boolean(roles?.includes("admin") || roles?.includes("core"));
}

export function isDomainLeadRole(roles: ExtendedAppRole[] | undefined): boolean {
  return Boolean(isStaffRole(roles) || roles?.includes("domain_lead"));
}

export function isMentorRole(roles: ExtendedAppRole[] | undefined): boolean {
  return Boolean(isDomainLeadRole(roles) || roles?.includes("mentor"));
}

export function isMemberRole(roles: ExtendedAppRole[] | undefined): boolean {
  return Boolean(
    roles?.some((r) =>
      ["member", "team_lead", "domain_lead", "mentor", "core", "admin", "alumni"].includes(r),
    ),
  );
}

export function useAuthUser() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const claimedForRef = useRef<string | null>(null);
  const qc = useQueryClient();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user || claimedForRef.current === user.id) return;
    claimedForRef.current = user.id;
    dbRpc<number>("claim_my_applications")
      .then((count) => {
        if (count > 0) {
          qc.invalidateQueries({ queryKey: ["my-applications", user.id] });
        }
      })
      .catch(() => {
        // Safe to ignore when 0006 RPC hasn't been applied yet
      });
  }, [user, qc]);

  return { user, ready };
}

export function useMyRoles(userId: string | undefined) {
  return useQuery({
    queryKey: ["my-roles", userId],
    enabled: !!userId,
    queryFn: async (): Promise<ExtendedAppRole[]> => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId!);
      if (error) throw error;
      return (data ?? []).map((r) => r.role as ExtendedAppRole);
    },
  });
}
