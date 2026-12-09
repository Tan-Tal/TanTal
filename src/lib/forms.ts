import { z } from "zod";

const optionalUrl = z
  .string()
  .trim()
  .max(400, "Keep links under 400 characters")
  .refine(
    (v) => v === "" || /^https?:\/\/\S+$/.test(v),
    "Enter a full link starting with https:// or http://",
  );

const requiredUrl = z
  .string()
  .trim()
  .max(400, "Keep links under 400 characters")
  .refine(
    (v) => /^https?:\/\/\S+$/.test(v),
    "Enter a valid link starting with https:// or http://",
  );

export const signUpSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().email("Enter a valid email").max(255),
  password: z.string().min(8, "Use at least 8 characters").max(72),
});

export const applicationSchema = z.object({
  full_name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().email("Enter a valid email").max(255),
  year_of_study: z.string().trim().min(1, "Enter your year and branch").max(40),
  department: z.string().trim().max(80),
  preferred_domain_id: z.string().trim(),
  skills: z.string().trim().min(1, "List at least one skill").max(500),
  interests: z.array(z.string().trim().min(1).max(40)).max(15),
  github_url: optionalUrl,
  portfolio_url: optionalUrl,
  previous_work: z.string().trim().max(2000),
  why_join: z.string().trim().min(20, "Tell us a bit more (20+ characters)").max(2000),
  learning_goals: z.string().trim().max(2000),
  challenge_answer: z.string().trim().min(20, "Show your thinking (20+ characters)").max(4000),
  consent_given: z.boolean().refine((v) => v, "Please confirm data processing consent to submit."),
});
export type ApplicationInput = z.infer<typeof applicationSchema>;

export const applicationDraftSchema = z.object({
  full_name: z.string().trim().min(1, "Enter your name before saving draft").max(100),
  email: z.string().trim().email("Enter a valid email before saving draft").max(255),
  year_of_study: z.string().trim().max(40),
  department: z.string().trim().max(80),
  preferred_domain_id: z.string().trim(),
  skills: z.string().trim().max(500),
  interests: z.array(z.string().trim().min(1).max(40)).max(15),
  github_url: optionalUrl,
  portfolio_url: optionalUrl,
  previous_work: z.string().trim().max(2000),
  why_join: z.string().trim().max(2000),
  learning_goals: z.string().trim().max(2000),
  challenge_answer: z.string().trim().max(4000),
  consent_given: z.boolean(),
});

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().email("Enter a valid email").max(255),
  message: z
    .string()
    .trim()
    .min(1, "Message is required")
    .max(1000, "Keep it under 1000 characters"),
});

export const newsletterSchema = z.object({
  firstName: z.string().trim().min(1, "Enter your first name").max(50),
  lastName: z.string().trim().max(50),
  email: z.string().trim().email("Enter a valid email").max(255),
  agreed: z.boolean().refine((v) => v, "Please agree to receive future Tantal Club updates."),
});

export const profileSchema = z.object({
  display_name: z.string().trim().min(1, "Display name is required").max(100),
  headline: z.string().trim().max(160, "Keep headline under 160 characters").default(""),
  year_branch: z.string().trim().max(60, "Keep year/branch under 60 characters"),
  department: z.string().trim().max(80, "Keep department under 80 characters").default(""),
  primary_domain_id: z.string().trim().default(""),
  bio: z.string().trim().max(1000, "Keep bio under 1000 characters"),
  skills: z.array(z.string().trim().min(1).max(40)).max(20, "Keep up to 20 skills"),
  interests: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
  career_interests: z.array(z.string().trim().min(1).max(60)).max(10).default([]),
  learning_objectives: z.array(z.string().trim().min(1).max(160)).max(10).default([]),
  certifications: z.array(z.string().trim().min(1).max(160)).max(15).default([]),
  competitions: z.array(z.string().trim().min(1).max(160)).max(15).default([]),
  github_url: optionalUrl,
  portfolio_url: optionalUrl,
  linkedin_url: optionalUrl,
  show_name: z.boolean(),
  show_photo: z.boolean(),
  show_links: z.boolean(),
  is_portfolio_public: z.boolean().default(false),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const applicationReviewSchema = z.object({
  status: z.enum([
    "pending",
    "submitted",
    "under_review",
    "shortlisted",
    "interview_scheduled",
    "accepted",
    "waitlisted",
    "rejected",
    "withdrawn",
  ]),
  score: z
    .union([
      z.number().int().min(0, "Score must be 0–100").max(100, "Score must be 0–100"),
      z.null(),
    ])
    .optional(),
  review_notes: z.string().trim().max(1000, "Keep notes under 1000 characters").optional(),
  interview_at: z.string().trim().optional(),
  interview_link: optionalUrl.optional(),
});
export type ApplicationReviewInput = z.infer<typeof applicationReviewSchema>;

export const rubricReviewSchema = z.object({
  problem_solving: z.number().int().min(1).max(10),
  creativity: z.number().int().min(1).max(10),
  learning_potential: z.number().int().min(1).max(10),
  communication: z.number().int().min(1).max(10),
  collaboration: z.number().int().min(1).max(10),
  relevant_skills: z.number().int().min(1).max(10),
  recommendation: z.enum(["strong_yes", "yes", "consider", "no"]),
  private_notes: z.string().trim().max(2000),
  public_feedback: z.string().trim().max(1000),
});

export const projectSchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{2,80}$/, "Use lowercase letters, numbers, and hyphens (2-80 chars)"),
  title: z.string().trim().min(2).max(120),
  summary: z.string().trim().min(5).max(300),
  description: z.string().trim().min(10).max(10000),
  objectives: z.string().trim().max(3000),
  category: z.enum([
    "Web",
    "AI/ML",
    "Hardware",
    "Security",
    "Mobile",
    "Design",
    "Research",
    "Other",
  ]),
  domain_id: z.string().trim(),
  status: z.enum([
    "Proposed",
    "Planning",
    "Active",
    "Completed",
    "Shipped",
    "Seeking contributors",
    "Archived",
  ]),
  stack: z.array(z.string().trim().min(1).max(40)).max(15),
  github_url: optionalUrl,
  demo_url: optionalUrl,
  is_recruiting: z.boolean(),
});

