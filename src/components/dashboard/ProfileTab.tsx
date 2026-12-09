import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Award,
  CheckCircle2,
  ExternalLink,
  Plus,
  Save,
  Shield,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  useDeleteMemberSkill,
  useMySkills,
  useSkillCatalog,
  useUpdateProfile,
  useUpsertMemberSkill,
  type ProfileRow,
} from "@/lib/dashboard";
import { memberSkillSchema, profileSchema, type ProfileInput } from "@/lib/forms";
import { useDomains } from "@/lib/live-club-data";
import type { MemberSkillRow } from "@/lib/platform-types";

type FormState = ProfileInput & { avatar_url: string };

function toFormState(profile: ProfileRow): FormState {
  return {
    display_name: profile.display_name,
    headline: profile.headline ?? "",
    avatar_url: profile.avatar_url ?? "",
    year_branch: profile.year_branch ?? "",
    department: profile.department ?? "",
    primary_domain_id: profile.primary_domain_id ?? "",
    bio: profile.bio ?? "",
    skills: profile.skills ?? [],
    interests: profile.interests ?? [],
    career_interests: profile.career_interests ?? [],
    learning_objectives: profile.learning_objectives ?? [],
    certifications: profile.certifications ?? [],
    competitions: profile.competitions ?? [],
    github_url: profile.github_url ?? "",
    portfolio_url: profile.portfolio_url ?? "",
    linkedin_url: profile.linkedin_url ?? "",
    show_name: profile.show_name,
    show_photo: profile.show_photo,
    show_links: profile.show_links,
    is_portfolio_public: profile.is_portfolio_public ?? false,
  };
}

