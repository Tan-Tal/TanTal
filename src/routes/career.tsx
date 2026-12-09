import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Briefcase,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Plus,
  Rocket,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/site/SiteHeader";
import { EmptyState, GridSkeleton } from "@/components/site/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { isMemberRole, useAuthUser, useMyRoles } from "@/hooks/use-auth";
import { formatKolkataDate } from "@/lib/datetime";
import { dbFrom, dbQuery } from "@/lib/db";
import { opportunitySchema } from "@/lib/forms";
import { useDomains, useLearningCatalog, usePublicOpportunities } from "@/lib/live-club-data";
import type { LearningEnrollmentRow, OpportunityRow } from "@/lib/platform-types";

export const Route = createFileRoute("/career")({
  head: () => ({
    meta: [
      { title: "Career & Learning Pathways | Tantal Club" },
      {
        name: "description",
        content:
          "Structured technical learning pathways, verified internships, hackathons, scholarships, and career growth at Tantal Club.",
      },
    ],
  }),
  component: CareerPage,
});

const oppCategories = [
  "All",
  "Internship",
  "Hackathon",
  "Competition",
  "Research",
  "Workshop",
  "Scholarship",
  "Entrepreneurship",
] as const;

function CareerPage() {
  const { user } = useAuthUser();
  const roles = useMyRoles(user?.id);
  const isMember = isMemberRole(roles.data);
  const qc = useQueryClient();

  const { data: catalog, isLoading: loadingCatalog } = useLearningCatalog();
  const opportunities = usePublicOpportunities();
  const { data: domains = [] } = useDomains();

  const [catFilter, setCatFilter] = useState<(typeof oppCategories)[number]>("All");
  const [search, setSearch] = useState("");
  const [showPropose, setShowPropose] = useState(false);
  const [oppForm, setOppForm] = useState({
    title: "",
    organizer: "",
    category: "Internship" as OpportunityRow["category"],
    eligibility: "Open to university students",
    deadline: "",
    apply_url: "",
    domain_id: "",
    description: "",
  });

  const enrollments = useQuery({
    queryKey: ["my-enrollments", user?.id],
    enabled: !!user?.id,
    queryFn: async () =>
      await dbQuery<LearningEnrollmentRow[]>(
        dbFrom("learning_enrollments").select("*").eq("user_id", user!.id),
      ),
  });

  const enrollMutation = useMutation({
    mutationFn: async (pathId: string) => {
      if (!user) throw new Error("Sign in to enroll in learning pathways.");
      await dbQuery(
        dbFrom("learning_enrollments").insert({
          path_id: pathId,
          user_id: user.id,
          status: "active",
        }),
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-enrollments", user?.id] });
      toast.success("Enrolled in pathway! Track your milestones in Dashboard.");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not enroll."),
  });

  const proposeOppMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sign in first.");
      const parsed = opportunitySchema.safeParse(oppForm);
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Check fields");
      await dbQuery(
        dbFrom("opportunities").insert({
          title: parsed.data.title,
          organizer: parsed.data.organizer,
          category: parsed.data.category,
          eligibility: parsed.data.eligibility,
          deadline: parsed.data.deadline ? new Date(parsed.data.deadline).toISOString() : null,
          apply_url: parsed.data.apply_url,
          domain_id: parsed.data.domain_id || null,
          description: parsed.data.description,
          posted_by: user.id,
          is_verified: false,
          is_published: false,
        }),
      );
    },
    onSuccess: () => {
      toast.success("Opportunity submitted for staff verification before publishing.");
      setShowPropose(false);
      setOppForm({
        title: "",
        organizer: "",
        category: "Internship",
        eligibility: "Open to university students",
        deadline: "",
        apply_url: "",
        domain_id: "",
        description: "",
      });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Submission failed."),
  });

  const enrolledMap = new Map((enrollments.data ?? []).map((e) => [e.path_id, e]));
  const domainMap = new Map(domains.map((d) => [d.id, d.name]));
  const filteredOpps = (opportunities.data ?? []).filter((o) => {
    const matchesCat = catFilter === "All" || o.category === catFilter;
    const matchesQuery =
      !search.trim() ||
      o.title.toLowerCase().includes(search.toLowerCase()) ||
      o.organizer.toLowerCase().includes(search.toLowerCase()) ||
      o.description.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesQuery;
  });

  return (
    <>
      <PageHeader
        eyebrow="career ecosystem"
        title="Learning pathways & verified opportunities"
        intro="Structured roadmaps curated by domain leads plus staff-verified internships, fellowships, hackathons, and research calls."
      />

      <div className="mx-auto max-w-6xl px-4 py-12">
        <Tabs defaultValue="pathways" className="space-y-8">
          <TabsList className="flex flex-wrap">
            <TabsTrigger value="pathways" className="gap-1.5">
              <GraduationCap className="h-4 w-4" />
              Learning Pathways
            </TabsTrigger>
            <TabsTrigger value="opportunities" className="gap-1.5">
              <Briefcase className="h-4 w-4" />
              Opportunities Board ({opportunities.data?.length ?? 0})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pathways" className="space-y-6">
            {loadingCatalog ? (
              <GridSkeleton count={3} />
            ) : (catalog?.paths.length ?? 0) === 0 ? (
              <EmptyState
                title="No published learning pathways yet"
                hint="Core team and domain leads can create structured pathways inside the Admin Console."
              >
                {user && (
                  <Button asChild size="sm" variant="outline">
                    <Link to="/dashboard">Open Dashboard</Link>
                  </Button>
                )}
              </EmptyState>
            ) : (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {catalog?.paths.map((path) => {
                  const mods = catalog.modules.filter((m) => m.path_id === path.id);
                  const enrolled = enrolledMap.get(path.id);
                  return (
                    <div
                      key={path.id}
                      className="flex flex-col rounded-md border border-border bg-card p-6"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-xs">
                        <span className="text-accent">
                          {(path.domain_id && domainMap.get(path.domain_id)) || "General"}
                        </span>
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {path.difficulty}
                        </Badge>
                      </div>
                      <h2 className="mt-3 text-xl font-bold">{path.title}</h2>
                      <p className="mt-2 flex-1 text-sm text-muted-foreground">
                        {path.description}
                      </p>

                      {path.required_skills.length > 0 && (
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {path.required_skills.map((s) => (
                            <span
                              key={s}
                              className="rounded-sm bg-secondary px-2 py-0.5 font-mono text-[11px]"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      )}

                      <p className="mt-4 font-mono text-xs text-muted-foreground">
                        {mods.length} module{mods.length === 1 ? "" : "s"}
                      </p>

                      <div className="mt-5">
                        {enrolled ? (
                          <Button asChild variant="secondary" size="sm" className="w-full">
                            <Link to="/dashboard">
                              <CheckCircle2 className="h-4 w-4 text-primary" />
                              {enrolled.status === "completed"
                                ? "Completed"
                                : "Continue in Dashboard"}
                            </Link>
                          </Button>
                        ) : user ? (
                          <Button
                            type="button"
                            size="sm"
                            className="w-full"
                            disabled={enrollMutation.isPending}
                            onClick={() => enrollMutation.mutate(path.id)}
                          >
                            <Rocket className="h-4 w-4" />
                            Enroll in pathway
                          </Button>
                        ) : (
                          <Button asChild variant="outline" size="sm" className="w-full">
                            <Link to="/auth">Sign in to enroll</Link>
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="opportunities" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search internships, hackathons, organizers..."
                className="max-w-sm"
                aria-label="Search opportunities"
              />
              {isMember && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowPropose(!showPropose)}
                >
                  <Plus className="h-4 w-4" />
                  Submit an opportunity
                </Button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {oppCategories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatFilter(c)}
                  className={`rounded-sm border px-3 py-1 font-mono text-xs transition-colors ${
                    catFilter === c
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border hover:border-primary"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            {showPropose && (
              <div className="space-y-4 rounded-md border border-primary/40 bg-card p-6">
                <p className="font-mono text-xs uppercase text-primary">
                  // submit opportunity (requires staff verification)
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="opp-title">Title</Label>
                    <Input
                      id="opp-title"
                      value={oppForm.title}
                      onChange={(e) => setOppForm({ ...oppForm, title: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="opp-org">Organizer</Label>
                    <Input
                      id="opp-org"
                      value={oppForm.organizer}
                      onChange={(e) => setOppForm({ ...oppForm, organizer: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="opp-cat">Category</Label>
                    <select
                      id="opp-cat"
                      value={oppForm.category}
                      onChange={(e) =>
                        setOppForm({
                          ...oppForm,
                          category: e.target.value as OpportunityRow["category"],
                        })
                      }
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      {oppCategories
                        .filter((c) => c !== "All")
                        .map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="opp-deadline">Deadline (optional)</Label>
                    <Input
                      id="opp-deadline"
                      type="date"
                      value={oppForm.deadline}
                      onChange={(e) => setOppForm({ ...oppForm, deadline: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="opp-url">Application link</Label>
                    <Input
                      id="opp-url"
                      placeholder="https://..."
                      value={oppForm.apply_url}
                      onChange={(e) => setOppForm({ ...oppForm, apply_url: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="opp-elig">Eligibility</Label>
                    <Input
                      id="opp-elig"
                      value={oppForm.eligibility}
                      onChange={(e) => setOppForm({ ...oppForm, eligibility: e.target.value })}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="opp-desc">Description</Label>
                  <Textarea
                    id="opp-desc"
                    rows={3}
                    value={oppForm.description}
                    onChange={(e) => setOppForm({ ...oppForm, description: e.target.value })}
                  />
                </div>
                <Button
                  type="button"
                  disabled={proposeOppMutation.isPending}
                  onClick={() => proposeOppMutation.mutate()}
                >
                  <Sparkles className="h-4 w-4" />
                  Submit for verification
                </Button>
              </div>
            )}

            {opportunities.isLoading ? (
              <GridSkeleton count={3} />
            ) : filteredOpps.length === 0 ? (
              <EmptyState
                title="No verified opportunities matching this filter"
                hint="Members can submit internships, hackathons, or research roles for staff verification."
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {filteredOpps.map((o) => (
                  <div key={o.id} className="rounded-md border border-border bg-card p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                      <Badge variant="secondary">{o.category}</Badge>
                      {o.deadline && (
                        <span className="text-muted-foreground">
                          Deadline: {formatKolkataDate(o.deadline)}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-3 text-lg font-bold">{o.title}</h3>
                    <p className="mt-0.5 font-mono text-xs text-primary">{o.organizer}</p>
                    <p className="mt-2 text-sm text-muted-foreground">{o.description}</p>
                    <p className="mt-3 font-mono text-xs text-muted-foreground">
                      Eligibility: {o.eligibility}
                    </p>
                    <Button asChild size="sm" variant="outline" className="mt-4">
                      <a href={o.apply_url} target="_blank" rel="noreferrer">
                        Apply / Details <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}