export const taskSchema = z.object({
  title: z.string().trim().min(2).max(200),
  details: z.string().trim().max(2000),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  status: z.enum(["todo", "doing", "in_progress", "in_review", "done", "completed"]),
  due_at: z.string().trim(),
});

export const problemSchema = z.object({
  title: z.string().trim().min(3).max(150),
  brief: z.string().trim().min(10).max(5000),
  deliverables: z.string().trim().max(2000),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  points: z.number().int().min(10).max(10000),
  domain_id: z.string().trim(),
  participation_mode: z.enum(["individual", "team"]),
  is_exclusive: z.boolean(),
  tags: z.array(z.string().trim().min(1).max(30)).max(10),
  required_skills: z.array(z.string().trim().min(1).max(40)).max(10),
  deadline: z.string().trim(),
});

export const problemSubmissionSchema = z.object({
  content: z.string().trim().min(20, "Describe your solution (20+ chars)").max(10000),
  repo_url: optionalUrl,
  deliverable_url: optionalUrl,
});

export const eventSchema = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().max(5000),
  kind: z.enum([
    "Hackathon",
    "Workshop",
    "CTF",
    "Talk",
    "Seminar",
    "Training",
    "Meeting",
    "Competition",
    "Networking",
    "Mentorship",
    "Other",
  ]),
  organizer: z.string().trim().max(120),
  starts_at: z.string().trim().min(1, "Start date & time required"),
  ends_at: z.string().trim(),
  registration_deadline: z.string().trim(),
  location: z.string().trim().min(1).max(200),
  capacity: z.union([z.number().int().min(1).max(5000), z.null()]),
  eligibility: z.string().trim().max(200),
  checkin_code: z.string().trim().max(32),
  registration_url: optionalUrl,
  resources_url: optionalUrl,
  result: z.string().trim().max(300),
  is_win: z.boolean(),
});

export const opportunitySchema = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(10).max(3000),
  organizer: z.string().trim().min(2).max(120),
  category: z.enum([
    "Internship",
    "Hackathon",
    "Competition",
    "Research",
    "Workshop",
    "Scholarship",
    "Entrepreneurship",
    "Other",
  ]),
  eligibility: z.string().trim().min(2).max(250),
  deadline: z.string().trim(),
  apply_url: requiredUrl,
  domain_id: z.string().trim(),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(5).max(5000),
  target_scope: z.enum(["everyone", "core", "domain", "team", "project", "cohort"]),
  target_cohort: z.string().trim().max(60),
  is_pinned: z.boolean(),
});

export const discussionSchema = z.object({
  title: z.string().trim().min(3).max(180),
  body: z.string().trim().min(5).max(5000),
  context_type: z.enum(["project", "domain", "event", "learning_path", "general"]),
});

export const learningPathSchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{2,80}$/, "Use lowercase letters, numbers, and hyphens"),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(3000),
  difficulty: z.enum(["Beginner", "Intermediate", "Advanced"]),
  domain_id: z.string().trim(),
  required_skills: z.array(z.string().trim().min(1).max(40)).max(15),
  completion_criteria: z.string().trim().max(1000),
  is_published: z.boolean(),
});

export const pointsAwardSchema = z.object({
  user_id: z.string().uuid(),
  points: z
    .number()
    .int()
    .min(-10000)
    .max(10000)
    .refine((v) => v !== 0, "Cannot be zero"),
  source_type: z.enum([
    "problem_solve",
    "project_ship",
    "competition",
    "mentoring",
    "event_org",
    "knowledge_share",
    "leadership",
    "learning_module",
    "admin_adjustment",
  ]),
  reason: z.string().trim().min(3, "Explain reason for points").max(400),
  season: z.string().trim().min(2).max(20),
});

export const memberSkillSchema = z.object({
  skill_id: z.string().uuid(),
  proficiency: z.enum(["beginner", "intermediate", "advanced"]),
  evidence_type: z.enum(["self_reported", "project", "challenge", "certification", "competition"]),
  evidence_url: optionalUrl,
  evidence_notes: z.string().trim().max(500),
});
