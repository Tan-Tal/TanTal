import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import {
  Award,
  Bell,
  CalendarClock,
  CheckCheck,
  FileText,
  GraduationCap,
  ListTodo,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { AdminTab } from "@/components/dashboard/AdminTab";
import { CommunityTab } from "@/components/dashboard/CommunityTab";
import { GrowthTab } from "@/components/dashboard/GrowthTab";
import { ProfileTab } from "@/components/dashboard/ProfileTab";
import { EmptyState, ErrorState, GridSkeleton } from "@/components/site/States";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  isDomainLeadRole,
  isMemberRole,
  isMentorRole,
  isStaffRole,
  ROLE_LABELS,
  useAuthUser,
  useMyRoles,
} from "@/hooks/use-auth";
import {
  highestRole,
  useDeleteNotification,
  useMarkNotificationRead,
  useMyApplications,
  useMyBadges,
  useMyLearningState,
  useMyNotifications,
  useMyProfile,
  useWithdrawApplication,
} from "@/lib/dashboard";
import { formatKolkataDate, formatKolkataDateTime } from "@/lib/datetime";
import { supabase } from "@/integrations/supabase/client";
import { useDomains, useLiveEvents, useLiveProblems } from "@/lib/live-club-data";
import { useMyAssignedTasks, useMyEventState } from "@/lib/operations";

