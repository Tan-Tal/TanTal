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