function TagArrayField({
  id,
  label,
  placeholder,
  values,
  max,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  values: string[];
  max: number;
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState("");

  function add() {
    const clean = draft.trim();
    if (!clean) return;
    if (values.some((v) => v.toLowerCase() === clean.toLowerCase())) {
      setDraft("");
      return;
    }
    if (values.length >= max) {
      toast.error(`Maximum ${max} entries allowed.`);
      return;
    }
    onChange([...values, clean]);
    setDraft("");
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <Button type="button" variant="outline" size="sm" onClick={add}>
          <Plus className="h-4 w-4" />
          Add
        </Button>
      </div>
      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {values.map((item) => (
            <Badge key={item} variant="secondary" className="gap-1 font-mono text-xs">
              {item}
              <button
                type="button"
                aria-label={`Remove ${item}`}
                onClick={() => onChange(values.filter((v) => v !== item))}
                className="rounded-full hover:text-destructive"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProfileTab({
  profile,
  userId,
  email,
  isGuest,
}: {
  profile: ProfileRow;
  userId: string;
  email: string | undefined;
  isGuest: boolean;
}) {
  const [form, setForm] = useState<FormState>(() => toFormState(profile));
  const [errors, setErrors] = useState<Partial<Record<keyof ProfileInput, string>>>({});
  const updateProfile = useUpdateProfile(userId);
  const { data: domains = [] } = useDomains();

  const { data: skillCatalog = [] } = useSkillCatalog();
  const { data: memberSkills = [] } = useMySkills(userId);
  const upsertSkill = useUpsertMemberSkill(userId);
  const deleteSkill = useDeleteMemberSkill(userId);

  const [evSkillId, setEvSkillId] = useState("");
  const [evProf, setEvProf] = useState<MemberSkillRow["proficiency"]>("intermediate");
  const [evType, setEvType] =
    useState<Exclude<MemberSkillRow["evidence_type"], "mentor_verified">>("project");
  const [evUrl, setEvUrl] = useState("");
  const [evNotes, setEvNotes] = useState("");

  useEffect(() => {
    setForm(toFormState(profile));
  }, [profile]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = profileSchema.safeParse(form);
    if (!parsed.success) {
      const nextErrs: Partial<Record<keyof ProfileInput, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof ProfileInput;
        if (!nextErrs[key]) nextErrs[key] = issue.message;
      }
      setErrors(nextErrs);
      toast.error(parsed.error.issues[0]?.message ?? "Please check your profile fields.");
      return;
    }
    setErrors({});
    try {
      await updateProfile.mutateAsync({
        ...parsed.data,
        avatar_url: form.avatar_url.trim() || null,
      });
      toast.success("Profile and portfolio settings saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save profile.");
    }
  }

  async function addEvidenceSkill(e: React.FormEvent) {
    e.preventDefault();
    const parsed = memberSkillSchema.safeParse({
      skill_id: evSkillId,
      proficiency: evProf,
      evidence_type: evType,
      evidence_url: evUrl,
      evidence_notes: evNotes,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Select a skill and valid URL.");
      return;
    }
    try {
      await upsertSkill.mutateAsync(parsed.data);
      toast.success("Skill evidence recorded.");
      setEvUrl("");
      setEvNotes("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save skill.");
    }
  }

  const portfolioIdentifier = profile.member_code || userId;

  return (
    <div className="space-y-8">
      <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-[1.5fr_1fr]" noValidate>
        <div className="space-y-5 rounded-md border border-border bg-card p-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-primary">
              // identity &amp; career profile
            </p>
            <h2 className="mt-1 text-xl font-bold">Public &amp; Club Profile</h2>
            <p className="mt-1 font-mono text-xs text-muted-foreground">
              {[email, profile.member_code, `Status: ${profile.membership_status}`]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="prof-name">Display name</Label>
              <Input
                id="prof-name"
                name="display_name"
                autoComplete="name"
                value={form.display_name}
                onChange={(e) => setForm({ ...form, display_name: e.target.value })}
                aria-invalid={!!errors.display_name}
              />
              {errors.display_name && (
                <p className="text-xs text-destructive">{errors.display_name}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="prof-headline">Headline</Label>
              <Input
                id="prof-headline"
                name="headline"
                placeholder="Systems & Full-Stack Builder · SIH Finalist"
                value={form.headline}
                onChange={(e) => setForm({ ...form, headline: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="prof-year">Academic year</Label>
              <Input
                id="prof-year"
                name="year_branch"
                placeholder="3rd year B.Tech"
                value={form.year_branch}
                onChange={(e) => setForm({ ...form, year_branch: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="prof-dept">Department / Branch</Label>
              <Input
                id="prof-dept"
                name="department"
                placeholder="Computer Science & Engineering"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="prof-domain">Primary Domain</Label>
              <select
                id="prof-domain"
                value={form.primary_domain_id}
                onChange={(e) => setForm({ ...form, primary_domain_id: e.target.value })}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Select primary domain</option>
                {domains.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="prof-avatar">Profile Photo URL (optional)</Label>
              <Input
                id="prof-avatar"
                placeholder="https://avatars.githubusercontent.com/..."
                value={form.avatar_url}
                onChange={(e) => setForm({ ...form, avatar_url: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="prof-bio">Personal Introduction &amp; Bio</Label>
            <Textarea
              id="prof-bio"
              name="bio"
              rows={4}
              placeholder="What are you building, researching, or targeting in your career?"
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
            />
          </div>

          <TagArrayField
            id="prof-skills"
            label="Quick Skill Tags"
            placeholder="e.g. React, Rust, PyTorch"
            values={form.skills}
            max={20}
            onChange={(skills) => setForm({ ...form, skills })}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <TagArrayField
              id="prof-career"
              label="Career Interests"
              placeholder="e.g. Backend SWE, ML Research, Founder"
              values={form.career_interests}
              max={10}
              onChange={(career_interests) => setForm({ ...form, career_interests })}
            />
            <TagArrayField
              id="prof-goals"
              label="Learning Objectives"
              placeholder="e.g. Master distributed caching, Lead a project"
              values={form.learning_objectives}
              max={10}
              onChange={(learning_objectives) => setForm({ ...form, learning_objectives })}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TagArrayField
              id="prof-certs"
              label="Certifications"
              placeholder="e.g. AWS Cloud Practitioner"
              values={form.certifications}
              max={15}
              onChange={(certifications) => setForm({ ...form, certifications })}
            />
            <TagArrayField
              id="prof-comps"
              label="Competitions Participated"
              placeholder="e.g. Smart India Hackathon 2026"
              values={form.competitions}
              max={15}
              onChange={(competitions) => setForm({ ...form, competitions })}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="prof-github">GitHub URL</Label>
              <Input
                id="prof-github"
                value={form.github_url}
                placeholder="https://github.com/..."
                onChange={(e) => setForm({ ...form, github_url: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prof-portfolio">Website URL</Label>
              <Input
                id="prof-portfolio"
                value={form.portfolio_url}
                placeholder="https://..."
                onChange={(e) => setForm({ ...form, portfolio_url: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prof-linkedin">LinkedIn URL</Label>
              <Input
                id="prof-linkedin"
                value={form.linkedin_url}
                placeholder="https://linkedin.com/in/..."
                onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })}
              />
            </div>
          </div>

          <Button type="submit" disabled={updateProfile.isPending} className="glow">
            <Save className="h-4 w-4" />
            {updateProfile.isPending ? "Saving…" : "Save profile & portfolio"}
          </Button>
        </div>

        <div className="space-y-5">
          <div className="rounded-md border border-border bg-card p-6">
            <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-accent">
              <Shield className="h-4 w-4" />
              <span>Privacy &amp; Public Portfolio</span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Your email and private administrative records are never exposed publicly.
            </p>

            <div className="mt-5 space-y-3">
              {(
                [
                  ["show_name", "Show name on Leaderboard", "Display your name publicly."],
                  ["show_photo", "Show avatar on Leaderboard", "Display your photo publicly."],
                  ["show_links", "Show social links", "Expose GitHub, LinkedIn & Website."],
                  [
                    "is_portfolio_public",
                    "Publish Public Portfolio",
                    "Enable shareable /portfolio profile page.",
                  ],
                ] as const
              ).map(([key, title, desc]) => (
                <div
                  key={key}
                  className="flex items-start justify-between gap-4 rounded-sm border border-border/70 bg-background/60 p-3"
                >
                  <div>
                    <Label htmlFor={`priv-${key}`} className="cursor-pointer font-medium">
                      {title}
                    </Label>
                    <p className="mt-0.5 text-xs text-muted-foreground">{desc}</p>
                  </div>
                  <Switch
                    id={`priv-${key}`}
                    checked={form[key]}
                    onCheckedChange={(checked) => setForm({ ...form, [key]: checked })}
                  />
                </div>
              ))}
            </div>

            {form.is_portfolio_public && !isGuest && (
              <Button asChild variant="outline" size="sm" className="mt-4 w-full">
                <Link to="/portfolio/$id" params={{ id: portfolioIdentifier }}>
                  View Shareable Portfolio <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </Button>
            )}

            {isGuest && (
              <p className="mt-4 rounded-sm border border-primary/30 bg-primary/5 p-3 font-mono text-xs text-muted-foreground">
                Public leaderboard and shareable portfolios activate once an account holds{" "}
                <span className="text-primary">member</span> status.
              </p>
            )}
          </div>
        </div>
      </form>

      <section className="rounded-md border border-border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-primary">
              // evidence-based skills
            </p>
            <h3 className="mt-1 text-lg font-bold">Skill Verification Matrix</h3>
            <p className="text-xs text-muted-foreground">
              Self-reported skills remain labeled &ldquo;self reported&rdquo; until backed by
              artifacts or verified by a mentor / domain lead.
            </p>
          </div>
        </div>

        <form
          onSubmit={addEvidenceSkill}
          className="mt-5 grid gap-3 rounded-sm border border-border bg-background/50 p-4 md:grid-cols-5"
        >
          <select
            aria-label="Skill"
            value={evSkillId}
            onChange={(e) => setEvSkillId(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Select skill…</option>
            {skillCatalog.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.category})
              </option>
            ))}
          </select>
          <select
            aria-label="Proficiency"
            value={evProf}
            onChange={(e) => setEvProf(e.target.value as MemberSkillRow["proficiency"])}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
          <select
            aria-label="Evidence source"
            value={evType}
            onChange={(e) =>
              setEvType(
                e.target.value as Exclude<MemberSkillRow["evidence_type"], "mentor_verified">,
              )
            }
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="self_reported">Self-reported</option>
            <option value="project">Project proof</option>
            <option value="challenge">Challenge solution</option>
            <option value="certification">Certification</option>
            <option value="competition">Competition result</option>
          </select>
          <Input
            placeholder="Proof URL (GitHub/cert/demo)"
            value={evUrl}
            onChange={(e) => setEvUrl(e.target.value)}
          />
          <Button type="submit" size="sm" disabled={upsertSkill.isPending}>
            <Plus className="h-4 w-4" />
            Save skill
          </Button>
        </form>

        {memberSkills.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {memberSkills.map((ms) => (
              <div
                key={ms.id}
                className="flex items-start justify-between gap-2 rounded-sm border border-border bg-background/60 p-3.5"
              >
                <div>
                  <p className="font-semibold">{ms.skills?.name ?? "Skill"}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className="font-mono text-[10px] capitalize">
                      {ms.proficiency}
                    </Badge>
                    <Badge
                      variant={ms.evidence_type === "mentor_verified" ? "default" : "secondary"}
                      className="gap-1 font-mono text-[10px] capitalize"
                    >
                      {ms.evidence_type === "mentor_verified" ? (
                        <ShieldCheck className="h-3 w-3" />
                      ) : (
                        <Award className="h-3 w-3" />
                      )}
                      {ms.evidence_type.replace("_", " ")}
                    </Badge>
                  </div>
                  {ms.evidence_url && (
                    <a
                      href={ms.evidence_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 font-mono text-[11px] text-primary hover:underline"
                    >
                      <CheckCircle2 className="h-3 w-3" /> View proof
                    </a>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => deleteSkill.mutate(ms.id)}
                  aria-label="Remove skill"
                >
                  <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
