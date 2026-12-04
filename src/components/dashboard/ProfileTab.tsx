import { useEffect, useState } from "react";
import { Plus, Save, Shield, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useUpdateProfile, type ProfileRow } from "@/lib/dashboard";
import { profileSchema, type ProfileInput } from "@/lib/forms";

function toFormState(profile: ProfileRow): ProfileInput {
  return {
    display_name: profile.display_name,
    year_branch: profile.year_branch ?? "",
    bio: profile.bio ?? "",
    skills: profile.skills ?? [],
    github_url: profile.github_url ?? "",
    portfolio_url: profile.portfolio_url ?? "",
    linkedin_url: profile.linkedin_url ?? "",
    show_name: profile.show_name,
    show_photo: profile.show_photo,
    show_links: profile.show_links,
  };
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
  const [form, setForm] = useState<ProfileInput>(() => toFormState(profile));
  const [skillDraft, setSkillDraft] = useState("");
  const [errors, setErrors] = useState<Partial<Record<keyof ProfileInput, string>>>({});
  const updateProfile = useUpdateProfile(userId);

  useEffect(() => {
    setForm(toFormState(profile));
  }, [profile]);

  function addSkill() {
    const clean = skillDraft.trim();
    if (!clean) return;
    if (form.skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSkillDraft("");
      return;
    }
    if (form.skills.length >= 20) {
      toast.error("You can list up to 20 skills.");
      return;
    }
    setForm((prev) => ({ ...prev, skills: [...prev.skills, clean] }));
    setSkillDraft("");
  }

  function removeSkill(target: string) {
    setForm((prev) => ({ ...prev, skills: prev.skills.filter((s) => s !== target) }));
  }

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
      await updateProfile.mutateAsync(parsed.data);
      toast.success("Profile updated and synced.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save profile.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-[1.5fr_1fr]" noValidate>
      <div className="space-y-5 rounded-md border border-border bg-card p-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-primary">// identity</p>
          <h2 className="mt-1 text-xl font-bold">Public &amp; Club Profile</h2>
          {email && <p className="mt-1 font-mono text-xs text-muted-foreground">{email}</p>}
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
            <Label htmlFor="prof-year">Year &amp; branch</Label>
            <Input
              id="prof-year"
              name="year_branch"
              placeholder="2nd year, CSE"
              value={form.year_branch}
              onChange={(e) => setForm({ ...form, year_branch: e.target.value })}
              aria-invalid={!!errors.year_branch}
            />
            {errors.year_branch && <p className="text-xs text-destructive">{errors.year_branch}</p>}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="prof-bio">Bio</Label>
          <Textarea
            id="prof-bio"
            name="bio"
            rows={4}
            placeholder="What are you building, learning, or competing in?"
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            aria-invalid={!!errors.bio}
          />
          {errors.bio && <p className="text-xs text-destructive">{errors.bio}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="prof-skill-input">Skills</Label>
          <div className="flex gap-2">
            <Input
              id="prof-skill-input"
              value={skillDraft}
              placeholder="Add a skill (e.g. React, Rust, PyTorch)"
              onChange={(e) => setSkillDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSkill();
                }
              }}
            />
            <Button type="button" variant="outline" onClick={addSkill}>
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </div>
          {form.skills.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-2">
              {form.skills.map((skill) => (
                <Badge key={skill} variant="secondary" className="gap-1.5 font-mono text-xs">
                  {skill}
                  <button
                    type="button"
                    aria-label={`Remove ${skill}`}
                    onClick={() => removeSkill(skill)}
                    className="rounded-full hover:text-destructive"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          ) : (
            <p className="pt-1 font-mono text-xs text-muted-foreground">No skills added yet.</p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="prof-github">GitHub URL</Label>
            <Input
              id="prof-github"
              name="github_url"
              autoComplete="url"
              placeholder="https://github.com/..."
              value={form.github_url}
              onChange={(e) => setForm({ ...form, github_url: e.target.value })}
              aria-invalid={!!errors.github_url}
            />
            {errors.github_url && <p className="text-xs text-destructive">{errors.github_url}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="prof-portfolio">Portfolio URL</Label>
            <Input
              id="prof-portfolio"
              name="portfolio_url"
              autoComplete="url"
              placeholder="https://..."
              value={form.portfolio_url}
              onChange={(e) => setForm({ ...form, portfolio_url: e.target.value })}
              aria-invalid={!!errors.portfolio_url}
            />
            {errors.portfolio_url && (
              <p className="text-xs text-destructive">{errors.portfolio_url}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="prof-linkedin">LinkedIn URL</Label>
            <Input
              id="prof-linkedin"
              name="linkedin_url"
              autoComplete="url"
              placeholder="https://linkedin.com/in/..."
              value={form.linkedin_url}
              onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })}
              aria-invalid={!!errors.linkedin_url}
            />
            {errors.linkedin_url && (
              <p className="text-xs text-destructive">{errors.linkedin_url}</p>
            )}
          </div>
        </div>

        <div className="pt-2">
          <Button type="submit" disabled={updateProfile.isPending} className="glow">
            <Save className="h-4 w-4" />
            {updateProfile.isPending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>

      <div className="space-y-5">
        <div className="rounded-md border border-border bg-card p-6">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-accent">
            <Shield className="h-4 w-4" />
            <span>Leaderboard Privacy</span>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Control what appears publicly on the Tantal Leaderboard. Your email is never shown.
          </p>

          <div className="mt-5 space-y-4">
            {(
              [
                ["show_name", "Show my display name", "Display your name instead of anonymous."],
                ["show_photo", "Show my profile photo", "Display your avatar on the directory."],
                [
                  "show_links",
                  "Show my social links",
                  "Expose GitHub, Portfolio, and LinkedIn links.",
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

          {isGuest && (
            <p className="mt-4 rounded-sm border border-primary/30 bg-primary/5 p-3 font-mono text-xs text-muted-foreground">
              Guest accounts are hidden from the public leaderboard until promoted to{" "}
              <span className="text-primary">member</span>.
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
