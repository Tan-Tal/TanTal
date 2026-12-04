import { z } from "zod";

const optionalUrl = z
  .string()
  .trim()
  .max(300, "Keep links under 300 characters")
  .refine(
    (v) => v === "" || /^https?:\/\/\S+$/.test(v),
    "Enter a full link starting with https://",
  );

export const applicationSchema = z.object({
  full_name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().email("Enter a valid email").max(255),
  year_of_study: z.string().trim().min(1, "Enter your year and branch").max(40),
  skills: z.string().trim().min(1, "List at least one skill").max(500),
  github_url: optionalUrl,
  portfolio_url: optionalUrl,
  why_join: z.string().trim().min(20, "Tell us a bit more (20+ characters)").max(2000),
  challenge_answer: z.string().trim().min(20, "Show your thinking (20+ characters)").max(4000),
});
export type ApplicationInput = z.infer<typeof applicationSchema>;

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().email("Enter a valid email").max(255),
  message: z
    .string()
    .trim()
    .min(1, "Message is required")
    .max(1000, "Keep it under 1000 characters"),
});

export const profileSchema = z.object({
  display_name: z.string().trim().min(1, "Display name is required").max(100),
  year_branch: z.string().trim().max(60, "Keep year/branch under 60 characters"),
  bio: z.string().trim().max(1000, "Keep bio under 1000 characters"),
  skills: z.array(z.string().trim().min(1).max(40)).max(20, "Keep up to 20 skills"),
  github_url: optionalUrl,
  portfolio_url: optionalUrl,
  linkedin_url: optionalUrl,
  show_name: z.boolean(),
  show_photo: z.boolean(),
  show_links: z.boolean(),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const applicationReviewSchema = z.object({
  status: z.enum(["pending", "accepted", "rejected"]),
  score: z
    .union([
      z.number().int().min(0, "Score must be 0–100").max(100, "Score must be 0–100"),
      z.null(),
    ])
    .optional(),
  review_notes: z.string().trim().max(1000, "Keep notes under 1000 characters").optional(),
});
export type ApplicationReviewInput = z.infer<typeof applicationReviewSchema>;
