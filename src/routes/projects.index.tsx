import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ExternalLink, Github, Plus, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/site/SiteHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { isMemberRole, isStaffRole, useAuthUser, useMyRoles } from "@/hooks/use-auth";
import { projectSchema } from "@/lib/forms";
import { useDomains, useLiveProjects } from "@/lib/live-club-data";
import { useProposeProject } from "@/lib/operations";

export const Route = createFileRoute("/projects/")({
  head: () => ({
    meta: [
      { title: "Projects | Tantal Club" },
      {
        name: "description",
        content: "Projects built by Tantal Club members across web, AI, hardware and security.",
      },
      { property: "og:title", content: "Projects | Tantal Club" },
      {
        property: "og:description",
        content: "Projects built by Tantal Club members across web, AI, hardware and security.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Projects,
});

const categories = [
  "All",
  "Web",
  "AI/ML",
  "Hardware",
  "Security",
  "Mobile",
  "Design",
  "Research",
  "Other",
] as const;
const statuses = [
  "All",
  "Proposed",
  "Planning",
  "Active",
  "Seeking contributors",
  "Completed",
  "Shipped",
] as const;

function Projects() {
  const { user } = useAuthUser();
  const roles = useMyRoles(user?.id);
  const isMember = isMemberRole(roles.data);
  const isStaff = isStaffRole(roles.data);

  const projects = useLiveProjects();
  const { data: domains = [] } = useDomains();
  const proposeProject = useProposeProject(user?.id);

  const [cat, setCat] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [showPropose, setShowPropose] = useState(false);

  const [draft, setDraft] = useState({
    title: "",
    slug: "",
    summary: "",
    description: "",
    objectives: "",
    category: "Web" as const,
    domain_id: "",
    status: "Proposed" as const,
    stackText: "",
    github_url: "",
    demo_url: "",
    is_recruiting: true,
  });

  const list = projects.filter((p) => {
    const matchCat = cat === "All" || p.category === cat;
    const matchStatus = statusFilter === "All" || p.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.summary.toLowerCase().includes(q) ||
      p.stack.some((s) => s.toLowerCase().includes(q));
    return matchCat && matchStatus && matchSearch;
  });

  async function onCreateProject(e: React.FormEvent) {
    e.preventDefault();
    const slug =
      draft.slug.trim() ||
      draft.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    const stack = draft.stackText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const parsed = projectSchema.safeParse({
      ...draft,
      slug,
      stack,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check your project fields.");
      return;
    }

    try {
      await proposeProject.mutateAsync({
        ...parsed.data,
        publishImmediately: isStaff,
      });
      toast.success(
        isStaff
          ? "Project created and published!"
          : "Project proposal submitted! Staff can review and publish it.",
      );
      setShowPropose(false);
      setDraft({
        title: "",
        slug: "",
        summary: "",
        description: "",
        objectives: "",
        category: "Web",
        domain_id: "",
        status: "Proposed",
        stackText: "",
        github_url: "",
        demo_url: "",
        is_recruiting: true,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save project.");
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="projects"
        title="Things we build"
        intro="Software, AI systems, security tooling, and hardware built inside Tantal teams. Open a project to inspect milestones, tasks, and contributor roles."
      />
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects or tech stack…"
              className="pl-9"
              aria-label="Search projects"
            />
          </div>
          {isMember && (
            <Button
              type="button"
              size="sm"
              className="glow"
              onClick={() => setShowPropose(!showPropose)}
            >
              <Plus className="h-4 w-4" />
              {isStaff ? "New Project" : "Propose Project"}
            </Button>
          )}
        </div>

        {showPropose && (
          <form
            onSubmit={onCreateProject}
            className="space-y-4 rounded-md border border-primary/40 bg-card p-6"
          >
            <p className="font-mono text-xs uppercase text-primary">
              // {isStaff ? "create project" : "propose project for review"}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="proj-title">Title</Label>
                <Input
                  id="proj-title"
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="proj-slug">URL Slug (auto if blank)</Label>
                <Input
                  id="proj-slug"
                  placeholder="campus-mesh-v2"
                  value={draft.slug}
                  onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="proj-cat">Category</Label>
                <select
                  id="proj-cat"
                  value={draft.category}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value as never })}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {categories
                    .filter((c) => c !== "All")
                    .map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="proj-domain">Domain</Label>
                <select
                  id="proj-domain"
                  value={draft.domain_id}
                  onChange={(e) => setDraft({ ...draft, domain_id: e.target.value })}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">General</option>
                  {domains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proj-summary">One-line Summary</Label>
              <Input
                id="proj-summary"
                value={draft.summary}
                onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="proj-desc">Description</Label>
                <Textarea
                  id="proj-desc"
                  rows={3}
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="proj-obj">Objectives &amp; Deliverables</Label>
                <Textarea
                  id="proj-obj"
                  rows={3}
                  value={draft.objectives}
                  onChange={(e) => setDraft({ ...draft, objectives: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="proj-stack">Tech Stack (comma separated)</Label>
                <Input
                  id="proj-stack"
                  placeholder="React, Go, Postgres"
                  value={draft.stackText}
                  onChange={(e) => setDraft({ ...draft, stackText: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="proj-gh">GitHub URL</Label>
                <Input
                  id="proj-gh"
                  placeholder="https://github.com/..."
                  value={draft.github_url}
                  onChange={(e) => setDraft({ ...draft, github_url: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="proj-demo">Demo URL</Label>
                <Input
                  id="proj-demo"
                  placeholder="https://..."
                  value={draft.demo_url}
                  onChange={(e) => setDraft({ ...draft, demo_url: e.target.value })}
                />
              </div>
            </div>
            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={draft.is_recruiting}
                  onChange={(e) => setDraft({ ...draft, is_recruiting: e.target.checked })}
                  className="accent-primary"
                />
                Seeking project contributors
              </label>
              <Button type="submit" disabled={proposeProject.isPending}>
                {proposeProject.isPending ? "Saving…" : "Submit Project"}
              </Button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`rounded-sm border px-3 py-1 font-mono text-xs transition-colors ${
                  cat === c
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border hover:border-primary"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
            {statuses.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`rounded-sm border px-2.5 py-0.5 font-mono text-[11px] transition-colors ${
                  statusFilter === s
                    ? "border-accent bg-accent/15 text-accent"
                    : "border-border/70 text-muted-foreground hover:border-accent"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => (
            <div
              key={p.slug}
              className="group flex flex-col rounded-md border border-border bg-card p-6 transition-colors hover:border-primary"
            >
              <div className="flex items-center justify-between gap-2 font-mono text-xs">
                <span className="text-accent">{p.category}</span>
                <Badge variant="outline" className="font-mono text-[10px]">
                  {p.status}
                </Badge>
              </div>
              <Link to="/projects/$slug" params={{ slug: p.slug }} className="mt-3 block">
                <h2 className="text-xl font-bold group-hover:text-primary">{p.title}</h2>
              </Link>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">{p.summary}</p>

              {(p.isRecruiting || p.status === "Seeking contributors") && (
                <p className="mt-3 flex items-center gap-1 font-mono text-[11px] text-primary">
                  <Users className="h-3 w-3" /> Recruiting contributors
                </p>
              )}

              <p className="mt-3 font-mono text-xs text-muted-foreground">{p.stack.join(" · ")}</p>

              <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 font-mono text-xs">
                <Link
                  to="/projects/$slug"
                  params={{ slug: p.slug }}
                  className="text-primary hover:underline"
                >
                  Open workspace →
                </Link>
                <div className="flex items-center gap-3 text-muted-foreground">
                  {p.github && (
                    <a
                      href={p.github}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${p.title} GitHub`}
                      className="hover:text-foreground"
                    >
                      <Github className="h-4 w-4" />
                    </a>
                  )}
                  {p.demoUrl && (
                    <a
                      href={p.demoUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${p.title} Demo`}
                      className="hover:text-foreground"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
