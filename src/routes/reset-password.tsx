import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Reset password | Tantal Club" }, { name: "description", content: "Choose a new password for your Tantal Club account." }, { property: "og:title", content: "Reset password | Tantal Club" }, { property: "og:description", content: "Choose a new password for your Tantal Club account." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Reset,
});

function Reset() {
  const navigate = useNavigate();
  const [pw, setPw] = useState("");
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) { toast.error("Use at least 8 characters"); return; }
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) { toast.error("Your reset link may have expired. Request a new one."); return; }
    toast.success("Password updated");
    navigate({ to: "/" });
  }
  return (
    <form onSubmit={save} className="mx-auto max-w-md space-y-4 px-4 py-24">
      <h1 className="text-3xl font-bold">Set a new password</h1>
      <div className="space-y-2"><Label htmlFor="pw">New password</Label><Input id="pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
      <Button type="submit">Save password</Button>
    </form>
  );
}
