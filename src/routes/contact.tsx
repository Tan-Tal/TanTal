import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/site/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { contactSchema } from "@/lib/forms";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact | Tantal Club" },
      {
        name: "description",
        content: "Get in touch with Tantal Club for collaborations, sponsorships or questions.",
      },
      { property: "og:title", content: "Contact | Tantal Club" },
      {
        property: "og:description",
        content: "Get in touch with Tantal Club for collaborations, sponsorships or questions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Contact,
});

function Contact() {
  const [form, setForm] = useState({ name: "", email: "", message: "", website: "" });
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.website) return; // honeypot: bots fill hidden fields
    const r = contactSchema.safeParse(form);
    if (!r.success) {
      setError(r.error.issues[0]?.message ?? "Check the form");
      return;
    }
    setError(null);
    setSending(true);
    const { error: err } = await supabase.from("contact_messages").insert(r.data);
    setSending(false);
    if (err) {
      toast.error("Message didn't send. Please try again.");
      return;
    }
    toast.success("Message sent — we'll get back to you soon.");
    setForm({ name: "", email: "", message: "", website: "" });
  }

  return (
    <>
      <PageHeader
        eyebrow="contact"
        title="Talk to us"
        intro="Sponsorships, collaborations, hackathon invites or questions about joining."
      />
      <form onSubmit={onSubmit} className="mx-auto max-w-xl space-y-5 px-4 py-12" noValidate>
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="message">Message</Label>
          <Textarea
            id="message"
            name="message"
            rows={6}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
          />
        </div>
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
          value={form.website}
          onChange={(e) => setForm({ ...form, website: e.target.value })}
        />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={sending}>
          {sending ? "Sending…" : "Send message"}
        </Button>
      </form>
    </>
  );
}
