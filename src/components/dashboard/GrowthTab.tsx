import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CalendarClock,
  CheckCircle2,
  Coins,
  GraduationCap,
  HeartHandshake,
  Send,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/site/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useMarkPathwayCompleted,
  useMyLearningState,
  useMyMentorship,
  useMyPointsLedger,
  useRequestMentorship,
  useToggleLearningModule,
} from "@/lib/dashboard";
import { formatKolkataDateTime } from "@/lib/datetime";
import { dbFrom, dbQuery } from "@/lib/db";
import { useDomains, useLearningCatalog } from "@/lib/live-club-data";

export function GrowthTab({ userId, isMentor }: { userId: string; isMentor: boolean }) {
  const qc = useQueryClient();
  const { data: catalog } = useLearningCatalog();
  const { data: learningState } = useMyLearningState(userId);
  const { data: mentorship } = useMyMentorship(userId);
  const { data: pointsLedger = [] } = useMyPointsLedger(userId);
  const { data: domains = [] } = useDomains();

  const toggleModule = useToggleLearningModule(userId);
  const completePath = useMarkPathwayCompleted(userId);
  const requestMentorship = useRequestMentorship(userId);

  const [reqDomain, setReqDomain] = useState("");
  const [reqGoals, setReqGoals] = useState("");
  const [submissionUrls, setSubmissionUrls] = useState<Record<string, string>>({});

  // Mentor workspace controls
  const [sessionTopic, setSessionTopic] = useState("");
  const [sessionAt, setSessionAt] = useState("");
  const [sessionLink, setSessionLink] = useState("");
  const [selectedAssignmentId, setSelectedAssignmentId] = useState("");

  const scheduleSession = useMutation({
    mutationFn: async () => {
      const assignment = mentorship?.assignments.find((a) => a.id === selectedAssignmentId);
      if (!assignment) throw new Error("Choose a mentee assignment.");
      if (!sessionTopic.trim() || !sessionAt) throw new Error("Enter topic and session time.");
      await dbQuery(
        dbFrom("mentorship_sessions").insert({
          assignment_id: assignment.id,
          mentor_id: userId,
          mentee_id: assignment.mentee_id,
          topic: sessionTopic.trim(),
          scheduled_at: new Date(sessionAt).toISOString(),
          meeting_link: sessionLink.trim() || null,
          status: "scheduled",
        }),
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-mentorship", userId] });
      toast.success("Mentorship session scheduled.");
      setSessionTopic("");
      setSessionAt("");
      setSessionLink("");
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not schedule session."),
  });

  const enrollments = learningState?.enrollments ?? [];
  const progressMap = new Map((learningState?.progress ?? []).map((p) => [p.module_id, p]));
  const menteeAssignments = (mentorship?.assignments ?? []).filter((a) => a.mentor_id === userId);
  const myMentorAssignments = (mentorship?.assignments ?? []).filter((a) => a.mentee_id === userId);

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-primary">
              // learning pathways
            </p>
            <h2 className="text-xl font-bold">My Enrolled Tracks</h2>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link to="/career">
              <GraduationCap className="h-4 w-4" />
              Browse All Pathways
            </Link>
          </Button>
        </div>

        {enrollments.length === 0 ? (
          <EmptyState
            title="Not enrolled in any learning pathway yet"
            hint="Explore structured tracks in Web, AI/ML, Security, Systems, and Entrepreneurship."
          >
            <Button asChild size="sm">
              <Link to="/career">Explore Learning Paths</Link>
            </Button>
          </EmptyState>
        ) : (
          <div className="space-y-4">
            {enrollments.map((enrollment) => {
              const path = catalog?.paths.find((p) => p.id === enrollment.path_id);
              const mods = (catalog?.modules ?? []).filter((m) => m.path_id === enrollment.path_id);
              const doneCount = mods.filter((m) => progressMap.get(m.id)?.completed).length;
              const pct = mods.length > 0 ? Math.round((doneCount / mods.length) * 100) : 0;

              return (
                <div
                  key={enrollment.id}
                  className="rounded-md border border-border bg-card p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold">{path?.title ?? "Learning Pathway"}</h3>
                      <p className="font-mono text-xs text-muted-foreground">
                        {doneCount}/{mods.length} modules completed ({pct}%)
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={enrollment.status === "completed" ? "default" : "secondary"}
                        className="font-mono text-xs uppercase"
                      >
                        {enrollment.status}
                      </Badge>
                      {enrollment.status !== "completed" &&
                        mods.length > 0 &&
                        doneCount === mods.length && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => completePath.mutate(enrollment.id)}
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Mark Path Complete
                          </Button>
                        )}
                    </div>
                  </div>

                  {mods.length > 0 && (
                    <ul className="space-y-2.5">
                      {mods.map((mod) => {
                        const state = progressMap.get(mod.id);
                        const isDone = Boolean(state?.completed);
                        return (
                          <li
                            key={mod.id}
                            className="flex flex-col gap-2 rounded-sm border border-border/70 bg-background/50 p-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  aria-label={`Toggle ${mod.title}`}
                                  checked={isDone}
                                  onChange={(e) =>
                                    toggleModule.mutate({
                                      enrollmentId: enrollment.id,
                                      moduleId: mod.id,
                                      completed: e.target.checked,
                                      submissionUrl:
                                        submissionUrls[mod.id] ?? state?.submission_url ?? "",
                                    })
                                  }
                                  className="h-4 w-4 accent-primary"
                                />
                                <span
                                  className={
                                    isDone ? "line-through text-muted-foreground" : "font-medium"
                                  }
                                >
                                  {mod.title}
                                </span>
                                <Badge variant="outline" className="font-mono text-[10px]">
                                  {mod.module_type}
                                </Badge>
                              </div>
                              {mod.description && (
                                <p className="mt-1 pl-6 text-xs text-muted-foreground">
                                  {mod.description}
                                </p>
                              )}
                            </div>

                            {mod.module_type === "assignment" && (
                              <div className="flex items-center gap-2 pl-6 sm:pl-0">
                                <Input
                                  placeholder="Submission URL"
                                  className="h-8 w-48 text-xs"
                                  value={submissionUrls[mod.id] ?? state?.submission_url ?? ""}
                                  onChange={(e) =>
                                    setSubmissionUrls((prev) => ({
                                      ...prev,
                                      [mod.id]: e.target.value,
                                    }))
                                  }
                                />
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-md border border-border bg-card p-6">
          <div className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
            <HeartHandshake className="h-4 w-4" />
            <span>Mentorship &amp; Sessions</span>
          </div>

          {myMentorAssignments.length > 0 ? (
            <div className="space-y-3">
              {myMentorAssignments.map((a) => (
                <div
                  key={a.id}
                  className="rounded-sm border border-primary/30 bg-background/50 p-3"
                >
                  <p className="font-mono text-xs text-primary">Active Mentorship Match</p>
                  {a.goals && <p className="mt-1 text-sm">{a.goals}</p>}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Request a 1-on-1 club mentor to guide your project work, technical interviews, and
                learning goals.
              </p>
              <select
                aria-label="Preferred domain"
                value={reqDomain}
                onChange={(e) => setReqDomain(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Any domain</option>
                {domains.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <Textarea
                rows={3}
                placeholder="What do you want help achieving over the next 8 weeks?"
                value={reqGoals}
                onChange={(e) => setReqGoals(e.target.value)}
              />
              <Button
                type="button"
                size="sm"
                disabled={requestMentorship.isPending}
                onClick={async () => {
                  if (reqGoals.trim().length < 10) {
                    toast.error("Describe your goals (10+ characters).");
                    return;
                  }
                  try {
                    await requestMentorship.mutateAsync({ domain_id: reqDomain, goals: reqGoals });
                    toast.success("Mentorship request submitted.");
                    setReqGoals("");
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Could not submit request.");
                  }
                }}
              >
                <Send className="h-3.5 w-3.5" />
                Request Mentor
              </Button>
            </div>
          )}

          {(mentorship?.sessions.length ?? 0) > 0 && (
            <div className="space-y-2 pt-2">
              <p className="font-mono text-xs uppercase text-muted-foreground">
                Upcoming &amp; Past Sessions
              </p>
              {mentorship?.sessions.map((s) => (
                <div
                  key={s.id}
                  className="rounded-sm border border-border bg-background/50 p-3 text-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{s.topic}</span>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {s.status}
                    </Badge>
                  </div>
                  <p className="mt-1 flex items-center gap-1 font-mono text-xs text-muted-foreground">
                    <CalendarClock className="h-3 w-3" />
                    {formatKolkataDateTime(s.scheduled_at)}
                  </p>
                  {s.feedback && (
                    <p className="mt-2 text-xs text-muted-foreground">Feedback: {s.feedback}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          {isMentor && menteeAssignments.length > 0 && (
            <div className="mt-4 space-y-3 border-t border-border pt-4">
              <p className="flex items-center gap-1.5 font-mono text-xs uppercase text-accent">
                <ShieldCheck className="h-4 w-4" />
                Mentor Workspace ({menteeAssignments.length} assigned)
              </p>
              <select
                value={selectedAssignmentId}
                onChange={(e) => setSelectedAssignmentId(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Choose mentee assignment…</option>
                {menteeAssignments.map((a) => (
                  <option key={a.id} value={a.id}>
                    Assignment {a.id.slice(0, 8)} · {a.goals?.slice(0, 40) || "Mentee"}
                  </option>
                ))}
              </select>
              <Input
                placeholder="Session topic"
                value={sessionTopic}
                onChange={(e) => setSessionTopic(e.target.value)}
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  type="datetime-local"
                  value={sessionAt}
                  onChange={(e) => setSessionAt(e.target.value)}
                />
                <Input
                  placeholder="Meeting URL (optional)"
                  value={sessionLink}
                  onChange={(e) => setSessionLink(e.target.value)}
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => scheduleSession.mutate()}
              >
                Schedule Session
              </Button>
            </div>
          )}
        </div>

        <div className="space-y-4 rounded-md border border-border bg-card p-6">
          <div className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
            <Coins className="h-4 w-4" />
            <span>Auditable Points Ledger</span>
          </div>
          {pointsLedger.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Points earned from solved problems, shipped projects, mentoring, and events will be
              itemized here with full verification history.
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-sm border border-border bg-background/40">
              {pointsLedger.map((entry) => (
                <li key={entry.id} className="flex items-start justify-between gap-3 p-3.5 text-sm">
                  <div>
                    <p
                      className={
                        entry.is_reversed ? "line-through text-muted-foreground" : "font-medium"
                      }
                    >
                      {entry.reason}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                      {entry.source_type.replace("_", " ")} · {entry.season} ·{" "}
                      {formatKolkataDateTime(entry.created_at)}
                    </p>
                    {entry.is_reversed && (
                      <p className="mt-1 font-mono text-[11px] text-destructive">
                        Reversed: {entry.reversal_reason}
                      </p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 font-mono text-sm font-bold ${
                      entry.is_reversed
                        ? "text-muted-foreground"
                        : entry.points > 0
                          ? "text-primary"
                          : "text-destructive"
                    }`}
                  >
                    {entry.points > 0 ? `+${entry.points}` : entry.points}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
