import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Mail, MapPin } from "lucide-react";
import { PageHeader } from "@/components/site/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { contactSchema } from "@/lib/forms";
import { usePlatformSettings } from "@/lib/live-club-data";
import { submitContactServer } from "@/server/platform.functions";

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
  const { data: settings } = usePlatformSettings();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.website) return;
    const r = contactSchema.safeParse(form);
    if (!r.success) {
      setError(r.error.issues[0]?.message ?? "Check the form");
      return;
    }
    setError(null);
    setSending(true);
    try {
      await submitContactServer({ data: { ...r.data, website: form.website } });
      toast.success("Message sent — we'll get back to you soon.");
      setForm({ name: "", email: "", message: "", website: "" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Message didn't send. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="contact"
        title="Talk to us"
        intro="Sponsorships, collaborations, mentorship inquiries, hackathon invites, or questions about joining."
      />
      <div className="mx-auto grid max-w-5xl gap-10 px-4 py-12 md:grid-cols-[1.5fr_1fr]">
        <form
          onSubmit={onSubmit}
          className="space-y-5 rounded-md border border-border bg-card p-6"
          noValidate
        >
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
          <Button type="submit" disabled={sending} className="glow">
            {sending ? "Sending…" : "Send message"}
          </Button>
        </form>

        <aside className="space-y-4">
          <div className="rounded-md border border-border bg-card p-6">
            <p className="font-mono text-xs uppercase text-primary">// direct channels</p>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 text-primary" />
                <div>
                  <p className="font-semibold">Email</p>
                  <a
                    href={`mailto:${settings?.contact.email ?? "savibhash9342@gmail.com"}`}
                    className="font-mono text-xs text-muted-foreground hover:text-primary"
                  >
                    {settings?.contact.email ?? "savibhash9342@gmail.com"}
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 text-accent" />
                <div>
                  <p className="font-semibold">Campus Base</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {settings?.contact.campus_office ?? "Student Innovation Center"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
