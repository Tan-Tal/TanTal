import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { GoogleButton } from "@/components/site/GoogleButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthUser } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { extractOAuthError, sanitizeNextPath } from "@/lib/auth-redirect";
import { dbRpc } from "@/lib/db";
import { signUpSchema } from "@/lib/forms";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in | Tantal Club" },
      { name: "description", content: "Sign in or create your Tantal Club account." },
      { property: "og:title", content: "Sign in | Tantal Club" },
      { property: "og:description", content: "Sign in or create your Tantal Club account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function claimApplicationsSafely() {
  try {
    void dbRpc<number>("claim_my_applications").catch(() => {
      // Safe non-blocking link; never blocks sign-in navigation if RPC is absent
    });
  } catch {
    // Ignore synchronous failures cleanly
  }
}

function AuthPage() {
  const navigate = useNavigate();
  const { user, ready } = useAuthUser();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [privacy, setPrivacy] = useState({ show_name: true, show_photo: false, show_links: false });

  const handledOAuthErrorRef = useRef(false);
  const redirectedRef = useRef(false);

  const nextPath = useMemo(() => {
    if (typeof window === "undefined") return "/dashboard";
    const nextParam = new URLSearchParams(window.location.search).get("next");
    return sanitizeNextPath(nextParam, "/dashboard");
  }, []);

  const navigateToTarget = useCallback(
    (target: string) => {
      if (target === "/dashboard") {
        navigate({ to: "/dashboard", replace: true });
      } else {
        navigate({ href: target, replace: true });
      }
    },
    [navigate],
  );

  useEffect(() => {
    if (typeof window === "undefined" || handledOAuthErrorRef.current) return;
    handledOAuthErrorRef.current = true;

    const { message, cleanedPath } = extractOAuthError(
      window.location.search,
      window.location.hash,
    );
    if (message) {
      setOauthError(message);
      toast.error(message);
      if (cleanedPath !== null) {
        window.history.replaceState(null, "", `${window.location.pathname}${cleanedPath}`);
      }
    }
  }, []);

  useEffect(() => {
    if (!ready || !user || redirectedRef.current) return;
    redirectedRef.current = true;
    claimApplicationsSafely();
    navigateToTarget(nextPath);
  }, [ready, user, nextPath, navigateToTarget]);

  async function signOut() {
    setBusy(true);
    const { error } = await supabase.auth.signOut();
    setBusy(false);
    if (error) {
      toast.error(error.message || "Could not sign out right now.");
      return;
    }
    redirectedRef.current = false;
    toast.success("Signed out.");
  }

  if (ready && user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-3xl font-bold">Redirecting to dashboard…</h1>
        <p className="mt-3 font-mono text-sm text-muted-foreground">{user.email}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild className="glow">
            <Link to="/dashboard">Open Dashboard</Link>
          </Button>
          <Button variant="ghost" onClick={signOut} disabled={busy}>
            Sign out
          </Button>
        </div>
      </div>
    );
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setOauthError(null);
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: form.email.trim(),
      password: form.password,
    });
    setBusy(false);
    if (error) {
      toast.error(
        error.message.toLowerCase().includes("confirm")
          ? "Confirm your email first — check your inbox."
          : "Wrong email or password.",
      );
      return;
    }
    redirectedRef.current = true;
    claimApplicationsSafely();
    navigateToTarget(nextPath);
  }

  async function signUp(e: React.FormEvent) {
    e.preventDefault();
    setOauthError(null);
    const r = signUpSchema.safeParse(form);
    if (!r.success) {
      toast.error(r.error.issues[0]?.message ?? "Check the form");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email: r.data.email,
      password: r.data.password,
      options: {
        emailRedirectTo: `${window.location.origin}${nextPath}`,
        data: { display_name: r.data.name, ...privacy },
      },
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setSent(r.data.email);
  }

  async function forgot() {
    const email = form.email.trim();
    if (!z.string().email().safeParse(email).success) {
      toast.error("Type your email above first.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message || "Could not send password reset email.");
      return;
    }
    toast.success("If that account exists, a reset link is on its way.");
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  if (sent) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-3xl font-bold">Check your email</h1>
        <p className="mt-3 text-muted-foreground">
          We sent a confirmation link to {sent}. Click it to activate your account.
        </p>
      </div>
    );
  }

  return (
    <div className="grid-bg min-h-[80vh] px-4 py-16">
      <div className="mx-auto max-w-md rounded-md border border-border bg-card p-6">
        <h1 className="text-2xl font-bold">
          Tantal<span className="text-primary">_</span>access
        </h1>
        <p className="mt-1 font-mono text-xs text-muted-foreground">
          Sign in to access your Dashboard, teams, learning paths, and applications.
        </p>

        {oauthError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{oauthError}</span>
          </div>
        )}

        <Tabs defaultValue="signin" className="mt-6">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="signin">Sign in</TabsTrigger>
            <TabsTrigger value="signup">Create account</TabsTrigger>
          </TabsList>
          <TabsContent value="signin" className="space-y-4 pt-4">
            <GoogleButton redirectPath={nextPath} />
            <p className="text-center font-mono text-xs text-muted-foreground">or with email</p>
            <form onSubmit={signIn} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="si-email">Email</Label>
                <Input
                  id="si-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={set("email")}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="si-pass">Password</Label>
                <Input
                  id="si-pass"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={form.password}
                  onChange={set("password")}
                />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                Sign in
              </Button>
              <button
                type="button"
                disabled={busy}
                onClick={forgot}
                className="w-full text-center font-mono text-xs text-muted-foreground hover:text-primary"
              >
                Forgot password?
              </button>
            </form>
          </TabsContent>
          <TabsContent value="signup" className="space-y-4 pt-4">
            <GoogleButton redirectPath={nextPath} />
            <p className="text-center font-mono text-xs text-muted-foreground">or with email</p>
            <form onSubmit={signUp} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="su-name">Name</Label>
                <Input
                  id="su-name"
                  name="name"
                  autoComplete="name"
                  value={form.name}
                  onChange={set("name")}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="su-email">Email</Label>
                <Input
                  id="su-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={set("email")}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="su-pass">Password</Label>
                <Input
                  id="su-pass"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={set("password")}
                />
              </div>
              <fieldset className="space-y-3 rounded-md border border-border p-4">
                <legend className="px-1 font-mono text-xs text-primary">
                  public profile, once you&apos;re a member
                </legend>
                {(
                  [
                    ["show_name", "Show my name"],
                    ["show_photo", "Show my photo"],
                    ["show_links", "Show my links"],
                  ] as const
                ).map(([k, l]) => (
                  <div key={k} className="flex items-center justify-between">
                    <Label htmlFor={k}>{l}</Label>
                    <Switch
                      id={k}
                      checked={privacy[k]}
                      onCheckedChange={(v) => setPrivacy({ ...privacy, [k]: v })}
                    />
                  </div>
                ))}
                <p className="text-xs text-muted-foreground">Your email is never shown publicly.</p>
              </fieldset>
              <Button type="submit" className="w-full" disabled={busy}>
                Create account
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
