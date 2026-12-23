import { beforeEach, describe, expect, it, vi } from "vitest";

type FakeProgress = {
  status: string | null;
  lastPlaybackPosition: number | null;
  completedAt: Date | null;
  lesson: {
    title: string | null;
    position: number | null;
    module: { title: string | null };
  };
};

type FakeProfile = {
  city: string;
  careRelationship: string | null;
  careStage: string | null;
  experienceYears: number | null;
  role: string | null;
  workplace: string | null;
  ageBracket: string | null;
  gender: string | null;
  educationLevel: string | null;
  occupation: string | null;
  researchConsentGranted: boolean | null;
};

type FakeExportUser = {
  id: number;
  userType: string | null;
  caregiverType: string | null;
  profile: FakeProfile | null;
  progress: FakeProgress[];
  _count: { progress: number };
  emailVerifiedAt: Date | null;
  emailAddress: string;
  createdAt: Date;
};

const users: FakeExportUser[] = [];
const findMany = vi.fn(async (args?: {
  where?: { profile?: { is?: { researchConsentGranted?: boolean } } };
}) => {
  if (args?.where?.profile?.is?.researchConsentGranted === true) {
    return users.filter((user) => user.profile?.researchConsentGranted === true);
  }
  return users;
});
const auth = vi.fn(
  async (): Promise<{ user: { id: string } } | null> => ({ user: { id: "900" } }),
);
const findUnique = vi.fn(async () => ({ id: 900, isAdmin: true }));

vi.mock("@/lib/auth", () => ({
  auth,
}));

vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique,
      findMany,
    },
  },
}));

const { GET } = await import("./route");
const { GET: getPersonExport } = await import("../users/route");

function fakeProgress(lessonTitle: string): FakeProgress {
  return {
    status: "in_progress",
    lastPlaybackPosition: 30,
    completedAt: null,
    lesson: {
      title: lessonTitle,
      position: 1,
      module: { title: "基礎單元" },
    },
  };
}

function fakeUser(
  id: number,
  progress: FakeProgress[],
  profile: FakeProfile | null = fakeProfile(),
): FakeExportUser {
  return {
    id,
    userType: "general_public",
    caregiverType: "non_caregiver",
    profile,
    progress,
    _count: { progress: progress.filter((record) => record.status === "completed").length },
    emailVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
    emailAddress: `user-${id}@example.com`,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  };
}

function fakeProfile(
  researchConsentGranted: boolean | null = true,
  city = "",
): FakeProfile {
  return {
    city,
    careRelationship: null,
    careStage: null,
    experienceYears: null,
    role: null,
    workplace: null,
    ageBracket: null,
    gender: null,
    educationLevel: null,
    occupation: null,
    researchConsentGranted,
  };
}

function cells(line: string): string[] {
  return line
    .replace(/^\uFEFF/, "")
    .split(",")
    .map((cell) => cell.slice(1, -1).replace(/""/g, '"'));
}

