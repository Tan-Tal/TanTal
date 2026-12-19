import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProfileRow } from "@/lib/dashboard";
import type {
  AuthorBadge,
  DiscussionCommentRow,
  DiscussionLikeRow,
  DiscussionRow,
  DomainRow,
} from "@/lib/platform-types";

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

const {
  authState,
  mockToggleLikeMutateAsync,
  mockCreateDiscussionMutateAsync,
  mockDeleteDiscussionMutateAsync,
  mockTogglePinMutateAsync,
  mockAddCommentMutateAsync,
  mockUpdateProfileMutateAsync,
  mockToastSuccess,
  mockToastError,
  dataStore,
} = vi.hoisted(() => ({
  authState: {
    user: { id: "user-1", email: "builder@tantal.club" } as { id: string; email: string } | null,
    ready: true,
  },
  mockToggleLikeMutateAsync: vi.fn(),
  mockCreateDiscussionMutateAsync: vi.fn(),
  mockDeleteDiscussionMutateAsync: vi.fn(),
  mockTogglePinMutateAsync: vi.fn(),
  mockAddCommentMutateAsync: vi.fn(),
  mockUpdateProfileMutateAsync: vi.fn(),
  mockToastSuccess: vi.fn(),
  mockToastError: vi.fn(),
  dataStore: {
    roles: ["member"] as string[],
    discussions: [] as DiscussionRow[],
    likes: [] as DiscussionLikeRow[],
    commentCounts: {} as Record<string, number>,
    comments: [] as DiscussionCommentRow[],
    authors: {} as Record<string, AuthorBadge>,
    domains: [] as DomainRow[],
    announcements: [] as {
      id: string;
      title: string;
      body: string;
      target_scope: string;
      is_pinned: boolean;
      published_at: string;
    }[],
  },
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => ({ options: opts }),
  Link: ({
    children,
    to,
    params,
    search,
  }: {
    children: React.ReactNode;
    to: string;
    params?: Record<string, string>;
    search?: Record<string, string>;
  }) => {
    let href = to;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        href = href.replace(`$${k}`, v);
      }
    }
    if (search && Object.keys(search).length > 0) {
      href = `${href}?${new URLSearchParams(search).toString()}`;
    }
    return <a href={href}>{children}</a>;
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: mockToastSuccess,
    error: mockToastError,
  },
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuthUser: () => authState,
  useMyRoles: () => ({ data: dataStore.roles, isLoading: false }),
  isStaffRole: (roles: string[]) => roles.includes("admin") || roles.includes("core"),
}));

vi.mock("@/lib/dashboard", () => ({
  useDiscussions: () => ({ data: dataStore.discussions, isLoading: false }),
  useDiscussionLikes: () => ({ data: dataStore.likes, isLoading: false }),
  useDiscussionCommentCounts: () => ({ data: dataStore.commentCounts, isLoading: false }),
  useDiscussionComments: () => ({
    data: dataStore.comments,
    isLoading: false,
    isSuccess: true,
  }),
  useAuthorProfiles: () => ({ data: dataStore.authors, isLoading: false }),
  useToggleDiscussionLike: () => ({ mutateAsync: mockToggleLikeMutateAsync, isPending: false }),
  useCreateDiscussion: () => ({ mutateAsync: mockCreateDiscussionMutateAsync, isPending: false }),
  useDeleteDiscussion: () => ({ mutateAsync: mockDeleteDiscussionMutateAsync, isPending: false }),
  useTogglePinDiscussion: () => ({ mutateAsync: mockTogglePinMutateAsync, isPending: false }),
  useAddDiscussionComment: () => ({ mutateAsync: mockAddCommentMutateAsync, isPending: false }),
  useUpdateProfile: () => ({ mutateAsync: mockUpdateProfileMutateAsync, isPending: false }),
  useScopedAnnouncements: () => ({ data: dataStore.announcements, isLoading: false }),
}));

vi.mock("@/lib/live-club-data", () => ({
  useDomains: () => ({ data: dataStore.domains }),
  useLiveMembers: () => [
    {
      id: "m-1",
      userId: "user-admin",
      name: "Aarav Rao",
      role: "President",
      avatarUrl: null,
      domainName: "Systems",
      skills: ["Rust"],
      points: 420,
      isFallback: false,
    },
  ],
}));

import { DiscussionFeed } from "@/components/community/DiscussionFeed";
import { OnboardingBanner } from "@/components/dashboard/OnboardingBanner";
import { Route as CommunityRoute } from "@/routes/community";

const baseDiscussions: DiscussionRow[] = [
  {
    id: "disc-1",
    context_type: "project",
    context_id: null,
    title: "Rust Gateway Benchmark Thread",
    body: "Comparing epoll vs io_uring latencies across 10k concurrent WebSocket peers.",
    author_id: "user-admin",
    is_pinned: true,
    created_at: "2026-12-10T10:00:00.000Z",
    updated_at: "2026-12-10T10:00:00.000Z",
  },
  {
    id: "disc-2",
    context_type: "general",
    context_id: null,
    title: "Weekend Study Jam Notes",
    body: "Sharing curated graph theory notes and practice problems for Saturday's sprint.",
    author_id: "user-1",
    is_pinned: false,
    created_at: "2026-12-12T10:00:00.000Z",
    updated_at: "2026-12-12T10:00:00.000Z",
  },
];

