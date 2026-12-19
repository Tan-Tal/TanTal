import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Crown, ExternalLink, Medal, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/site/SiteHeader";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useDomains, useLiveMembers } from "@/lib/live-club-data";

export const Route = createFileRoute("/team")({
  head: () => ({
    meta: [
      { title: "Team & Leaderboard | Tantal Club" },
      {
        name: "description",
        content: "Tantal Club members ranked by verified points from projects, problems and wins.",
      },
      { property: "og:title", content: "Team & Leaderboard | Tantal Club" },
      {
        property: "og:description",
        content: "Tantal Club members ranked by verified points from projects, problems and wins.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Team,
});

function Team() {
  const members = useLiveMembers();
  const { data: domains = [] } = useDomains();
  const [domainFilter, setDomainFilter] = useState("All");
  const [search, setSearch] = useState("");

  const usingFallback = members.some((m) => m.isFallback);
  const ranked = [...members]
    .filter((m) => {
      const matchDomain =
        domainFilter === "All" ||
        (m.domainName && m.domainName.toLowerCase() === domainFilter.toLowerCase());
      const matchSearch =
        !search.trim() ||
        m.name.toLowerCase().includes(search.toLowerCase()) ||
        m.skills.some((s) => s.toLowerCase().includes(search.toLowerCase()));
      return matchDomain && matchSearch;
    })
    .sort((a, b) => b.points - a.points);

  const podium = ranked.slice(0, 3);

  return (
    <>
      <PageHeader
        eyebrow="leaderboard"
        title="Builder rankings"
        intro="Points come from verified problem solutions, shipped projects, mentorship, and competition results tracked in an auditable ledger."
      />
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-12">
        {usingFallback && (
          <div className="rounded-md border border-border bg-card/70 px-4 py-3 font-mono text-xs text-muted-foreground">
            Showcase mode: no public members listed in the live directory yet. Signed-in members who
            enable visibility appear here automatically.
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by member name or skill..."
            className="max-w-xs"
            aria-label="Filter leaderboard"
          />
          {domains.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setDomainFilter("All")}
                className={`rounded-sm border px-2.5 py-1 font-mono text-xs ${
                  domainFilter === "All"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border hover:border-primary"
                }`}
              >
                All Domains
              </button>
              {domains.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDomainFilter(d.name)}
                  className={`rounded-sm border px-2.5 py-1 font-mono text-xs ${
                    domainFilter === d.name
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border hover:border-primary"
                  }`}
                >
                  {d.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {podium.length > 0 && (
          <section aria-label="Top builders podium" className="grid gap-4 md:grid-cols-3">
            {podium.map((m, idx) => (
              <div
                key={`podium-${m.userId ?? m.name}-${idx}`}
                className={`relative rounded-md border bg-card p-6 ${
                  idx === 0
                    ? "border-primary/70 glow"
                    : idx === 1
                      ? "border-accent/50"
                      : "border-border"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 font-mono text-xs font-bold uppercase ${
                      idx === 0 ? "text-primary" : "text-muted-foreground"
                    }`}
                  >
                    {idx === 0 ? (
                      <Crown className="h-4 w-4 text-primary" />
                    ) : (
                      <Medal className="h-4 w-4 text-accent" />
                    )}
                    Rank #{idx + 1}
                  </span>
                  <span className="font-mono text-lg font-bold text-primary">{m.points} pts</span>
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <Avatar className="h-12 w-12 border border-border">
                    {m.avatarUrl && <AvatarImage src={m.avatarUrl} alt={m.name} />}
                    <AvatarFallback className="font-mono text-xs">
                      {m.name
                        .split(" ")
                        .map((p) => p[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-lg font-bold">{m.name}</p>
                    <p className="truncate font-mono text-xs text-muted-foreground">
                      {m.role.replace("_", " ")}
                      {m.domainName ? ` · ${m.domainName}` : ""}
                    </p>
                  </div>
                </div>

                {m.skills.length > 0 && (
                  <p className="mt-3 truncate font-mono text-xs text-muted-foreground">
                    {m.skills.slice(0, 4).join(" · ")}
                  </p>
                )}

                {m.userId && (
                  <div className="mt-4">
                    <Link
                      to="/portfolio/$id"
                      params={{ id: m.memberCode ?? m.userId }}
                      className="font-mono text-xs text-accent hover:underline"
                    >
                      View Portfolio →
                    </Link>
                  </div>
                )}
              </div>
            ))}
          </section>
        )}

        <ol className="divide-y divide-border rounded-md border border-border bg-card">
          {ranked.map((m, i) => (
            <li
              key={m.userId ?? `${m.name}-${i}`}
              className="flex flex-wrap items-center justify-between gap-4 p-5"
            >
              <div className="flex min-w-0 items-center gap-4">
                <span
                  className={`w-9 shrink-0 font-mono text-lg font-bold ${
                    i < 3 ? "text-primary" : "text-muted-foreground"
                  }`}
                >
                  #{i + 1}
                </span>
                <Avatar className="h-10 w-10 border border-border">
                  {m.avatarUrl && <AvatarImage src={m.avatarUrl} alt={m.name} />}
                  <AvatarFallback className="font-mono text-xs">
                    {m.name
                      .split(" ")
                      .map((p) => p[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold">{m.name}</p>
                    {m.memberCode && (
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {m.memberCode}
                      </span>
                    )}
                    {m.domainName && (
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {m.domainName}
                      </Badge>
                    )}
                  </div>
                  <p className="truncate font-mono text-xs text-muted-foreground">
                    {m.role.replace("_", " ")}
                    {m.skills.length > 0 ? ` · ${m.skills.join(", ")}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {m.githubUrl && (
                  <a
                    href={m.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-xs text-muted-foreground hover:text-primary"
                  >
                    GitHub <ExternalLink className="inline h-3 w-3" />
                  </a>
                )}
                {m.userId && (
                  <Link
                    to="/portfolio/$id"
                    params={{ id: m.memberCode ?? m.userId }}
                    className="font-mono text-xs text-accent hover:underline"
                  >
                    Portfolio
                  </Link>
                )}
                <span className="font-mono text-sm font-bold text-primary">{m.points} pts</span>
              </div>
            </li>
          ))}
        </ol>

        <div className="rounded-md border border-border bg-card/50 p-5 text-sm text-muted-foreground">
          <p className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
            <ShieldCheck className="h-4 w-4" />
            Transparent Scoring Criteria
          </p>
          <p className="mt-2">
            Every point is recorded in an immutable ledger linking source type (solved challenges,
            shipped project milestones, mentorship, workshops, competitions) and reviewing lead.
            Duplicate awards for the same action are prevented at the database level.
          </p>
        </div>
      </div>
    </>
  );
}
