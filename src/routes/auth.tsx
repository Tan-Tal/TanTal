import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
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

function AuthPage() {
  const navigate = useNavigate();
  const { user, ready } = useAuthUser();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [privacy, setPrivacy] = useState({ show_name: true, show_photo: false, show_links: false });

  async function signOut() {
    setBusy(true);
    const { error } = await supabase.auth.signOut();
    setBusy(false);
    if (error) {
      toast.error(error.message || "Could not sign out right now.");
      return;
    }
    toast.success("Signed out.");
  }

  if (ready && user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-3xl font-bold">You&apos;re signed in</h1>
        <p className="mt-3 font-mono text-sm text-muted-foreground">{user.email}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild className="glow">
            <Link to="/dashboard">Open Dashboard</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/">Go home</Link>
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
    navigate({ to: "/dashboard" });
  }

  async function signUp(e: React.FormEvent) {
    e.preventDefault();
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
        emailRedirectTo: `${window.location.origin}/dashboard`,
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
        <div className="mt-6">
          <GoogleButton />
        </div>
        <p className="my-4 text-center font-mono text-xs text-muted-foreground">or with email</p>
        <Tabs defaultValue="signin">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="signin">Sign in</TabsTrigger>
            <TabsTrigger value="signup">Create account</TabsTrigger>
          </TabsList>
          <TabsContent value="signin">
            <form onSubmit={signIn} className="space-y-4 pt-4">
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
          <TabsContent value="signup">
            <form onSubmit={signUp} className="space-y-4 pt-4">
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
