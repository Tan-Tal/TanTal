import { createFileRoute } from "@tanstack/react-router";
import { Trophy } from "lucide-react";
import { PageHeader } from "@/components/site/SiteHeader";
import { useLiveEvents } from "@/lib/live-club-data";

export const Route = createFileRoute("/events")({
  head: () => ({
    meta: [
      { title: "Events & Hackathons | Tantal Club" },
      {
        name: "description",
        content: "Upcoming Tantal Club events and our record at past hackathons.",
      },
      { property: "og:title", content: "Events & Hackathons | Tantal Club" },
      {
        property: "og:description",
        content: "Upcoming Tantal Club events and our record at past hackathons.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Events,
});

function Events() {
  const events = useLiveEvents();
  const upcoming = events.filter((e) => e.upcoming);
  const past = events.filter((e) => !e.upcoming);
  return (
    <>
      <PageHeader
        eyebrow="events"
        title="Events & hackathons"
        intro="Workshops to sharpen skills, internal hack nights to find the squad, and the competitions where we prove it."
      />
      <div className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="text-2xl font-bold">Upcoming</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {upcoming.map((e) => (
            <div key={e.title} className="rounded-md border border-border bg-card p-6">
              <p className="font-mono text-xs text-primary">{e.kind}</p>
              <h3 className="mt-2 text-lg font-bold">{e.title}</h3>
              <p className="mt-2 font-mono text-xs text-muted-foreground">
                {new Date(e.date).toDateString()} · {e.location}
              </p>
            </div>
          ))}
        </div>
        <h2 className="mt-16 text-2xl font-bold">Results</h2>
        <ul className="mt-6 divide-y divide-border rounded-md border border-border">
          {past.map((e) => (
            <li
              key={e.title}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 p-5"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold">{e.title}</p>
                <p className="font-mono text-xs text-muted-foreground">
                  {new Date(e.date).toDateString()}
                </p>
              </div>
              <span className="flex shrink-0 items-center gap-1 font-mono text-xs text-primary">
                <Trophy className="h-3 w-3" />
                {e.result}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
