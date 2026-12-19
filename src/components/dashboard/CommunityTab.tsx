import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, Megaphone, Pin, Save } from "lucide-react";
import { toast } from "sonner";
import { DiscussionFeed } from "@/components/community/DiscussionFeed";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  useNotificationPreferences,
  useSaveNotificationPreferences,
  useScopedAnnouncements,
} from "@/lib/dashboard";
import { formatKolkataDateTime } from "@/lib/datetime";
import type { NotificationPreferenceRow } from "@/lib/platform-types";

type PrefState = Omit<NotificationPreferenceRow, "user_id" | "updated_at">;

const DEFAULT_PREFS: PrefState = {
  announcements: true,
  tasks: true,
  events: true,
  applications: true,
  projects: true,
  mentorship: true,
  achievements: true,
  email_enabled: true,
};

const PREF_LABELS: { key: keyof PrefState; label: string }[] = [
  { key: "announcements", label: "Club announcements" },
  { key: "tasks", label: "Project task assignments" },
  { key: "events", label: "Event reminders" },
  { key: "applications", label: "Application updates" },
  { key: "projects", label: "Project join updates" },
  { key: "mentorship", label: "Mentorship activity" },
  { key: "achievements", label: "Badges & points awards" },
  { key: "email_enabled", label: "Send email notifications when enabled" },
];

export function CommunityTab({
  userId,
  isMember: _isMember,
}: {
  userId: string;
  isMember?: boolean;
}) {
  const { data: announcements = [] } = useScopedAnnouncements(true);
  const { data: prefsRow } = useNotificationPreferences(userId);
  const savePrefs = useSaveNotificationPreferences(userId);
  const [prefs, setPrefs] = useState<PrefState>(DEFAULT_PREFS);

  useEffect(() => {
    if (!prefsRow) return;
    setPrefs({
      announcements: prefsRow.announcements,
      tasks: prefsRow.tasks,
      events: prefsRow.events,
      applications: prefsRow.applications,
      projects: prefsRow.projects,
      mentorship: prefsRow.mentorship,
      achievements: prefsRow.achievements,
      email_enabled: prefsRow.email_enabled,
    });
  }, [prefsRow]);

  async function handleSavePrefs() {
    try {
      await savePrefs.mutateAsync(prefs);
      toast.success("Notification preferences saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save preferences");
    }
  }

  return (
    <div className="space-y-8">
      {/* Club Announcements */}
      <section className="rounded-md border border-border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary">
            <Megaphone className="h-4 w-4" />
            Club Announcements
          </h2>
          <Link
            to="/community"
            className="font-mono text-xs text-muted-foreground hover:text-primary hover:underline"
          >
            Open public Community Hub →
          </Link>
        </div>

        {announcements.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            No published announcements right now.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {announcements.map((a) => (
              <li
                key={a.id}
                className="rounded-sm border border-border/70 bg-background/50 p-4 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {a.is_pinned && (
                      <Badge variant="default" className="gap-1 font-mono text-[10px]">
                        <Pin className="h-3 w-3" />
                        Pinned
                      </Badge>
                    )}
                    <Badge variant="outline" className="font-mono text-[10px] capitalize">
                      {a.target_scope}
                    </Badge>
                    <span className="font-semibold">{a.title}</span>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">
                    {formatKolkataDateTime(a.published_at)}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-muted-foreground">{a.body}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Interactive Discussions open to ALL signed-in accounts */}
      <DiscussionFeed authRedirectPath="/dashboard" contextLabel="Member Discussions" />

      {/* Notification Preferences */}
      <section className="rounded-md border border-border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary">
            <Bell className="h-4 w-4" />
            Notification Preferences
          </h2>
          <Button type="button" size="sm" onClick={handleSavePrefs} disabled={savePrefs.isPending}>
            <Save className="mr-1.5 h-3.5 w-3.5" />
            {savePrefs.isPending ? "Saving..." : "Save Preferences"}
          </Button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {PREF_LABELS.map(({ key, label }) => (
            <label
              key={key}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-sm border border-border/70 bg-background/50 p-3 text-sm"
            >
              <span>{label}</span>
              <Switch
                checked={prefs[key]}
                onCheckedChange={(checked) => setPrefs((prev) => ({ ...prev, [key]: checked }))}
              />
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
