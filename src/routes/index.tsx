import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Calendar,
  Compass,
  GraduationCap,
  Megaphone,
  Timer,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatKolkataDateTime } from "@/lib/datetime";
import {
  useDomains,
  useLiveEvents,
  useLiveProjects,
  usePlatformSettings,
  usePublicAnnouncements,
  usePublicStats,
} from "@/lib/live-club-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Build. Compete. Dominate. | Tantal Club" },
      {
        name: "description",
        content:
          "Tantal Club is a student-led tech and career ecosystem that builds real projects, solves open problems, and trains hackathon teams.",
      },
      { property: "og:title", content: "Build. Compete. Dominate. | Tantal Club" },
      {
        property: "og:description",
        content:
          "Tantal Club is a student-led tech and career ecosystem that builds real projects, solves open problems, and trains hackathon teams.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Counter({ to }: { to: number }) {
  const [n, setN] = useState(to);
  useEffect(() => {
    setN(to);
    if (to === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 900);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <>{n}</>;
}

function formatCountdown(targetIso: string, nowMs: number) {
  const diff = new Date(targetIso).getTime() - nowMs;
  if (Number.isNaN(diff) || diff <= 0) return "Starting soon";
  const totalMinutes = Math.floor(diff / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  return `${days}d ${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m`;
}

function Home() {
  const { data: settings } = usePlatformSettings();
  const { data: liveStats } = usePublicStats();
  const liveProjects = useLiveProjects();
  const liveEvents = useLiveEvents();
  const { data: announcements = [] } = usePublicAnnouncements();
  const { data: domains = [] } = useDomains();

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const hero = settings?.hero;
  const featured = liveProjects.slice(0, 3);
  const upcoming = liveEvents.filter((e) => e.upcoming).slice(0, 4);
  const nextEvent = upcoming[0];

  const statCards = [
    { label: "Active members", value: liveStats?.active_members ?? 0 },
    { label: "Published projects", value: liveStats?.published_projects ?? 0 },
    { label: "Challenges solved", value: liveStats?.solved_problems ?? 0 },
    { label: "Hackathon wins", value: liveStats?.hackathon_wins ?? 0 },
  ];

  return (
    <>
      {nextEvent && (
        <div className="border-b border-primary/30 bg-primary/10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 font-mono font-bold uppercase text-primary">
                <Timer className="h-3.5 w-3.5" />
                Next Event: {formatCountdown(nextEvent.date, nowMs)}
              </span>
              <span className="font-semibold text-foreground">{nextEvent.title}</span>
              <span className="font-mono text-muted-foreground">
                · {formatKolkataDateTime(nextEvent.date)}
              </span>
            </div>
            <Link
              to="/events"
              className="font-mono text-xs font-semibold text-primary hover:underline"
            >
              RSVP &amp; Details →
            </Link>
          </div>
        </div>
      )}

      <section className="grid-bg relative overflow-hidden border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:py-28">
          <p className="font-mono text-xs text-muted-foreground">
            {hero?.eyebrow ?? "$ ./tantal --recruit --season 2027"}
          </p>
          <h1 className="mt-6 max-w-4xl text-5xl font-bold leading-[1.05] tracking-tight sm:text-7xl">
            {hero?.headline ?? "Build. Compete."}{" "}
            <span className="text-primary text-glow">{hero?.headline_accent ?? "Dominate."}</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
            {hero?.subheadline ??
              "Tantal is where ambitious students ship production work, develop career-ready skills, earn mentorship, and compete together."}
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild size="lg" className="glow">
              <Link to="/apply">
                {hero?.cta_primary ?? "Join Tantal"} <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/problems">{hero?.cta_secondary ?? "Browse open problems"}</Link>
            </Button>
            <Button asChild size="lg" variant="ghost">
              <Link to="/career">Explore Learning Paths</Link>
            </Button>
          </div>

          <dl className="mt-16 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-4">
            {statCards.map((s) => (
              <div key={s.label} className="bg-background p-6">
                <dt className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  {s.label}
                </dt>
                <dd className="mt-2 font-mono text-4xl font-bold text-primary">
                  <Counter to={s.value} />
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 font-mono text-[11px] text-muted-foreground">
            Live club metrics calculated directly from verified database records.
          </p>
        </div>
      </section>

      {announcements.length > 0 && (
        <section className="border-b border-border bg-primary/5">
          <div className="mx-auto max-w-6xl px-4 py-6">
            <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary">
              <Megaphone className="h-3.5 w-3.5" />
              <span>Club Announcements</span>
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {announcements.map((a) => (
                <div key={a.id} className="rounded-md border border-border bg-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-semibold">{a.title}</h2>
                    {a.is_pinned && (
                      <Badge variant="outline" className="font-mono text-[10px] text-primary">
                        pinned
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{a.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-4 py-20">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Featured projects</h2>
            {featured.some((p) => p.isFallback) && (
              <p className="mt-1 font-mono text-xs text-muted-foreground">
                Showing starter club showcase entries until live projects are published.
              </p>
            )}
          </div>
          <Link to="/projects" className="font-mono text-xs text-primary hover:underline">
            all projects →
          </Link>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {featured.map((p) => (
            <Link
              key={p.slug}
              to="/projects/$slug"
              params={{ slug: p.slug }}
              className="group rounded-md border border-border bg-card p-6 transition-colors hover:border-primary"
            >
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="text-accent">{p.category}</span>
                <span className="text-muted-foreground">{p.status}</span>
              </div>
              <h3 className="mt-2 text-xl font-bold group-hover:text-primary">{p.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{p.summary}</p>
              <p className="mt-4 font-mono text-xs text-muted-foreground">{p.stack.join(" · ")}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-card/40">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-3xl font-bold tracking-tight">Upcoming events</h2>
            <Link to="/events" className="font-mono text-xs text-primary hover:underline">
              all events &amp; RSVP →
            </Link>
          </div>
          <ul className="mt-8 divide-y divide-border rounded-md border border-border bg-background/60">
            {upcoming.map((e) => (
              <li
                key={e.id ?? e.title}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 p-5"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold">{e.title}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    <Calendar className="mr-1 inline h-3 w-3" />
                    {formatKolkataDateTime(e.date)} · {e.location}
                  </p>
                </div>
                <span className="shrink-0 rounded-sm border border-primary/40 px-2 py-1 font-mono text-xs text-primary">
                  {e.kind}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-md border border-border bg-card p-6">
            <GraduationCap className="h-7 w-7 text-primary" />
            <h2 className="mt-3 text-2xl font-bold">Career Development Ecosystem</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Follow domain-curated learning pathways, validate skills through mentor feedback and
              shipped code, explore internships &amp; research calls, and publish your builder
              portfolio.
            </p>
            <Button asChild variant="outline" size="sm" className="mt-5">
              <Link to="/career">Open Career Hub →</Link>
            </Button>
          </div>
          <div className="rounded-md border border-border bg-card p-6">
            <Compass className="h-7 w-7 text-accent" />
            <h2 className="mt-3 text-2xl font-bold">Active Club Domains</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {domains.length > 0 ? (
                domains.map((d) => (
                  <Badge key={d.id} variant="secondary" className="font-mono text-xs">
                    {d.name}
                  </Badge>
                ))
              ) : (
                <>
                  <Badge variant="secondary">Web Development</Badge>
                  <Badge variant="secondary">AI &amp; ML</Badge>
                  <Badge variant="secondary">Cybersecurity</Badge>
                  <Badge variant="secondary">Hardware &amp; IoT</Badge>
                  <Badge variant="secondary">Competitive Programming</Badge>
                  <Badge variant="secondary">Research</Badge>
                </>
              )}
            </div>
            <Button asChild variant="outline" size="sm" className="mt-5">
              <Link to="/about">See club structure →</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-card/30 px-4 py-24 text-center">
        <Trophy className="mx-auto h-10 w-10 text-primary" />
        <h2 className="mt-4 text-4xl font-bold tracking-tight">Ready to build with Tantal?</h2>
        <p className="mx-auto mt-4 max-w-lg text-muted-foreground">
          Applications include a four-step profile and a short systems thinking challenge. Show us
          how you approach real engineering problems.
        </p>
        <Button asChild size="lg" className="mt-8 glow">
          <Link to="/apply">Start your application</Link>
        </Button>
      </section>
    </>
  );
}