describe("GET /api/admin/export/learning-progress", () => {
  beforeEach(() => {
    users.length = 0;
    vi.clearAllMocks();
    auth.mockResolvedValue({ user: { id: "900" } });
    findUnique.mockResolvedValue({ id: 900, isAdmin: true });
  });

  it("exports one row for each stored progress record and none for a user without progress", async () => {
    users.push(
      fakeUser(
        101,
        [
          fakeProgress("第一課"),
          fakeProgress("第二課"),
          fakeProgress("第三課"),
        ],
      ),
      fakeUser(105, [fakeProgress("唯一一課")]),
      fakeUser(104, []),
    );

    const response = await GET();
    const csv = await response.text();
    const rows = csv.split("\r\n");

    expect(response.status).toBe(200);
    expect(rows).toHaveLength(5);
    expect(rows.filter((row) => row.includes('"101"'))).toHaveLength(3);
    expect(rows.filter((row) => row.includes('"105"'))).toHaveLength(1);
    expect(csv).toContain('"第一課"');
    expect(csv).toContain('"第二課"');
    expect(csv).toContain('"第三課"');
    expect(csv).not.toContain('"104"');
  });

  it("repeats lesson context and the same labeled background values used by the person export", async () => {
    const firstProgress = fakeProgress("認識失智症");
    firstProgress.status = "completed";
    firstProgress.lastPlaybackPosition = 125;
    firstProgress.completedAt = new Date("2026-08-09T10:11:12.000Z");
    firstProgress.lesson.position = 2;
    firstProgress.lesson.module.title = "基礎知識";

    const secondProgress = fakeProgress("溝通技巧");
    secondProgress.lesson.position = 3;
    secondProgress.lesson.module.title = "日常照護";

    users.push(
      fakeUser(201, [firstProgress, secondProgress], {
        city: "台南市",
        careRelationship: "parent",
        careStage: "moderate",
        experienceYears: 5,
        role: "護理師",
        workplace: "社區診所",
        ageBracket: "40-49",
        gender: "female",
        educationLevel: "college",
        occupation: "medical_care",
        researchConsentGranted: true,
      }),
    );

    const detailResponse = await GET();
    const detailLines = (await detailResponse.text()).split("\r\n");
    const detailHeader = cells(detailLines[0]);
    const detailRows = detailLines.slice(1).map(cells);

    const personResponse = await getPersonExport();
    const personLines = (await personResponse.text()).split("\r\n");
    const personHeader = cells(personLines[0]);
    const personRow = cells(personLines[1]);

    expect(detailHeader).toEqual([
      "ID",
      "所屬單元",
      "課程名稱",
      "課程順序",
      "進度狀態",
      "最後播放位置",
      "完成時間",
      "身份",
      "照顧者類型",
      "縣市",
      "照顧關係",
      "失智程度",
      "照顧年資",
      "職稱",
      "單位",
      "年齡",
      "性別",
      "教育程度",
      "職業",
      "研究同意",
    ]);
    expect(detailRows).toHaveLength(2);
    expect(detailRows[0].slice(0, 7)).toEqual([
      "201",
      "基礎知識",
      "認識失智症",
      "2",
      "completed",
      "125",
      "2026-08-09T10:11:12.000Z",
    ]);

    const sharedBackgroundHeaders = [
      "身份",
      "照顧者類型",
      "縣市",
      "照顧關係",
      "失智程度",
      "照顧年資",
      "職稱",
      "單位",
      "年齡",
      "性別",
      "教育程度",
      "職業",
      "研究同意",
    ];
    const detailBackground = sharedBackgroundHeaders.map(
      (header) => detailRows[0][detailHeader.indexOf(header)],
    );
    const personBackground = sharedBackgroundHeaders.map(
      (header) => personRow[personHeader.indexOf(header)],
    );

    expect(detailRows[1].slice(7)).toEqual(detailBackground);
    expect(detailBackground).toEqual(personBackground);
  });

  it("refuses a non-administrator without querying or returning rows", async () => {
    users.push(fakeUser(301, [fakeProgress("不得外洩的課程")]));
    findUnique.mockResolvedValueOnce({ id: 900, isAdmin: false });

    const response = await GET();
    const body = await response.text();

    expect(response.status).toBe(403);
    expect(body).not.toContain("不得外洩的課程");
    expect(findMany).not.toHaveBeenCalled();
  });

  it("refuses an unauthenticated request before querying any user data", async () => {
    auth.mockResolvedValueOnce(null);

    const response = await GET();
    const body = await response.text();

    expect(response.status).toBe(401);
    expect(body).not.toContain("ID");
    expect(findUnique).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });

  it("adds a BOM and neutralizes every formula prefix while escaping quotes", async () => {
    users.push(
      fakeUser(302, [
        fakeProgress("=SUM(1,1)"),
        fakeProgress("+1"),
        fakeProgress("-2"),
        fakeProgress('@"danger"'),
      ]),
    );

    const response = await GET();
    const bytes = new Uint8Array(await response.arrayBuffer());
    const csv = new TextDecoder().decode(bytes.slice(3));

    expect(response.status).toBe(200);
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(csv).toContain('"\'=SUM(1,1)"');
    expect(csv).toContain('"\'+1"');
    expect(csv).toContain('"\'-2"');
    expect(csv).toContain('"\'@""danger"""');
    expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(response.headers.get("content-disposition")).toMatch(
      /^attachment; filename="isupport_learning_progress_\d{4}-\d{2}-\d{2}\.csv"$/,
    );
  });

  it("returns an error response and logs the failure when the export query fails", async () => {
    const queryError = new Error("database unavailable");
    findMany.mockRejectedValueOnce(queryError);
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(response.headers.get("content-disposition")).toBeNull();
    expect(body).toEqual({ error: "Failed to export learning progress" });
    expect(consoleError).toHaveBeenCalledWith(
      "Failed to export learning progress:",
      queryError,
    );

    consoleError.mockRestore();
  });

  it("exports only users whose research consent is explicitly granted", async () => {
    users.push(
      fakeUser(101, [fakeProgress("同意者課程")], fakeProfile(true, "台北市")),
      fakeUser(
        102,
        [fakeProgress("婉拒者第一課"), fakeProgress("婉拒者第二課")],
        fakeProfile(false, "不可出現的婉拒者城市"),
      ),
      fakeUser(103, [fakeProgress("未回應者課程")], fakeProfile(null, "不可出現的未回應者城市")),
      fakeUser(404, [fakeProgress("無法判定者課程")], null),
    );

    const response = await GET();
    const csv = await response.text();

    expect(response.status).toBe(200);
    expect(csv).toContain('"101"');
    expect(csv).toContain('"同意者課程"');
    expect(csv).not.toContain('"102"');
    expect(csv).not.toContain("不可出現的婉拒者城市");
    expect(csv).not.toContain('"103"');
    expect(csv).not.toContain("不可出現的未回應者城市");
    expect(csv).not.toContain('"404"');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { profile: { is: { researchConsentGranted: true } } },
      }),
    );
  });

  it("applies a consent withdrawal to the next export", async () => {
    const user = fakeUser(405, [fakeProgress("撤回前可匯出")], fakeProfile(true));
    users.push(user);

    const beforeWithdrawal = await GET();
    expect(await beforeWithdrawal.text()).toContain('"405"');

    user.profile!.researchConsentGranted = false;

    const afterWithdrawal = await GET();
    expect(await afterWithdrawal.text()).not.toContain('"405"');
  });
});
