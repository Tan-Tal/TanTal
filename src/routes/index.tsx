import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Calendar, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { stats } from "@/lib/club-data";
import { useLiveEvents, useLiveProjects } from "@/lib/live-club-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Build. Compete. Dominate. | Tantal Club" },
      {
        name: "description",
        content:
          "Tantal Club is a student tech club that builds real projects, tackles open problems and trains an elite hackathon team.",
      },
      { property: "og:title", content: "Build. Compete. Dominate. | Tantal Club" },
      {
        property: "og:description",
        content:
          "Tantal Club is a student tech club that builds real projects, tackles open problems and trains an elite hackathon team.",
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
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 1200);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <>{n}</>;
}

function Home() {
  const liveProjects = useLiveProjects();
  const liveEvents = useLiveEvents();
  const featured = liveProjects.slice(0, 3);
  const upcoming = liveEvents.filter((e) => e.upcoming);
  return (
    <>
      <section className="grid-bg relative overflow-hidden border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:py-32">
          <p className="font-mono text-xs text-muted-foreground">
            $ ./tantal --recruit --season 2027
          </p>
          <h1 className="mt-6 max-w-4xl text-5xl font-bold leading-[1.05] tracking-tight sm:text-7xl">
            Build. Compete. <span className="text-primary text-glow">Dominate.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">
            Tantal is where students who ship meet. We form teams, solve real problems and train
            together to win the hackathons that matter.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild size="lg" className="glow">
              <Link to="/apply">
                Join Tantal <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/problems">Browse open problems</Link>
            </Button>
          </div>
          <dl className="mt-20 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="bg-background p-6">
                <dt className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  {s.label}
                </dt>
                <dd className="mt-2 font-mono text-4xl font-bold text-primary">
                  <Counter to={s.value} />+
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-3xl font-bold tracking-tight">Featured projects</h2>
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
              <p className="font-mono text-xs text-accent">{p.category}</p>
              <h3 className="mt-2 text-xl font-bold group-hover:text-primary">{p.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{p.summary}</p>
              <p className="mt-4 font-mono text-xs text-muted-foreground">{p.stack.join(" · ")}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-card/40">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <h2 className="text-3xl font-bold tracking-tight">Upcoming events</h2>
          <ul className="mt-8 divide-y divide-border rounded-md border border-border">
            {upcoming.map((e) => (
              <li
                key={e.title}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 p-5"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold">{e.title}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    <Calendar className="mr-1 inline h-3 w-3" />
                    {new Date(e.date).toDateString()} · {e.location}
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

      <section className="mx-auto max-w-6xl px-4 py-24 text-center">
        <Trophy className="mx-auto h-10 w-10 text-primary" />
        <h2 className="mt-4 text-4xl font-bold tracking-tight">Ready to make the elite team?</h2>
        <p className="mx-auto mt-4 max-w-lg text-muted-foreground">
          Applications include a short technical challenge. Show us how you think.
        </p>
        <Button asChild size="lg" className="mt-8 glow">
          <Link to="/apply">Start your application</Link>
        </Button>
      </section>
    </>
  );
}
