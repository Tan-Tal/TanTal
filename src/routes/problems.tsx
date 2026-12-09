import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2, Hand, Lock, Search, Send, Unlock } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/site/SiteHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { isMemberRole, useAuthUser, useMyRoles } from "@/hooks/use-auth";
import { type Problem } from "@/lib/club-data";
import { formatKolkataDateTime } from "@/lib/datetime";
import { problemSubmissionSchema } from "@/lib/forms";
import { useDomains, useLiveProblems } from "@/lib/live-club-data";
import { useProblemActivity, useProblemActions } from "@/lib/operations";

export const Route = createFileRoute("/problems")({
  head: () => ({
    meta: [
      { title: "Problem Board | Tantal Club" },
      {
        name: "description",
        content: "Open engineering challenges Tantal members can claim and solve for points.",
      },
      { property: "og:title", content: "Problem Board | Tantal Club" },
      {
        property: "og:description",
        content: "Open engineering challenges Tantal members can claim and solve for points.",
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

const statuses = [
  "All",
  "Open",
  "Claimed",
  "In Progress",
  "Submitted",
  "Under Review",
  "Solved",
] as const;
const difficulties = ["All", "Easy", "Medium", "Hard"] as const;

function Problems() {
  const { user } = useAuthUser();
  const roles = useMyRoles(user?.id);
  const isMember = isMemberRole(roles.data);

  const problems = useLiveProblems();
  const { data: domains = [] } = useDomains();
  const { data: activity } = useProblemActivity(user?.id);
  const { claimProblem, releaseClaim, submitSolution } = useProblemActions(user?.id);

  const [status, setStatus] = useState<string>("All");
  const [difficulty, setDifficulty] = useState<string>("All");
  const [domainFilter, setDomainFilter] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [activeSubmitId, setActiveSubmitId] = useState<string | null>(null);
  const [solContent, setSolContent] = useState("");
  const [solRepo, setSolRepo] = useState("");
  const [solDeliverable, setSolDeliverable] = useState("");

  const usingFallback = problems.some((p) => p.isFallback);
  const list = problems.filter((p) => {
    const matchStatus = status === "All" || p.status === status;
    const matchDiff = difficulty === "All" || p.difficulty === difficulty;
    const matchDomain = domainFilter === "All" || p.domainId === domainFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.brief.toLowerCase().includes(q) ||
      p.tags.some((t) => t.toLowerCase().includes(q));
    return matchStatus && matchDiff && matchDomain && matchSearch;
  });

  return (
    <>
      <PageHeader
        eyebrow="problem board"
        title="Open challenges. Verified points."
        intro="Claim an eligible engineering challenge atomically, ship your solution, and earn reviewer-verified ledger points."
      />
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-12">
        {usingFallback && (
          <div className="rounded-md border border-border bg-card/70 px-4 py-3 font-mono text-xs text-muted-foreground">
            Showcase templates displayed until staff publish live problems in the Admin Console.
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search challenges or tags…"
              className="pl-9"
              aria-label="Search challenges"
            />
          </div>
          {domains.length > 0 && (
            <select
              aria-label="Filter by domain"
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="All">All Domains</option>
              {domains.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
            {statuses.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                aria-pressed={status === s}
                className={`rounded-sm border px-3 py-1 font-mono text-xs ${
                  status === s
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border hover:border-primary"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by difficulty">
            {difficulties.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={`rounded-sm border px-2.5 py-0.5 font-mono text-[11px] ${
                  difficulty === d
                    ? "border-accent bg-accent/15 text-accent"
                    : "border-border/70 text-muted-foreground hover:border-accent"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <ul className="grid gap-4 md:grid-cols-2">
          {list.map((p) => {
            const claims = (activity?.claims ?? []).filter((c) => c.problem_id === p.dbId);
            const myClaim = claims.find((c) => c.user_id === user?.id);
            const mySub = (activity?.mySubmissions ?? []).find((s) => s.problem_id === p.dbId);
            const exclusiveLockedByOther = p.isExclusive && claims.length > 0 && !myClaim;

            return (
              <li
                key={p.dbId ?? p.id}
                className="flex flex-col rounded-md border border-border bg-card p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">{p.id}</span>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {p.participationMode}
                    </Badge>
                    {p.isExclusive && (
                      <Badge variant="outline" className="text-[10px]">
                        exclusive
                      </Badge>
                    )}
                  </div>
                  <span className={diffColor[p.difficulty]}>{p.difficulty}</span>
                </div>

                <h2 className="mt-2 text-lg font-bold">{p.title}</h2>
                <p className="mt-2 flex-1 text-sm text-muted-foreground">{p.brief}</p>

                {p.deliverables && (
                  <p className="mt-2 font-mono text-xs text-muted-foreground">
                    Deliverables: {p.deliverables}
                  </p>
                )}
                {p.deadline && (
                  <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                    Deadline: {formatKolkataDateTime(p.deadline)}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2 font-mono text-xs">
                  {p.tags.map((t) => (
                    <span key={t} className="rounded-sm bg-secondary px-2 py-0.5">
                      {t}
                    </span>
                  ))}
                  <span className="ml-auto font-bold text-primary">+{p.points} pts</span>
                  <span className="rounded-sm border border-border px-2 py-0.5">{p.status}</span>
                </div>

                {mySub && (
                  <div className="mt-3 rounded-sm border border-primary/30 bg-background/60 p-3 text-xs">
                    <p className="font-mono uppercase text-primary">
                      Your submission: {mySub.status.replace("_", " ")}
                    </p>
                    {mySub.feedback && (
                      <p className="mt-1 text-muted-foreground">Feedback: {mySub.feedback}</p>
                    )}
                  </div>
                )}

                {p.dbId && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/60 pt-4">
                    {!user ? (
                      <Button asChild size="sm" variant="outline">
                        <Link to="/auth">Sign in to claim</Link>
                      </Button>
                    ) : !isMember ? (
                      <span className="font-mono text-xs text-muted-foreground">
                        Member role required to claim challenges.
                      </span>
                    ) : myClaim ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() =>
                            setActiveSubmitId(activeSubmitId === p.dbId ? null : p.dbId)
                          }
                        >
                          <Send className="h-3.5 w-3.5" />
                          Submit Solution
                        </Button>
                        {myClaim.status === "active" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={releaseClaim.isPending}
                            onClick={() => releaseClaim.mutate(p.dbId!)}
                          >
                            <Unlock className="h-3.5 w-3.5" />
                            Release
                          </Button>
                        )}
                      </>
                    ) : exclusiveLockedByOther ? (
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
                        <Lock className="h-3.5 w-3.5 text-chart-3" />
                        Claimed exclusively by another member
                      </span>
                    ) : p.status === "Solved" || p.status === "Archived" ? (
                      <span className="inline-flex items-center gap-1 font-mono text-xs text-primary">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Solved
                      </span>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        disabled={claimProblem.isPending}
                        onClick={async () => {
                          try {
                            await claimProblem.mutateAsync({ problemId: p.dbId! });
                            toast.success("Challenge claimed exclusively to your account!");
                          } catch (err) {
                            toast.error(
                              err instanceof Error ? err.message : "Could not claim challenge.",
                            );
                          }
                        }}
                      >
                        <Hand className="h-3.5 w-3.5" />
                        Claim Problem
                      </Button>
                    )}
                  </div>
                )}

                {activeSubmitId === p.dbId && p.dbId && (
                  <div className="mt-4 space-y-3 rounded-sm border border-primary/40 bg-background/70 p-4">
                    <Textarea
                      rows={3}
                      placeholder="Explain your architecture, benchmarks, and approach…"
                      value={solContent}
                      onChange={(e) => setSolContent(e.target.value)}
                    />
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input
                        placeholder="Repository URL (https://github.com/...)"
                        value={solRepo}
                        onChange={(e) => setSolRepo(e.target.value)}
                      />
                      <Input
                        placeholder="Demo / Report URL (optional)"
                        value={solDeliverable}
                        onChange={(e) => setSolDeliverable(e.target.value)}
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={submitSolution.isPending}
                      onClick={async () => {
                        const parsed = problemSubmissionSchema.safeParse({
                          content: solContent,
                          repo_url: solRepo,
                          deliverable_url: solDeliverable,
                        });
                        if (!parsed.success) {
                          toast.error(parsed.error.issues[0]?.message ?? "Check solution fields.");
                          return;
                        }
                        try {
                          await submitSolution.mutateAsync({
                            problemId: p.dbId!,
                            claimId: myClaim?.id ?? null,
                            content: parsed.data.content,
                            repoUrl: parsed.data.repo_url,
                            deliverableUrl: parsed.data.deliverable_url,
                          });
                          toast.success("Solution submitted for lead review!");
                          setActiveSubmitId(null);
                          setSolContent("");
                          setSolRepo("");
                          setSolDeliverable("");
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : "Submission failed.");
                        }
                      }}
                    >
                      Submit for Review
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
