import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, Search, ShieldCheck, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { GridSkeleton } from "@/components/site/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useAdminMembers,
  useToggleUserRole,
  useUpdateMembershipStatus,
  type AppRole,
} from "@/lib/dashboard";
import { downloadTextFile } from "@/lib/datetime";
import { dbFrom, dbQuery } from "@/lib/db";
import { useDomains } from "@/lib/live-club-data";
import type { MembershipStatus } from "@/lib/platform-types";
import { exportMembersCsvServer } from "@/server/platform.functions";

const ASSIGNABLE_ROLES: AppRole[] = [
  "member",
  "team_lead",
  "domain_lead",
  "mentor",
  "core",
  "admin",
  "alumni",
];

const LIFECYCLE_STATUSES: MembershipStatus[] = [
  "applicant",
  "accepted",
  "active",
  "inactive",
  "alumni",
];

export function AdminMembersPanel({
  actorId,
  isAdmin,
  isStaff,
}: {
  actorId: string;
  isAdmin: boolean;
  isStaff: boolean;
}) {
  const qc = useQueryClient();
  const members = useAdminMembers(true, isAdmin || isStaff);
  const { data: domains = [] } = useDomains();
  const toggleRole = useToggleUserRole(actorId);
  const updateStatus = useUpdateMembershipStatus(actorId);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [mentorTarget, setMentorTarget] = useState("");
  const [mentorId, setMentorId] = useState("");
  const [mentorGoals, setMentorGoals] = useState("");

  const assignMentor = useMutation({
    mutationFn: async () => {
      if (!mentorId || !mentorTarget) throw new Error("Choose both a mentor and a mentee.");
      await dbQuery(
        dbFrom("mentor_assignments").upsert(
          {
            mentor_id: mentorId,
            mentee_id: mentorTarget,
            assigned_by: actorId,
            goals: mentorGoals.trim() || null,
            status: "active",
          },
          { onConflict: "mentor_id,mentee_id" },
        ),
      );
    },
    onSuccess: () => {
      toast.success("Mentor assigned!");
      setMentorGoals("");
      qc.invalidateQueries({ queryKey: ["my-mentorship"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not assign mentor."),
  });

  const domainMap = new Map(domains.map((d) => [d.id, d.name]));

  const filtered = (members.data ?? []).filter(({ profile, roles }) => {
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      (profile.display_name || "").toLowerCase().includes(q) ||
      (profile.member_code || "").toLowerCase().includes(q) ||
      (profile.department || "").toLowerCase().includes(q) ||
      profile.skills.some((s) => s.toLowerCase().includes(q));
    const matchRole = roleFilter === "all" || roles.includes(roleFilter as AppRole);
    const matchStatus = statusFilter === "all" || profile.membership_status === statusFilter;
    return matchSearch && matchRole && matchStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, ID, department, skill…"
              className="pl-9"
            />
          </div>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">All Statuses</option>
            {LIFECYCLE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">All Roles</option>
            {ASSIGNABLE_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        {isStaff && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={async () => {
              try {
                const res = await exportMembersCsvServer();
                downloadTextFile(res.filename, res.csv, "text/csv;charset=utf-8");
                toast.success("Public directory CSV downloaded.");
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "CSV export failed.");
              }
            }}
          >
            <Download className="h-4 w-4" />
            Export Directory CSV
          </Button>
        )}
      </div>

      {isStaff && (members.data?.length ?? 0) > 1 && (
        <div className="grid gap-3 rounded-md border border-border bg-card p-4 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <select
            aria-label="Select Mentor"
            value={mentorId}
            onChange={(e) => setMentorId(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Assign Mentor…</option>
            {members.data?.map((m) => (
              <option key={m.profile.id} value={m.profile.id}>
                {m.profile.display_name || "Unnamed"} (
                {m.profile.member_code ?? m.profile.id.slice(0, 6)})
              </option>
            ))}
          </select>
          <select
            aria-label="Select Mentee"
            value={mentorTarget}
            onChange={(e) => setMentorTarget(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">To Mentee…</option>
            {members.data?.map((m) => (
              <option key={m.profile.id} value={m.profile.id}>
                {m.profile.display_name || "Unnamed"} (
                {m.profile.member_code ?? m.profile.id.slice(0, 6)})
              </option>
            ))}
          </select>
          <Input
            placeholder="Mentorship goals"
            value={mentorGoals}
            onChange={(e) => setMentorGoals(e.target.value)}
          />
          <Button type="button" size="sm" onClick={() => assignMentor.mutate()}>
            <UserPlus className="h-4 w-4" /> Match Mentor
          </Button>
        </div>
      )}

      {members.isLoading ? (
        <GridSkeleton count={2} />
      ) : filtered.length === 0 ? (
        <div className="rounded-md border border-dashed border-border p-10 text-center">
          <Users className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-2 font-semibold">No matching members</p>
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border bg-card">
          {filtered.map(({ profile, roles }) => (
            <li key={profile.id} className="space-y-3 p-5">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{profile.display_name || "Unnamed member"}</p>
                    {profile.member_code && (
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {profile.member_code}
                      </Badge>
                    )}
                    <Badge variant="secondary" className="font-mono text-[10px] capitalize">
                      {profile.membership_status}
                    </Badge>
                    {profile.id === actorId && (
                      <Badge variant="outline" className="font-mono text-[10px] text-primary">
                        you
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    {[
                      profile.year_branch || "Year unset",
                      profile.department,
                      profile.primary_domain_id && domainMap.get(profile.primary_domain_id),
                      `${profile.points} pts`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>

                {isStaff && (
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Membership status for ${profile.display_name}`}
                      value={profile.membership_status}
                      onChange={async (e) => {
                        const nextStatus = e.target.value as MembershipStatus;
                        try {
                          await updateStatus.mutateAsync({
                            userId: profile.id,
                            previousStatus: profile.membership_status,
                            newStatus: nextStatus,
                            reason: "Updated from Admin Member Directory",
                          });
                          toast.success(`Lifecycle status set to ${nextStatus}`);
                        } catch (err) {
                          toast.error(
                            err instanceof Error ? err.message : "Could not update lifecycle.",
                          );
                        }
                      }}
                      className="h-8 rounded-sm border border-input bg-background px-2 font-mono text-xs"
                    >
                      {LIFECYCLE_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {isAdmin && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {ASSIGNABLE_ROLES.map((role) => {
                    const active = roles.includes(role);
                    const isSelfAdmin = profile.id === actorId && role === "admin" && active;
                    return (
                      <button
                        key={role}
                        type="button"
                        disabled={toggleRole.isPending || isSelfAdmin}
                        onClick={async () => {
                          try {
                            await toggleRole.mutateAsync({
                              targetUserId: profile.id,
                              role,
                              grant: !active,
                            });
                            toast.success(`${!active ? "Granted" : "Revoked"} ${role} role.`);
                          } catch (err) {
                            toast.error(err instanceof Error ? err.message : "Role update failed.");
                          }
                        }}
                        className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[11px] transition-colors disabled:opacity-50 ${
                          active
                            ? "border-primary bg-primary/15 text-primary"
                            : "border-border text-muted-foreground hover:border-primary/60 hover:text-foreground"
                        }`}
                      >
                        {active && <ShieldCheck className="h-3 w-3" />}
                        {role}
                      </button>
                    );
                  })}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