const incompleteProfile: ProfileRow = {
  id: "user-1",
  display_name: "New Builder",
  headline: "",
  avatar_url: null,
  year_branch: "",
  department: "",
  primary_domain_id: null,
  bio: "",
  skills: [],
  interests: [],
  career_interests: [],
  learning_objectives: [],
  certifications: [],
  competitions: [],
  github_url: null,
  portfolio_url: null,
  linkedin_url: null,
  points: 0,
  show_name: false,
  show_photo: false,
  show_links: false,
  is_portfolio_public: false,
  membership_status: "applicant",
  member_code: null,
  joined_club_at: null,
  created_at: "2026-12-18T10:00:00.000Z",
  updated_at: "2026-12-18T10:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  authState.user = { id: "user-1", email: "builder@tantal.club" };
  authState.ready = true;
  dataStore.roles = ["member"];
  dataStore.discussions = [...baseDiscussions];
  dataStore.likes = [
    { discussion_id: "disc-2", user_id: "user-admin", created_at: "2026-12-12T11:00:00.000Z" },
    { discussion_id: "disc-2", user_id: "user-2", created_at: "2026-12-12T11:05:00.000Z" },
    { discussion_id: "disc-1", user_id: "user-1", created_at: "2026-12-12T11:10:00.000Z" },
  ];
  dataStore.commentCounts = { "disc-1": 2, "disc-2": 1 };
  dataStore.comments = [
    {
      id: "c-1",
      discussion_id: "disc-1",
      author_id: "user-2",
      body: "Great benchmark breakdown!",
      created_at: "2026-12-11T09:00:00.000Z",
    },
  ];
  dataStore.authors = {
    "user-admin": {
      id: "user-admin",
      display_name: "Aarav Rao",
      avatar_url: null,
      top_role: "admin",
    },
    "user-1": {
      id: "user-1",
      display_name: "Maya Lin",
      avatar_url: null,
      top_role: "core",
    },
    "user-2": {
      id: "user-2",
      display_name: "Kiran Das",
      avatar_url: null,
      top_role: "guest",
    },
  };
  dataStore.domains = [
    {
      id: "dom-1",
      slug: "systems",
      name: "Systems & Backend",
      description: "",
      lead_id: null,
      color: "#a3e635",
      is_active: true,
      created_at: "2026-12-01T00:00:00.000Z",
      updated_at: "2026-12-01T00:00:00.000Z",
    },
  ];
  dataStore.announcements = [];
  mockToggleLikeMutateAsync.mockResolvedValue(undefined);
  mockUpdateProfileMutateAsync.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
});

describe("DiscussionFeed & /community Hub", () => {
  it("renders author badges, reply author info, filters by search/category, and toggles upvote", async () => {
    render(<DiscussionFeed />);

    expect(screen.getAllByText("Aarav Rao").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Admin").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Maya Lin").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Core").length).toBeGreaterThan(0);
    expect(screen.getByText("Kiran Das")).toBeTruthy();
    expect(screen.getByText("Newcomer")).toBeTruthy();

    const authorLinks = screen.getAllByRole("link", { name: "Aarav Rao" });
    expect(authorLinks[0]?.getAttribute("href")).toBe("/portfolio/user-admin");

    fireEvent.click(screen.getByRole("button", { name: "General" }));
    expect(screen.queryByRole("heading", { name: "Rust Gateway Benchmark Thread" })).toBeNull();
    expect(screen.getAllByText("Weekend Study Jam Notes").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "All" }));
    fireEvent.change(screen.getByLabelText("Search discussions"), {
      target: { value: "gateway" },
    });
    expect(screen.queryByText("Weekend Study Jam Notes")).toBeNull();
    expect(screen.getAllByText("Rust Gateway Benchmark Thread").length).toBeGreaterThan(0);

    const upvoteBtn = screen.getByRole("button", {
      name: "Upvote Rust Gateway Benchmark Thread",
    });
    fireEvent.click(upvoteBtn);

    await waitFor(() => {
      expect(mockToggleLikeMutateAsync).toHaveBeenCalledWith({
        discussionId: "disc-1",
        liked: true,
      });
    });
  });

  it("shows unauthenticated /community CTA linking to /auth?next=/community", () => {
    authState.user = null;
    const CommunityPage = CommunityRoute.options.component as React.ComponentType;
    render(<CommunityPage />);

    expect(screen.getByText("Sign in to join Tantal Club discussions")).toBeTruthy();
    const ctaLink = screen.getByRole("link", { name: /Sign in with Google/i });
    expect(decodeURIComponent(ctaLink.getAttribute("href") ?? "")).toBe("/auth?next=/community");
  });
});

describe("OnboardingBanner", () => {
  it("shows for incomplete profiles, saves changes, and dismisses persistently", async () => {
    render(<OnboardingBanner profile={incompleteProfile} userId="user-1" />);

    expect(screen.getByText("Finish your Tantal Club builder card")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Primary Domain"), { target: { value: "dom-1" } });
    fireEvent.change(screen.getByLabelText("1-Line Bio"), {
      target: { value: "Building distributed backends in Rust." },
    });
    fireEvent.click(screen.getByRole("switch"));
    fireEvent.click(screen.getByRole("button", { name: "Save Profile" }));

    await waitFor(() => {
      expect(mockUpdateProfileMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          display_name: "New Builder",
          primary_domain_id: "dom-1",
          bio: "Building distributed backends in Rust.",
          show_name: true,
          show_photo: true,
        }),
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "Dismiss setup banner" }));
    expect(screen.queryByText("Finish your Tantal Club builder card")).toBeNull();
    expect(window.localStorage.getItem("tantal-onboarding-dismissed:user-1")).toBe("1");
  });

  it("stays hidden when bio and primary_domain_id are already completed", () => {
    render(
      <OnboardingBanner
        profile={{
          ...incompleteProfile,
          primary_domain_id: "dom-1",
          bio: "Systems member at Tantal Club.",
        }}
        userId="user-1"
      />,
    );

    expect(screen.queryByText("Finish your Tantal Club builder card")).toBeNull();
  });
});
