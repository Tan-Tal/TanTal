import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import {
  Award,
  Bell,
  CheckCheck,
  FileText,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { AdminTab } from "@/components/dashboard/AdminTab";
import { ProfileTab } from "@/components/dashboard/ProfileTab";
import { EmptyState, GridSkeleton } from "@/components/site/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthUser, useMyRoles } from "@/hooks/use-auth";
import {
  highestRole,
  useDeleteNotification,
  useMarkNotificationRead,
  useMyApplications,
  useMyBadges,
  useMyNotifications,
  useMyProfile,
} from "@/lib/dashboard";

export const Route = createFileRoute("/dashboard")({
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
  const notificationsQuery = useMyNotifications(user?.id);
  const markRead = useMarkNotificationRead(user?.id);
  const deleteNotif = useDeleteNotification(user?.id);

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
  const isStaff = roles.includes("admin") || roles.includes("core");
  const isAdmin = roles.includes("admin");
  const isGuest = topRole === "guest";
  const profile = profileQuery.data;
  const unreadCount = (notificationsQuery.data ?? []).filter((n) => !n.read_at).length;
  const handle = profile?.display_name || user.email?.split("@")[0] || "member";

  return (
    <>
      <section className="grid-bg border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
          <p className="font-mono text-xs text-muted-foreground">
            $ ./tantal --dashboard --user {handle}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{handle}</h1>
                <Badge className="font-mono text-xs uppercase">{topRole}</Badge>
              </div>
              <p className="mt-2 font-mono text-xs text-muted-foreground">{user.email}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm">
                <Link to="/team">Leaderboard</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link to="/problems">Problem Board</Link>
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
                Role
              </dt>
              <dd className="mt-2 font-mono text-2xl font-bold capitalize text-primary">
                {topRole.replace("_", " ")}
              </dd>
            </div>
            <div className="rounded-md border border-border bg-card/80 p-4">
              <dt className="flex items-center gap-1.5 font-mono text-xs uppercase text-muted-foreground">
                <Trophy className="h-3.5 w-3.5 text-primary" />
                Points
              </dt>
              <dd className="mt-2 font-mono text-2xl font-bold text-foreground">
                {profile?.points ?? 0}
              </dd>
            </div>
            <div className="rounded-md border border-border bg-card/80 p-4">
              <dt className="flex items-center gap-1.5 font-mono text-xs uppercase text-muted-foreground">
                <Award className="h-3.5 w-3.5 text-accent" />
                Badges
              </dt>
              <dd className="mt-2 font-mono text-2xl font-bold text-foreground">
                {badgesQuery.data?.length ?? 0}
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
            <TabsTrigger value="profile">Profile &amp; Privacy</TabsTrigger>
            <TabsTrigger value="notifications">
              Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}
            </TabsTrigger>
            {isStaff && (
              <TabsTrigger value="admin" className="gap-1.5">
                <Shield className="h-3.5 w-3.5 text-primary" />
                Admin Console
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="overview" className="space-y-8">
            <section>
              <h2 className="flex items-center gap-2 font-mono text-sm uppercase tracking-wider text-primary">
                <Sparkles className="h-4 w-4" />
                Earned Badges
              </h2>
              {badgesQuery.isLoading ? (
                <div className="mt-4">
                  <GridSkeleton count={3} />
                </div>
              ) : (badgesQuery.data?.length ?? 0) === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    title="No badges earned yet"
                    hint="Solve problems, ship projects, or compete in hackathons with a Tantal squad to unlock badges."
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
              ) : (appsQuery.data?.length ?? 0) === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    title="No applications linked to this account"
                    hint="Applications submitted while signed in appear here with live review updates."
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
                      className="flex flex-col gap-2 rounded-md border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="font-semibold">Application · {app.year_of_study}</p>
                        <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                          Submitted {new Date(app.created_at).toLocaleDateString()}
                          {app.score !== null ? ` · Score: ${app.score}/100` : ""}
                        </p>
                        {app.review_notes && (
                          <p className="mt-2 text-sm text-muted-foreground">
                            Note: {app.review_notes}
                          </p>
                        )}
                      </div>
                      <Badge
                        variant={
                          app.status === "accepted"
                            ? "default"
                            : app.status === "rejected"
                              ? "destructive"
                              : "secondary"
                        }
                        className="w-fit font-mono text-xs uppercase"
                      >
                        {app.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </TabsContent>

          <TabsContent value="profile">
            {profileQuery.isLoading ? (
              <GridSkeleton count={2} />
            ) : profile ? (
              <ProfileTab profile={profile} userId={user.id} email={user.email} isGuest={isGuest} />
            ) : (
              <EmptyState
                title="Profile record not found"
                hint="Sign out and sign back in, or contact a club admin if this persists."
              />
            )}
          </TabsContent>

          <TabsContent value="notifications">
            {notificationsQuery.isLoading ? (
              <GridSkeleton count={2} />
            ) : (notificationsQuery.data?.length ?? 0) === 0 ? (
              <EmptyState
                title="You're all caught up"
                hint="Application updates, role changes, and club alerts appear here in real time."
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
                        {new Date(notif.created_at).toLocaleString()}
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
                              toast.error("Could not mark as read.");
                            }
                          }}
                        >
                          <CheckCheck className="h-4 w-4" />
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
                            toast.error("Could not delete notification.");
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>

          {isStaff && (
            <TabsContent value="admin">
              <AdminTab actorId={user.id} isAdmin={isAdmin} />
            </TabsContent>
          )}
        </Tabs>
      </div>
    </>
  );
}