export const Route = createFileRoute("/dashboard")({
  beforeLoad: async () => {
    if (typeof window !== "undefined") {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        throw redirect({ to: "/auth" });
      }
    }
  },
  head: () => ({
    meta: [{ title: "Dashboard | Tantal Club" }, { name: "robots", content: "noindex" }],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const navigate = useNavigate();
  const { user, ready } = useAuthUser();
  const profileQuery = useMyProfile(user?.id);
  const rolesQuery = useMyRoles(user?.id);
  const badgesQuery = useMyBadges(user?.id);
  const appsQuery = useMyApplications(user?.id);
  const withdrawApp = useWithdrawApplication(user?.id);
  const notificationsQuery = useMyNotifications(user?.id);
  const markRead = useMarkNotificationRead(user?.id);
  const deleteNotif = useDeleteNotification(user?.id);
  const { data: learningState } = useMyLearningState(user?.id);
  const { data: eventState } = useMyEventState(user?.id);
  const { data: assignedTasks = [] } = useMyAssignedTasks(user?.id);
  const { data: domains = [] } = useDomains();
  const liveEvents = useLiveEvents();
  const liveProblems = useLiveProblems();

  useEffect(() => {
    if (ready && !user) {
      navigate({ to: "/auth" });
    }
  }, [ready, user, navigate]);

  if (!ready || !user) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16">
        <GridSkeleton count={3} />
      </div>
    );
  }

  const roles = rolesQuery.data ?? [];
  const topRole = highestRole(roles);
  const isStaff = isStaffRole(roles);
  const isLeadOrStaff = isDomainLeadRole(roles);
  const isMentor = isMentorRole(roles);
  const isMember = isMemberRole(roles);
  const isAdmin = roles.includes("admin");
  const isGuest = !isMember;

  const profile = profileQuery.data;
  const unreadCount = (notificationsQuery.data ?? []).filter((n) => !n.read_at).length;
  const handle = profile?.display_name || user.email?.split("@")[0] || "member";
  const domainName = domains.find((d) => d.id === profile?.primary_domain_id)?.name;

  const myRegEventIds = new Set(
    (eventState?.registrations ?? [])
      .filter((r) => r.status === "registered")
      .map((r) => r.event_id),
  );
  const upcomingRegisteredEvents = liveEvents.filter(
    (e) => e.upcoming && e.id && myRegEventIds.has(e.id),
  );
  const openProblems = liveProblems.filter((p) => p.status === "Open").slice(0, 3);

  return (
    <>
      <section className="grid-bg border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
          <p className="font-mono text-xs text-muted-foreground">
            $ ./tantal --dashboard --user {handle}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar className="h-14 w-14 border border-primary/40">
                {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt={handle} />}
                <AvatarFallback className="font-mono text-base font-bold text-primary">
                  {handle.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{handle}</h1>
                  <Badge className="font-mono text-xs uppercase">{ROLE_LABELS[topRole]}</Badge>
                  {profile?.member_code && (
                    <Badge variant="outline" className="font-mono text-xs text-primary">
                      {profile.member_code}
                    </Badge>
                  )}
                  {domainName && (
                    <Badge variant="secondary" className="font-mono text-xs">
                      {domainName}
                    </Badge>
                  )}
                </div>
                <p className="mt-1.5 font-mono text-xs text-muted-foreground">
                  {user.email}
                  {profile?.headline ? ` · ${profile.headline}` : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm">
                <Link to="/projects">Projects</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link to="/problems">Problems</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link to="/career">Career Hub</Link>
              </Button>
              {isGuest && (
                <Button asChild size="sm" className="glow">
                  <Link to="/apply">Apply for Membership</Link>
                </Button>
              )}
            </div>
          </div>

          <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-md border border-border bg-card/80 p-4">
              <dt className="flex items-center gap-1.5 font-mono text-xs uppercase text-muted-foreground">
                <UserCheck className="h-3.5 w-3.5 text-primary" />
                Lifecycle
              </dt>
              <dd className="mt-2 font-mono text-xl font-bold capitalize text-primary">
                {profile?.membership_status ?? topRole.replace("_", " ")}
              </dd>
            </div>
            <div className="rounded-md border border-border bg-card/80 p-4">
              <dt className="flex items-center gap-1.5 font-mono text-xs uppercase text-muted-foreground">
                <Trophy className="h-3.5 w-3.5 text-primary" />
                Verified Points
              </dt>
              <dd className="mt-2 font-mono text-2xl font-bold text-foreground">
                {profile?.points ?? 0}
              </dd>
            </div>
            <div className="rounded-md border border-border bg-card/80 p-4">
              <dt className="flex items-center gap-1.5 font-mono text-xs uppercase text-muted-foreground">
                <Award className="h-3.5 w-3.5 text-accent" />
                Badges / Paths
              </dt>
              <dd className="mt-2 font-mono text-2xl font-bold text-foreground">
                {badgesQuery.data?.length ?? 0} / {learningState?.enrollments.length ?? 0}
              </dd>
            </div>
            <div className="rounded-md border border-border bg-card/80 p-4">
              <dt className="flex items-center gap-1.5 font-mono text-xs uppercase text-muted-foreground">
                <Bell className="h-3.5 w-3.5 text-accent" />
                Unread Alerts
              </dt>
              <dd className="mt-2 font-mono text-2xl font-bold text-foreground">{unreadCount}</dd>
            </div>
          </dl>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10">
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="flex flex-wrap">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="profile">Profile &amp; Portfolio</TabsTrigger>
            <TabsTrigger value="growth">Career &amp; Learning</TabsTrigger>
            <TabsTrigger value="community">Community</TabsTrigger>
            <TabsTrigger value="notifications">
              Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}
            </TabsTrigger>
            {isLeadOrStaff && (
              <TabsTrigger value="admin" className="gap-1.5">
                <Shield className="h-3.5 w-3.5 text-primary" />
                Admin Console
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="overview" className="space-y-8">
            <div className="grid gap-6 md:grid-cols-2">
              <section className="rounded-md border border-border bg-card p-6">
                <h2 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary">
                  <CalendarClock className="h-4 w-4" />
                  My Upcoming Registered Events
                </h2>
                {upcomingRegisteredEvents.length === 0 ? (
                  <p className="mt-3 text-sm text-muted-foreground">
                    No upcoming event registrations yet.{" "}
                    <Link to="/events" className="text-primary hover:underline">
                      Browse events →
                    </Link>
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {upcomingRegisteredEvents.map((ev) => (
                      <li
                        key={ev.id}
                        className="rounded-sm border border-border/70 bg-background/50 p-3 text-sm"
                      >
                        <p className="font-semibold">{ev.title}</p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {formatKolkataDateTime(ev.date)} · {ev.location}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-md border border-border bg-card p-6">
                <h2 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary">
                  <ListTodo className="h-4 w-4" />
                  Assigned Project Tasks ({assignedTasks.length})
                </h2>
                {assignedTasks.length === 0 ? (
                  <p className="mt-3 text-sm text-muted-foreground">
                    No tasks assigned to you yet.{" "}
                    <Link to="/projects" className="text-primary hover:underline">
                      Explore open projects →
                    </Link>
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {assignedTasks.slice(0, 4).map((t) => (
                      <li
                        key={t.id}
                        className="flex items-center justify-between gap-2 rounded-sm border border-border/70 bg-background/50 p-3 text-sm"
                      >
                        <span className="font-medium">{t.title}</span>
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {t.status.replace("_", " ")}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            {openProblems.length > 0 && (
              <section>
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 font-mono text-sm uppercase tracking-wider text-primary">
                    <GraduationCap className="h-4 w-4" />
                    Available Challenges &amp; Opportunities
                  </h2>
                  <Link to="/problems" className="font-mono text-xs text-primary hover:underline">
                    Problem Board →
                  </Link>
                </div>
                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  {openProblems.map((p) => (
                    <Link
                      key={p.dbId ?? p.id}
                      to="/problems"
                      className="rounded-md border border-border bg-card p-5 transition-colors hover:border-primary"
                    >
                      <p className="font-mono text-xs text-primary">
                        +{p.points} pts · {p.difficulty}
                      </p>
                      <h3 className="mt-1 font-bold">{p.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{p.brief}</p>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section>
              <h2 className="flex items-center gap-2 font-mono text-sm uppercase tracking-wider text-primary">
                <Sparkles className="h-4 w-4" />
                Earned Badges
              </h2>
              {badgesQuery.isLoading ? (
                <div className="mt-4">
                  <GridSkeleton count={3} />
                </div>
              ) : badgesQuery.isError ? (
                <ErrorState title="Could not load badges" onRetry={() => badgesQuery.refetch()} />
              ) : (badgesQuery.data?.length ?? 0) === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    title="No badges earned yet"
                    hint="Solve challenges, ship projects, mentor peers, or compete in hackathons to unlock badges."
                  />
                </div>
              ) : (
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {badgesQuery.data?.map((badge) => (
                    <div key={badge.id} className="rounded-md border border-primary/40 bg-card p-5">
                      <p className="font-mono text-xs text-primary">//{badge.code}</p>
                      <h3 className="mt-1 font-bold">{badge.name}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{badge.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="flex items-center gap-2 font-mono text-sm uppercase tracking-wider text-primary">
                <FileText className="h-4 w-4" />
                My Club Applications
              </h2>
              {appsQuery.isLoading ? (
                <div className="mt-4">
                  <GridSkeleton count={1} />
                </div>
              ) : appsQuery.isError ? (
                <ErrorState
                  title="Could not load applications"
                  onRetry={() => appsQuery.refetch()}
                />
              ) : (appsQuery.data?.length ?? 0) === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    title="No applications linked to this account"
                    hint="Applications submitted with your email automatically attach here for live review updates."
                  >
                    {isGuest && (
                      <Button asChild size="sm">
                        <Link to="/apply">Apply to Tantal</Link>
                      </Button>
                    )}
                  </EmptyState>
                </div>
              ) : (
                <ul className="mt-4 space-y-3">
                  {appsQuery.data?.map((app) => (
                    <li
                      key={app.id}
                      className="flex flex-col gap-3 rounded-md border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="font-semibold">Application · {app.year_of_study}</p>
                        <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                          Submitted {formatKolkataDate(app.created_at)}
                          {app.score !== null ? ` · Review Score: ${app.score}/100` : ""}
                        </p>
                        {app.interview_at && (
                          <p className="mt-1 font-mono text-xs text-accent">
                            Interview: {formatKolkataDateTime(app.interview_at)}
                            {app.interview_link && (
                              <>
                                {" · "}
                                <a
                                  href={app.interview_link}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="underline"
                                >
                                  Join meeting
                                </a>
                              </>
                            )}
                          </p>
                        )}
                        {app.review_notes && (
                          <p className="mt-2 text-sm text-muted-foreground">
                            Reviewer feedback: {app.review_notes}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            app.status === "accepted"
                              ? "default"
                              : app.status === "rejected"
                                ? "destructive"
                                : "secondary"
                          }
                          className="font-mono text-xs uppercase"
                        >
                          {app.status.replace("_", " ")}
                        </Badge>
                        {["submitted", "pending", "under_review", "shortlisted"].includes(
                          app.status,
                        ) && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={async () => {
                              await withdrawApp.mutateAsync(app.id);
                              toast.success("Application withdrawn.");
                            }}
                          >
                            Withdraw
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </TabsContent>

          <TabsContent value="profile">
            {profileQuery.isLoading ? (
              <GridSkeleton count={2} />
            ) : profileQuery.isError ? (
              <ErrorState title="Could not load profile" onRetry={() => profileQuery.refetch()} />
            ) : profile ? (
              <ProfileTab profile={profile} userId={user.id} email={user.email} isGuest={isGuest} />
            ) : (
              <EmptyState
                title="Profile record not found"
                hint="Sign out and sign back in, or contact a club admin if this persists."
              />
            )}
          </TabsContent>

          <TabsContent value="growth">
            <GrowthTab userId={user.id} isMentor={isMentor} />
          </TabsContent>

          <TabsContent value="community">
            <CommunityTab userId={user.id} isMember={isMember} />
          </TabsContent>

          <TabsContent value="notifications">
            {notificationsQuery.isLoading ? (
              <GridSkeleton count={2} />
            ) : notificationsQuery.isError ? (
              <ErrorState
                title="Could not load notifications"
                onRetry={() => notificationsQuery.refetch()}
              />
            ) : (notificationsQuery.data?.length ?? 0) === 0 ? (
              <EmptyState
                title="You're all caught up"
                hint="Application updates, points awards, event promotions, and team alerts appear here in real time."
              />
            ) : (
              <ul className="divide-y divide-border rounded-md border border-border bg-card">
                {notificationsQuery.data?.map((notif) => (
                  <li
                    key={notif.id}
                    className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        {!notif.read_at && (
                          <span className="h-2 w-2 rounded-full bg-primary" aria-label="Unread" />
                        )}
                        <p className="font-semibold">{notif.title}</p>
                      </div>
                      {notif.body && (
                        <p className="mt-1 text-sm text-muted-foreground">{notif.body}</p>
                      )}
                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        {formatKolkataDateTime(notif.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {!notif.read_at && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={markRead.isPending}
                          onClick={async () => {
                            try {
                              await markRead.mutateAsync(notif.id);
                            } catch {
                              toast.error("Could not mark alert as read.");
                            }
                          }}
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark read
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label="Delete notification"
                        disabled={deleteNotif.isPending}
                        onClick={async () => {
                          try {
                            await deleteNotif.mutateAsync(notif.id);
                          } catch {
                            toast.error("Could not delete alert.");
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>

          {isLeadOrStaff && (
            <TabsContent value="admin">
              <AdminTab actorId={user.id} isAdmin={isAdmin} isStaff={isStaff} />
            </TabsContent>
          )}
        </Tabs>
      </div>
    </>
  );
}
