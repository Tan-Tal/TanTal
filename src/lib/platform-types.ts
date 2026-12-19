import type { Json } from "@/integrations/supabase/types";

export type ExtendedAppRole =
  | "admin"
  | "core"
  | "domain_lead"
  | "team_lead"
  | "mentor"
  | "member"
  | "applicant"
  | "alumni"
  | "guest";

export type MembershipStatus = "applicant" | "accepted" | "active" | "inactive" | "alumni";

export type ApplicationStatus =
  | "draft"
  | "pending"
  | "submitted"
  | "under_review"
  | "shortlisted"
  | "interview_scheduled"
  | "accepted"
  | "waitlisted"
  | "rejected"
  | "withdrawn";

export type ProjectStatus =
  | "Proposed"
  | "Planning"
  | "Active"
  | "Completed"
  | "Shipped"
  | "Seeking contributors"
  | "Archived";

export type ProblemStatus =
  "Open" | "Claimed" | "In Progress" | "Submitted" | "Under Review" | "Solved" | "Archived";

export type EventKind =
  | "Hackathon"
  | "Workshop"
  | "CTF"
  | "Talk"
  | "Seminar"
  | "Training"
  | "Meeting"
  | "Competition"
  | "Networking"
  | "Mentorship"
  | "Other";

export type TaskStatus = "todo" | "doing" | "in_progress" | "in_review" | "done" | "completed";
export type TaskPriority = "low" | "medium" | "high" | "urgent";

export type DomainRow = {
  id: string;
  slug: string;
  name: string;
  description: string;
  lead_id: string | null;
  color: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ExtendedProfileRow = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  year_branch: string | null;
  department: string | null;
  member_code: string | null;
  membership_status: MembershipStatus;
  joined_club_at: string | null;
  primary_domain_id: string | null;
  skills: string[];
  interests: string[];
  career_interests: string[];
  learning_objectives: string[];
  certifications: string[];
  competitions: string[];
  headline: string | null;
  github_url: string | null;
  portfolio_url: string | null;
  linkedin_url: string | null;
  show_name: boolean;
  show_photo: boolean;
  show_links: boolean;
  is_portfolio_public: boolean;
  points: number;
  created_at: string;
  updated_at: string;
};

export type ExtendedApplicationRow = {
  id: string;
  user_id: string | null;
  full_name: string;
  email: string;
  year_of_study: string;
  department: string | null;
  preferred_domain_id: string | null;
  skills: string;
  interests: string[];
  github_url: string | null;
  portfolio_url: string | null;
  previous_work: string | null;
  why_join: string;
  learning_goals: string | null;
  challenge_prompt: string | null;
  challenge_answer: string;
  consent_given: boolean;
  resume_path: string | null;
  status: ApplicationStatus;
  score: number | null;
  review_notes: string | null;
  reviewer_id: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  interview_at: string | null;
  interview_link: string | null;
  created_at: string;
  updated_at: string;
};

export type ApplicationReviewRow = {
  id: string;
  application_id: string;
  reviewer_id: string;
  problem_solving: number;
  creativity: number;
  learning_potential: number;
  communication: number;
  collaboration: number;
  relevant_skills: number;
  total_score: number;
  recommendation: "strong_yes" | "yes" | "consider" | "no";
  private_notes: string | null;
  public_feedback: string | null;
  created_at: string;
  updated_at: string;
};

export type MembershipRecordRow = {
  id: string;
  user_id: string;
  previous_status: string | null;
  new_status: MembershipStatus;
  changed_by: string | null;
  reason: string | null;
  created_at: string;
};

export type SkillCatalogRow = {
  id: string;
  name: string;
  category: string;
  domain_id: string | null;
  description: string;
  created_at: string;
};

export type MemberSkillRow = {
  id: string;
  user_id: string;
  skill_id: string;
  proficiency: "beginner" | "intermediate" | "advanced";
  evidence_type:
    "self_reported" | "project" | "challenge" | "certification" | "competition" | "mentor_verified";
  evidence_url: string | null;
  evidence_notes: string | null;
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
  skills?: { id: string; name: string; category: string } | null;
};

export type ExtendedProjectRow = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  objectives: string;
  category: string;
  domain_id: string | null;
  lead_id: string | null;
  owner_id: string;
  stack: string[];
  status: ProjectStatus;
  is_recruiting: boolean;
  is_published: boolean;
  github_url: string | null;
  demo_url: string | null;
  cover_url: string | null;
  achievements: string[];
  created_at: string;
  updated_at: string;
};

export type ProjectJoinRequestRow = {
  id: string;
  project_id: string;
  user_id: string;
  desired_role: string | null;
  message: string;
  status: "pending" | "approved" | "declined";
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
};

