import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Calendar, Compass, FolderGit2, Search, Terminal } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { formatKolkataDate } from "@/lib/datetime";
import { useLiveEvents, useLiveProblems, useLiveProjects } from "@/lib/live-club-data";

const STATIC_ROUTES = [
  { to: "/", label: "Home", hint: "Overview & live stats" },
  { to: "/about", label: "About", hint: "Mission, values & leadership" },
  { to: "/projects", label: "Projects", hint: "Software, AI & hardware builds" },
  { to: "/problems", label: "Problem Board", hint: "Engineering challenges" },
  { to: "/events", label: "Events & Squads", hint: "Workshops, hackathons & RSVP" },
  { to: "/career", label: "Career Hub", hint: "Learning pathways & opportunities" },
  { to: "/team", label: "Leaderboard", hint: "Member rankings & portfolios" },
  { to: "/apply", label: "Apply to Tantal", hint: "4-step club recruitment" },
  { to: "/dashboard", label: "Dashboard", hint: "Profile, growth & admin console" },
] as const;

export function CommandPalette({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const projects = useLiveProjects();
  const problems = useLiveProblems();
  const events = useLiveEvents();

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function go(to: string, slug?: string) {
    setOpen(false);
    if (slug && to === "/projects/$slug") {
      navigate({ to: "/projects/$slug", params: { slug } });
      return;
    }
    navigate({ to: to as "/" });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open global command palette"
        className={`inline-flex items-center gap-1.5 rounded-sm border border-border bg-card px-2 py-1 font-mono text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground ${className ?? ""}`}
      >
        <Search className="h-3.5 w-3.5" />
        <span className="hidden xl:inline">Search</span>
        <kbd className="rounded bg-muted px-1 py-0.2 text-[10px] font-semibold text-foreground">
          ⌘K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Jump to page, project, challenge, or event…" />
        <CommandList>
          <CommandEmpty>No matching pages, projects, or challenges found.</CommandEmpty>

          <CommandGroup heading="Pages">
            {STATIC_ROUTES.map((item) => (
              <CommandItem
                key={item.to}
                value={`${item.label} ${item.hint} ${item.to}`}
                onSelect={() => go(item.to)}
              >
                <Compass className="h-4 w-4 text-primary" />
                <span>{item.label}</span>
                <CommandShortcut>{item.to}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>

          {projects.length > 0 && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Projects">
                {projects.map((p) => (
                  <CommandItem
                    key={p.slug}
                    value={`project ${p.title} ${p.category} ${p.stack.join(" ")}`}
                    onSelect={() => go("/projects/$slug", p.slug)}
                  >
                    <FolderGit2 className="h-4 w-4 text-accent" />
                    <span className="truncate">{p.title}</span>
                    <CommandShortcut>{p.category}</CommandShortcut>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}

          {problems.length > 0 && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Problem Board">
                {problems.map((prob) => (
                  <CommandItem
                    key={prob.dbId ?? prob.id}
                    value={`problem ${prob.id} ${prob.title} ${prob.tags.join(" ")}`}
                    onSelect={() => go("/problems")}
                  >
                    <Terminal className="h-4 w-4 text-primary" />
                    <span className="truncate">{prob.title}</span>
                    <CommandShortcut>+{prob.points} pts</CommandShortcut>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}

          {events.length > 0 && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Events">
                {events.map((ev) => (
                  <CommandItem
                    key={ev.id ?? ev.title}
                    value={`event ${ev.title} ${ev.kind} ${ev.location}`}
                    onSelect={() => go("/events")}
                  >
                    <Calendar className="h-4 w-4 text-accent" />
                    <span className="truncate">{ev.title}</span>
                    <CommandShortcut>{formatKolkataDate(ev.date)}</CommandShortcut>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
