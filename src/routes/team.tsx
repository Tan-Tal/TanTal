import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/SiteHeader";
import { useLiveMembers } from "@/lib/live-club-data";

export const Route = createFileRoute("/team")({
  head: () => ({
    meta: [
      { title: "Team & Leaderboard | Tantal Club" },
      {
        name: "description",
        content: "Tantal Club members ranked by points from projects, problems and wins.",
      },
      { property: "og:title", content: "Team & Leaderboard | Tantal Club" },
      {
        property: "og:description",
        content: "Tantal Club members ranked by points from projects, problems and wins.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Team,
});

function Team() {
  const members = useLiveMembers();
  const ranked = [...members].sort((a, b) => b.points - a.points);
  return (
    <>
      <PageHeader
        eyebrow="leaderboard"
        title="The ranking"
        intro="Points come from solved problems, shipped projects and competition results. The top of this table becomes the competition squad."
      />
      <div className="mx-auto max-w-4xl px-4 py-12">
        <ol className="divide-y divide-border rounded-md border border-border">
          {ranked.map((m, i) => (
            <li
              key={m.name}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 p-5"
            >
              <span
                className={`w-8 font-mono text-lg font-bold ${i < 3 ? "text-primary" : "text-muted-foreground"}`}
              >
                #{i + 1}
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold">{m.name}</p>
                <p className="truncate font-mono text-xs text-muted-foreground">
                  {m.role}
                  {m.skills.length > 0 ? ` · ${m.skills.join(", ")}` : ""}
                </p>
              </div>
              <span className="font-mono text-sm text-primary">{m.points} pts</span>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
