import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  CalendarPlus,
  CheckCircle2,
  MapPin,
  Plus,
  QrCode,
  Star,
  Trophy,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/site/SiteHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { isMemberRole, useAuthUser, useMyRoles } from "@/hooks/use-auth";
import { downloadTextFile, formatKolkataDateTime, generateIcsEvent } from "@/lib/datetime";
import { useLiveEvents } from "@/lib/live-club-data";
import { useEventActions, useLiveTeams, useMyEventState, useTeamActions } from "@/lib/operations";

export const Route = createFileRoute("/events")({
  head: () => ({
    meta: [
      { title: "Events & Hackathons | Tantal Club" },
      {
        name: "description",
        content: "Upcoming Tantal Club workshops, hackathons, attendance check-in, and results.",
      },
      { property: "og:title", content: "Events & Hackathons | Tantal Club" },
      {
        property: "og:description",
        content: "Upcoming Tantal Club workshops, hackathons, attendance check-in, and results.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Events,
});

function Events() {
  const { user } = useAuthUser();
  const roles = useMyRoles(user?.id);
  const isMember = isMemberRole(roles.data);

  const events = useLiveEvents();
  const { data: myEventState } = useMyEventState(user?.id);
  const { register, cancel, checkin, submitFeedback } = useEventActions(user?.id);
  const { data: teamsData } = useLiveTeams();
  const { createTeam, joinTeam, leaveTeam } = useTeamActions(user?.id);

  const [kindFilter, setKindFilter] = useState("All");
  const [checkinInputs, setCheckinInputs] = useState<Record<string, string>>({});
  const [feedbackOpen, setFeedbackOpen] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [fbComment, setFbComment] = useState("");

  const [teamName, setTeamName] = useState("");
  const [teamDesc, setTeamDesc] = useState("");
  const [teamSlots, setTeamSlots] = useState("");

  const filtered = events.filter((e) => kindFilter === "All" || e.kind === kindFilter);
  const upcoming = filtered.filter((e) => e.upcoming);
  const past = filtered.filter((e) => !e.upcoming);
  const regMap = new Map((myEventState?.registrations ?? []).map((r) => [r.event_id, r]));
  const attendedSet = new Set((myEventState?.attendance ?? []).map((a) => a.event_id));
  const myTeamSet = new Set(
    (teamsData?.members ?? []).filter((m) => m.user_id === user?.id).map((m) => m.team_id),
  );

  const kinds = ["All", "Hackathon", "Workshop", "CTF", "Talk", "Seminar", "Competition"] as const;

  return (
    <>
      <PageHeader
        eyebrow="events · asia/kolkata"
        title="Events, squads & check-in"
        intro="All schedules displayed in IST (Asia/Kolkata). Register cleanly, export to calendar (.ics), check in with your event code, and form competition squads."
      />
      <div className="mx-auto max-w-6xl space-y-14 px-4 py-12">
        <div className="flex flex-wrap gap-2">
          {kinds.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKindFilter(k)}
              className={`rounded-sm border px-3 py-1 font-mono text-xs ${
                kindFilter === k
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border hover:border-primary"
              }`}
            >
              {k}
            </button>
          ))}
        </div>

        <section>
          <h2 className="text-2xl font-bold">Upcoming Events</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {upcoming.map((e) => {
              const reg = e.id ? regMap.get(e.id) : undefined;
              const attended = e.id ? attendedSet.has(e.id) : false;

              return (
                <div
                  key={e.id ?? e.title}
                  className="flex flex-col rounded-md border border-border bg-card p-6"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-xs">
                    <span className="text-primary">{e.kind}</span>
                    {e.capacity && (
                      <span className="text-muted-foreground">{e.capacity} seats</span>
                    )}
                  </div>
                  <h3 className="mt-2 text-lg font-bold">{e.title}</h3>
                  {e.description && (
                    <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">
                      {e.description}
                    </p>
                  )}
                  <p className="mt-3 flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" />
                    {formatKolkataDateTime(e.date)} · {e.location}
                  </p>
                  {e.organizer && (
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                      Host: {e.organizer}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2 pt-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const ics = generateIcsEvent({
                          uid: e.id ?? e.title.replace(/\s+/g, "-").toLowerCase(),
                          title: e.title,
                          description: e.description,
                          location: e.location,
                          startsAt: e.date,
                          endsAt: e.endsAt,
                        });
                        downloadTextFile(
                          `${e.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.ics`,
                          ics,
                          "text/calendar;charset=utf-8",
                        );
                      }}
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      .ics
                    </Button>

                    {e.id && (
                      <>
                        {!user ? (
                          <Button asChild size="sm">
                            <Link to="/auth">Sign in to RSVP</Link>
                          </Button>
                        ) : reg && reg.status !== "cancelled" ? (
                          <>
                            <Badge
                              variant={reg.status === "registered" ? "default" : "secondary"}
                              className="font-mono text-xs capitalize"
                            >
                              {reg.status}
                            </Badge>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={async () => {
                                await cancel.mutateAsync(e.id!);
                                toast.success("Registration cancelled.");
                              }}
                            >
                              Cancel
                            </Button>
                          </>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            disabled={register.isPending}
                            onClick={async () => {
                              try {
                                const res = await register.mutateAsync(e.id!);
                                toast.success(
                                  res === "waitlisted"
                                    ? "Event is at capacity — added to waitlist!"
                                    : "Spot confirmed!",
                                );
                              } catch (err) {
                                toast.error(
                                  err instanceof Error ? err.message : "Could not register.",
                                );
                              }
                            }}
                          >
                            Register
                          </Button>
                        )}
                      </>
                    )}
                  </div>

                  {e.id && user && (
                    <div className="mt-4 border-t border-border/60 pt-3">
                      {attended ? (
                        <p className="flex items-center gap-1.5 font-mono text-xs text-primary">
                          <CheckCircle2 className="h-4 w-4" />
                          Checked in &amp; verified
                        </p>
                      ) : (
                        <div className="flex gap-2">
                          <Input
                            placeholder="Event check-in code"
                            className="h-8 text-xs font-mono uppercase"
                            value={checkinInputs[e.id] ?? ""}
                            onChange={(ev) =>
                              setCheckinInputs((prev) => ({
                                ...prev,
                                [e.id!]: ev.target.value,
                              }))
                            }
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              const code = checkinInputs[e.id!] ?? "";
                              if (!code.trim()) return;
                              try {
                                await checkin.mutateAsync({ eventId: e.id!, code });
                                toast.success("Checked in successfully!");
                              } catch (err) {
                                toast.error(
                                  err instanceof Error ? err.message : "Invalid check-in code.",
                                );
                              }
                            }}
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            Check in
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <h2 className="flex items-center gap-2 text-2xl font-bold">
            <Users className="h-5 w-5 text-primary" />
            Competition &amp; Hackathon Squads
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Form or join member squads for upcoming hackathons and problem sprints.
          </p>

          {isMember && (
            <div className="mt-4 grid gap-3 rounded-md border border-border bg-card p-5 sm:grid-cols-[1fr_1fr_1fr_auto]">
              <Input
                placeholder="Squad name (e.g. NullPointer)"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
              />
              <Input
                placeholder="Open roles (e.g. Frontend, ML, Pitch)"
                value={teamSlots}
                onChange={(e) => setTeamSlots(e.target.value)}
              />
              <Input
                placeholder="Short goal"
                value={teamDesc}
                onChange={(e) => setTeamDesc(e.target.value)}
              />
              <Button
                type="button"
                size="sm"
                onClick={async () => {
                  if (!teamName.trim()) return;
                  try {
                    await createTeam.mutateAsync({
                      name: teamName.trim(),
                      description: teamDesc.trim(),
                      open_slots: teamSlots
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    });
                    toast.success("Team created!");
                    setTeamName("");
                    setTeamDesc("");
                    setTeamSlots("");
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Could not create team.");
                  }
                }}
              >
                <Plus className="h-4 w-4" /> Create Squad
              </Button>
            </div>
          )}

          {(teamsData?.teams.length ?? 0) > 0 && (
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {teamsData?.teams.map((t) => {
                const count = teamsData.members.filter((m) => m.team_id === t.id).length;
                const joined = myTeamSet.has(t.id);
                return (
                  <div key={t.id} className="rounded-md border border-border bg-card p-5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold">{t.name}</h3>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {count}/{t.max_size}
                      </Badge>
                    </div>
                    {t.description && (
                      <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>
                    )}
                    {t.open_slots.length > 0 && (
                      <p className="mt-2 font-mono text-[11px] text-accent">
                        Looking for: {t.open_slots.join(", ")}
                      </p>
                    )}
                    {isMember && (
                      <div className="mt-3">
                        {joined ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => leaveTeam.mutate(t.id)}
                          >
                            Leave Squad
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            onClick={async () => {
                              try {
                                await joinTeam.mutateAsync(t.id);
                                toast.success(`Joined ${t.name}`);
                              } catch (err) {
                                toast.error(
                                  err instanceof Error ? err.message : "Could not join squad.",
                                );
                              }
                            }}
                          >
                            Join Squad
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section>
          <h2 className="text-2xl font-bold">Past Events &amp; Competition Results</h2>
          <ul className="mt-6 divide-y divide-border rounded-md border border-border bg-card">
            {past.map((e) => (
              <li key={e.id ?? e.title} className="space-y-3 p-5">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{e.title}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {formatKolkataDateTime(e.date)} · {e.location}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {e.result && (
                      <span className="flex shrink-0 items-center gap-1 font-mono text-xs text-primary">
                        <Trophy className="h-3.5 w-3.5" />
                        {e.result}
                      </span>
                    )}
                    {e.id && user && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setFeedbackOpen(feedbackOpen === e.id ? null : e.id)}
                      >
                        <Star className="h-3.5 w-3.5" /> Feedback
                      </Button>
                    )}
                  </div>
                </div>

                {e.id && feedbackOpen === e.id && (
                  <div className="flex flex-wrap items-center gap-3 rounded-sm border border-border bg-background/60 p-3">
                    <select
                      aria-label="Rating"
                      value={rating}
                      onChange={(ev) => setRating(Number(ev.target.value))}
                      className="h-8 rounded-sm border border-input bg-background px-2 font-mono text-xs"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} / 5 stars
                        </option>
                      ))}
                    </select>
                    <Textarea
                      rows={1}
                      placeholder="Share post-event feedback…"
                      value={fbComment}
                      onChange={(ev) => setFbComment(ev.target.value)}
                      className="min-h-8 flex-1"
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={async () => {
                        await submitFeedback.mutateAsync({
                          eventId: e.id!,
                          rating,
                          comments: fbComment,
                        });
                        toast.success("Thank you for your feedback!");
                        setFeedbackOpen(null);
                        setFbComment("");
                      }}
                    >
                      Save
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
