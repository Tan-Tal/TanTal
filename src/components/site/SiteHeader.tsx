import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bell, CheckCheck, LayoutDashboard, LogIn, LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { toast } from "sonner";
import { CommandPalette } from "@/components/site/CommandPalette";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAuthUser } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { useMarkNotificationRead, useMyNotifications } from "@/lib/dashboard";
import { formatKolkataDateTime } from "@/lib/datetime";

export { SiteFooter } from "@/components/site/SiteFooter";

const THEME_STORAGE_KEY = "tantal-theme";

const nav = [
  { to: "/about", label: "About" },
  { to: "/projects", label: "Projects" },
  { to: "/problems", label: "Problem Board" },
  { to: "/events", label: "Events" },
  { to: "/career", label: "Career" },
  { to: "/team", label: "Leaderboard" },
  { to: "/contact", label: "Contact" },
] as const;

export function applyThemePreference(theme: "dark" | "light") {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.documentElement.classList.toggle("light", theme === "light");
}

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
  const [notifOpen, setNotifOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  const { user, ready } = useAuthUser();
  const { data: notifications = [] } = useMyNotifications(user?.id);
  const markRead = useMarkNotificationRead(user?.id);

  const recentNotifications = notifications.slice(0, 8);
  const unreadCount = notifications.filter((n) => !n.read_at).length;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      const initial = saved === "light" ? "light" : "dark";
      setTheme(initial);
      applyThemePreference(initial);
    } catch {
      applyThemePreference("dark");
    }
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyThemePreference(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore storage quota errors
    }
  }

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
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Logo />
        <nav className="hidden items-center gap-3.5 lg:flex" aria-label="Main">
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

          <CommandPalette />

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-border bg-card text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {ready && user ? (
            <div className="flex items-center gap-1.5">
              <Popover open={notifOpen} onOpenChange={setNotifOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    aria-label={
                      unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"
                    }
                    className="relative inline-flex h-8 w-8 items-center justify-center rounded-sm border border-border bg-card text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -right-1 -top-1 rounded-full bg-primary px-1 font-mono text-[10px] font-bold leading-4 text-primary-foreground">
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </span>
                    )}
                  </button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-80 p-0">
                  <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                    <span className="font-mono text-xs font-semibold uppercase text-primary">
                      Notifications
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {unreadCount} unread
                    </span>
                  </div>
                  {recentNotifications.length === 0 ? (
                    <p className="p-4 text-center text-xs text-muted-foreground">
                      You&apos;re all caught up.
                    </p>
                  ) : (
                    <ul className="max-h-80 divide-y divide-border overflow-y-auto">
                      {recentNotifications.map((notif) => (
                        <li key={notif.id} className="space-y-1 p-3 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={(notif.link || "/dashboard") as "/dashboard"}
                              onClick={() => setNotifOpen(false)}
                              className="flex items-center gap-1.5 font-semibold hover:text-primary"
                            >
                              {!notif.read_at && (
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full bg-primary"
                                  aria-hidden="true"
                                />
                              )}
                              <span>{notif.title}</span>
                            </Link>
                            {!notif.read_at && (
                              <button
                                type="button"
                                aria-label={`Mark ${notif.title} as read`}
                                disabled={markRead.isPending}
                                onClick={async () => {
                                  try {
                                    await markRead.mutateAsync(notif.id);
                                  } catch {
                                    toast.error("Could not mark read.");
                                  }
                                }}
                                className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-primary"
                                title="Mark as read"
                              >
                                <CheckCheck className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                          {notif.body && (
                            <p className="line-clamp-2 text-muted-foreground">{notif.body}</p>
                          )}
                          <p className="font-mono text-[10px] text-muted-foreground/80">
                            {formatKolkataDateTime(notif.created_at)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="border-t border-border px-4 py-2 text-right">
                    <Link
                      to="/dashboard"
                      onClick={() => setNotifOpen(false)}
                      className="font-mono text-[11px] text-primary hover:underline"
                    >
                      Open Notification Center →
                    </Link>
                  </div>
                </PopoverContent>
              </Popover>

              <Link
                to="/dashboard"
                className="inline-flex max-w-[140px] items-center gap-1.5 rounded-sm border border-border bg-card px-2.5 py-1 font-mono text-xs text-foreground transition-colors hover:border-primary hover:text-primary"
                activeProps={{ className: "border-primary text-primary" }}
                title="Open Dashboard"
              >
                <LayoutDashboard className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="truncate">{user.email?.split("@")[0] ?? "Dashboard"}</span>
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

        <div className="flex items-center gap-2 lg:hidden">
          <CommandPalette />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-border bg-card"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="mobile-nav-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen(!open)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          id="mobile-nav-menu"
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
