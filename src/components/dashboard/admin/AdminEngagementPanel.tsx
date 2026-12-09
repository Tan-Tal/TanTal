import { useEffect, useState } from "react";
import { Award, Coins, Mail, Megaphone, RotateCcw, Save, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { GridSkeleton } from "@/components/site/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useAdminMembers,
  useAwardPoints,
  useContactMessages,
  useCreateAnnouncement,
  useNewsletterSubscribers,
  useReversePointsEntry,
  useSavePlatformSetting,
} from "@/lib/dashboard";
import { formatKolkataDateTime } from "@/lib/datetime";
import { dbFrom, dbQuery } from "@/lib/db";
import { announcementSchema, pointsAwardSchema } from "@/lib/forms";
import { usePlatformSettings } from "@/lib/live-club-data";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AnnouncementRow, PointsLedgerRow } from "@/lib/platform-types";

export function AdminEngagementPanel({ actorId, isStaff }: { actorId: string; isStaff: boolean }) {
  const qc = useQueryClient();
  const members = useAdminMembers(true, isStaff);
  const messages = useContactMessages(isStaff);
  const subscribers = useNewsletterSubscribers(isStaff);
  const { data: settings } = usePlatformSettings();

  const createAnnouncement = useCreateAnnouncement(actorId);
  const awardPoints = useAwardPoints();
  const reversePoints = useReversePointsEntry();
  const saveSetting = useSavePlatformSetting(actorId);

  const ledgerQuery = useQuery({
    queryKey: ["admin-points-ledger"],
    enabled: isStaff,
    queryFn: async () =>
      await dbQuery<PointsLedgerRow[]>(
        dbFrom("points_ledger").select("*").order("created_at", { ascending: false }).limit(25),
      ),
  });

  // Announcements state
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annScope, setAnnScope] = useState<AnnouncementRow["target_scope"]>("everyone");
  const [annPinned, setAnnPinned] = useState(false);

  // Points state
  const [ptsUserId, setPtsUserId] = useState("");
  const [ptsValue, setPtsValue] = useState(50);
  const [ptsType, setPtsType] = useState<PointsLedgerRow["source_type"]>("competition");
  const [ptsReason, setPtsReason] = useState("");

  // CMS state
  const [heroHeadline, setHeroHeadline] = useState("");
  const [heroSub, setHeroSub] = useState("");
  const [aboutMission, setAboutMission] = useState("");
  const [challengePrompt, setChallengePrompt] = useState("");
  const [recruitOpen, setRecruitOpen] = useState(true);

  useEffect(() => {
    if (!settings) return;
    setHeroHeadline(settings.hero.headline);
    setHeroSub(settings.hero.subheadline);
    setAboutMission(settings.about.mission);
    setChallengePrompt(settings.recruitment.challenge_prompt);
    setRecruitOpen(settings.recruitment.is_open);
  }, [settings]);

  return (
    <div className="space-y-8">
      {/* Announcements */}
      <section className="space-y-4 rounded-md border border-border bg-card p-6">
        <p className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
          <Megaphone className="h-4 w-4" />
          Publish Targeted Announcement
        </p>
        <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
          <Input
            placeholder="Announcement title"
            value={annTitle}
            onChange={(e) => setAnnTitle(e.target.value)}
          />
          <select
            aria-label="Target audience"
            value={annScope}
            onChange={(e) => setAnnScope(e.target.value as AnnouncementRow["target_scope"])}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="everyone">Everyone (Public + Members)</option>
            <option value="core">Core Team Only</option>
            <option value="domain">Domain Members</option>
            <option value="cohort">Cohort</option>
          </select>
        </div>
        <Textarea
          rows={3}
          placeholder="Announcement details…"
          value={annBody}
          onChange={(e) => setAnnBody(e.target.value)}
        />
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={annPinned}
              onChange={(e) => setAnnPinned(e.target.checked)}
              className="accent-primary"
            />
            Pin announcement
          </label>
          <Button
            type="button"
            size="sm"
            onClick={async () => {
              const parsed = announcementSchema.safeParse({
                title: annTitle,
                body: annBody,
                target_scope: annScope,
                target_cohort: "",
                is_pinned: annPinned,
              });
              if (!parsed.success) {
                toast.error(parsed.error.issues[0]?.message ?? "Check fields.");
                return;
              }
              try {
                await createAnnouncement.mutateAsync(parsed.data);
                toast.success("Announcement published.");
                setAnnTitle("");
                setAnnBody("");
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Could not publish.");
              }
            }}
          >
            Publish Announcement
          </Button>
        </div>
      </section>

      {/* Points Ledger Control */}
      <section className="space-y-4 rounded-md border border-border bg-card p-6">
        <p className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
          <Coins className="h-4 w-4" />
          Points Ledger &amp; Reversal Controls
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label="Member"
            value={ptsUserId}
            onChange={(e) => setPtsUserId(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">Choose member…</option>
            {members.data?.map((m) => (
              <option key={m.profile.id} value={m.profile.id}>
                {m.profile.display_name || "Unnamed"} ({m.profile.points} pts)
              </option>
            ))}
          </select>
          <select
            aria-label="Source category"
            value={ptsType}
            onChange={(e) => setPtsType(e.target.value as PointsLedgerRow["source_type"])}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="competition">Competition</option>
            <option value="project_ship">Project Shipped</option>
            <option value="mentoring">Mentoring</option>
            <option value="event_org">Event Organizing</option>
            <option value="knowledge_share">Knowledge Share</option>
            <option value="leadership">Leadership</option>
            <option value="admin_adjustment">Admin Adjustment</option>
          </select>
          <Input
            type="number"
            value={ptsValue}
            onChange={(e) => setPtsValue(Number(e.target.value))}
          />
          <Input
            placeholder="Verified reason (required)"
            value={ptsReason}
            onChange={(e) => setPtsReason(e.target.value)}
          />
        </div>
        <Button
          type="button"
          size="sm"
          onClick={async () => {
            const parsed = pointsAwardSchema.safeParse({
              user_id: ptsUserId,
              points: Number(ptsValue),
              source_type: ptsType,
              reason: ptsReason,
              season: "2026-27",
            });
            if (!parsed.success) {
              toast.error(parsed.error.issues[0]?.message ?? "Check member & reason.");
              return;
            }
            try {
              await awardPoints.mutateAsync({
                userId: parsed.data.user_id,
                points: parsed.data.points,
                sourceType: parsed.data.source_type,
                reason: parsed.data.reason,
                season: parsed.data.season,
              });
              toast.success("Points recorded in ledger!");
              setPtsReason("");
              qc.invalidateQueries({ queryKey: ["admin-points-ledger"] });
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Could not award points.");
            }
          }}
        >
          <Award className="h-4 w-4" /> Record Verified Points
        </Button>

        {(ledgerQuery.data?.length ?? 0) > 0 && (
          <ul className="divide-y divide-border rounded-sm border border-border bg-background/40">
            {ledgerQuery.data?.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
              >
                <div>
                  <span
                    className={
                      entry.is_reversed ? "line-through text-muted-foreground" : "font-semibold"
                    }
                  >
                    {entry.points > 0 ? `+${entry.points}` : entry.points} pts — {entry.reason}
                  </span>
                  <p className="font-mono text-[10px] text-muted-foreground">
                    {entry.source_type} · {formatKolkataDateTime(entry.created_at)}
                  </p>
                </div>
                {!entry.is_reversed ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      await reversePoints.mutateAsync({
                        ledgerId: entry.id,
                        reason: "Reversed by staff in Admin Console",
                      });
                      toast.success("Ledger entry reversed.");
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reverse
                  </Button>
                ) : (
                  <Badge variant="outline">reversed</Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* CMS Platform Content Settings */}
      {isStaff && (
        <section className="space-y-4 rounded-md border border-border bg-card p-6">
          <p className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
            <Settings2 className="h-4 w-4" />
            Site Content Management (CMS)
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Hero Headline</Label>
              <Input value={heroHeadline} onChange={(e) => setHeroHeadline(e.target.value)} />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={recruitOpen}
                  onChange={(e) => setRecruitOpen(e.target.checked)}
                  className="accent-primary"
                />
                Recruitment Applications Open
              </label>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Hero Subheadline</Label>
            <Textarea rows={2} value={heroSub} onChange={(e) => setHeroSub(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Club Mission Statement (About Page)</Label>
            <Textarea
              rows={2}
              value={aboutMission}
              onChange={(e) => setAboutMission(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Recruitment Technical Challenge Prompt (/apply Step 4)</Label>
            <Textarea
              rows={2}
              value={challengePrompt}
              onChange={(e) => setChallengePrompt(e.target.value)}
            />
          </div>
          <Button
            type="button"
            size="sm"
            onClick={async () => {
              try {
                await Promise.all([
                  saveSetting.mutateAsync({
                    key: "hero",
                    value: {
                      ...(settings?.hero ?? {}),
                      headline: heroHeadline,
                      subheadline: heroSub,
                    },
                  }),
                  saveSetting.mutateAsync({
                    key: "about",
                    value: { ...(settings?.about ?? {}), mission: aboutMission },
                  }),
                  saveSetting.mutateAsync({
                    key: "recruitment",
                    value: {
                      ...(settings?.recruitment ?? {}),
                      is_open: recruitOpen,
                      challenge_prompt: challengePrompt,
                    },
                  }),
                ]);
                toast.success("Public website content updated!");
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Could not save settings.");
              }
            }}
          >
            <Save className="h-4 w-4" /> Save Website Copy
          </Button>
        </section>
      )}

      {/* Contact Inbox & Newsletter Subscribers */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-md border border-border bg-card p-6">
          <p className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
            <Mail className="h-4 w-4" />
            Contact Inbox ({messages.data?.rows.length ?? 0})
          </p>
          {messages.isLoading ? (
            <GridSkeleton count={1} />
          ) : messages.data?.needsPolicy ? (
            <p className="text-xs text-muted-foreground">
              Run <code>0004_staff_read_contact_messages.sql</code> or{" "}
              <code>0006_tantal_platform.sql</code> in Supabase SQL Editor.
            </p>
          ) : (
            <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-sm border border-border bg-background/40">
              {messages.data?.rows.map((m) => (
                <li key={m.id} className="p-3.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{m.name}</span>
                    <span className="font-mono text-[11px] text-muted-foreground">{m.email}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{m.message}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-3 rounded-md border border-border bg-card p-6">
          <p className="flex items-center gap-2 font-mono text-xs uppercase text-primary">
            <Mail className="h-4 w-4" />
            Newsletter Subscribers ({subscribers.data?.length ?? 0})
          </p>
          {(subscribers.data?.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">
              No structured newsletter subscribers yet.
            </p>
          ) : (
            <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-sm border border-border bg-background/40">
              {subscribers.data?.map((sub) => (
                <li key={sub.id} className="flex items-center justify-between gap-2 p-3 text-sm">
                  <div>
                    <p className="font-medium">
                      {sub.first_name} {sub.last_name}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">{sub.email}</p>
                  </div>
                  <Badge variant={sub.status === "subscribed" ? "default" : "outline"}>
                    {sub.status}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
