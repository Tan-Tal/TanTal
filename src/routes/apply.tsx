import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/site/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuthUser } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { applicationSchema, type ApplicationInput } from "@/lib/forms";

export const Route = createFileRoute("/apply")({
  head: () => ({
    meta: [
      { title: "Apply | Tantal Club" },
      {
        name: "description",
        content:
          "Apply to join Tantal Club: tell us about your skills and solve a short technical challenge.",
      },
      { property: "og:title", content: "Apply | Tantal Club" },
      {
        property: "og:description",
        content:
          "Apply to join Tantal Club: tell us about your skills and solve a short technical challenge.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Apply,
});

const empty: ApplicationInput = {
  full_name: "",
  email: "",
  year_of_study: "",
  skills: "",
  github_url: "",
  portfolio_url: "",
  why_join: "",
  challenge_answer: "",
};
const steps = [
  { title: "You", fields: ["full_name", "email", "year_of_study"] },
  { title: "Skills", fields: ["skills", "github_url", "portfolio_url"] },
  { title: "Why Tantal", fields: ["why_join"] },
  { title: "Challenge", fields: ["challenge_answer"] },
] as const;
type Field = keyof ApplicationInput;

function Apply() {
  const navigate = useNavigate();
  const { user } = useAuthUser();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<ApplicationInput>(empty);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const current = steps[step]!;

  const set = (k: Field) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value });

  function validate(fields: readonly Field[]) {
    const r = applicationSchema.safeParse(form);
    const errs: Partial<Record<Field, string>> = {};
    if (!r.success)
      for (const i of r.error.issues) {
        const k = i.path[0] as Field;
        if (fields.includes(k) && !errs[k]) errs[k] = i.message;
      }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function submit() {
    if (!validate(Object.keys(empty) as Field[])) return;
    const d = applicationSchema.parse(form);
    setSending(true);
    const { error } = await supabase.from("applications").insert({
      ...d,
      github_url: d.github_url || null,
      portfolio_url: d.portfolio_url || null,
      ...(user ? { user_id: user.id } : {}),
    });
    setSending(false);
    if (error) {
      if (error.code === "42501" || error.message.toLowerCase().includes("row-level security")) {
        toast.error("Please sign in first to submit your application.", {
          action: { label: "Sign in", onClick: () => navigate({ to: "/auth" }) },
        });
        return;
      }
      toast.error("Your application didn't go through. Please try again.");
      return;
    }
    setDone(true);
  }

  const field = (
    k: Field,
    label: string,
    opts: { area?: boolean; placeholder?: string; type?: string; autoComplete?: string } = {},
  ) => (
    <div className="space-y-2">
      <Label htmlFor={k}>{label}</Label>
      {opts.area ? (
        <Textarea
          id={k}
          name={k}
          rows={k === "challenge_answer" ? 10 : 6}
          value={form[k]}
          onChange={set(k)}
          placeholder={opts.placeholder}
          aria-invalid={!!errors[k]}
        />
      ) : (
        <Input
          id={k}
          name={k}
          type={opts.type ?? "text"}
          autoComplete={opts.autoComplete}
          value={form[k]}
          onChange={set(k)}
          placeholder={opts.placeholder}
          aria-invalid={!!errors[k]}
        />
      )}
      {errors[k] && <p className="text-sm text-destructive">{errors[k]}</p>}
    </div>
  );

  return (
    <>
      <PageHeader
        eyebrow="recruitment"
        title="Apply to Tantal"
        intro="Four short steps. The last one is a small technical challenge — we care about how you think, not perfect answers."
      />
      <div className="mx-auto max-w-2xl px-4 py-12">
        {done ? (
          <div className="rounded-md border border-primary/50 bg-card p-10 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-primary" />
            <h2 className="mt-4 text-2xl font-bold">Application received</h2>
            <p className="mt-2 text-muted-foreground">
              The core team reviews applications every week. We'll reach out at {form.email}.
            </p>
          </div>
        ) : (
          <>
            <ol className="mb-8 grid grid-cols-4 gap-2">
              {steps.map((s, i) => (
                <li
                  key={s.title}
                  className={`border-t-2 pt-2 font-mono text-xs ${i <= step ? "border-primary text-primary" : "border-border text-muted-foreground"}`}
                >
                  0{i + 1} {s.title}
                </li>
              ))}
            </ol>
            <div className="space-y-5 rounded-md border border-border bg-card p-6">
              {step === 0 && (
                <>
                  {field("full_name", "Full name", { autoComplete: "name" })}
                  {field("email", "Email", { type: "email", autoComplete: "email" })}
                  {field("year_of_study", "Year and branch", {
                    placeholder: "2nd year, CSE",
                    autoComplete: "off",
                  })}
                </>
              )}
              {step === 1 && (
                <>
                  {field("skills", "Skills", {
                    placeholder: "React, Python, PCB design…",
                    autoComplete: "off",
                  })}
                  {field("github_url", "GitHub (optional)", {
                    placeholder: "https://github.com/you",
                    autoComplete: "url",
                  })}
                  {field("portfolio_url", "Portfolio (optional)", {
                    placeholder: "https://…",
                    autoComplete: "url",
                  })}
                </>
              )}
              {step === 2 && field("why_join", "Why do you want to join Tantal?", { area: true })}
              {step === 3 && (
                <>
                  <div className="rounded-sm border border-accent/40 bg-background p-4 font-mono text-sm">
                    <p className="text-accent">// challenge</p>
                    <p className="mt-2">
                      Our campus fest website crashed when 5,000 students opened it at once for
                      ticket sales. Describe how you'd find the cause and what you'd change so it
                      survives next year.
                    </p>
                  </div>
                  {field("challenge_answer", "Your answer", { area: true })}
                </>
              )}
            </div>
            <div className="mt-6 flex justify-between">
              <Button variant="outline" onClick={() => setStep(step - 1)} disabled={step === 0}>
                Back
              </Button>
              {step < steps.length - 1 ? (
                <Button onClick={() => validate(current.fields) && setStep(step + 1)}>Next</Button>
              ) : (
                <Button onClick={submit} disabled={sending}>
                  {sending ? "Sending…" : "Submit application"}
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
