import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/site/SiteHeader";
import { useLiveProjects } from "@/lib/live-club-data";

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

const categories = ["All", "Web", "AI/ML", "Hardware", "Security"] as const;

function Projects() {
  const [cat, setCat] = useState<(typeof categories)[number]>("All");
  const projects = useLiveProjects();
  const list = projects.filter((p) => cat === "All" || p.category === cat);
  return (
    <>
      <PageHeader
        eyebrow="projects"
        title="Things we've built"
        intro="Real software and hardware, built by members. Some are looking for contributors."
      />
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              aria-pressed={cat === c}
              className={`rounded-sm border px-3 py-1 font-mono text-xs transition-colors ${cat === c ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary"}`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => (
            <Link
              key={p.slug}
              to="/projects/$slug"
              params={{ slug: p.slug }}
              className="group flex flex-col rounded-md border border-border bg-card p-6 hover:border-primary"
            >
              <div className="flex items-center justify-between gap-2 font-mono text-xs">
                <span className="text-accent">{p.category}</span>
                <span className="text-muted-foreground">{p.status}</span>
              </div>
              <h2 className="mt-3 text-xl font-bold group-hover:text-primary">{p.title}</h2>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">{p.summary}</p>
              <p className="mt-4 font-mono text-xs text-muted-foreground">{p.stack.join(" · ")}</p>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
