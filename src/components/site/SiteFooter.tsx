import { Link } from "@tanstack/react-router";
import { ArrowRight, Mail } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Logo } from "@/components/site/SiteHeader";
import { supabase } from "@/integrations/supabase/client";
import { contactEmail as fallbackEmail, socialLinks, type SocialLink } from "@/lib/club-data";
import { newsletterSchema } from "@/lib/forms";
import { useLiveProjects, usePlatformSettings } from "@/lib/live-club-data";
import { subscribeNewsletterServer } from "@/server/platform.functions";

const socialStyles: Record<SocialLink["id"], string> = {
  instagram: "bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white",
  youtube: "bg-[#FF0000] text-white",
  github: "bg-[#24292F] text-white border border-white/15",
  linkedin: "bg-[#0A66C2] text-white",
  x: "bg-[#000000] text-white border border-white/15",
  discord: "bg-[#5865F2] text-white",
};

function SocialIcon({ id }: { id: SocialLink["id"] }) {
  switch (id) {
    case "instagram":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4 fill-none stroke-current"
          strokeWidth="2"
        >
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" className="fill-current stroke-none" />
        </svg>
      );
    case "youtube":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current">
          <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46A2.75 2.75 0 0 0 2.42 7.19 28.6 28.6 0 0 0 1.96 12a28.6 28.6 0 0 0 .46 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95A28.6 28.6 0 0 0 22.04 12a28.6 28.6 0 0 0-.46-4.81ZM10 15.1V8.9l5.2 3.1-5.2 3.1Z" />
        </svg>
      );
    case "github":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current">
          <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.18-3.37-1.18a2.65 2.65 0 0 0-1.11-1.46c-.91-.62.07-.61.07-.61a2.1 2.1 0 0 1 1.53 1.03 2.13 2.13 0 0 0 2.91.83 2.13 2.13 0 0 1 .63-1.34c-2.22-.25-4.55-1.11-4.55-4.94a3.86 3.86 0 0 1 1.03-2.68 3.59 3.59 0 0 1 .1-2.64s.84-.27 2.75 1.02a9.47 9.47 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02a3.59 3.59 0 0 1 .1 2.64 3.86 3.86 0 0 1 1.03 2.68c0 3.84-2.34 4.68-4.57 4.93a2.38 2.38 0 0 1 .68 1.85v2.74c0 .26.18.58.69.48A10 10 0 0 0 12 2Z" />
        </svg>
      );
    case "linkedin":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current">
          <path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3.5A1.97 1.97 0 1 0 5.3 7.44 1.97 1.97 0 0 0 5.25 3.5ZM20.44 13.02c0-3.03-1.62-4.44-3.78-4.44a3.26 3.26 0 0 0-2.96 1.63V8.5h-3.38c.04.95 0 11 0 11h3.38v-6.14c0-.33.02-.66.12-.9a2.12 2.12 0 0 1 1.98-1.42c1.4 0 1.96 1.07 1.96 2.63v5.83h3.38v-6.48Z" />
        </svg>
      );
    case "x":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current">
          <path d="M18.24 2.25h3.31l-7.23 8.26L22.82 21.75h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
        </svg>
      );
    case "discord":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current">
          <path d="M19.54 5.33A16.2 16.2 0 0 0 15.5 4.08a11.3 11.3 0 0 0-.52 1.07 15.1 15.1 0 0 0-5.96 0A11.3 11.3 0 0 0 8.5 4.08a16.2 16.2 0 0 0-4.04 1.25C1.9 9.15 1.2 12.87 1.55 16.54a16.4 16.4 0 0 0 4.96 2.51c.4-.54.76-1.12 1.06-1.72-.58-.22-1.14-.49-1.67-.8.14-.1.28-.21.41-.32a11.7 11.7 0 0 0 10.38 0c.13.11.27.22.41.32-.53.31-1.09.58-1.67.8.3.6.66 1.18 1.06 1.72a16.4 16.4 0 0 0 4.96-2.51c.41-4.26-.7-7.95-2.91-11.21ZM8.68 14.3c-.97 0-1.77-.89-1.77-1.98 0-1.09.78-1.98 1.77-1.98 1 0 1.79.89 1.77 1.98 0 1.09-.78 1.98-1.77 1.98Zm6.64 0c-.97 0-1.77-.89-1.77-1.98 0-1.09.78-1.98 1.77-1.98 1 0 1.79.89 1.77 1.98 0 1.09-.77 1.98-1.77 1.98Z" />
        </svg>
      );
  }
}

