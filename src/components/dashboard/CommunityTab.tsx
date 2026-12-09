import { useEffect, useState } from "react";
import { BellRing, Megaphone, MessageSquare, Plus, Send } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/site/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  useAddDiscussionComment,
  useCreateDiscussion,
  useDiscussionComments,
  useDiscussions,
  useNotificationPreferences,
  useSaveNotificationPreferences,
  useScopedAnnouncements,
} from "@/lib/dashboard";
import { formatKolkataDateTime } from "@/lib/datetime";
import { discussionSchema } from "@/lib/forms";
import type { DiscussionRow } from "@/lib/platform-types";

export function CommunityTab({ userId, isMember }: { userId: string; isMember: boolean }) {
  const { data: announcements = [] } = useScopedAnnouncements(true);
  const [ctxFilter, setCtxFilter] = useState("all");
  const { data: discussions = [] } = useDiscussions(ctxFilter, isMember);
  const [selectedDiscId, setSelectedDiscId] = useState<string | null>(null);
  const { data: comments = [] } = useDiscussionComments(selectedDiscId);

  const createDisc = useCreateDiscussion(userId);
  const addComment = useAddDiscussionComment(userId);
  const { data: prefsRow } = useNotificationPreferences(userId);
  const savePrefs = useSaveNotificationPreferences(userId);

  const [showNewDisc, setShowNewDisc] = useState(false);
  const [discTitle, setDiscTitle] = useState("");
  const [discBody, setDiscBody] = useState("");
  const [discCtx, setDiscCtx] = useState<DiscussionRow["context_type"]>("general");
  const [replyBody, setReplyBody] = useState("");

  const [prefs, setPrefs] = useState({
    announcements: true,
    tasks: true,
    events: true,
    applications: true,
    projects: true,
    mentorship: true,
    achievements: true,
    email_enabled: true,
  });

  useEffect(() => {
    if (!prefsRow) return;
    setPrefs({
      announcements: prefsRow.announcements,
      tasks: prefsRow.tasks,
      events: prefsRow.events,
      applications: prefsRow.applications,
      projects: prefsRow.projects,
      mentorship: prefsRow.mentorship,
      achievements: prefsRow.achievements,
      email_enabled: prefsRow.email_enabled,
    });
  }, [prefsRow]);

  async function onCreateDiscussion(e: React.FormEvent) {
    e.preventDefault();
    const parsed = discussionSchema.safeParse({
      title: discTitle,
      body: discBody,
      context_type: discCtx,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check title and body.");
      return;
    }
    try {
      await createDisc.mutateAsync(parsed.data);
      toast.success("Discussion topic posted.");
      setDiscTitle("");
      setDiscBody("");
      setShowNewDisc(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create discussion.");
    }
  }

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary">
          <Megaphone className="h-4 w-4" />
          <span>Club Announcements</span>
        </div>
        {announcements.length === 0 ? (
          <EmptyState
            title="No active announcements"
            hint="Staff announcements targeted to your role, domain, or teams appear here."
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {announcements.map((a) => (
              <div key={a.id} className="rounded-md border border-border bg-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="outline" className="font-mono text-[10px] uppercase">
                    {a.target_scope}
                  </Badge>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {formatKolkataDateTime(a.published_at)}
                  </span>
                </div>
                <h3 className="mt-2 font-bold">{a.title}</h3>
                <p className="mt-1.5 whitespace-pre-wrap text-sm text-muted-foreground">{a.body}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary">
            <MessageSquare className="h-4 w-4" />
            <span>Team &amp; Domain Discussions</span>
          </div>
          {isMember && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setShowNewDisc(!showNewDisc)}
            >
              <Plus className="h-4 w-4" />
              New Discussion
            </Button>
          )}
        </div>

        {!isMember ? (
          <EmptyState
            title="Discussions open once promoted to member"
            hint="Active members and teams collaborate here across domains, events, and projects."
          />
        ) : (
          <>
            {showNewDisc && (
              <form
                onSubmit={onCreateDiscussion}
                className="space-y-3 rounded-md border border-primary/40 bg-card p-5"
              >
                <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
                  <Input
                    placeholder="Topic title"
                    value={discTitle}
                    onChange={(e) => setDiscTitle(e.target.value)}
                  />
                  <select
                    aria-label="Context"
                    value={discCtx}
                    onChange={(e) => setDiscCtx(e.target.value as DiscussionRow["context_type"])}
                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="general">General</option>
                    <option value="project">Project</option>
                    <option value="domain">Domain</option>
                    <option value="event">Event</option>
                    <option value="learning_path">Learning Path</option>
                  </select>
                </div>
                <Textarea
                  rows={3}
                  placeholder="Share updates, ask questions, or post useful resources…"
                  value={discBody}
                  onChange={(e) => setDiscBody(e.target.value)}
                />
                <Button type="submit" size="sm" disabled={createDisc.isPending}>
                  Post Discussion
                </Button>
              </form>
            )}

            <div className="flex flex-wrap gap-2">
              {["all", "general", "project", "domain", "event", "learning_path"].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCtxFilter(c)}
                  className={`rounded-sm border px-2.5 py-1 font-mono text-xs capitalize ${
                    ctxFilter === c
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border hover:border-primary"
                  }`}
                >
                  {c.replace("_", " ")}
                </button>
              ))}
            </div>

            {discussions.length === 0 ? (
              <EmptyState title="No threads yet" hint="Start a thread for your team or domain." />
            ) : (
              <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
                <ul className="divide-y divide-border rounded-md border border-border bg-card">
                  {discussions.map((d) => (
                    <li key={d.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedDiscId(d.id)}
                        className={`w-full p-4 text-left transition-colors hover:bg-muted/40 ${
                          selectedDiscId === d.id ? "bg-primary/5" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="outline" className="font-mono text-[10px]">
                            {d.context_type.replace("_", " ")}
                          </Badge>
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {formatKolkataDateTime(d.created_at)}
                          </span>
                        </div>
                        <p className="mt-1.5 font-semibold">{d.title}</p>
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{d.body}</p>
                      </button>
                    </li>
                  ))}
                </ul>

                <div className="rounded-md border border-border bg-card p-5">
                  {selectedDiscId ? (
                    (() => {
                      const active = discussions.find((x) => x.id === selectedDiscId);
                      return (
                        <div className="space-y-4">
                          <div>
                            <h3 className="text-lg font-bold">{active?.title}</h3>
                            <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                              {active?.body}
                            </p>
                          </div>
                          <div className="space-y-2 border-t border-border pt-3">
                            <p className="font-mono text-xs uppercase text-primary">
                              Replies ({comments.length})
                            </p>
                            {comments.map((c) => (
                              <div
                                key={c.id}
                                className="rounded-sm border border-border/60 bg-background/60 p-3 text-sm"
                              >
                                <p>{c.body}</p>
                                <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                                  {formatKolkataDateTime(c.created_at)}
                                </p>
                              </div>
                            ))}
                          </div>
                          <div className="flex gap-2">
                            <Input
                              placeholder="Write a reply…"
                              value={replyBody}
                              onChange={(e) => setReplyBody(e.target.value)}
                            />
                            <Button
                              type="button"
                              size="sm"
                              disabled={addComment.isPending}
                              onClick={async () => {
                                if (!replyBody.trim()) return;
                                try {
                                  await addComment.mutateAsync({
                                    discussionId: selectedDiscId,
                                    body: replyBody.trim(),
                                  });
                                  setReplyBody("");
                                } catch (err) {
                                  toast.error(
                                    err instanceof Error ? err.message : "Could not post reply.",
                                  );
                                }
                              }}
                            >
                              <Send className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <p className="font-mono text-xs text-muted-foreground">
                      Select a discussion thread on the left to read replies and contribute.
                    </p>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <section className="rounded-md border border-border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
              <BellRing className="h-4 w-4" />
              Notification Preferences
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Choose which real-time alerts and email updates you want to receive.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            disabled={savePrefs.isPending}
            onClick={async () => {
              try {
                await savePrefs.mutateAsync(prefs);
                toast.success("Notification preferences saved.");
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Could not save preferences.");
              }
            }}
          >
            Save preferences
          </Button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              ["announcements", "Announcements"],
              ["tasks", "Task Assignments"],
              ["events", "Event Reminders"],
              ["applications", "Application Updates"],
              ["projects", "Project Updates"],
              ["mentorship", "Mentorship"],
              ["achievements", "Points & Badges"],
              ["email_enabled", "Transactional Email"],
            ] as const
          ).map(([key, label]) => (
            <div
              key={key}
              className="flex items-center justify-between rounded-sm border border-border/70 bg-background/50 p-3"
            >
              <Label htmlFor={`pref-${key}`} className="text-xs">
                {label}
              </Label>
              <Switch
                id={`pref-${key}`}
                checked={prefs[key]}
                onCheckedChange={(v) => setPrefs((prev) => ({ ...prev, [key]: v }))}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
