import { useState } from "react";
import { Calendar, Check, ExternalLink, Mail, Scale, Search, X } from "lucide-react";
import { toast } from "sonner";
import { GridSkeleton } from "@/components/site/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useAllApplications,
  useApplicationRubrics,
  useReviewApplication,
  useSaveApplicationRubric,
  type ApplicationRow,
} from "@/lib/dashboard";
import { formatKolkataDateTime } from "@/lib/datetime";
import { applicationReviewSchema, rubricReviewSchema } from "@/lib/forms";
import { notifyUserDecisionServer } from "@/server/platform.functions";

const APP_FILTERS = [
  "all",
  "pending",
  "submitted",
  "under_review",
  "shortlisted",
  "interview_scheduled",
  "accepted",
  "waitlisted",
  "rejected",
  "withdrawn",
] as const;

function ApplicationCard({
  application,
  actorId,
}: {
  application: ApplicationRow;
  actorId: string;
}) {
  const [score, setScore] = useState<string>(
    application.score !== null ? String(application.score) : "",
  );
  const [notes, setNotes] = useState<string>(application.review_notes ?? "");
  const [interviewAt, setInterviewAt] = useState<string>(
    application.interview_at ? application.interview_at.slice(0, 16) : "",
  );
  const [interviewLink, setInterviewLink] = useState<string>(application.interview_link ?? "");
  const [showRubric, setShowRubric] = useState(false);

  const [rubric, setRubric] = useState({
    problem_solving: 7,
    creativity: 7,
    learning_potential: 8,
    communication: 7,
    collaboration: 7,
    relevant_skills: 7,
    recommendation: "yes" as "strong_yes" | "yes" | "consider" | "no",
    private_notes: "",
    public_feedback: "",
  });

  const reviewMutation = useReviewApplication(actorId);
  const rubricsQuery = useApplicationRubrics(showRubric ? application.id : null);
  const saveRubric = useSaveApplicationRubric(actorId);

  async function handleDecision(status: ApplicationRow["status"]) {
    const parsedScore = score.trim() === "" ? null : Number(score);
    const parsed = applicationReviewSchema.safeParse({
      status,
      score: Number.isNaN(parsedScore) ? -1 : parsedScore,
      review_notes: notes,
      interview_at: interviewAt,
      interview_link: interviewLink,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check review fields.");
      return;
    }

    try {
      const res = await reviewMutation.mutateAsync({
        application,
        status: parsed.data.status,
        score: parsed.data.score ?? null,
        reviewNotes: parsed.data.review_notes ?? "",
        interviewAt,
        interviewLink,
      });
      if (status === "accepted") {
        toast.success(
          res.promotedMember
            ? `Accepted! Member ID ${res.memberCode ?? ""} assigned and role promoted.`
            : "Application accepted.",
        );
      } else {
        toast.success(`Application updated to ${status.replace("_", " ")}.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save decision.");
    }
  }

  async function saveRubricScore() {
    const parsed = rubricReviewSchema.safeParse(rubric);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check rubric inputs.");
      return;
    }
    try {
      await saveRubric.mutateAsync({ applicationId: application.id, rubric: parsed.data });
      const avg = Math.round(
        ((parsed.data.problem_solving +
          parsed.data.creativity +
          parsed.data.learning_potential +
          parsed.data.communication +
          parsed.data.collaboration +
          parsed.data.relevant_skills) /
          60) *
          100,
      );
      setScore(String(avg));
      toast.success(`Rubric evaluation saved (${avg}/100). Holistic decision remains manual.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save rubric.");
    }
  }

  return (
    <div className="rounded-md border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold">{application.full_name}</h3>
            <Badge
              variant={
                application.status === "accepted"
                  ? "default"
                  : application.status === "rejected"
                    ? "destructive"
                    : "secondary"
              }
              className="font-mono text-xs uppercase"
            >
              {application.status.replace("_", " ")}
            </Badge>
            {!application.user_id && (
              <Badge variant="outline" className="font-mono text-[10px]">
                unlinked email
              </Badge>
            )}
          </div>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            {application.email} · {application.year_of_study}
            {application.department ? ` · ${application.department}` : ""} ·{" "}
            {formatKolkataDateTime(application.created_at)}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {application.github_url && (
            <a
              href={application.github_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-sm border border-border px-2.5 py-1 font-mono text-xs hover:border-primary hover:text-primary"
            >
              GitHub <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {application.portfolio_url && (
            <a
              href={application.portfolio_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-sm border border-border px-2.5 py-1 font-mono text-xs hover:border-primary hover:text-primary"
            >
              Portfolio <ExternalLink className="h-3 w-3" />
            </a>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowRubric(!showRubric)}
          >
            <Scale className="h-3.5 w-3.5" />
            Rubric
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            title="Send email notification (requires RESEND_API_KEY)"
            onClick={async () => {
              try {
                const res = await notifyUserDecisionServer({
                  data: {
                    toEmail: application.email,
                    subject: `Tantal Club Application Update (${application.status.replace("_", " ")})`,
                    message:
                      notes ||
                      `Hello ${application.full_name},\n\nYour Tantal Club application status is now: ${application.status.replace("_", " ")}.`,
                  },
                });
                if (!res.configured) {
                  toast.info(
                    "Transactional email provider (RESEND_API_KEY) is not configured yet. In-app notification was still sent.",
                  );
                } else if (res.sent) {
                  toast.success(`Email delivered to ${application.email}`);
                } else {
                  toast.error(res.error || "Email delivery failed.");
                }
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Could not trigger email.");
              }
            }}
          >
            <Mail className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <p className="mt-3 font-mono text-xs text-accent">Skills: {application.skills}</p>
      {application.interests?.length > 0 && (
        <p className="mt-1 font-mono text-xs text-muted-foreground">
          Interests: {application.interests.join(", ")}
        </p>
      )}

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-sm border border-border/70 bg-background/50 p-3">
          <p className="font-mono text-[11px] uppercase text-muted-foreground">
            Why Tantal &amp; Goals
          </p>
          <p className="mt-1 whitespace-pre-wrap text-sm">{application.why_join}</p>
          {application.learning_goals && (
            <p className="mt-2 border-t border-border/50 pt-2 text-xs text-muted-foreground">
              Goals: {application.learning_goals}
            </p>
          )}
        </div>
        <div className="rounded-sm border border-border/70 bg-background/50 p-3">
          <p className="font-mono text-[11px] uppercase text-muted-foreground">
            Challenge Response
          </p>
          <p className="mt-1 whitespace-pre-wrap text-sm">{application.challenge_answer}</p>
        </div>
      </div>

      {showRubric && (
        <div className="mt-4 space-y-4 rounded-sm border border-accent/40 bg-background/70 p-4">
          <p className="font-mono text-xs uppercase text-accent">
            // holistic evaluation rubric (1–10 per criterion)
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                ["problem_solving", "Problem Solving"],
                ["creativity", "Creativity"],
                ["learning_potential", "Learning Potential"],
                ["communication", "Communication"],
                ["collaboration", "Collaboration"],
                ["relevant_skills", "Relevant Skills"],
              ] as const
            ).map(([k, label]) => (
              <div key={k} className="space-y-1">
                <Label className="font-mono text-[11px]">{label} (1–10)</Label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={rubric[k]}
                  onChange={(e) => setRubric({ ...rubric, [k]: Number(e.target.value) })}
                />
              </div>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Textarea
              rows={2}
              placeholder="Private reviewer notes (hidden from applicant)…"
              value={rubric.private_notes}
              onChange={(e) => setRubric({ ...rubric, private_notes: e.target.value })}
            />
            <Textarea
              rows={2}
              placeholder="Constructive public feedback…"
              value={rubric.public_feedback}
              onChange={(e) => setRubric({ ...rubric, public_feedback: e.target.value })}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              aria-label="Recommendation"
              value={rubric.recommendation}
              onChange={(e) =>
                setRubric({
                  ...rubric,
                  recommendation: e.target.value as typeof rubric.recommendation,
                })
              }
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="strong_yes">Strong Yes</option>
              <option value="yes">Yes</option>
              <option value="consider">Consider</option>
              <option value="no">No</option>
            </select>
            <Button type="button" size="sm" onClick={saveRubricScore}>
              Save Rubric Evaluation
            </Button>
          </div>

          {(rubricsQuery.data?.length ?? 0) > 0 && (
            <div className="border-t border-border pt-3 text-xs">
              <p className="font-mono text-muted-foreground">Recorded Rubric Reviews:</p>
              {rubricsQuery.data?.map((r) => (
                <p key={r.id} className="mt-1">
                  Reviewer {r.reviewer_id.slice(0, 6)}: <strong>{r.total_score}/100</strong> (
                  {r.recommendation}) {r.private_notes ? `— ${r.private_notes}` : ""}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-4 grid gap-3 border-t border-border pt-4 lg:grid-cols-[100px_1fr_200px_200px]">
        <div className="space-y-1">
          <Label htmlFor={`score-${application.id}`} className="font-mono text-xs">
            Score
          </Label>
          <Input
            id={`score-${application.id}`}
            type="number"
            min={0}
            max={100}
            value={score}
            onChange={(e) => setScore(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`notes-${application.id}`} className="font-mono text-xs">
            Reviewer Summary Notes
          </Label>
          <Input
            id={`notes-${application.id}`}
            placeholder="Feedback / onboarding track notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label className="font-mono text-xs">Interview Time (IST)</Label>
          <Input
            type="datetime-local"
            value={interviewAt}
            onChange={(e) => setInterviewAt(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label className="font-mono text-xs">Interview Link</Label>
          <Input
            placeholder="https://meet..."
            value={interviewLink}
            onChange={(e) => setInterviewLink(e.target.value)}
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => handleDecision("under_review")}
        >
          Under Review
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => handleDecision("shortlisted")}
        >
          Shortlist
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => handleDecision("interview_scheduled")}
        >
          <Calendar className="h-3.5 w-3.5" />
          Schedule Interview
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => handleDecision("waitlisted")}
        >
          Waitlist
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={reviewMutation.isPending}
          onClick={() => handleDecision("accepted")}
        >
          <Check className="h-4 w-4" />
          Accept &amp; Onboard
        </Button>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={reviewMutation.isPending}
          onClick={() => handleDecision("rejected")}
        >
          <X className="h-4 w-4" />
          Reject
        </Button>
      </div>
    </div>
  );
}

export function AdminApplicationsPanel({ actorId }: { actorId: string }) {
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const apps = useAllApplications(true);

  const filtered = (apps.data ?? []).filter((a) => {
    const matchStatus = filter === "all" || a.status === filter;
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      a.full_name.toLowerCase().includes(q) ||
      a.email.toLowerCase().includes(q) ||
      a.skills.toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search applicants by name, email, skill…"
            className="pl-9"
          />
        </div>
        <p className="font-mono text-xs text-muted-foreground">
          Showing {filtered.length} of {apps.data?.length ?? 0} applications
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {APP_FILTERS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={`rounded-sm border px-2.5 py-1 font-mono text-[11px] capitalize ${
              filter === s
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border hover:border-primary"
            }`}
          >
            {s.replace("_", " ")}
          </button>
        ))}
      </div>

      {apps.isLoading ? (
        <GridSkeleton count={2} />
      ) : filtered.length === 0 ? (
        <div className="rounded-md border border-dashed border-border p-10 text-center">
          <p className="font-mono text-xs text-primary">// empty</p>
          <p className="mt-2 font-semibold">No matching applications</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((app) => (
            <ApplicationCard key={app.id} application={app} actorId={actorId} />
          ))}
        </div>
      )}
    </div>
  );
}
