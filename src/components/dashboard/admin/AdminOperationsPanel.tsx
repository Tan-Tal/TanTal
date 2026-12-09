import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Briefcase,
  Calendar,
  Check,
  FileCode,
  FolderGit2,
  GraduationCap,
  Plus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { GridSkeleton } from "@/components/site/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatKolkataDateTime } from "@/lib/datetime";
import { dbFrom, dbQuery, dbRpc } from "@/lib/db";
import { eventSchema, learningPathSchema, problemSchema } from "@/lib/forms";
import { useDomains } from "@/lib/live-club-data";
import { useAdminOperationsLists } from "@/lib/operations";

export function AdminOperationsPanel({ actorId }: { actorId: string }) {
  const qc = useQueryClient();
  const { data: lists, isLoading } = useAdminOperationsLists(true);
  const { data: domains = [] } = useDomains();

  // New problem form
  const [prob, setProb] = useState({
    title: "",
    brief: "",
    deliverables: "",
    difficulty: "Medium" as const,
    points: 150,
    domain_id: "",
    participation_mode: "individual" as const,
    is_exclusive: true,
    tagsText: "",
  });

  // New event form
  const [ev, setEv] = useState({
    title: "",
    description: "",
    kind: "Workshop" as const,
    organizer: "Tantal Club",
    starts_at: "",
    location: "",
    capacity: "80",
    checkin_code: "",
    result: "",
    is_win: false,
  });

  // New learning path form
  const [lp, setLp] = useState({
    slug: "",
    title: "",
    description: "",
    difficulty: "Intermediate" as const,
    domain_id: "",
    skillsText: "",
    completion_criteria: "Complete all modules and submit project milestone",
  });

  const [subFeedback, setSubFeedback] = useState<Record<string, string>>({});

  const invAll = () => {
    qc.invalidateQueries({ queryKey: ["admin-operations-lists"] });
    qc.invalidateQueries({ queryKey: ["live-projects"] });
    qc.invalidateQueries({ queryKey: ["live-problems"] });
    qc.invalidateQueries({ queryKey: ["live-events"] });
    qc.invalidateQueries({ queryKey: ["public-opportunities"] });
    qc.invalidateQueries({ queryKey: ["learning-catalog"] });
    qc.invalidateQueries({ queryKey: ["club-analytics"] });
  };

  const toggleProjectPublish = useMutation({
    mutationFn: async ({ id, publish }: { id: string; publish: boolean }) => {
      await dbQuery(dbFrom("projects").update({ is_published: publish }).eq("id", id));
    },
    onSuccess: () => {
      invAll();
      toast.success("Project visibility updated.");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Update failed."),
  });

  const createProblem = useMutation({
    mutationFn: async () => {
      const parsed = problemSchema.safeParse({
        ...prob,
        points: Number(prob.points),
        tags: prob.tagsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        required_skills: [],
        deadline: "",
      });
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Check fields.");
      await dbQuery(
        dbFrom("problems").insert({
          title: parsed.data.title,
          brief: parsed.data.brief,
          deliverables: parsed.data.deliverables,
          difficulty: parsed.data.difficulty,
          points: parsed.data.points,
          domain_id: parsed.data.domain_id || null,
          participation_mode: parsed.data.participation_mode,
          is_exclusive: parsed.data.is_exclusive,
          tags: parsed.data.tags,
          status: "Open",
          created_by: actorId,
        }),
      );
    },
    onSuccess: () => {
      invAll();
      toast.success("Challenge published to Problem Board!");
      setProb({
        title: "",
        brief: "",
        deliverables: "",
        difficulty: "Medium",
        points: 150,
        domain_id: "",
        participation_mode: "individual",
        is_exclusive: true,
        tagsText: "",
      });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not create problem."),
  });

  const reviewSubmission = useMutation({
    mutationFn: async ({
      submissionId,
      decision,
      points,
      feedback,
    }: {
      submissionId: string;
      decision: "accepted" | "rejected";
      points?: number;
      feedback?: string;
    }) => {
      await dbRpc("review_problem_submission", {
        _submission_id: submissionId,
        _decision: decision,
        _points: points ?? null,
        _feedback: feedback || null,
      });
    },
    onSuccess: () => {
      invAll();
      toast.success("Submission reviewed and ledger updated!");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Review failed."),
  });

  const createEvent = useMutation({
    mutationFn: async () => {
      const cap = ev.capacity.trim() ? Number(ev.capacity) : null;
      const parsed = eventSchema.safeParse({
        ...ev,
        ends_at: "",
        registration_deadline: "",
        capacity: Number.isNaN(cap) ? null : cap,
        eligibility: "Open to students",
        registration_url: "",
        resources_url: "",
      });
      if (!parsed.success)
        throw new Error(parsed.error.issues[0]?.message ?? "Check event fields.");
      await dbQuery(
        dbFrom("events").insert({
          title: parsed.data.title,
          description: parsed.data.description || null,
          kind: parsed.data.kind,
          organizer: parsed.data.organizer || null,
          starts_at: new Date(parsed.data.starts_at).toISOString(),
          location: parsed.data.location,
          capacity: parsed.data.capacity,
          checkin_code: parsed.data.checkin_code || null,
          result: parsed.data.result || null,
          is_win: parsed.data.is_win,
          created_by: actorId,
          is_published: true,
        }),
      );
    },
    onSuccess: () => {
      invAll();
      toast.success("Event created!");
      setEv({
        title: "",
        description: "",
        kind: "Workshop",
        organizer: "Tantal Club",
        starts_at: "",
        location: "",
        capacity: "80",
        checkin_code: "",
        result: "",
        is_win: false,
      });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not create event."),
  });

  const createLearningPath = useMutation({
    mutationFn: async () => {
      const slug =
        lp.slug.trim() ||
        lp.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
      const parsed = learningPathSchema.safeParse({
        ...lp,
        slug,
        required_skills: lp.skillsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        is_published: true,
      });
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Check path fields.");
      const created = await dbQuery<{ id: string }>(
        dbFrom("learning_paths")
          .insert({
            slug: parsed.data.slug,
            title: parsed.data.title,
            description: parsed.data.description,
            difficulty: parsed.data.difficulty,
            domain_id: parsed.data.domain_id || null,
            required_skills: parsed.data.required_skills,
            completion_criteria: parsed.data.completion_criteria,
            is_published: true,
            created_by: actorId,
          })
          .select("id")
          .single(),
      );
      await dbQuery(
        dbFrom("learning_modules").insert([
          {
            path_id: created.id,
            title: "Foundations & Core Architecture",
            description: "Review starter documentation and reference patterns.",
            module_type: "resource",
            position: 1,
          },
          {
            path_id: created.id,
            title: "Practical Build Milestone",
            description: "Ship a small working implementation or write-up.",
            module_type: "assignment",
            position: 2,
          },
        ]),
      );
    },
    onSuccess: () => {
      invAll();
      toast.success("Learning pathway created with starter modules!");
      setLp({
        slug: "",
        title: "",
        description: "",
        difficulty: "Intermediate",
        domain_id: "",
        skillsText: "",
        completion_criteria: "Complete all modules and submit project milestone",
      });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not create path."),
  });

  const moderateOpportunity = useMutation({
    mutationFn: async ({ id, publish }: { id: string; publish: boolean }) => {
      await dbQuery(
        dbFrom("opportunities")
          .update({
            is_verified: publish,
            is_published: publish,
            verified_by: actorId,
          })
          .eq("id", id),
      );
    },
    onSuccess: () => {
      invAll();
      toast.success("Opportunity moderation saved.");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Moderation failed."),
  });

  if (isLoading) return <GridSkeleton count={3} />;

  return (
    <div className="space-y-8">
      {/* Projects publishing */}
      <section className="space-y-3 rounded-md border border-border bg-card p-6">
        <p className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
          <FolderGit2 className="h-4 w-4" />
          Projects Moderation ({lists?.projects.length ?? 0})
        </p>
        {(lists?.projects.length ?? 0) === 0 ? (
          <p className="text-sm text-muted-foreground">No projects in database yet.</p>
        ) : (
          <ul className="divide-y divide-border rounded-sm border border-border bg-background/50">
            {lists?.projects.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-sm"
              >
                <div>
                  <span className="font-semibold">{p.title}</span>{" "}
                  <span className="font-mono text-xs text-muted-foreground">
                    · {p.category} · {p.status}
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={p.is_published ? "outline" : "default"}
                  onClick={() =>
                    toggleProjectPublish.mutate({ id: p.id, publish: !p.is_published })
                  }
                >
                  {p.is_published ? "Unpublish" : "Publish to Showcase"}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Problem Board & Submission Reviews */}
      <section className="space-y-4 rounded-md border border-border bg-card p-6">
        <p className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
          <FileCode className="h-4 w-4" />
          Create Problem Challenge &amp; Review Submissions
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            placeholder="Problem title"
            value={prob.title}
            onChange={(e) => setProb({ ...prob, title: e.target.value })}
          />
          <select
            aria-label="Difficulty"
            value={prob.difficulty}
            onChange={(e) => setProb({ ...prob, difficulty: e.target.value as never })}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
          <Input
            type="number"
            placeholder="Points"
            value={prob.points}
            onChange={(e) => setProb({ ...prob, points: Number(e.target.value) })}
          />
          <select
            aria-label="Domain"
            value={prob.domain_id}
            onChange={(e) => setProb({ ...prob, domain_id: e.target.value })}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Any Domain</option>
            {domains.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Textarea
            rows={2}
            placeholder="Problem brief…"
            value={prob.brief}
            onChange={(e) => setProb({ ...prob, brief: e.target.value })}
          />
          <Textarea
            rows={2}
            placeholder="Expected deliverables & tags (comma tags in next input)…"
            value={prob.deliverables}
            onChange={(e) => setProb({ ...prob, deliverables: e.target.value })}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Input
            placeholder="Tags (e.g. ML, Security)"
            value={prob.tagsText}
            onChange={(e) => setProb({ ...prob, tagsText: e.target.value })}
            className="max-w-xs"
          />
          <Button type="button" size="sm" onClick={() => createProblem.mutate()}>
            <Plus className="h-4 w-4" /> Publish Challenge
          </Button>
        </div>

        {(lists?.submissions.filter((s) => s.status === "pending").length ?? 0) > 0 && (
          <div className="space-y-2 border-t border-border pt-4">
            <p className="font-mono text-xs text-accent">Pending Challenge Submissions</p>
            {lists?.submissions
              .filter((s) => s.status === "pending")
              .map((s) => (
                <div
                  key={s.id}
                  className="space-y-2 rounded-sm border border-border bg-background/60 p-3.5 text-sm"
                >
                  <p className="font-mono text-xs text-muted-foreground">
                    Problem {s.problem_id.slice(0, 8)} · Submitted{" "}
                    {formatKolkataDateTime(s.created_at)}
                  </p>
                  <p>{s.content}</p>
                  {s.repo_url && (
                    <a
                      href={s.repo_url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-xs text-primary underline"
                    >
                      {s.repo_url}
                    </a>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Input
                      placeholder="Reviewer feedback"
                      value={subFeedback[s.id] ?? ""}
                      onChange={(e) =>
                        setSubFeedback((prev) => ({ ...prev, [s.id]: e.target.value }))
                      }
                      className="max-w-sm"
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={() =>
                        reviewSubmission.mutate({
                          submissionId: s.id,
                          decision: "accepted",
                          feedback: subFeedback[s.id] ?? "",
                        })
                      }
                    >
                      <Check className="h-4 w-4" /> Approve &amp; Award Points
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        reviewSubmission.mutate({
                          submissionId: s.id,
                          decision: "rejected",
                          feedback: subFeedback[s.id] ?? "",
                        })
                      }
                    >
                      <X className="h-4 w-4" /> Request Revisions
                    </Button>
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>

      {/* Events Manager */}
      <section className="space-y-4 rounded-md border border-border bg-card p-6">
        <p className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
          <Calendar className="h-4 w-4" />
          Schedule Event &amp; Attendance Code
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Input
            placeholder="Event title"
            value={ev.title}
            onChange={(e) => setEv({ ...ev, title: e.target.value })}
          />
          <select
            aria-label="Event kind"
            value={ev.kind}
            onChange={(e) => setEv({ ...ev, kind: e.target.value as never })}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="Workshop">Workshop</option>
            <option value="Hackathon">Hackathon</option>
            <option value="CTF">CTF</option>
            <option value="Talk">Talk</option>
            <option value="Seminar">Seminar</option>
            <option value="Competition">Competition</option>
          </select>
          <Input
            type="datetime-local"
            value={ev.starts_at}
            onChange={(e) => setEv({ ...ev, starts_at: e.target.value })}
          />
          <Input
            placeholder="Location / Venue"
            value={ev.location}
            onChange={(e) => setEv({ ...ev, location: e.target.value })}
          />
          <Input
            type="number"
            placeholder="Capacity (e.g. 80)"
            value={ev.capacity}
            onChange={(e) => setEv({ ...ev, capacity: e.target.value })}
          />
          <Input
            placeholder="Check-in code (e.g. TANTAL-26)"
            value={ev.checkin_code}
            onChange={(e) => setEv({ ...ev, checkin_code: e.target.value })}
          />
        </div>
        <Textarea
          rows={2}
          placeholder="Event description & prerequisites…"
          value={ev.description}
          onChange={(e) => setEv({ ...ev, description: e.target.value })}
        />
        <Button type="button" size="sm" onClick={() => createEvent.mutate()}>
          <Plus className="h-4 w-4" /> Create Event
        </Button>
      </section>

      {/* Learning Pathways & Opportunities Moderation */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-md border border-border bg-card p-6">
          <p className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
            <GraduationCap className="h-4 w-4" />
            New Learning Pathway
          </p>
          <Input
            placeholder="Pathway title (e.g. Full-Stack Distributed Systems)"
            value={lp.title}
            onChange={(e) => setLp({ ...lp, title: e.target.value })}
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <select
              aria-label="Pathway domain"
              value={lp.domain_id}
              onChange={(e) => setLp({ ...lp, domain_id: e.target.value })}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Any Domain</option>
              {domains.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <Input
              placeholder="Required skills (TypeScript, SQL)"
              value={lp.skillsText}
              onChange={(e) => setLp({ ...lp, skillsText: e.target.value })}
            />
          </div>
          <Textarea
            rows={2}
            placeholder="Pathway description & outcomes…"
            value={lp.description}
            onChange={(e) => setLp({ ...lp, description: e.target.value })}
          />
          <Button type="button" size="sm" onClick={() => createLearningPath.mutate()}>
            <Plus className="h-4 w-4" /> Create Pathway
          </Button>
        </section>

        <section className="space-y-3 rounded-md border border-border bg-card p-6">
          <p className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
            <Briefcase className="h-4 w-4" />
            Opportunities Verification Queue ({lists?.opportunities.length ?? 0})
          </p>
          {(lists?.opportunities.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">No opportunities submitted yet.</p>
          ) : (
            <ul className="space-y-2">
              {lists?.opportunities.map((o) => {
                const id = String(o["id"]);
                const title = String(o["title"] ?? "");
                const organizer = String(o["organizer"] ?? "");
                const published = Boolean(o["is_published"] && o["is_verified"]);
                return (
                  <li
                    key={id}
                    className="flex items-center justify-between gap-2 rounded-sm border border-border bg-background/50 p-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold">{title}</p>
                      <p className="font-mono text-xs text-muted-foreground">{organizer}</p>
                    </div>
                    <Badge variant={published ? "default" : "outline"}>
                      {published ? "verified" : "pending"}
                    </Badge>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => moderateOpportunity.mutate({ id, publish: !published })}
                    >
                      {published ? "Unpublish" : "Verify & Publish"}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
