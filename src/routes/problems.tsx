import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/site/SiteHeader";
import { type Problem } from "@/lib/club-data";
import { useLiveProblems } from "@/lib/live-club-data";

export const Route = createFileRoute("/problems")({
  head: () => ({
    meta: [
      { title: "Problem Board | Tantal Club" },
      {
        name: "description",
        content: "Open problem statements Tantal members can claim and solve for points.",
      },
      { property: "og:title", content: "Problem Board | Tantal Club" },
      {
        property: "og:description",
        content: "Open problem statements Tantal members can claim and solve for points.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Problems,
});

const diffColor: Record<Problem["difficulty"], string> = {
  Easy: "text-primary",
  Medium: "text-chart-3",
  Hard: "text-destructive",
};
const statuses = ["All", "Open", "In Progress", "Solved"] as const;

function Problems() {
  const [status, setStatus] = useState<(typeof statuses)[number]>("All");
  const problems = useLiveProblems();
  const list = problems.filter((p) => status === "All" || p.status === status);
  return (
    <>
      <PageHeader
        eyebrow="problem board"
        title="Open problems. Real points."
        intro="Claim a problem, ship a solution and climb the leaderboard. Members can claim problems once sign-in opens."
      />
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {statuses.map((s) => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              aria-pressed={status === s}
              className={`rounded-sm border px-3 py-1 font-mono text-xs ${status === s ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary"}`}
            >
              {s}
            </button>
          ))}
        </div>
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {list.map((p) => (
            <li key={p.id} className="rounded-md border border-border bg-card p-6">
              <div className="flex items-center justify-between gap-2 font-mono text-xs">
                <span className="text-muted-foreground">{p.id}</span>
                <span className={diffColor[p.difficulty]}>{p.difficulty}</span>
              </div>
              <h2 className="mt-2 text-lg font-bold">{p.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{p.brief}</p>
              <div className="mt-4 flex flex-wrap items-center gap-2 font-mono text-xs">
                {p.tags.map((t) => (
                  <span key={t} className="rounded-sm bg-secondary px-2 py-0.5">
                    {t}
                  </span>
                ))}
                <span className="ml-auto text-primary">+{p.points} pts</span>
                <span className="rounded-sm border border-border px-2 py-0.5">{p.status}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
