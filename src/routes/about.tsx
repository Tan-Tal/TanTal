import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/SiteHeader";
import { Badge } from "@/components/ui/badge";
import { useDomains, usePlatformSettings } from "@/lib/live-club-data";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About | Tantal Club" },
      {
        name: "description",
        content: "Mission, values, domains, and leadership structure of Tantal Club.",
      },
      { property: "og:title", content: "About | Tantal Club" },
      {
        property: "og:description",
        content: "Mission, values, domains, and leadership structure of Tantal Club.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: About,
});

const values = [
  ["Ship over talk", "A working demo beats a perfect slide deck."],
  ["Learn in public", "We share roadmaps, post-mortems, and engineering notes."],
  ["Evidence over hype", "Skills and points are backed by reviewed work and shipped projects."],
  ["Mentored growth", "Senior builders help members bridge from learning to real impact."],
];

const structure = [
  ["Super Admin / President", "Sets strategic direction, governance, and club leadership."],
  ["Core Team", "Manages recruitment reviews, events, operations, and mentorship programs."],
  ["Domain Leads", "Lead technical tracks, learning pathways, and challenge reviews."],
  ["Team Leads & Mentors", "Coordinate project squads, task boards, and career guidance."],
];

function About() {
  const { data: settings } = usePlatformSettings();
  const { data: domains = [] } = useDomains();
  const about = settings?.about;

  return (
    <>
      <PageHeader
        eyebrow={about?.eyebrow ?? "about"}
        title={about?.title ?? "We train builders who win."}
        intro={
          about?.intro ??
          "Tantal Club operates as a student-led innovation ecosystem combining project workspaces, challenges, mentorship, and career readiness."
        }
      />

      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 md:grid-cols-2">
        <div>
          <h2 className="font-mono text-sm uppercase text-primary">mission</h2>
          <p className="mt-2 text-lg leading-relaxed">
            {about?.mission ??
              "Help ambitious students develop technical, professional, entrepreneurial, and leadership abilities through practical building, mentoring, and competition."}
          </p>
          <h2 className="mt-8 font-mono text-sm uppercase text-primary">vision</h2>
          <p className="mt-2 text-lg leading-relaxed">
            {about?.vision ??
              "An elite student-led innovation ecosystem whose members ship production work and excel in internships, research, hackathons, and startups."}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {values.map(([t, d]) => (
            <div key={t} className="rounded-md border border-border bg-card p-5">
              <h3 className="font-bold">{t}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
      </div>

      {domains.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-16">
          <h2 className="text-2xl font-bold">Domains &amp; Technical Tracks</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {domains.map((d) => (
              <div key={d.id} className="rounded-md border border-border bg-card p-5">
                <Badge variant="outline" className="font-mono text-[10px]">
                  /{d.slug}
                </Badge>
                <h3 className="mt-2 font-bold">{d.name}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{d.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-4 pb-20">
        <h2 className="text-2xl font-bold">Leadership &amp; Growth Structure</h2>
        <ol className="mt-6 grid gap-3 md:grid-cols-4">
          {structure.map(([t, d], i) => (
            <li key={t} className="rounded-md border border-border bg-card/60 p-5">
              <span className="font-mono text-xs text-primary">0{i + 1}</span>
              <h3 className="mt-1 font-bold">{t}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{d}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
