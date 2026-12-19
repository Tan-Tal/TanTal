import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { LayoutDashboard, LogIn, LogOut, Menu, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuthUser } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { useMyNotifications } from "@/lib/dashboard";

export { SiteFooter } from "@/components/site/SiteFooter";

const nav = [
  { to: "/about", label: "About" },
  { to: "/projects", label: "Projects" },
  { to: "/problems", label: "Problem Board" },
  { to: "/events", label: "Events" },
  { to: "/community", label: "Community" },
  { to: "/career", label: "Career" },
  { to: "/team", label: "Leaderboard" },
  { to: "/contact", label: "Contact" },
] as const;

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-mono text-sm font-bold tracking-tight">
      <span className="grid h-7 w-7 place-items-center rounded-sm bg-primary text-primary-foreground">
        Ta
      </span>
      <span>
        tantal<span className="text-primary">_</span>club
      </span>
    </Link>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { user, ready } = useAuthUser();
  const { data: notifications } = useMyNotifications(user?.id);
  const unreadCount = notifications?.filter((n) => !n.read_at).length ?? 0;

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error(error.message || "Could not sign out right now.");
      return;
    }
    toast.success("Signed out.");
    setOpen(false);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Logo />
        <nav className="hidden items-center gap-4 lg:flex" aria-label="Main">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "text-primary" }}
            >
              {n.label}
            </Link>
          ))}
          {ready && user ? (
            <div className="flex items-center gap-2">
              <Link
                to="/dashboard"
                className="inline-flex max-w-[170px] items-center gap-1.5 rounded-sm border border-border bg-card px-2.5 py-1 font-mono text-xs text-foreground transition-colors hover:border-primary hover:text-primary"
                activeProps={{ className: "border-primary text-primary" }}
                title="Open Dashboard"
              >
                <LayoutDashboard className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="truncate">{user.email?.split("@")[0] ?? "Dashboard"}</span>
                {unreadCount > 0 && (
                  <span className="ml-0.5 rounded-full bg-primary px-1.5 py-0.2 text-[10px] font-bold text-primary-foreground">
                    {unreadCount}
                  </span>
                )}
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={signOut}
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "text-primary" }}
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign in
            </Link>
          )}
          <Button asChild size="sm">
            <Link to="/apply">Join Tantal</Link>
          </Button>
        </nav>
        <button
          className="lg:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <nav
          className="flex flex-col gap-3 border-t border-border px-4 py-4 lg:hidden"
          aria-label="Mobile"
        >
          {nav.map((n) => (
            <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="font-mono text-sm">
              {n.label}
            </Link>
          ))}
          {ready && user ? (
            <>
              <Link
                to="/dashboard"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 font-mono text-sm text-primary"
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
                {unreadCount > 0 && (
                  <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                    {unreadCount}
                  </span>
                )}
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="flex items-center gap-2 text-left font-mono text-sm text-muted-foreground hover:text-foreground"
              >
                <LogOut className="h-4 w-4" />
                Sign out ({user.email?.split("@")[0] ?? "Member"})
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 font-mono text-sm text-muted-foreground hover:text-foreground"
            >
              <LogIn className="h-4 w-4" />
              Sign in
            </Link>
          )}
          <Button asChild size="sm">
            <Link to="/apply" onClick={() => setOpen(false)}>
              Join Tantal
            </Link>
          </Button>
        </nav>
      )}
    </header>
  );
}

export function PageHeader({
  eyebrow,
  title,
  intro,
}: {
  eyebrow: string;
  title: string;
  intro: string;
}) {
  return (
    <section className="grid-bg border-b border-border">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <p className="font-mono text-xs uppercase tracking-widest text-primary">// {eyebrow}</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">{intro}</p>
      </div>
    </section>
  );
}
