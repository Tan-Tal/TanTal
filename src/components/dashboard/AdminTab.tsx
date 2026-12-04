import { useState } from "react";
import { Check, ExternalLink, Mail, ShieldCheck, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { GridSkeleton } from "@/components/site/States";
import {
  useAdminMembers,
  useAllApplications,
  useContactMessages,
  useReviewApplication,
  useToggleUserRole,
  type AppRole,
  type ApplicationRow,
} from "@/lib/dashboard";
import { applicationReviewSchema } from "@/lib/forms";

const ASSIGNABLE_ROLES: AppRole[] = ["member", "team_lead", "core", "admin"];

function ApplicationCard({
  application,
  actorId,
  isAdmin,
}: {
  application: ApplicationRow;
  actorId: string;
  isAdmin: boolean;
}) {
  const [score, setScore] = useState<string>(
    application.score !== null ? String(application.score) : "",
  );
  const [notes, setNotes] = useState<string>(application.review_notes ?? "");
  const reviewMutation = useReviewApplication(actorId, isAdmin);

  async function handleDecision(status: "accepted" | "rejected") {
    const parsedScore = score.trim() === "" ? null : Number(score);
    const parsed = applicationReviewSchema.safeParse({
      status,
      score: Number.isNaN(parsedScore) ? -1 : parsedScore,
      review_notes: notes,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check review score/notes.");
      return;
    }

    try {
      const res = await reviewMutation.mutateAsync({ application, review: parsed.data });
      if (status === "accepted") {
        toast.success(
          res.promotedMember
            ? "Accepted and promoted to member!"
            : application.user_id
              ? "Application accepted."
              : "Application accepted (submitted without login — grant role manually once they sign up).",
        );
      } else {
        toast.success("Application marked rejected.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save review.");
    }
  }

  return (
    <div className="rounded-md border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold">{application.full_name}</h3>
            <Badge
              variant={
                application.status === "accepted"
                  ? "default"
                  : application.status === "rejected"
                    ? "destructive"
                    : "secondary"
              }
              className="font-mono text-xs uppercase"
            >
              {application.status}
            </Badge>
            {!application.user_id && (
              <Badge variant="outline" className="font-mono text-[10px]">
                anonymous
              </Badge>
            )}
          </div>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            {application.email} · {application.year_of_study} ·{" "}
            {new Date(application.created_at).toLocaleDateString()}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {application.github_url && (
            <a
              href={application.github_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-sm border border-border px-2.5 py-1 font-mono text-xs hover:border-primary hover:text-primary"
            >
              GitHub <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {application.portfolio_url && (
            <a
              href={application.portfolio_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-sm border border-border px-2.5 py-1 font-mono text-xs hover:border-primary hover:text-primary"
            >
              Portfolio <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>

      <p className="mt-3 font-mono text-xs text-accent">Skills: {application.skills}</p>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-sm border border-border/70 bg-background/50 p-3">
          <p className="font-mono text-[11px] uppercase text-muted-foreground">Why Tantal</p>
          <p className="mt-1 whitespace-pre-wrap text-sm">{application.why_join}</p>
        </div>
        <div className="rounded-sm border border-border/70 bg-background/50 p-3">
          <p className="font-mono text-[11px] uppercase text-muted-foreground">Challenge Answer</p>
          <p className="mt-1 whitespace-pre-wrap text-sm">{application.challenge_answer}</p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-[120px_1fr_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor={`score-${application.id}`} className="font-mono text-xs">
            Score (0–100)
          </Label>
          <Input
            id={`score-${application.id}`}
            type="number"
            min={0}
            max={100}
            placeholder="85"
            value={score}
            onChange={(e) => setScore(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`notes-${application.id}`} className="font-mono text-xs">
            Review notes
          </Label>
          <Textarea
            id={`notes-${application.id}`}
            rows={1}
            placeholder="Optional feedback for applicant / team..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            disabled={reviewMutation.isPending}
            onClick={() => handleDecision("accepted")}
          >
            <Check className="h-4 w-4" />
            Accept
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={reviewMutation.isPending}
            onClick={() => handleDecision("rejected")}
          >
            <X className="h-4 w-4" />
            Reject
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AdminTab({ actorId, isAdmin }: { actorId: string; isAdmin: boolean }) {
  const [appFilter, setAppFilter] = useState<"all" | "pending" | "accepted" | "rejected">("all");
  const apps = useAllApplications(true);
  const messages = useContactMessages(true);
  const members = useAdminMembers(true, isAdmin);
  const toggleRole = useToggleUserRole(actorId);

  const filteredApps = (apps.data ?? []).filter(
    (a) => appFilter === "all" || a.status === appFilter,
  );

  return (
    <Tabs defaultValue="applications" className="space-y-6">
      <TabsList className="flex flex-wrap">
        <TabsTrigger value="applications">
          Applications ({apps.data?.filter((a) => a.status === "pending").length ?? 0} pending)
        </TabsTrigger>
        <TabsTrigger value="inbox">Contact &amp; Newsletter</TabsTrigger>
        {isAdmin && <TabsTrigger value="roles">Role Manager</TabsTrigger>}
      </TabsList>

      <TabsContent value="applications" className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {(["all", "pending", "accepted", "rejected"] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setAppFilter(status)}
              className={`rounded-sm border px-3 py-1 font-mono text-xs capitalize transition-colors ${
                appFilter === status
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border hover:border-primary"
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        {apps.isLoading ? (
          <GridSkeleton count={2} />
        ) : filteredApps.length === 0 ? (
          <div className="rounded-md border border-dashed border-border p-10 text-center">
            <p className="font-mono text-xs text-primary">// empty</p>
            <p className="mt-2 font-semibold">
              No {appFilter === "all" ? "" : appFilter} applications
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredApps.map((app) => (
              <ApplicationCard key={app.id} application={app} actorId={actorId} isAdmin={isAdmin} />
            ))}
          </div>
        )}
      </TabsContent>

      <TabsContent value="inbox" className="space-y-4">
        {messages.isLoading ? (
          <GridSkeleton count={2} />
        ) : messages.data?.needsPolicy ? (
          <div className="rounded-md border border-primary/40 bg-card p-6">
            <p className="font-mono text-xs uppercase text-primary">
              One-time Supabase SQL setup needed
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Run <code className="text-foreground">0004_staff_read_contact_messages.sql</code> in
              your Supabase SQL Editor to let staff view contact &amp; newsletter messages:
            </p>
            <pre className="mt-3 overflow-x-auto rounded-sm border border-border bg-background p-3 font-mono text-xs text-foreground">
              {`GRANT SELECT ON public.contact_messages TO authenticated;
CREATE POLICY "Staff read contact messages"
  ON public.contact_messages FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));`}
            </pre>
          </div>
        ) : (messages.data?.rows.length ?? 0) === 0 ? (
          <div className="rounded-md border border-dashed border-border p-10 text-center">
            <Mail className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-2 font-semibold">No contact or newsletter messages yet</p>
          </div>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border bg-card">
            {messages.data?.rows.map((msg) => {
              const isSignup = msg.message === "Club updates signup from website footer";
              return (
                <li key={msg.id} className="space-y-1 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{msg.name}</span>
                      <span className="font-mono text-xs text-muted-foreground">{msg.email}</span>
                      {isSignup && (
                        <Badge variant="secondary" className="font-mono text-[10px]">
                          newsletter
                        </Badge>
                      )}
                    </div>
                    <span className="font-mono text-xs text-muted-foreground">
                      {new Date(msg.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">{msg.message}</p>
                </li>
              );
            })}
          </ul>
        )}
      </TabsContent>

      {isAdmin && (
        <TabsContent value="roles" className="space-y-4">
          {members.isLoading ? (
            <GridSkeleton count={2} />
          ) : (members.data?.length ?? 0) === 0 ? (
            <div className="rounded-md border border-dashed border-border p-10 text-center">
              <Users className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-2 font-semibold">No registered accounts yet</p>
            </div>
          ) : (
            <ul className="divide-y divide-border rounded-md border border-border bg-card">
              {members.data?.map(({ profile, roles }) => (
                <li
                  key={profile.id}
                  className="flex flex-col gap-3 p-5 md:flex-row md:items-center md:justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold">{profile.display_name || "Unnamed member"}</p>
                      {profile.id === actorId && (
                        <Badge variant="outline" className="font-mono text-[10px] text-primary">
                          you
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                      {profile.year_branch || "Year not set"} · {profile.points} pts
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {ASSIGNABLE_ROLES.map((role) => {
                      const active = roles.includes(role);
                      const isSelfAdmin = profile.id === actorId && role === "admin" && active;
                      return (
                        <button
                          key={role}
                          type="button"
                          disabled={toggleRole.isPending || isSelfAdmin}
                          title={
                            isSelfAdmin
                              ? "Cannot remove your own admin role"
                              : active
                                ? `Click to revoke ${role}`
                                : `Click to grant ${role}`
                          }
                          onClick={async () => {
                            try {
                              await toggleRole.mutateAsync({
                                targetUserId: profile.id,
                                role,
                                grant: !active,
                              });
                              toast.success(`${!active ? "Granted" : "Revoked"} ${role} role.`);
                            } catch (err) {
                              toast.error(
                                err instanceof Error ? err.message : "Role update failed.",
                              );
                            }
                          }}
                          className={`inline-flex items-center gap-1 rounded-sm border px-2.5 py-1 font-mono text-xs transition-colors disabled:opacity-50 ${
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
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      )}
    </Tabs>
  );
}
