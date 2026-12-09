import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset password | Tantal Club" },
      { name: "description", content: "Choose a new password for your Tantal Club account." },
      { property: "og:title", content: "Reset password | Tantal Club" },
      {
        property: "og:description",
        content: "Choose a new password for your Tantal Club account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Reset,
});

function Reset() {
  const navigate = useNavigate();
  const [pw, setPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [hasSession, setHasSession] = useState<boolean | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setHasSession(Boolean(data.session));
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) {
        setHasSession(true);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) {
      toast.error("Use at least 8 characters");
      return;
    }
    if (pw !== confirmPw) {
      toast.error("Passwords do not match");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) {
      toast.error("Your reset link may have expired. Request a new one.");
      return;
    }
    toast.success("Password updated");
    navigate({ to: "/dashboard" });
  }

  if (hasSession === false) {
    return (
      <div className="mx-auto max-w-md space-y-4 px-4 py-24 text-center">
        <h1 className="text-3xl font-bold">Reset link needed</h1>
        <p className="text-sm text-muted-foreground">
          Open this page directly from your password reset email link, or request a fresh link from
          the sign-in page.
        </p>
        <Button asChild>
          <Link to="/auth">Back to Sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="mx-auto max-w-md space-y-4 px-4 py-24">
      <h1 className="text-3xl font-bold">Set a new password</h1>
      <div className="space-y-2">
        <Label htmlFor="pw">New password</Label>
        <Input
          id="pw"
          name="password"
          type="password"
          autoComplete="new-password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="pw-confirm">Confirm password</Label>
        <Input
          id="pw-confirm"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirmPw}
          onChange={(e) => setConfirmPw(e.target.value)}
        />
      </div>
      <Button type="submit" disabled={busy || hasSession === null}>
        {busy ? "Saving…" : "Save password"}
      </Button>
    </form>
  );
}
