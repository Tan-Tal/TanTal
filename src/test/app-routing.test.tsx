import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { applicationReviewSchema, profileSchema } from "@/lib/forms";
import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("matches /dashboard in the route tree", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/dashboard");

    expect(matches.at(-1)?.routeId).toBe("/dashboard");
  });
});

describe("Dashboard schemas", () => {
  it("validates profile edits and rejects invalid URLs", () => {
    const valid = profileSchema.safeParse({
      display_name: "Tantalian001",
      year_branch: "2nd year, CSE",
      bio: "Building web and systems projects.",
      skills: ["React", "TypeScript"],
      github_url: "https://github.com/Tan-Tal",
      portfolio_url: "",
      linkedin_url: "",
      show_name: true,
      show_photo: false,
      show_links: true,
    });
    expect(valid.success).toBe(true);

    const invalidUrl = profileSchema.safeParse({
      display_name: "Tantalian001",
      year_branch: "",
      bio: "",
      skills: [],
      github_url: "not-a-url",
      portfolio_url: "",
      linkedin_url: "",
      show_name: true,
      show_photo: false,
      show_links: false,
    });
    expect(invalidUrl.success).toBe(false);
  });

  it("validates application review score range", () => {
    expect(
      applicationReviewSchema.safeParse({
        status: "accepted",
        score: 92,
        review_notes: "Strong systems thinking.",
      }).success,
    ).toBe(true);

    expect(
      applicationReviewSchema.safeParse({
        status: "rejected",
        score: 120,
      }).success,
    ).toBe(false);
  });
});