export type MilestoneRow = {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  status: "upcoming" | "in_progress" | "completed";
  position: number;
  created_at: string;
  updated_at: string;
};

export type ExtendedTaskRow = {
  id: string;
  project_id: string;
  milestone_id: string | null;
  title: string;
  details: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assignee_id: string | null;
  due_at: string | null;
  submission_notes: string | null;
  submission_url: string | null;
  feedback: string | null;
  position: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ProjectDocumentRow = {
  id: string;
  project_id: string;
  title: string;
  doc_url: string;
  doc_type: "spec" | "design" | "repo" | "demo" | "notes" | "other";
  added_by: string | null;
  created_at: string;
};

export type TeamRow = {
  id: string;
  name: string;
  description: string | null;
  event_id: string | null;
  domain_id: string | null;
  lead_id: string;
  open_slots: string[];
  max_size: number;
  is_recruiting: boolean;
  created_at: string;
};

export type TeamMemberRow = {
  id: string;
  team_id: string;
  user_id: string;
  slot_role: string | null;
  joined_at: string;
};

export type ExtendedProblemRow = {
  id: string;
  problem_code: string | null;
  title: string;
  brief: string;
  deliverables: string;
  difficulty: "Easy" | "Medium" | "Hard";
  tags: string[];
  required_skills: string[];
  points: number;
  status: ProblemStatus;
  domain_id: string | null;
  deadline: string | null;
  participation_mode: "individual" | "team";
  reviewer_id: string | null;
  is_exclusive: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ProblemClaimRow = {
  id: string;
  problem_id: string;
  user_id: string;
  team_id: string | null;
  is_exclusive: boolean;
  status: "active" | "released" | "submitted" | "completed";
  claimed_at: string;
  updated_at: string;
};

export type ExtendedSubmissionRow = {
  id: string;
  problem_id: string;
  user_id: string;
  team_id: string | null;
  claim_id: string | null;
  content: string;
  repo_url: string | null;
  deliverable_url: string | null;
  status: "pending" | "under_review" | "accepted" | "rejected";
  awarded_points: number;
  feedback: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
};

export type ExtendedEventRow = {
  id: string;
  title: string;
  description: string | null;
  kind: EventKind;
  domain_id: string | null;
  organizer: string | null;
  starts_at: string;
  ends_at: string | null;
  registration_deadline: string | null;
  location: string | null;
  capacity: number | null;
  eligibility: string | null;
  registration_url: string | null;
  resources_url: string | null;
  checkin_code: string | null;
  result: string | null;
  is_win: boolean;
  is_published: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type EventRegistrationRow = {
  id: string;
  event_id: string;
  user_id: string;
  status: "registered" | "waitlisted" | "cancelled";
  created_at: string;
  updated_at: string;
};

export type AttendanceRow = {
  id: string;
  event_id: string;
  user_id: string;
  method: "code" | "manual";
  checked_in_by: string | null;
  checked_in_at: string;
};

export type EventFeedbackRow = {
  id: string;
  event_id: string;
  user_id: string;
  rating: number;
  comments: string | null;
  created_at: string;
};

export type MentorAssignmentRow = {
  id: string;
  mentor_id: string;
  mentee_id: string;
  domain_id: string | null;
  status: "active" | "paused" | "completed";
  goals: string | null;
  assigned_by: string | null;
  created_at: string;
  updated_at: string;
};

export type MentorshipRequestRow = {
  id: string;
  user_id: string;
  domain_id: string | null;
  goals: string;
  status: "pending" | "matched" | "declined";
  reviewed_by: string | null;
  created_at: string;
};

export type MentorshipSessionRow = {
  id: string;
  assignment_id: string;
  mentor_id: string;
  mentee_id: string;
  scheduled_at: string;
  topic: string;
  meeting_link: string | null;
  feedback: string | null;
  recommended_path_id: string | null;
  status: "scheduled" | "completed" | "cancelled";
  created_at: string;
};

export type LearningPathRow = {
  id: string;
  slug: string;
  title: string;
  description: string;
  domain_id: string | null;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  required_skills: string[];
  completion_criteria: string;
  is_published: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type LearningModuleRow = {
  id: string;
  path_id: string;
  title: string;
  description: string;
  module_type: "resource" | "milestone" | "assignment";
  resource_url: string | null;
  position: number;
  points_reward: number;
  created_at: string;
};

export type LearningEnrollmentRow = {
  id: string;
  path_id: string;
  user_id: string;
  status: "active" | "completed";
  enrolled_at: string;
  completed_at: string | null;
};

export type LearningProgressRow = {
  id: string;
  enrollment_id: string;
  module_id: string;
  user_id: string;
  completed: boolean;
  submission_url: string | null;
  notes: string | null;
  completed_at: string | null;
};

export type OpportunityRow = {
  id: string;
  title: string;
  description: string;
  organizer: string;
  category:
    | "Internship"
    | "Hackathon"
    | "Competition"
    | "Research"
    | "Workshop"
    | "Scholarship"
    | "Entrepreneurship"
    | "Other";
  eligibility: string;
  deadline: string | null;
  apply_url: string;
  domain_id: string | null;
  is_verified: boolean;
  is_published: boolean;
  posted_by: string | null;
  verified_by: string | null;
  created_at: string;
  updated_at: string;
};

export type AnnouncementRow = {
  id: string;
  title: string;
  body: string;
  target_scope: "everyone" | "core" | "domain" | "team" | "project" | "cohort";
  target_id: string | null;
  target_cohort: string | null;
  author_id: string | null;
  is_pinned: boolean;
  is_published: boolean;
  published_at: string;
  created_at: string;
  updated_at: string;
};

export type DiscussionRow = {
  id: string;
  context_type: "project" | "domain" | "event" | "learning_path" | "general";
  context_id: string | null;
  title: string;
  body: string;
  author_id: string;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
};

export type DiscussionCommentRow = {
  id: string;
  discussion_id: string;
  author_id: string;
  body: string;
  created_at: string;
};

export type DiscussionLikeRow = {
  discussion_id: string;
  user_id: string;
  created_at: string;
};

export type AuthorBadge = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  top_role: string;
};

export type NotificationPreferenceRow = {
  user_id: string;
  announcements: boolean;
  tasks: boolean;
  events: boolean;
  applications: boolean;
  projects: boolean;
  mentorship: boolean;
  achievements: boolean;
  email_enabled: boolean;
  updated_at: string;
};

export type PointsLedgerRow = {
  id: string;
  user_id: string;
  points: number;
  source_type:
    | "problem_solve"
    | "project_ship"
    | "competition"
    | "mentoring"
    | "event_org"
    | "knowledge_share"
    | "leadership"
    | "learning_module"
    | "admin_adjustment";
  source_id: string | null;
  reason: string;
  season: string;
  domain_id: string | null;
  awarded_by: string | null;
  is_reversed: boolean;
  reversed_by: string | null;
  reversal_reason: string | null;
  created_at: string;
};

export type NewsletterSubscriberRow = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  consent_given: boolean;
  status: "subscribed" | "unsubscribed";
  unsubscribe_token: string;
  created_at: string;
  unsubscribed_at: string | null;
};

export type PlatformSettingRow = {
  key: string;
  value: Json;
  description: string;
  updated_by: string | null;
  updated_at: string;
};

export type AuditLogRow = {
  id: string;
  actor_id: string;
  action: string;
  entity: string;
  entity_id: string | null;
  details: Json;
  created_at: string;
};

export type PublicClubStats = {
  active_members: number;
  published_projects: number;
  shipped_projects: number;
  solved_problems: number;
  hackathon_wins: number;
  upcoming_events: number;
};

export type PublicPortfolioPayload = {
  id: string;
  member_code: string | null;
  display_name: string;
  headline: string | null;
  bio: string | null;
  department: string | null;
  year_branch: string | null;
  domain_name: string | null;
  membership_status: MembershipStatus;
  points: number;
  skills: string[];
  certifications: string[];
  competitions: string[];
  career_interests: string[];
  github_url: string | null;
  portfolio_url: string | null;
  linkedin_url: string | null;
  badges: Array<{ code: string; name: string; description: string; awarded_at: string }>;
  verified_skills: Array<{
    name: string;
    proficiency: string;
    evidence_type: string;
    evidence_url: string | null;
  }>;
  projects: Array<{
    slug: string;
    title: string;
    summary: string;
    category: string;
    status: string;
    github_url: string | null;
  }>;
  completed_paths: Array<{ slug: string; title: string; completed_at: string | null }>;
};

export type ClubAnalyticsPayload = {
  total_accounts: number;
  active_members: number;
  alumni_count: number;
  pending_applications: number;
  total_applications: number;
  accepted_applications: number;
  active_projects: number;
  completed_projects: number;
  upcoming_events: number;
  total_registrations: number;
  total_attendance: number;
  solved_problems: number;
  open_problems: number;
  completed_enrollments: number;
  domain_breakdown: Array<{ name: string; members: number; projects: number }>;
  application_funnel: Array<{ status: string; count: number }>;
};
