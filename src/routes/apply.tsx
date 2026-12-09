import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Plus, Save, ShieldCheck, X } from "lucide-react";
import { PageHeader } from "@/components/site/SiteHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuthUser } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { formatKolkataDateTime } from "@/lib/datetime";
import { dbFrom, dbQuery } from "@/lib/db";
import { applicationDraftSchema, applicationSchema, type ApplicationInput } from "@/lib/forms";
import { useDomains, usePlatformSettings } from "@/lib/live-club-data";
import type { ExtendedApplicationRow } from "@/lib/platform-types";

export const Route = createFileRoute("/apply")({
  head: () => ({
    meta: [
      { title: "Apply | Tantal Club" },
      {
        name: "description",
        content:
          "Apply to join Tantal Club: share your background, interests, learning goals, and systems challenge response.",
      },
      { property: "og:title", content: "Apply | Tantal Club" },
      {
        property: "og:description",
        content:
          "Apply to join Tantal Club: share your background, interests, learning goals, and systems challenge response.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Apply,
});

const DRAFT_STORAGE_KEY = "tantal_apply_draft_v1";

const empty: ApplicationInput = {
  full_name: "",
  email: "",
  year_of_study: "",
  department: "",
  preferred_domain_id: "",
  skills: "",
  interests: [],
  github_url: "",
  portfolio_url: "",
  previous_work: "",
  why_join: "",
  learning_goals: "",
  challenge_answer: "",
  consent_given: false,
};

const steps = [
  { title: "Academic", fields: ["full_name", "email", "year_of_study", "department"] },
  {
    title: "Skills & Work",
    fields: ["skills", "github_url", "portfolio_url", "previous_work"],
  },
  { title: "Motivation", fields: ["why_join", "learning_goals"] },
  { title: "Challenge", fields: ["challenge_answer", "consent_given"] },
] as const;

type Field = keyof ApplicationInput;

function Apply() {
  const navigate = useNavigate();
  const { user } = useAuthUser();
  const { data: domains = [] } = useDomains();
  const { data: settings } = usePlatformSettings();

  const [step, setStep] = useState(0);
  const [form, setForm] = useState<ApplicationInput>(empty);
  const [interestDraft, setInterestDraft] = useState("");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [sending, setSending] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [done, setDone] = useState(false);
  const [existingApp, setExistingApp] = useState<ExtendedApplicationRow | null>(null);

  const recruitment = settings?.recruitment;
  const challengePrompt =
    recruitment?.challenge_prompt ??
    "Our campus fest website crashed when 5,000 students opened it at once for ticket sales. Describe how you would diagnose the cause and what architectural changes you would ship.";
  const current = steps[step]!;

  // Load saved local draft or DB draft / active application
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<ApplicationInput>;
        setForm((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // ignore invalid storage payload
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      email: prev.email || user.email || "",
      full_name:
        prev.full_name ||
        (typeof user.user_metadata?.["display_name"] === "string"
          ? user.user_metadata["display_name"]
          : ""),
    }));

    dbQuery<ExtendedApplicationRow[]>(
      dbFrom("applications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1),
    )
      .then((rows) => {
        const app = rows?.[0];
        if (!app) return;
        if (app.status === "draft") {
          setExistingApp(app);
          setForm({
            full_name: app.full_name,
            email: app.email,
            year_of_study: app.year_of_study,
            department: app.department ?? "",
            preferred_domain_id: app.preferred_domain_id ?? "",
            skills: app.skills,
            interests: app.interests ?? [],
            github_url: app.github_url ?? "",
            portfolio_url: app.portfolio_url ?? "",
            previous_work: app.previous_work ?? "",
            why_join: app.why_join,
            learning_goals: app.learning_goals ?? "",
            challenge_answer: app.challenge_answer,
            consent_given: app.consent_given,
          });
        } else if (app.status !== "withdrawn" && app.status !== "rejected") {
          setExistingApp(app);
        }
      })
      .catch(() => {
        // Ignore if table columns haven't migrated yet
      });
  }, [user]);

  useEffect(() => {
    if (done) return;
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(form));
    } catch {
      // ignore storage quota
    }
  }, [form, done]);

  const set = (k: Field) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value });

  function addInterest() {
    const clean = interestDraft.trim();
    if (!clean) return;
    if (form.interests.some((i) => i.toLowerCase() === clean.toLowerCase())) {
      setInterestDraft("");
      return;
    }
    if (form.interests.length >= 15) {
      toast.error("List up to 15 interests.");
      return;
    }
    setForm((prev) => ({ ...prev, interests: [...prev.interests, clean] }));
    setInterestDraft("");
  }

  function validate(fields: readonly Field[]) {
    const r = applicationSchema.safeParse(form);
    const errs: Partial<Record<Field, string>> = {};
    if (!r.success) {
      for (const i of r.error.issues) {
        const k = i.path[0] as Field;
        if (fields.includes(k) && !errs[k]) errs[k] = i.message;
      }
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function saveDraft() {
    if (!user) {
      toast.success("Progress saved in your browser. Sign in to sync your draft to the cloud.");
      return;
    }
    const parsed = applicationDraftSchema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Enter name and email first.");
      return;
    }
    setSavingDraft(true);
    try {
      const payload = {
        ...parsed.data,
        github_url: parsed.data.github_url || null,
        portfolio_url: parsed.data.portfolio_url || null,
        department: parsed.data.department || null,
        preferred_domain_id: parsed.data.preferred_domain_id || null,
        learning_goals: parsed.data.learning_goals || null,
        previous_work: parsed.data.previous_work || null,
        challenge_prompt: challengePrompt,
        status: "draft",
        user_id: user.id,
      };
      if (existingApp?.status === "draft") {
        const updated = await dbQuery<ExtendedApplicationRow>(
          dbFrom("applications").update(payload).eq("id", existingApp.id).select("*").single(),
        );
        setExistingApp(updated);
      } else {
        const created = await dbQuery<ExtendedApplicationRow>(
          dbFrom("applications").insert(payload).select("*").single(),
        );
        setExistingApp(created);
      }
      toast.success("Application draft saved to your account.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save draft.");
    } finally {
      setSavingDraft(false);
    }
  }

  async function submit() {
    if (!validate(Object.keys(empty) as Field[])) return;
    const d = applicationSchema.parse(form);
    setSending(true);
    try {
      const payload = {
        full_name: d.full_name,
        email: d.email,
        year_of_study: d.year_of_study,
        department: d.department || null,
        preferred_domain_id: d.preferred_domain_id || null,
        skills: d.skills,
        interests: d.interests,
        github_url: d.github_url || null,
        portfolio_url: d.portfolio_url || null,
        previous_work: d.previous_work || null,
        why_join: d.why_join,
        learning_goals: d.learning_goals || null,
        challenge_prompt: challengePrompt,
        challenge_answer: d.challenge_answer,
        consent_given: d.consent_given,
        status: "submitted",
        ...(user ? { user_id: user.id } : {}),
      };

      if (user && existingApp?.status === "draft") {
        const { error } = await dbFrom("applications").update(payload).eq("id", existingApp.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await dbFrom("applications").insert(payload);
        if (error) throw error;
      }

      localStorage.removeItem(DRAFT_STORAGE_KEY);
      setDone(true);
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "";
      const code =
        err && typeof err === "object" && "code" in err
          ? String((err as { code: unknown }).code)
          : "";
      if (code === "23505" || message.toLowerCase().includes("duplicate")) {
        toast.error(
          "An active application for this account or email already exists. Check your Dashboard for status.",
        );
      } else if (code === "42501" || message.toLowerCase().includes("row-level security")) {
        toast.error("Please sign in first or ensure all consent & fields are valid.", {
          action: { label: "Sign in", onClick: () => navigate({ to: "/auth" }) },
        });
      } else {
        toast.error("Your application didn't submit. Please verify all fields and try again.");
      }
    } finally {
      setSending(false);
    }
  }

  if (recruitment && recruitment.is_open === false) {
    return (
      <>
        <PageHeader
          eyebrow="recruitment"
          title="Applications paused between cycles"
          intro="The current cohort window is closed while reviews wrap up. Join our updates list in the footer to get notified for the next intake."
        />
      </>
    );
  }

  if (existingApp && existingApp.status !== "draft") {
    return (
      <>
        <PageHeader
          eyebrow={`recruitment · ${recruitment?.season ?? "2026-27"}`}
          title="Application on file"
          intro="You already have an active recruitment record linked to your account."
        />
        <div className="mx-auto max-w-2xl px-4 py-12">
          <div className="rounded-md border border-primary/40 bg-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold">{existingApp.full_name}</h2>
              <Badge className="font-mono text-xs uppercase">
                {existingApp.status.replace("_", " ")}
              </Badge>
            </div>
            <p className="mt-2 font-mono text-xs text-muted-foreground">
              Submitted {formatKolkataDateTime(existingApp.created_at)}
            </p>
            {existingApp.interview_at && (
              <div className="mt-4 rounded-sm border border-accent/40 bg-background p-4">
                <p className="font-mono text-xs uppercase text-accent">Interview Scheduled</p>
                <p className="mt-1 text-sm">{formatKolkataDateTime(existingApp.interview_at)}</p>
                {existingApp.interview_link && (
                  <a
                    href={existingApp.interview_link}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-block font-mono text-xs text-primary underline"
                  >
                    Join Interview Link →
                  </a>
                )}
              </div>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/dashboard">View in Dashboard</Link>
              </Button>
            </div>
          </div>
        </div>
      </>
    );
  }

  const field = (
    k: Exclude<Field, "interests" | "consent_given" | "preferred_domain_id">,
    label: string,
    opts: { area?: boolean; placeholder?: string; type?: string; autoComplete?: string } = {},
  ) => (
    <div className="space-y-2">
      <Label htmlFor={k}>{label}</Label>
      {opts.area ? (
        <Textarea
          id={k}
          name={k}
          rows={k === "challenge_answer" ? 8 : 5}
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
        eyebrow={`recruitment · ${recruitment?.season ?? "2026-27"}`}
        title="Apply to Tantal"
        intro="Four structured steps covering your academics, builder work, learning goals, and a practical engineering challenge."
      />
      <div className="mx-auto max-w-2xl px-4 py-12">
        {!user && !done && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card/80 p-4 text-xs">
            <span className="text-muted-foreground">
              Sign in first to save cloud drafts and track interview &amp; review updates live.
            </span>
            <Button asChild size="sm" variant="outline">
              <Link to="/auth">Sign in / Register</Link>
            </Button>
          </div>
        )}

        {done ? (
          <div className="rounded-md border border-primary/50 bg-card p-10 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-primary" />
            <h2 className="mt-4 text-2xl font-bold">Application submitted</h2>
            <p className="mt-2 text-muted-foreground">
              Reviewers evaluate applications across problem-solving, learning potential, and craft.
              Updates appear in your Dashboard and via {form.email}.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              {user ? (
                <Button asChild>
                  <Link to="/dashboard">Open Dashboard</Link>
                </Button>
              ) : (
                <Button asChild variant="outline">
                  <Link to="/auth">Create account with {form.email} to track status</Link>
                </Button>
              )}
            </div>
          </div>
        ) : (
          <>
            <ol className="mb-8 grid grid-cols-4 gap-2">
              {steps.map((s, i) => (
                <li
                  key={s.title}
                  className={`border-t-2 pt-2 font-mono text-xs ${
                    i <= step
                      ? "border-primary text-primary"
                      : "border-border text-muted-foreground"
                  }`}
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
                  <div className="grid gap-4 sm:grid-cols-2">
                    {field("year_of_study", "Academic year", {
                      placeholder: "2nd year B.Tech",
                      autoComplete: "off",
                    })}
                    {field("department", "Department / Branch", {
                      placeholder: "Computer Science",
                      autoComplete: "off",
                    })}
                  </div>
                  {domains.length > 0 && (
                    <div className="space-y-2">
                      <Label htmlFor="pref-domain">Primary Domain Interest</Label>
                      <select
                        id="pref-domain"
                        value={form.preferred_domain_id}
                        onChange={(e) => setForm({ ...form, preferred_domain_id: e.target.value })}
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                      >
                        <option value="">Undecided / Exploring</option>
                        {domains.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}

              {step === 1 && (
                <>
                  {field("skills", "Technical or design skills", {
                    placeholder: "React, Python, PCB design, Figma…",
                    autoComplete: "off",
                  })}
                  <div className="space-y-2">
                    <Label htmlFor="interest-input">Areas of interest</Label>
                    <div className="flex gap-2">
                      <Input
                        id="interest-input"
                        value={interestDraft}
                        placeholder="e.g. Distributed Systems, Hackathons, Open Source"
                        onChange={(e) => setInterestDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addInterest();
                          }
                        }}
                      />
                      <Button type="button" variant="outline" onClick={addInterest}>
                        <Plus className="h-4 w-4" />
                        Add
                      </Button>
                    </div>
                    {form.interests.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {form.interests.map((tag) => (
                          <Badge key={tag} variant="secondary" className="gap-1 font-mono text-xs">
                            {tag}
                            <button
                              type="button"
                              aria-label={`Remove ${tag}`}
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  interests: prev.interests.filter((x) => x !== tag),
                                }))
                              }
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {field("github_url", "GitHub (optional)", {
                      placeholder: "https://github.com/you",
                      autoComplete: "url",
                    })}
                    {field("portfolio_url", "Portfolio (optional)", {
                      placeholder: "https://…",
                      autoComplete: "url",
                    })}
                  </div>
                  {field("previous_work", "Previous projects or work (optional)", {
                    area: true,
                    placeholder: "Highlight something you built, researched, or shipped…",
                  })}
                </>
              )}

              {step === 2 && (
                <>
                  {field("why_join", "Why do you want to join Tantal?", { area: true })}
                  {field("learning_goals", "What skills or outcomes do you want to develop?", {
                    area: true,
                    placeholder:
                      "e.g. Ship full-stack systems, win SIH, prepare for systems internships…",
                  })}
                </>
              )}

              {step === 3 && (
                <>
                  <div className="rounded-sm border border-accent/40 bg-background p-4 font-mono text-sm">
                    <p className="text-accent">// {recruitment?.challenge_title ?? "challenge"}</p>
                    <p className="mt-2 leading-relaxed">{challengePrompt}</p>
                  </div>
                  {field("challenge_answer", "Your engineering / analytical response", {
                    area: true,
                  })}

                  <label
                    htmlFor="apply-consent"
                    className="flex cursor-pointer items-start gap-2.5 rounded-sm border border-border bg-background/60 p-3 text-xs text-muted-foreground"
                  >
                    <input
                      id="apply-consent"
                      type="checkbox"
                      checked={form.consent_given}
                      onChange={(e) => setForm({ ...form, consent_given: e.target.checked })}
                      className="mt-0.5 h-4 w-4 rounded accent-primary"
                    />
                    <span>
                      <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-primary" />I consent to
                      Tantal Club reviewers processing my application responses solely for
                      recruitment and member onboarding.
                    </span>
                  </label>
                  {errors.consent_given && (
                    <p className="text-sm text-destructive">{errors.consent_given}</p>
                  )}
                </>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <Button variant="outline" onClick={() => setStep(step - 1)} disabled={step === 0}>
                Back
              </Button>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="ghost" disabled={savingDraft} onClick={saveDraft}>
                  <Save className="h-4 w-4" />
                  {savingDraft ? "Saving…" : "Save draft"}
                </Button>
                {step < steps.length - 1 ? (
                  <Button onClick={() => validate(current.fields) && setStep(step + 1)}>
                    Next
                  </Button>
                ) : (
                  <Button onClick={submit} disabled={sending} className="glow">
                    {sending ? "Submitting…" : "Submit application"}
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