export function SiteFooter() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [website, setWebsite] = useState("");
  const [sending, setSending] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  const liveProjects = useLiveProjects();
  const { data: settings } = usePlatformSettings();
  const contactEmail = settings?.contact.email || fallbackEmail;
  const links = socialLinks.map((item) =>
    item.id === "discord" && settings?.contact.discord_invite
      ? { ...item, href: settings.contact.discord_invite }
      : item,
  );

  async function onSubscribe(e: React.FormEvent) {
    e.preventDefault();
    if (website) return;
    const parsed = newsletterSchema.safeParse({ firstName, lastName, email, agreed });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check your details");
      return;
    }

    const fullName = [parsed.data.firstName, parsed.data.lastName].filter(Boolean).join(" ");
    setSending(true);
    try {
      await subscribeNewsletterServer({ data: { ...parsed.data, website } });
    } catch {
      // Fallback to direct anon Supabase insert if server RPC is not yet migrated in DB
      const { error } = await supabase.from("contact_messages").insert({
        name: fullName,
        email: parsed.data.email,
        message: "Club updates signup from website footer",
      });
      if (error) {
        setSending(false);
        toast.error("Could not record your signup right now. Please try again.");
        return;
      }
    }
    setSending(false);
    setSubscribed(true);
    setFirstName("");
    setLastName("");
    setEmail("");
    setAgreed(false);
    toast.success("You're on the list for Tantal Club updates.");
  }

  return (
    <footer className="border-t border-border bg-card/50 print:hidden">
      <div className="mx-auto max-w-6xl px-4 py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[1.2fr_0.9fr_0.9fr_1.4fr]">
          <div>
            <Logo />
            <p className="mt-5 font-mono text-xs font-bold uppercase tracking-widest text-primary">
              Build. Compete. Dominate.
            </p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
              Your projects, open problems, mentorship pathways, and hackathon squads — built in one
              student-led ecosystem.
            </p>
            <p className="mt-5 text-xs italic text-muted-foreground/80">
              Made for builders who ship.
            </p>
          </div>

          <div className="space-y-8">
            <div>
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-primary">
                About Tantal
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
                <li>
                  <Link to="/about" className="transition-colors hover:text-foreground">
                    Our Story
                  </Link>
                </li>
                <li>
                  <Link to="/projects" className="transition-colors hover:text-foreground">
                    Explore Projects
                  </Link>
                </li>
                <li>
                  <Link to="/problems" className="transition-colors hover:text-foreground">
                    Problem Board
                  </Link>
                </li>
                <li>
                  <Link to="/events" className="transition-colors hover:text-foreground">
                    Events &amp; Hackathons
                  </Link>
                </li>
                <li>
                  <Link to="/career" className="transition-colors hover:text-foreground">
                    Career &amp; Pathways
                  </Link>
                </li>
                <li>
                  <Link to="/team" className="transition-colors hover:text-foreground">
                    Leaderboard
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-primary">
                Get Involved
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
                <li>
                  <Link to="/apply" className="transition-colors hover:text-foreground">
                    Apply to Join →
                  </Link>
                </li>
                <li>
                  <Link to="/auth" className="transition-colors hover:text-foreground">
                    Member Access →
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div>
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-primary">
              Projects
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
              {liveProjects.slice(0, 6).map((project) => (
                <li key={project.slug}>
                  <Link
                    to="/projects/$slug"
                    params={{ slug: project.slug }}
                    className="transition-colors hover:text-foreground"
                  >
                    {project.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-primary">
              Stay Updated
            </h2>
            <p className="mt-3 text-sm text-muted-foreground">
              Get hackathon alerts and hear about upcoming Tantal Club updates.
            </p>

            <form onSubmit={onSubscribe} className="mt-4 space-y-2.5" noValidate>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  id="footer-first-name"
                  name="firstName"
                  type="text"
                  autoComplete="given-name"
                  aria-label="First name"
                  placeholder="First name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="h-10 w-full rounded-md bg-white px-3 text-sm text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <input
                  id="footer-last-name"
                  name="lastName"
                  type="text"
                  autoComplete="family-name"
                  aria-label="Last name"
                  placeholder="Last name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="h-10 w-full rounded-md bg-white px-3 text-sm text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="flex overflow-hidden rounded-md focus-within:ring-2 focus-within:ring-primary">
                <input
                  id="footer-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  aria-label="Email address"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 min-w-0 flex-1 bg-white px-3 text-sm text-neutral-900 placeholder:text-neutral-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending}
                  aria-label="Subscribe to Tantal Club updates"
                  className="flex h-10 w-12 shrink-0 items-center justify-center bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <label
                htmlFor="footer-agreed"
                className="flex cursor-pointer items-center gap-2 pt-0.5 text-xs text-muted-foreground"
              >
                <input
                  id="footer-agreed"
                  name="agreed"
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-border accent-primary"
                />
                <span>I agree to receive future Tantal Club updates.</span>
              </label>

              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />

              <p className="text-xs text-muted-foreground/80">
                {subscribed
                  ? "Thanks! Your subscription has been saved."
                  : "Recorded with consent. Emails trigger when a mail provider key is configured."}
              </p>
            </form>

            <div className="mt-7">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-primary">
                Contact Us
              </h2>
              <a
                href={`mailto:${contactEmail}`}
                className="mt-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                <Mail className="h-4 w-4 shrink-0" />
                <span>{contactEmail}</span>
              </a>
            </div>

            <div className="mt-7">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-primary">
                Follow Us
              </h2>
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                {links.map((item) => (
                  <a
                    key={item.id}
                    href={item.href || undefined}
                    target={item.href ? "_blank" : undefined}
                    rel={item.href ? "noreferrer" : undefined}
                    aria-label={item.label}
                    title={item.href ? item.label : `${item.label} (link coming soon)`}
                    onClick={(e) => {
                      if (!item.href) e.preventDefault();
                    }}
                    className={`flex h-9 w-9 items-center justify-center rounded-full transition-transform hover:scale-105 ${socialStyles[item.id]}`}
                  >
                    <SocialIcon id={item.id} />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Tantal Club. All rights reserved.</p>
          <p className="text-muted-foreground/80">
            Build better. Compete harder. Dominate together.
          </p>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="transition-colors hover:text-primary"
          >
            Back to top ↑
          </button>
        </div>
      </div>
    </footer>
  );
}
