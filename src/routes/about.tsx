import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/SiteHeader";

export const Route = createFileRoute("/about")({
  head: () => ({ meta: [{ title: "About | Tantal Club" }, { name: "description", content: "Mission, values and structure of Tantal Club, the student tech club built to win." }, { property: "og:title", content: "About | Tantal Club" }, { property: "og:description", content: "Mission, values and structure of Tantal Club, the student tech club built to win." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: About,
});

const values = [
  ["Ship over talk", "A working demo beats a perfect slide deck."],
  ["Learn in public", "We share roadmaps, write-ups and post-mortems."],
  ["Team first", "Hackathons are won by teams that trust each other."],
  ["Earn your seat", "Points and results decide the competition squad."],
];
const structure = [
  ["Admin", "Club president and leadership, sets direction."],
  ["Core", "Domain leads who run training, review applications and manage events."],
  ["Team leads", "Lead project and hackathon teams."],
  ["Members", "Build projects, solve problems and earn points."],
];

function About() {
  return (
    <>
      <PageHeader eyebrow="about" title="We train builders who win." intro="Tantal Club started in 2023 as six students hacking in an empty lab after hours. Today it is a recruiting ground and training camp for the strongest technical team on campus." />
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 md:grid-cols-2">
        <div>
          <h2 className="font-mono text-sm text-primary">mission</h2>
          <p className="mt-2 text-lg">Find talented students, put them in great teams and give them real problems to solve.</p>
          <h2 className="mt-8 font-mono text-sm text-primary">vision</h2>
          <p className="mt-2 text-lg">An elite squad that consistently places at national hackathons and technical events.</p>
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
      <section className="mx-auto max-w-6xl px-4 pb-20">
        <h2 className="text-2xl font-bold">Team structure</h2>
        <ol className="mt-6 grid gap-3 md:grid-cols-4">
          {structure.map(([t, d], i) => (
            <li key={t} className="rounded-md border border-border p-5">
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
