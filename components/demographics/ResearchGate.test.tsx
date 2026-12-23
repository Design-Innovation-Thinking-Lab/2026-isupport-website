import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

type FakeProfile = {
  researchConsentGranted: boolean | null;
  ageBracket: string | null;
  gender: string | null;
  educationLevel: string | null;
  city: string | null;
  occupation: string | null;
};

let profile: FakeProfile | null = null;

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () => ({ user: { id: "103" } })),
}));

vi.mock("@/lib/db", () => ({
  db: {
    profile: {
      findUnique: vi.fn(() => Promise.resolve(profile)),
    },
  },
}));

vi.mock("./ResearchOnboarding", () => ({
  default: ({ consentGranted }: { consentGranted: boolean | null }) => (
    <div data-consent={String(consentGranted)}>research onboarding</div>
  ),
}));

const research = vi.hoisted(() => ({ demographics: false }));
vi.mock("@/lib/research", () => ({
  get DEMOGRAPHICS_PROMPT_ENABLED() {
    return research.demographics;
  },
}));

const { default: ResearchGate } = await import("./ResearchGate");

describe("ResearchGate consent display conditions", () => {
  beforeEach(() => {
    research.demographics = false;
    profile = {
      researchConsentGranted: null,
      ageBracket: null,
      gender: null,
      educationLevel: null,
      city: null,
      occupation: null,
    };
  });

  it("renders research onboarding with an unanswered consent state", async () => {
    const html = renderToStaticMarkup(await ResearchGate());

    expect(html).toContain("research onboarding");
    expect(html).toContain('data-consent="null"');
  });

  it("does not render the research flow again after a decline", async () => {
    profile!.researchConsentGranted = false;

    expect(await ResearchGate()).toBeNull();
  });

  it("does not render the research flow after consent and demographics are complete", async () => {
    profile = {
      researchConsentGranted: true,
      ageBracket: "40-49",
      gender: "female",
      educationLevel: "college",
      city: "台北市",
      occupation: "medical_care",
    };

    expect(await ResearchGate()).toBeNull();
  });

  it("does not ask for demographics after consent while the demographic prompt is off", async () => {
    profile!.researchConsentGranted = true;

    expect(await ResearchGate()).toBeNull();
  });

  it("asks for missing demographics after consent while the demographic prompt is on", async () => {
    research.demographics = true;
    profile!.researchConsentGranted = true;

    const html = renderToStaticMarkup(await ResearchGate());

    expect(html).toContain('data-consent="true"');
  });
});
