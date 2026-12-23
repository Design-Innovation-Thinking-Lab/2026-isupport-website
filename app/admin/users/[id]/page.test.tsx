import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

function grantedProfile() {
  return {
    ageBracket: null,
    gender: null,
    educationLevel: null,
    occupation: null,
    city: "Taipei",
    researchConsentGranted: true,
    careRelationship: null,
    careStage: null,
    experienceYears: null,
    role: null,
    workplace: null,
  };
}

let profile: ReturnType<typeof grantedProfile> | null = grantedProfile();
let lineDisplayName: string | null = null;
let lineId: string | null = null;

const findUnique = vi.fn(async () => ({
  id: 101,
  emailAddress: "user-101@example.com",
  phoneNumber: null,
  lineId,
  lineDisplayName,
  userType: "general_public",
  caregiverType: "non_caregiver",
  isAdmin: false,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  profile,
  progress: [],
}));

vi.mock("@/lib/db", () => ({
  db: { user: { findUnique } },
}));

vi.mock("./ConsentWithdrawalButton", () => ({
  ConsentWithdrawalButton: ({ userId, declined }: { userId: number; declined: boolean }) => (
    <button data-user-id={userId} data-declined={String(declined)}>
      withdrawal control
    </button>
  ),
}));

vi.mock("./ResearchStaffToggle", () => ({
  ResearchStaffToggle: ({ userId, isResearchStaff }: { userId: number; isResearchStaff: boolean }) => (
    <button data-staff-user-id={userId} data-staff={String(isResearchStaff)}>
      research staff control
    </button>
  ),
}));

const { default: AdminUserDetailPage } = await import("./page");

describe("AdminUserDetailPage", () => {
  beforeEach(() => {
    profile = grantedProfile();
    lineDisplayName = null;
    lineId = null;
  });

  const render = async () =>
    renderToStaticMarkup(await AdminUserDetailPage({ params: Promise.resolve({ id: "101" }) }));

  it("uses the LINE name as the page title and lists it next to the LINE ID", async () => {
    lineDisplayName = "小美";
    lineId = "U1234abcd";

    const html = await render();

    expect(html).toMatch(/<h1[^>]*>小美/);
    expect(html).toContain("<dt>LINE 名稱</dt><dd>小美</dd>");
    expect(html).toContain("<dt>LINE ID</dt><dd>U1234abcd</dd>");
  });

  it("falls back to the email prefix as the title and shows a dash for a missing LINE name", async () => {
    const html = await render();

    expect(html).toMatch(/<h1[^>]*>user-101/);
    expect(html).toContain("<dt>LINE 名稱</dt><dd>—</dd>");
  });

  it("renders the consent withdrawal operation for the displayed user", async () => {
    const page = await AdminUserDetailPage({
      params: Promise.resolve({ id: "101" }),
    });
    const html = renderToStaticMarkup(page);

    expect(html).toContain("withdrawal control");
    expect(html).toContain('data-user-id="101"');
    expect(html).toContain('data-declined="false"');
  });

  it("renders the withdrawal operation when the user has no profile row yet", async () => {
    profile = null;

    const page = await AdminUserDetailPage({
      params: Promise.resolve({ id: "101" }),
    });
    const html = renderToStaticMarkup(page);

    expect(html).toContain("withdrawal control");
    expect(html).toContain('data-user-id="101"');
    expect(html).toContain('data-declined="false"');
  });
});
