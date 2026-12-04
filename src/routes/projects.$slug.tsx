import { createFileRoute, Link } from "@tanstack/react-router";
import { Github } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GridSkeleton } from "@/components/site/States";
import { projects } from "@/lib/club-data";
import { useLiveProject } from "@/lib/live-club-data";

export const Route = createFileRoute("/projects/$slug")({
  loader: ({ params }) => {
    const project = projects.find((p) => p.slug === params.slug) ?? null;
    return { slug: params.slug, initial: project };
  },
  head: ({ loaderData }) => ({
    meta: loaderData?.initial
      ? [
          { title: `${loaderData.initial.title} | Tantal Club` },
          { name: "description", content: loaderData.initial.summary },
          { property: "og:title", content: `${loaderData.initial.title} | Tantal Club` },
          { property: "og:description", content: loaderData.initial.summary },
          { property: "og:type", content: "article" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "Project | Tantal Club" }],
  }),
  component: ProjectDetail,
  notFoundComponent: () => (
    <div className="mx-auto max-w-6xl px-4 py-24">
      <h1 className="text-3xl font-bold">Project not found</h1>
      <Link to="/projects" className="mt-4 inline-block text-primary">
        Back to projects
      </Link>
    </div>
  ),
  errorComponent: () => (
    <div className="mx-auto max-w-6xl px-4 py-24">This project didn't load.</div>
  ),
});

function ProjectDetail() {
  const { slug, initial } = Route.useLoaderData();
  const { project: p, loading } = useLiveProject(slug, initial);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <GridSkeleton count={1} />
      </div>
    );
  }

  if (!p) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-24">
        <h1 className="text-3xl font-bold">Project not found</h1>
        <Link to="/projects" className="mt-4 inline-block text-primary">
          Back to projects
        </Link>
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-3xl px-4 py-16">
      <Link to="/projects" className="font-mono text-xs text-muted-foreground hover:text-primary">
        ← projects
      </Link>
      <p className="mt-6 font-mono text-xs text-accent">
        {p.category} · {p.status}
      </p>
      <h1 className="mt-2 text-5xl font-bold tracking-tight">{p.title}</h1>
      <p className="mt-6 text-lg text-muted-foreground">{p.description}</p>
      <div className="mt-8 flex flex-wrap gap-2">
        {p.stack.map((s) => (
          <span key={s} className="rounded-sm border border-border px-2 py-1 font-mono text-xs">
            {s}
          </span>
        ))}
      </div>
      {p.contributors.length > 0 && (
        <>
          <h2 className="mt-10 font-mono text-sm text-primary">contributors</h2>
          <ul className="mt-2 space-y-1">
            {p.contributors.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </>
      )}
      <Button asChild variant="outline" className="mt-10">
        <a href={p.github} target="_blank" rel="noreferrer">
          <Github /> View on GitHub
        </a>
      </Button>
    </article>
  );
}
