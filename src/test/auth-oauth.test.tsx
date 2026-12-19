import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { extractOAuthError, sanitizeNextPath } from "@/lib/auth-redirect";

const {
  mockSignInWithOAuth,
  mockSignInWithPassword,
  mockSignUp,
  mockResetPasswordForEmail,
  mockSignOut,
  mockToastError,
  mockToastSuccess,
  mockNavigate,
  mockDbRpc,
  authState,
} = vi.hoisted(() => ({
  mockSignInWithOAuth: vi.fn(),
  mockSignInWithPassword: vi.fn(),
  mockSignUp: vi.fn(),
  mockResetPasswordForEmail: vi.fn(),
  mockSignOut: vi.fn(),
  mockToastError: vi.fn(),
  mockToastSuccess: vi.fn(),
  mockNavigate: vi.fn(),
  mockDbRpc: vi.fn(),
  authState: {
    user: null as { id: string; email: string } | null,
    ready: true,
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      signInWithOAuth: mockSignInWithOAuth,
      signInWithPassword: mockSignInWithPassword,
      signUp: mockSignUp,
      resetPasswordForEmail: mockResetPasswordForEmail,
      signOut: mockSignOut,
    },
  },
}));

vi.mock("sonner", () => ({
  toast: {
    error: mockToastError,
    success: mockToastSuccess,
  },
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuthUser: () => authState,
}));

vi.mock("@/lib/db", () => ({
  dbRpc: mockDbRpc,
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => ({ options: opts }),
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
  useNavigate: () => mockNavigate,
}));

import { GoogleButton } from "@/components/site/GoogleButton";
import { Route as AuthRoute } from "@/routes/auth";

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/auth");
});

beforeEach(() => {
  vi.clearAllMocks();
  authState.user = null;
  authState.ready = true;
  mockDbRpc.mockResolvedValue(0);
  window.history.replaceState(null, "", "/auth");
});

describe("OAuth redirect & error utilities", () => {
  it("allows internal paths and rejects open redirects", () => {
    expect(sanitizeNextPath("/dashboard")).toBe("/dashboard");
    expect(sanitizeNextPath("/projects/campus-mesh?tab=tasks")).toBe(
      "/projects/campus-mesh?tab=tasks",
    );
    expect(sanitizeNextPath("https://evil.example/phish")).toBe("/dashboard");
    expect(sanitizeNextPath("//evil.example")).toBe("/dashboard");
    expect(sanitizeNextPath("/\\evil.example")).toBe("/dashboard");
    expect(sanitizeNextPath(null)).toBe("/dashboard");
  });

  it("extracts OAuth errors from search and hash and cleans only error keys", () => {
    const fromSearch = extractOAuthError(
      "?next=%2Fcareer&error=access_denied&error_description=User+cancelled+the+login",
      "",
    );
    expect(fromSearch.message).toBe("User cancelled the login");
    expect(fromSearch.cleanedPath).toBe("?next=%2Fcareer");

    const fromHash = extractOAuthError(
      "",
      "#error=server_error&error_code=500&error_description=Unexpected%20OAuth%20failure",
    );
    expect(fromHash.message).toBe("Unexpected OAuth failure");
    expect(fromHash.cleanedPath).toBe("");

    const clean = extractOAuthError("?next=%2Fdashboard", "");
    expect(clean.message).toBeNull();
    expect(clean.cleanedPath).toBeNull();
  });
});

describe("GoogleButton", () => {
  it("sets select_account & offline queryParams, disables while redirecting, and blocks double clicks", async () => {
    let resolveOAuth!: (val: { error: null }) => void;
    mockSignInWithOAuth.mockReturnValue(
      new Promise((resolve) => {
        resolveOAuth = resolve;
      }),
    );

    render(<GoogleButton />);
    const btn = screen.getByRole("button", { name: /continue with google/i });
    expect((btn as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(btn);
    fireEvent.click(btn);

    expect(mockSignInWithOAuth).toHaveBeenCalledTimes(1);
    expect(mockSignInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
        queryParams: {
          prompt: "select_account",
          access_type: "offline",
        },
      },
    });
    expect(screen.getByRole("button", { name: /redirecting to google/i })).toBeTruthy();
    expect((screen.getByRole("button") as HTMLButtonElement).disabled).toBe(true);

    resolveOAuth({ error: null });
  });

  it("resets loading state and shows error toast when Google OAuth fails", async () => {
    mockSignInWithOAuth.mockResolvedValue({
      error: { message: "OAuth provider is temporarily unavailable." },
    });

    render(<GoogleButton redirectPath="/career" />);
    fireEvent.click(screen.getByRole("button", { name: /continue with google/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith("OAuth provider is temporarily unavailable.");
      expect(
        (screen.getByRole("button", { name: /continue with google/i }) as HTMLButtonElement)
          .disabled,
      ).toBe(false);
    });
    expect(mockSignInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          redirectTo: `${window.location.origin}/career`,
        }),
      }),
    );
  });
});

describe("AuthPage OAuth & Redirect Flow", () => {
  const AuthComp = (AuthRoute.options as { component: React.ComponentType }).component;

  it("renders OAuth error alert from URL, toasts it, and cleans error params while preserving next", async () => {
    window.history.replaceState(
      null,
      "",
      "/auth?next=%2Fevents&error=access_denied&error_description=Permission+denied+by+user",
    );

    render(<AuthComp />);

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Permission denied by user");
    });
    expect(mockToastError).toHaveBeenCalledWith("Permission denied by user");
    expect(window.location.search).toBe("?next=%2Fevents");
  });

  it("renders Continue with Google on both Sign in and Create account tabs", async () => {
    render(<AuthComp />);

    expect(screen.getByRole("button", { name: /continue with google/i })).toBeTruthy();

    const createTab = screen.getByRole("tab", { name: /create account/i });
    fireEvent.mouseDown(createTab);
    fireEvent.click(createTab);

    await waitFor(() => {
      expect(screen.getByLabelText("Name")).toBeTruthy();
      expect(screen.getByRole("button", { name: /continue with google/i })).toBeTruthy();
    });
  });

  it("claims applications non-blockingly and redirects authenticated users to validated next or /dashboard", async () => {
    window.history.replaceState(null, "", "/auth?next=%2Fevents");
    mockDbRpc.mockRejectedValueOnce(new Error("RPC optional"));
    authState.user = { id: "user-123", email: "member@tantal.club" };

    render(<AuthComp />);

    await waitFor(() => {
      expect(mockDbRpc).toHaveBeenCalledWith("claim_my_applications");
      expect(mockNavigate).toHaveBeenCalledWith({ href: "/events", replace: true });
    });

    vi.clearAllMocks();
    cleanup();
    window.history.replaceState(null, "", "/auth");
    authState.user = { id: "user-123", email: "member@tantal.club" };

    render(<AuthComp />);
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith({ to: "/dashboard", replace: true });
    });
  });
});
