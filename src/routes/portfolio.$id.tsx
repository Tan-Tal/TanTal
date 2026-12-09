import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Award,
  CheckCircle2,
  Download,
  ExternalLink,
  FolderGit2,
  GraduationCap,
  Printer,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import { EmptyState, ErrorState, GridSkeleton } from "@/components/site/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { downloadTextFile, formatKolkataDate } from "@/lib/datetime";
import { dbRpc } from "@/lib/db";
import type { PublicPortfolioPayload } from "@/lib/platform-types";

export const Route = createFileRoute("/portfolio/$id")({
  head: () => ({
    meta: [{ title: "Member Portfolio | Tantal Club" }],
  }),
  component: PortfolioPage,
});

function buildPortfolioMarkdown(p: PublicPortfolioPayload): string {
  return [
    `# ${p.display_name}`,
    p.headline ? `> ${p.headline}` : "",
    p.member_code ? `**Member ID:** ${p.member_code}` : "",
    p.domain_name ? `**Primary Domain:** ${p.domain_name}` : "",
    `**Points:** ${p.points}`,
    "",
    p.bio ? `## About\n${p.bio}\n` : "",
    p.skills.length > 0 ? `## Core Skills\n${p.skills.join(", ")}\n` : "",
    p.verified_skills.length > 0
      ? `## Skill Evidence\n${p.verified_skills.map((s) => `- **${s.name}** (${s.proficiency}) — ${s.evidence_type.replace("_", " ")}`).join("\n")}\n`
      : "",
    p.projects.length > 0
      ? `## Projects\n${p.projects.map((pr) => `- **${pr.title}** [${pr.category} · ${pr.status}]: ${pr.summary}`).join("\n")}\n`
      : "",
    p.badges.length > 0
      ? `## Achievements & Badges\n${p.badges.map((b) => `- **${b.name}**: ${b.description}`).join("\n")}\n`
      : "",
    p.completed_paths.length > 0
      ? `## Completed Learning Pathways\n${p.completed_paths.map((lp) => `- ${lp.title}`).join("\n")}\n`
      : "",
    p.certifications.length > 0
      ? `## Certifications\n${p.certifications.map((c) => `- ${c}`).join("\n")}\n`
      : "",
    p.competitions.length > 0
      ? `## Competitions\n${p.competitions.map((c) => `- ${c}`).join("\n")}\n`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function PortfolioPage() {
  const { id } = Route.useParams();
  const query = useQuery({
    queryKey: ["public-portfolio", id],
    queryFn: async () =>
      await dbRpc<PublicPortfolioPayload | null>("get_public_portfolio", { _identifier: id }),
  });

  if (query.isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <GridSkeleton count={3} />
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <ErrorState title="Could not load portfolio" onRetry={() => query.refetch()} />
      </div>
    );
  }

  const portfolio = query.data;
  if (!portfolio) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          title="Portfolio unavailable or private"
          hint="Only members who opted in to a public portfolio are visible here."
        >
          <Button asChild variant="outline" size="sm">
            <Link to="/team">Back to Leaderboard</Link>
          </Button>
        </EmptyState>
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-4xl px-4 py-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to="/team" className="font-mono text-xs text-muted-foreground hover:text-primary">
          ← leaderboard
        </Link>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              downloadTextFile(
                `${portfolio.display_name.toLowerCase().replace(/\s+/g, "-")}-portfolio.md`,
                buildPortfolioMarkdown(portfolio),
                "text/markdown;charset=utf-8",
              )
            }
          >
            <Download className="h-3.5 w-3.5" />
            Export Markdown
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </Button>
        </div>
      </div>

      <header className="rounded-md border border-border bg-card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {portfolio.member_code && (
                <span className="font-mono text-xs text-primary">{portfolio.member_code}</span>
              )}
              {portfolio.domain_name && (
                <Badge variant="secondary" className="font-mono text-xs">
                  {portfolio.domain_name}
                </Badge>
              )}
              <Badge variant="outline" className="font-mono text-xs capitalize">
                {portfolio.membership_status}
              </Badge>
            </div>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              {portfolio.display_name}
            </h1>
            {portfolio.headline && (
              <p className="mt-2 text-base text-muted-foreground">{portfolio.headline}</p>
            )}
            <p className="mt-2 font-mono text-xs text-muted-foreground">
              {[portfolio.department, portfolio.year_branch].filter(Boolean).join(" · ") ||
                "Tantal Club Builder"}
            </p>
          </div>
          <div className="rounded-md border border-primary/40 bg-background px-4 py-3 text-right">
            <p className="font-mono text-[10px] uppercase text-muted-foreground">Club Score</p>
            <p className="font-mono text-2xl font-bold text-primary">{portfolio.points} pts</p>
          </div>
        </div>

        {portfolio.bio && <p className="mt-5 whitespace-pre-wrap text-sm">{portfolio.bio}</p>}

        <div className="mt-5 flex flex-wrap gap-3">
          {portfolio.github_url && (
            <a
              href={portfolio.github_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-sm border border-border px-3 py-1 font-mono text-xs hover:border-primary hover:text-primary"
            >
              GitHub <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {portfolio.linkedin_url && (
            <a
              href={portfolio.linkedin_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-sm border border-border px-3 py-1 font-mono text-xs hover:border-primary hover:text-primary"
            >
              LinkedIn <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {portfolio.portfolio_url && (
            <a
              href={portfolio.portfolio_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-sm border border-border px-3 py-1 font-mono text-xs hover:border-primary hover:text-primary"
            >
              Website <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </header>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section className="rounded-md border border-border bg-card p-6">
          <h2 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary">
            <ShieldCheck className="h-4 w-4" />
            Skill Evidence Matrix
          </h2>
          {portfolio.verified_skills.length > 0 ? (
            <ul className="mt-4 space-y-2.5">
              {portfolio.verified_skills.map((sk) => (
                <li
                  key={sk.name}
                  className="flex items-center justify-between gap-2 rounded-sm border border-border/70 bg-background/60 p-2.5 text-sm"
                >
                  <div>
                    <span className="font-semibold">{sk.name}</span>
                    <span className="ml-2 font-mono text-xs text-muted-foreground capitalize">
                      {sk.proficiency}
                    </span>
                  </div>
                  <Badge
                    variant={sk.evidence_type === "mentor_verified" ? "default" : "outline"}
                    className="font-mono text-[10px] capitalize"
                  >
                    {sk.evidence_type.replace("_", " ")}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : portfolio.skills.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {portfolio.skills.map((s) => (
                <Badge key={s} variant="secondary" className="font-mono text-xs">
                  {s} <span className="ml-1 text-muted-foreground">(listed)</span>
                </Badge>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">No documented skills yet.</p>
          )}
        </section>

        <section className="rounded-md border border-border bg-card p-6">
          <h2 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary">
            <Award className="h-4 w-4" />
            Earned Badges &amp; Milestones
          </h2>
          {portfolio.badges.length > 0 ? (
            <ul className="mt-4 space-y-2.5">
              {portfolio.badges.map((b) => (
                <li
                  key={b.code}
                  className="rounded-sm border border-primary/30 bg-background/60 p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{b.name}</span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {formatKolkataDate(b.awarded_at)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{b.description}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">No badges awarded yet.</p>
          )}
        </section>
      </div>

      <section className="mt-6 rounded-md border border-border bg-card p-6">
        <h2 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary">
          <FolderGit2 className="h-4 w-4" />
          Projects Contributed ({portfolio.projects.length})
        </h2>
        {portfolio.projects.length > 0 ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {portfolio.projects.map((pr) => (
              <Link
                key={pr.slug}
                to="/projects/$slug"
                params={{ slug: pr.slug }}
                className="rounded-sm border border-border bg-background/60 p-4 transition-colors hover:border-primary"
              >
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="text-accent">{pr.category}</span>
                  <span className="text-muted-foreground">{pr.status}</span>
                </div>
                <p className="mt-1 font-bold">{pr.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{pr.summary}</p>
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            No published club projects linked yet.
          </p>
        )}
      </section>

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <section className="rounded-md border border-border bg-card p-5">
          <h2 className="flex items-center gap-1.5 font-mono text-xs uppercase text-primary">
            <GraduationCap className="h-4 w-4" />
            Completed Pathways
          </h2>
          {portfolio.completed_paths.length > 0 ? (
            <ul className="mt-3 space-y-1.5 text-sm">
              {portfolio.completed_paths.map((lp) => (
                <li key={lp.slug} className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                  <span>{lp.title}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-muted-foreground">None completed yet.</p>
          )}
        </section>

        <section className="rounded-md border border-border bg-card p-5">
          <h2 className="flex items-center gap-1.5 font-mono text-xs uppercase text-primary">
            <ShieldCheck className="h-4 w-4" />
            Certifications
          </h2>
          {portfolio.certifications.length > 0 ? (
            <ul className="mt-3 list-disc space-y-1 pl-4 text-sm text-muted-foreground">
              {portfolio.certifications.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-muted-foreground">None listed.</p>
          )}
        </section>

        <section className="rounded-md border border-border bg-card p-5">
          <h2 className="flex items-center gap-1.5 font-mono text-xs uppercase text-primary">
            <Trophy className="h-4 w-4" />
            Competitions
          </h2>
          {portfolio.competitions.length > 0 ? (
            <ul className="mt-3 list-disc space-y-1 pl-4 text-sm text-muted-foreground">
              {portfolio.competitions.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-muted-foreground">None listed.</p>
          )}
        </section>
      </div>
    </article>
  );
}
