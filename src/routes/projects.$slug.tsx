import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  FileCode2,
  Flag,
  Github,
  ListTodo,
  Plus,
  Send,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { GridSkeleton } from "@/components/site/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { isDomainLeadRole, isMemberRole, useAuthUser, useMyRoles } from "@/hooks/use-auth";
import { projects } from "@/lib/club-data";
import { formatKolkataDate } from "@/lib/datetime";
import { taskSchema } from "@/lib/forms";
import { useLiveProject } from "@/lib/live-club-data";
import {
  useDecideJoinRequest,
  useManageTasksAndMilestones,
  useProjectWorkspace,
  useRequestJoinProject,
} from "@/lib/operations";
import type { ExtendedTaskRow } from "@/lib/platform-types";

export const Route = createFileRoute("/projects/$slug")({
  loader: ({ params }) => {
    const project = projects.find((p) => p.slug === params.slug) ?? null;
    return { slug: params.slug, initial: project };
  },
  head: ({ loaderData }) => ({
    meta: loaderData?.initial
      ? [
          { title: `${loaderData.initial.title} | Tantal Club` },
          { name: "description", content: loaderData.initial.summary },
          { property: "og:title", content: `${loaderData.initial.title} | Tantal Club` },
          { property: "og:description", content: loaderData.initial.summary },
          { property: "og:type", content: "article" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "Project | Tantal Club" }],
  }),
  component: ProjectDetail,
  notFoundComponent: () => (
    <div className="mx-auto max-w-6xl px-4 py-24">
      <h1 className="text-3xl font-bold">Project not found</h1>
      <Link to="/projects" className="mt-4 inline-block text-primary">
        Back to projects
      </Link>
    </div>
  ),
});

type KanbanBucket = "todo" | "in_progress" | "completed";

function toKanbanBucket(status: ExtendedTaskRow["status"]): KanbanBucket {
  if (status === "done" || status === "completed") return "completed";
  if (status === "doing" || status === "in_progress" || status === "in_review") {
    return "in_progress";
  }
  return "todo";
}

