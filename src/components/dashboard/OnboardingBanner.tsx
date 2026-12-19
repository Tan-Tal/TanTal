import { useEffect, useState } from "react";
import { Save, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useUpdateProfile, type ProfileRow } from "@/lib/dashboard";
import { profileSchema } from "@/lib/forms";
import { useDomains } from "@/lib/live-club-data";

function onboardingDismissKey(userId: string): string {
  return `tantal-onboarding-dismissed:${userId}`;
}

function readDismissed(userId: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(onboardingDismissKey(userId)) === "1";
  } catch {
    return false;
  }
}

export function OnboardingBanner({
  profile,
  userId,
}: {
  profile: ProfileRow | null | undefined;
  userId: string;
}) {
  const { data: domains = [] } = useDomains();
  const updateProfile = useUpdateProfile(userId);

  const [dismissed, setDismissed] = useState<boolean>(() => readDismissed(userId));
  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [primaryDomainId, setPrimaryDomainId] = useState(profile?.primary_domain_id ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [showOnLeaderboard, setShowOnLeaderboard] = useState<boolean>(
    Boolean(profile?.show_name && profile?.show_photo),
  );

  useEffect(() => {
    setDismissed(readDismissed(userId));
  }, [userId]);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.display_name ?? "");
    setPrimaryDomainId(profile.primary_domain_id ?? "");
    setBio(profile.bio ?? "");
    setShowOnLeaderboard(Boolean(profile.show_name && profile.show_photo));
  }, [profile]);

  if (!profile || dismissed) return null;

  const needsSetup = !profile.bio?.trim() || !profile.primary_domain_id;
  if (!needsSetup) return null;

  function handleDismiss() {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(onboardingDismissKey(userId), "1");
      } catch {
        // Ignore storage errors in private browsing
      }
    }
    setDismissed(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;

    const candidate = {
      display_name: displayName,
      headline: profile.headline ?? "",
      year_branch: profile.year_branch ?? "",
      department: profile.department ?? "",
      primary_domain_id: primaryDomainId,
      bio,
      skills: profile.skills ?? [],
      interests: profile.interests ?? [],
      career_interests: profile.career_interests ?? [],
      learning_objectives: profile.learning_objectives ?? [],
      certifications: profile.certifications ?? [],
      competitions: profile.competitions ?? [],
      github_url: profile.github_url ?? "",
      portfolio_url: profile.portfolio_url ?? "",
      linkedin_url: profile.linkedin_url ?? "",
      show_name: showOnLeaderboard,
      show_photo: showOnLeaderboard,
      show_links: profile.show_links,
      is_portfolio_public: profile.is_portfolio_public ?? false,
    };

    const parsed = profileSchema.safeParse(candidate);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please complete your profile details.");
      return;
    }

    try {
      await updateProfile.mutateAsync({
        ...parsed.data,
        avatar_url: profile.avatar_url ?? null,
      });
      toast.success("Member profile saved!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save profile setup.");
    }
  }

  return (
    <section
      aria-label="Complete your member onboarding"
      className="mb-8 rounded-md border border-primary/40 bg-card p-5 shadow-sm"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            Quick Member Setup
          </p>
          <h2 className="text-lg font-bold tracking-tight">Finish your Tantal Club builder card</h2>
          <p className="text-sm text-muted-foreground">
            Pick your primary domain and add a 1-line bio so teammates can discover your skills.
          </p>
        </div>

        <Button
          type="button"
          size="icon"
          variant="ghost"
          onClick={handleDismiss}
          aria-label="Dismiss setup banner"
          className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 grid gap-4 md:grid-cols-12">
        <div className="md:col-span-3">
          <Label htmlFor="onboarding-display-name" className="text-xs font-mono uppercase">
            Display Name
          </Label>
          <Input
            id="onboarding-display-name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your name"
            className="mt-1"
            maxLength={100}
          />
        </div>

        <div className="md:col-span-4">
          <Label htmlFor="onboarding-domain" className="text-xs font-mono uppercase">
            Primary Domain
          </Label>
          <select
            id="onboarding-domain"
            value={primaryDomainId}
            onChange={(e) => setPrimaryDomainId(e.target.value)}
            className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Select a domain...</option>
            {domains.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-5">
          <Label htmlFor="onboarding-bio" className="text-xs font-mono uppercase">
            1-Line Bio
          </Label>
          <Input
            id="onboarding-bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Full-stack builder focused on systems & AI..."
            className="mt-1"
            maxLength={1000}
          />
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-sm border border-border/70 bg-background/50 p-3 sm:flex-row sm:items-center md:col-span-12">
          <div className="flex items-center gap-3">
            <Switch
              id="onboarding-visibility"
              checked={showOnLeaderboard}
              onCheckedChange={setShowOnLeaderboard}
            />
            <Label htmlFor="onboarding-visibility" className="cursor-pointer text-sm">
              Show my profile on the Club Leaderboard &amp; Directory
            </Label>
          </div>

          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={handleDismiss}>
              Skip for now
            </Button>
            <Button type="submit" size="sm" disabled={updateProfile.isPending}>
              <Save className="mr-1.5 h-3.5 w-3.5" />
              {updateProfile.isPending ? "Saving..." : "Save Profile"}
            </Button>
          </div>
        </div>
      </form>
    </section>
  );
}
