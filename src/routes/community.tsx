import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { ArrowRight, CalendarDays, Code2, FolderGit2, Megaphone, Pin, Users } from "lucide-react";
import { DiscussionFeed } from "@/components/community/DiscussionFeed";
import { PageHeader } from "@/components/site/SiteHeader";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuthUser } from "@/hooks/use-auth";
import { useScopedAnnouncements } from "@/lib/dashboard";
import { formatKolkataDateTime } from "@/lib/datetime";
import { useLiveMembers } from "@/lib/live-club-data";

export const Route = createFileRoute("/community")({
  head: () => ({
    meta: [
      { title: "Community Hub | Tantal Club" },
      {
        name: "description",
        content:
          "Club Lounge & Discussions for Tantal Club builders — share ideas, pitch projects, upvote threads, and connect with active members.",
      },
      { property: "og:title", content: "Community Hub | Tantal Club" },
      {
        property: "og:description",
        content:
          "Interactive Tantal Club discussions, project threads, announcements, and active builder directory.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CommunityPage,
});

function getMemberInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  if (parts.length === 0) return "TC";
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "TC";
}

function CommunityPage() {
  const { user } = useAuthUser();
  const isSignedIn = Boolean(user);
  const { data: announcements = [] } = useScopedAnnouncements(isSignedIn);
  const members = useLiveMembers();

  const highlightedAnnouncements = useMemo(() => {
    return [...announcements]
      .sort((a, b) => {
        if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
        return new Date(b.published_at).getTime() - new Date(a.published_at).getTime();
      })
      .slice(0, 3);
  }, [announcements]);

  const activeMembers = useMemo(() => members.slice(0, 8), [members]);

  return (
    <>
      <PageHeader
        eyebrow="community hub"
        title="Club Lounge & Discussions"
        intro="Ask technical questions, pitch new builds, share competition notes, and collaborate across Tantal domains."
      />

      <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
        {isSignedIn && highlightedAnnouncements.length > 0 && (
          <section
            aria-label="Club announcements"
            className="rounded-md border border-primary/30 bg-card/80 p-5"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary">
                <Megaphone className="h-4 w-4" />
                Latest Club Announcements
              </h2>
              <Link
                to="/dashboard"
                className="font-mono text-xs text-muted-foreground hover:text-primary hover:underline"
              >
                Manage preferences →
              </Link>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {highlightedAnnouncements.map((a) => (
                <article
                  key={a.id}
                  className="rounded-sm border border-border/80 bg-background/60 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {a.is_pinned && (
                        <Badge
                          variant="default"
                          className="gap-1 px-1.5 py-0 font-mono text-[10px]"
                        >
                          <Pin className="h-2.5 w-2.5" />
                          Pinned
                        </Badge>
                      )}
                      <Badge variant="outline" className="font-mono text-[10px] capitalize">
                        {a.target_scope}
                      </Badge>
                    </div>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {formatKolkataDateTime(a.published_at)}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold">{a.title}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{a.body}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <DiscussionFeed
              authRedirectPath="/community"
              contextLabel="Club Lounge & Discussions"
            />
          </div>

          <aside className="space-y-6 lg:col-span-4">
            <section className="rounded-md border border-border bg-card p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary">
                  <Users className="h-4 w-4" />
                  Active Club Members
                </h2>
                <Link
                  to="/team"
                  className="font-mono text-[11px] text-muted-foreground hover:text-primary hover:underline"
                >
                  Leaderboard →
                </Link>
              </div>

              {activeMembers.length === 0 ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  No public club profiles listed yet.
                </p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {activeMembers.map((m) => (
                    <li
                      key={m.userId ?? `${m.name}-${m.role}`}
                      className="flex items-center justify-between gap-3 rounded-sm border border-border/70 bg-background/50 p-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar className="h-8 w-8">
                          {m.avatarUrl && <AvatarImage src={m.avatarUrl} alt={m.name} />}
                          <AvatarFallback className="font-mono text-[10px] font-semibold">
                            {getMemberInitials(m.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          {m.userId ? (
                            <Link
                              to="/portfolio/$id"
                              params={{ id: m.userId }}
                              className="block truncate text-sm font-medium hover:text-primary hover:underline"
                            >
                              {m.name}
                            </Link>
                          ) : (
                            <span className="block truncate text-sm font-medium">{m.name}</span>
                          )}
                          <p className="truncate font-mono text-[11px] text-muted-foreground">
                            {m.domainName ?? m.role}
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className="shrink-0 font-mono text-[10px] text-primary"
                      >
                        {m.points} pts
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}

              <Button asChild variant="outline" size="sm" className="mt-4 w-full">
                <Link to="/team">
                  View all members
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Link>
              </Button>
            </section>

            <section className="rounded-md border border-border bg-card p-5">
              <h2 className="font-mono text-xs uppercase tracking-wider text-primary">
                Quick Links
              </h2>
              <nav aria-label="Club shortcuts" className="mt-3 grid gap-2">
                <Link
                  to="/events"
                  className="flex items-center justify-between rounded-sm border border-border/70 bg-background/50 px-3 py-2 text-sm transition-colors hover:border-primary/50 hover:text-primary"
                >
                  <span className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-primary" />
                    Events &amp; Hackathons
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                </Link>
                <Link
                  to="/problems"
                  className="flex items-center justify-between rounded-sm border border-border/70 bg-background/50 px-3 py-2 text-sm transition-colors hover:border-primary/50 hover:text-primary"
                >
                  <span className="flex items-center gap-2">
                    <Code2 className="h-4 w-4 text-primary" />
                    Problem Board
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                </Link>
                <Link
                  to="/projects"
                  className="flex items-center justify-between rounded-sm border border-border/70 bg-background/50 px-3 py-2 text-sm transition-colors hover:border-primary/50 hover:text-primary"
                >
                  <span className="flex items-center gap-2">
                    <FolderGit2 className="h-4 w-4 text-primary" />
                    Active Projects
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                </Link>
              </nav>
            </section>
          </aside>
        </div>
      </div>
    </>
  );
}