function ProjectDetail() {
  const { slug, initial } = Route.useLoaderData();
  const { project: p, loading } = useLiveProject(slug, initial);
  const { user } = useAuthUser();
  const roles = useMyRoles(user?.id);
  const isMember = isMemberRole(roles.data);
  const isLeadOrStaff = isDomainLeadRole(roles.data);

  const { data: workspace } = useProjectWorkspace(p?.id);
  const requestJoin = useRequestJoinProject(user?.id, p?.id);
  const decideJoin = useDecideJoinRequest(user?.id, p?.id);
  const { addMilestone, updateMilestoneStatus, addTask, updateTaskStatus, addDocument } =
    useManageTasksAndMilestones(p?.id, user?.id);

  const [desiredRole, setDesiredRole] = useState("");
  const [joinMsg, setJoinMsg] = useState("");

  const [msTitle, setMsTitle] = useState("");
  const [msDue, setMsDue] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskPriority, setTaskPriority] = useState<ExtendedTaskRow["priority"]>("medium");
  const [docTitle, setDocTitle] = useState("");
  const [docUrl, setDocUrl] = useState("");

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <GridSkeleton count={2} />
      </div>
    );
  }

  if (!p) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-24">
        <h1 className="text-3xl font-bold">Project not found</h1>
        <Link to="/projects" className="mt-4 inline-block text-primary">
          Back to projects
        </Link>
      </div>
    );
  }

  const isOwnerOrLead = Boolean(
    user && (p.ownerId === user.id || p.leadId === user.id || isLeadOrStaff),
  );
  const canContribute = Boolean(
    isOwnerOrLead || (user && workspace?.contributors.some((c) => c.user_id === user.id)),
  );

  const milestones = workspace?.milestones ?? [];
  const completedMilestones = milestones.filter((m) => m.status === "completed").length;
  const milestonePct =
    milestones.length > 0 ? Math.round((completedMilestones / milestones.length) * 100) : 0;

  const tasks = workspace?.tasks ?? [];
  const columns: Array<{ key: KanbanBucket; label: string }> = [
    { key: "todo", label: "To Do" },
    { key: "in_progress", label: "In Progress" },
    { key: "completed", label: "Done" },
  ];

  return (
    <article className="mx-auto max-w-5xl space-y-10 px-4 py-14">
      <div>
        <Link to="/projects" className="font-mono text-xs text-muted-foreground hover:text-primary">
          ← projects
        </Link>
        <div className="mt-5 flex flex-wrap items-center gap-2 font-mono text-xs">
          <Badge variant="outline" className="text-accent">
            {p.category}
          </Badge>
          <Badge variant="secondary">{p.status}</Badge>
          {p.isFallback && <Badge variant="outline">showcase template</Badge>}
        </div>
        <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">{p.title}</h1>
        <p className="mt-4 text-lg text-muted-foreground">{p.description}</p>

        {p.objectives && (
          <div className="mt-5 rounded-md border border-border bg-card/60 p-4">
            <p className="font-mono text-xs uppercase text-primary">// objectives</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{p.objectives}</p>
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-2">
          {p.stack.map((s) => (
            <span key={s} className="rounded-sm border border-border px-2.5 py-1 font-mono text-xs">
              {s}
            </span>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {p.github && (
            <Button asChild variant="outline">
              <a href={p.github} target="_blank" rel="noreferrer">
                <Github className="h-4 w-4" /> View Repository
              </a>
            </Button>
          )}
          {p.demoUrl && (
            <Button asChild>
              <a href={p.demoUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="h-4 w-4" /> Live Demo
              </a>
            </Button>
          )}
        </div>
      </div>

      {p.contributors.length > 0 && (
        <section className="rounded-md border border-border bg-card p-6">
          <h2 className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
            <Users className="h-4 w-4" />
            Team Contributors ({p.contributors.length})
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {p.contributors.map((c) => (
              <Badge key={c} variant="secondary" className="font-mono text-xs">
                {c}
              </Badge>
            ))}
          </div>
        </section>
      )}

      {p.id &&
        isMember &&
        !canContribute &&
        (p.isRecruiting || p.status === "Seeking contributors") && (
          <section className="rounded-md border border-primary/40 bg-card p-6">
            <h2 className="font-mono text-xs uppercase text-primary">// request to join project</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-[200px_1fr_auto]">
              <Input
                aria-label="Desired contributor role"
                placeholder="Role (e.g. Backend, UI)"
                value={desiredRole}
                onChange={(e) => setDesiredRole(e.target.value)}
              />
              <Input
                aria-label="Join request message"
                placeholder="Briefly share relevant skills or how you'd like to contribute…"
                value={joinMsg}
                onChange={(e) => setJoinMsg(e.target.value)}
              />
              <Button
                type="button"
                disabled={requestJoin.isPending}
                onClick={async () => {
                  if (joinMsg.trim().length < 5) {
                    toast.error("Write a brief intro message.");
                    return;
                  }
                  try {
                    await requestJoin.mutateAsync({ desired_role: desiredRole, message: joinMsg });
                    toast.success("Join request sent to the project lead!");
                    setJoinMsg("");
                    setDesiredRole("");
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Could not send request.");
                  }
                }}
              >
                <Send className="h-4 w-4" />
                Request Join
              </Button>
            </div>
          </section>
        )}

      {p.id && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-4 rounded-md border border-border bg-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
                <Flag className="h-4 w-4" />
                Project Milestones
              </h2>
              {milestones.length > 0 && (
                <span className="font-mono text-xs text-muted-foreground">
                  {completedMilestones}/{milestones.length} completed ({milestonePct}%)
                </span>
              )}
            </div>

            {milestones.length > 0 && (
              <Progress
                value={milestonePct}
                aria-label="Milestone completion progress"
                className="h-2"
              />
            )}

            {milestones.length === 0 ? (
              <p className="text-sm text-muted-foreground">No milestones recorded yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {milestones.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-sm border border-border/70 bg-background/50 p-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold">{m.title}</p>
                      {m.due_date && (
                        <p className="font-mono text-[11px] text-muted-foreground">
                          Target: {formatKolkataDate(m.due_date)}
                        </p>
                      )}
                    </div>
                    {canContribute ? (
                      <select
                        aria-label={`Status for ${m.title}`}
                        value={m.status}
                        onChange={(e) =>
                          updateMilestoneStatus.mutate({
                            id: m.id,
                            status: e.target.value as typeof m.status,
                          })
                        }
                        className="h-8 rounded-sm border border-input bg-background px-2 font-mono text-xs"
                      >
                        <option value="upcoming">Upcoming</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                      </select>
                    ) : (
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {m.status}
                      </Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {canContribute && (
              <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                <Input
                  aria-label="New milestone title"
                  placeholder="New milestone title"
                  value={msTitle}
                  onChange={(e) => setMsTitle(e.target.value)}
                  className="flex-1"
                />
                <Input
                  aria-label="Milestone target date"
                  type="date"
                  value={msDue}
                  onChange={(e) => setMsDue(e.target.value)}
                  className="w-36"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    if (!msTitle.trim()) return;
                    try {
                      await addMilestone.mutateAsync({
                        title: msTitle.trim(),
                        description: "",
                        due_date: msDue,
                      });
                      setMsTitle("");
                      setMsDue("");
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : "Could not add milestone.");
                    }
                  }}
                >
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </div>
            )}
          </section>

          <section className="space-y-4 rounded-md border border-border bg-card p-6">
            <h2 className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
              <FileCode2 className="h-4 w-4" />
              Documents &amp; Resources
            </h2>
            {(workspace?.docs.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground">No shared specs or design links yet.</p>
            ) : (
              <ul className="space-y-2">
                {workspace?.docs.map((doc) => (
                  <li
                    key={doc.id}
                    className="flex items-center justify-between rounded-sm border border-border/70 bg-background/50 p-3 text-sm"
                  >
                    <span className="font-medium">{doc.title}</span>
                    <a
                      href={doc.doc_url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-xs text-primary hover:underline"
                    >
                      Open ({doc.doc_type}) ↗
                    </a>
                  </li>
                ))}
              </ul>
            )}

            {canContribute && (
              <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                <Input
                  aria-label="Document title"
                  placeholder="Doc / Figma / RFC title"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="flex-1"
                />
                <Input
                  aria-label="Document URL"
                  placeholder="https://..."
                  value={docUrl}
                  onChange={(e) => setDocUrl(e.target.value)}
                  className="flex-1"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    if (!docTitle.trim() || !/^https?:\/\//.test(docUrl)) {
                      toast.error("Enter title and valid https:// URL.");
                      return;
                    }
                    try {
                      await addDocument.mutateAsync({
                        title: docTitle.trim(),
                        doc_url: docUrl.trim(),
                        doc_type: "spec",
                      });
                      setDocTitle("");
                      setDocUrl("");
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : "Could not add document.");
                    }
                  }}
                >
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </div>
            )}
          </section>
        </div>
      )}

      {p.id && canContribute && (
        <section className="space-y-4 rounded-md border border-border bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
              <ListTodo className="h-4 w-4" />
              Project Kanban Board ({tasks.length})
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <Input
              aria-label="New task title"
              placeholder="New task title"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              className="flex-1"
            />
            <select
              aria-label="New task priority"
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as ExtendedTaskRow["priority"])}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
            <Button
              type="button"
              size="sm"
              onClick={async () => {
                const parsed = taskSchema.safeParse({
                  title: taskTitle,
                  details: "",
                  priority: taskPriority,
                  status: "todo",
                  due_at: "",
                });
                if (!parsed.success) {
                  toast.error(parsed.error.issues[0]?.message ?? "Enter a task title.");
                  return;
                }
                try {
                  await addTask.mutateAsync({
                    title: parsed.data.title,
                    details: "",
                    priority: parsed.data.priority,
                    due_at: "",
                  });
                  setTaskTitle("");
                } catch (err) {
                  toast.error(
                    err instanceof Error
                      ? err.message
                      : "Only project contributors or staff can add tasks.",
                  );
                }
              }}
            >
              <Plus className="h-4 w-4" /> Add Task
            </Button>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {columns.map((col) => {
              const bucketTasks = tasks.filter((t) => toKanbanBucket(t.status) === col.key);
              return (
                <div
                  key={col.key}
                  className="space-y-3 rounded-md border border-border/80 bg-background/50 p-3.5"
                >
                  <div className="flex items-center justify-between border-b border-border/60 pb-2">
                    <h3 className="font-mono text-xs font-bold uppercase text-primary">
                      {col.label}
                    </h3>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {bucketTasks.length}
                    </Badge>
                  </div>

                  {bucketTasks.length === 0 ? (
                    <p className="py-4 text-center font-mono text-[11px] text-muted-foreground">
                      No tasks
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {bucketTasks.map((t) => (
                        <div
                          key={t.id}
                          className="space-y-2.5 rounded-sm border border-border bg-card p-3 text-sm"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="flex items-center gap-1.5 font-medium">
                              <CheckCircle2
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  col.key === "completed" ? "text-primary" : "text-muted-foreground"
                                }`}
                              />
                              {t.title}
                            </span>
                            <Badge variant="outline" className="shrink-0 font-mono text-[10px]">
                              {t.priority}
                            </Badge>
                          </div>

                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {col.key !== "todo" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                aria-label={`Move ${t.title} to To Do`}
                                className="h-7 px-2 font-mono text-[11px]"
                                onClick={() =>
                                  updateTaskStatus.mutate({ id: t.id, status: "todo" })
                                }
                              >
                                To Do
                              </Button>
                            )}
                            {col.key !== "in_progress" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                aria-label={`Move ${t.title} to In Progress`}
                                className="h-7 px-2 font-mono text-[11px]"
                                onClick={() =>
                                  updateTaskStatus.mutate({ id: t.id, status: "in_progress" })
                                }
                              >
                                <ArrowRight className="h-3 w-3" /> In Progress
                              </Button>
                            )}
                            {col.key !== "completed" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                aria-label={`Mark ${t.title} Done`}
                                className="h-7 px-2 font-mono text-[11px]"
                                onClick={() =>
                                  updateTaskStatus.mutate({ id: t.id, status: "completed" })
                                }
                              >
                                <Check className="h-3 w-3 text-primary" /> Done
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {p.id && isOwnerOrLead && (workspace?.joinRequests.length ?? 0) > 0 && (
        <section className="space-y-3 rounded-md border border-border bg-card p-6">
          <h2 className="font-mono text-xs uppercase text-accent">
            Join Requests (
            {workspace?.joinRequests.filter((r) => r.status === "pending").length ?? 0} pending)
          </h2>
          <ul className="space-y-2.5">
            {workspace?.joinRequests.map((req) => (
              <li
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-border bg-background/60 p-3.5 text-sm"
              >
                <div>
                  <p className="font-mono text-xs text-primary">
                    {req.desired_role || "Contributor"} · {req.status}
                  </p>
                  <p className="mt-1">{req.message}</p>
                </div>
                {req.status === "pending" && (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      aria-label={`Approve join request from ${req.user_id}`}
                      onClick={() => decideJoin.mutate({ req, approve: true })}
                    >
                      <Check className="h-4 w-4" /> Approve
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-label={`Decline join request from ${req.user_id}`}
                      onClick={() => decideJoin.mutate({ req, approve: false })}
                    >
                      <X className="h-4 w-4" /> Decline
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
