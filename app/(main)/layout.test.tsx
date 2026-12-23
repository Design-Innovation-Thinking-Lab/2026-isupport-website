import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { auth, findUnique } = vi.hoisted(() => ({
  auth: vi.fn(),
  findUnique: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/db", () => ({
  db: { user: { findUnique } },
}));

const research = vi.hoisted(() => ({ enabled: true }));
vi.mock("@/lib/research", () => ({
  get RESEARCH_FLOW_ENABLED() {
    return research.enabled;
  },
}));

vi.mock("@/components/layout/Navbar", () => ({
  default: ({ user }: { user: { emailAddress?: string | null } | null }) => (
    <div
      data-component="navbar"
      data-state={user ? "signed-in" : "signed-out"}
      data-email={user?.emailAddress ?? ""}
    />
  ),
}));

vi.mock("@/components/layout/AudioPlayer", () => ({
  default: ({ isSignedIn }: { isSignedIn: boolean }) => (
    <div data-component="audio-player" data-signed-in={String(isSignedIn)} />
  ),
}));

vi.mock("@/components/study/PageViewTracker", () => ({
  default: () => <div data-component="page-view-tracker" />,
}));

vi.mock("@/components/layout/Footer", () => ({
  default: ({ isSignedIn }: { isSignedIn: boolean }) => (
    <div data-component="footer" data-signed-in={String(isSignedIn)} />
  ),
}));
vi.mock("@/components/layout/ScrollToTop", () => ({ default: () => null }));
vi.mock("@/components/demographics/ResearchGate", () => ({
  default: () => <div data-component="research-gate" />,
}));
vi.mock("@/components/layout/EmailVerificationBanner", () => ({
  default: () => <div data-component="verification-banner" />,
}));

const { default: MainLayout } = await import("./layout");

describe("MainLayout user lookup outcomes", () => {
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    auth.mockReset();
    findUnique.mockReset();
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps signed-in presentation and auto-save enabled when the user lookup fails", async () => {
    const lookupError = new Error("database unavailable");
    auth.mockResolvedValue({ user: { id: "73" } });
    findUnique.mockRejectedValue(lookupError);

    const layout = await MainLayout({ children: <p>lesson</p> });
    const html = renderToStaticMarkup(layout);

    expect(html).toContain('data-component="navbar" data-state="signed-in"');
    expect(html).toContain('data-component="audio-player" data-signed-in="true"');
    expect(consoleError).toHaveBeenCalledWith(
      "Failed to load user for main layout",
      { userId: 73, error: lookupError },
    );
  });

  it("keeps an absent user record on the existing signed-out path", async () => {
    auth.mockResolvedValue({ user: { id: "73" } });
    findUnique.mockResolvedValue(null);

    const layout = await MainLayout({ children: <p>lesson</p> });
    const html = renderToStaticMarkup(layout);

    expect(html).toContain('data-component="navbar" data-state="signed-out"');
    expect(html).toContain('data-component="audio-player" data-signed-in="false"');
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("keeps a successful lookup on the existing signed-in path", async () => {
    auth.mockResolvedValue({ user: { id: "73" } });
    findUnique.mockResolvedValue({
      emailAddress: "learner@example.com",
      phoneNumber: null,
      isAdmin: false,
      emailVerifiedAt: new Date("2026-09-01T00:00:00.000Z"),
    });

    const layout = await MainLayout({ children: <p>lesson</p> });
    const html = renderToStaticMarkup(layout);

    expect(html).toContain('data-component="navbar" data-state="signed-in"');
    expect(html).toContain('data-email="learner@example.com"');
    expect(html).toContain('data-component="audio-player" data-signed-in="true"');
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("keeps visitors without a session signed out without a lookup or error record", async () => {
    auth.mockResolvedValue(null);

    const layout = await MainLayout({ children: <p>lesson</p> });
    const html = renderToStaticMarkup(layout);

    expect(html).toContain('data-component="navbar" data-state="signed-out"');
    expect(html).toContain('data-component="audio-player" data-signed-in="false"');
    expect(findUnique).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });

  // spectra-scenario: line-helper-access / Footer for a guest
  // spectra-scenario: line-helper-access / Footer for a signed-in user
  it("passes the same sign-in state to the footer as to the audio player (visitor, absent record, found, lookup failed)", async () => {
    const footerState = async () => {
      const html = renderToStaticMarkup(await MainLayout({ children: <p>lesson</p> }));
      return html.match(/data-component="footer" data-signed-in="(true|false)"/)?.[1];
    };

    auth.mockResolvedValue(null);
    expect(await footerState()).toBe("false");

    auth.mockResolvedValue({ user: { id: "73" } });
    findUnique.mockResolvedValue(null);
    expect(await footerState()).toBe("false");

    findUnique.mockResolvedValue({
      emailAddress: "learner@example.com",
      phoneNumber: null,
      isAdmin: false,
      emailVerifiedAt: new Date("2026-09-01T00:00:00.000Z"),
    });
    expect(await footerState()).toBe("true");

    findUnique.mockRejectedValue(new Error("database unavailable"));
    expect(await footerState()).toBe("true");
  });

  it("mounts the page-view tracker for a signed-in user, also when the user lookup fails", async () => {
    auth.mockResolvedValue({ user: { id: "73" } });
    findUnique.mockResolvedValue({
      emailAddress: "learner@example.com",
      phoneNumber: null,
      isAdmin: false,
      emailVerifiedAt: new Date("2026-09-01T00:00:00.000Z"),
    });
    const found = renderToStaticMarkup(await MainLayout({ children: <p>lesson</p> }));
    expect(found).toContain('data-component="page-view-tracker"');

    findUnique.mockRejectedValue(new Error("database unavailable"));
    const failed = renderToStaticMarkup(await MainLayout({ children: <p>lesson</p> }));
    expect(failed).toContain('data-component="page-view-tracker"');
  });

  it("does not mount the page-view tracker for visitors or when the user record is absent", async () => {
    auth.mockResolvedValue(null);
    const visitor = renderToStaticMarkup(await MainLayout({ children: <p>lesson</p> }));
    expect(visitor).not.toContain('data-component="page-view-tracker"');

    auth.mockResolvedValue({ user: { id: "73" } });
    findUnique.mockResolvedValue(null);
    const absent = renderToStaticMarkup(await MainLayout({ children: <p>lesson</p> }));
    expect(absent).not.toContain('data-component="page-view-tracker"');
  });

  it.each([
    [true, true],
    [false, false],
  ])("mounts the research flow only while it is switched on (enabled=%s)", async (enabled, mounted) => {
    research.enabled = enabled;
    auth.mockResolvedValue({ user: { id: "73" } });
    findUnique.mockResolvedValue({
      emailAddress: "learner@example.com",
      phoneNumber: null,
      isAdmin: false,
      emailVerifiedAt: new Date("2026-09-01T00:00:00.000Z"),
    });

    const layout = await MainLayout({ children: <p>lesson</p> });
    const html = renderToStaticMarkup(layout);

    expect(html.includes('data-component="research-gate"')).toBe(mounted);
    research.enabled = true;
  });
});
