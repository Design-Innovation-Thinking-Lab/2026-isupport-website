import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Row = {
  id: number;
  studyId: string;
  userId: number | null;
  fullName: string | null;
  contactPhone: string | null;
  formData: unknown;
  formSubmittedAt: Date | null;
  note: string | null;
  systemNote: string | null;
};

const rows = new Map<string, Row>();
let nextId = 1;
let failWrites = false;
/** 測試用：下一次 create 前先讓「另一個請求」寫入這一筆，模擬同時送出同一編號 */
let raceBeforeCreate: (() => void) | null = null;
/** 測試用：下一次 updateMany 前先讓「另一個請求」改掉資料，模擬同時寫入 */
let raceBeforeNoteWrite: (() => void) | null = null;
const writes: string[] = [];

vi.mock("@/lib/db", () => ({
  db: {
    participant: {
      findUnique: async ({ where }: { where: { studyId: string } }) => {
        const row = rows.get(where.studyId);
        return row ? { ...row } : null;
      },
      create: async ({ data }: { data: Omit<Row, "id" | "userId" | "note" | "systemNote"> }) => {
        if (failWrites) throw new Error("db down");
        if (raceBeforeCreate) {
          const race = raceBeforeCreate;
          raceBeforeCreate = null;
          race();
        }
        if (rows.has(data.studyId)) {
          throw Object.assign(new Error("Unique constraint failed"), { code: "P2002" });
        }
        const row: Row = { id: nextId++, userId: null, note: null, systemNote: null, ...data, formSubmittedAt: data.formSubmittedAt ?? null } as Row;
        rows.set(data.studyId, row);
        writes.push("create");
        return row;
      },
      update: async ({ where, data }: { where: { studyId: string }; data: Partial<Row> }) => {
        if (failWrites) throw new Error("db down");
        Object.assign(rows.get(where.studyId)!, data);
        writes.push("update");
        return rows.get(where.studyId);
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { studyId: string } & Record<string, unknown>;
        data: Partial<Row>;
      }) => {
        if (failWrites) throw new Error("db down");
        if (raceBeforeNoteWrite) {
          const race = raceBeforeNoteWrite;
          raceBeforeNoteWrite = null;
          race();
        }
        const row = rows.get(where.studyId);
        if (!row) return { count: 0 };
        // 條件式更新：每個條件欄位都要等於目前的值（{ equals: DbNull } 代表要是空的）
        for (const [k, v] of Object.entries(where)) {
          if (k === "studyId") continue;
          const current = (row as unknown as Record<string, unknown>)[k];
          const ok = v && typeof v === "object" && "equals" in v ? current === null || current === undefined : current === v;
          if (!ok) return { count: 0 };
        }
        Object.assign(row, data);
        writes.push("updateMany");
        return { count: 1 };
      },
    },
  },
}));

const { POST } = await import("./route");

const SECRET = "test-secret-123";

function send(body: unknown, auth: string | null = `Bearer ${SECRET}`) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (auth !== null) headers.Authorization = auth;
  return POST(
    new Request("http://localhost/api/research/form-import", {
      method: "POST",
      headers,
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

function response(studyId: string, phone: string) {
  return {
    values: {
      "時間戳記": ["2026/12/1 上午 10:00:00"],
      "研究編號": [studyId],
      "姓名": ["王小明"],
      "聯絡電話": [phone],
      "您與失智家人的關係": ["子女"],
    },
    submittedAt: "2026-12-01T02:00:00.000Z",
  };
}

describe("POST /api/research/form-import", () => {
  beforeEach(() => {
    rows.clear();
    nextId = 1;
    failWrites = false;
    raceBeforeCreate = null;
    raceBeforeNoteWrite = null;
    writes.length = 0;
    vi.stubEnv("FORM_IMPORT_SECRET", SECRET);
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("新回覆建立一筆未綁定受測者，編號去空白轉大寫，整筆答案存進 formData", async () => {
    const res = await send(response(" f01 ", "0912-345-678"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ studyId: "F01", created: true });
    const row = rows.get("F01")!;
    expect(row.userId).toBeNull();
    expect(row.fullName).toBe("王小明");
    expect(row.contactPhone).toBe("0912-345-678");
    expect(row.formData).toMatchObject({ "您與失智家人的關係": ["子女"] });
    expect(row.formSubmittedAt?.toISOString()).toBe("2026-12-01T02:00:00.000Z");
  });

  it("同一人用同一支電話重送（寫法不同也算）：只有一筆，已有的姓名、電話與第一次的答案都不覆寫，回 answersDiffer 提醒", async () => {
    await send(response("F01", "0912345678"));
    const again = response("F01", "0912-345-678");
    again.values["姓名"] = ["王小明（更正）"];
    again.values["您與失智家人的關係"] = ["配偶"];
    const res = await send(again);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ studyId: "F01", created: false, answersDiffer: true });
    expect(rows.size).toBe(1);
    const row = rows.get("F01")!;
    expect(row.contactPhone).toBe("0912345678");
    expect(row.fullName).toBe("王小明");
    expect(row.formData).toMatchObject({ "您與失智家人的關係": ["子女"] });
    expect(row.note).toBeNull();
    expect(row.systemNote).toBeNull();
  });

  it("試算表整批重送一模一樣的答案：不寫資料庫、不回 answersDiffer（題目順序不同也算一樣）", async () => {
    await send(response("F01", "0912345678"));
    writes.length = 0;
    const same = response("F01", "0912345678");
    const reordered = { ...same, values: Object.fromEntries(Object.entries(same.values).reverse()) };
    const res = await send(reordered);
    expect(await res.json()).toEqual({ studyId: "F01", created: false });
    expect(writes).toEqual([]);
  });

  it("電話寫成 +886 開頭也視為同一支電話", async () => {
    await send(response("F01", "0912345678"));
    const res = await send(response("F01", "+886 912 345 678"));
    expect(res.status).toBe(200);
    expect(rows.get("F01")!.contactPhone).toBe("0912345678");
    expect(rows.get("F01")!.systemNote).toBeNull();
  });

  it("助理在後台改過電話與姓名的人，用原本的表單重送：認得是同一人，不標編號重複，後台改的值不被蓋掉", async () => {
    await send(response("F01", "0912345678"));
    rows.get("F01")!.contactPhone = "0922000111";
    rows.get("F01")!.fullName = "王曉明";
    rows.get("F01")!.note = "電話改打女兒的手機";
    const res = await send(response("F01", "0912345678"));
    expect(res.status).toBe(200);
    const row = rows.get("F01")!;
    expect(row.contactPhone).toBe("0922000111");
    expect(row.fullName).toBe("王曉明");
    expect(row.note).toBe("電話改打女兒的手機");
    expect(row.systemNote).toBeNull();
  });

  it("同一人重送時，還是空的欄位才補上（例如第一次沒帶送出時間）", async () => {
    await send({ values: response("F01", "0912345678").values, submittedAt: null });
    expect(rows.get("F01")!.formSubmittedAt ?? null).toBeNull();
    await send(response("F01", "0912345678"));
    expect(rows.get("F01")!.formSubmittedAt?.toISOString()).toBe("2026-12-01T02:00:00.000Z");
  });

  describe("同編號、電話不同（兩人誤填同一編號）", () => {
    const first = () => send(response("F01", "0912345678"));
    const second = (phone = "0987654321", name = "李小華") => {
      const body = response("F01", phone);
      body.values["姓名"] = [name];
      body.values["您與失智家人的關係"] = ["配偶"];
      return send(body);
    };
    const snapshot = () => JSON.stringify(rows.get("F01"));

    it("回 409，不更新任何欄位，既有那筆的系統標記最前面記一行【編號重複】，助理備註不動", async () => {
      await first();
      rows.get("F01")!.note = "原本的備註";
      rows.get("F01")!.systemNote = "原本的標記";
      const before = { ...rows.get("F01")! };
      const res = await second();
      expect(res.status).toBe(409);
      expect(await res.json()).toEqual({ error: "study_id_conflict", studyId: "F01" });

      const row = rows.get("F01")!;
      expect(row.fullName).toBe(before.fullName);
      expect(row.contactPhone).toBe(before.contactPhone);
      expect(row.formData).toEqual(before.formData);
      expect(row.formSubmittedAt).toEqual(before.formSubmittedAt);
      expect(rows.size).toBe(1);

      expect(row.note).toBe("原本的備註");
      const lines = row.systemNote!.split("\n");
      expect(lines[0].startsWith("【編號重複】")).toBe(true);
      expect(lines[0]).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}（台北時間）/);
      expect(lines[0]).toContain("李小華");
      expect(lines[0]).toContain("電話末 3 碼 321");
      expect(lines[0]).not.toContain("0987654321");
      expect(lines[0]).toContain("未匯入，請聯絡研究者");
      expect(lines[1]).toBe("原本的標記");
      expect(writes.filter((w) => w === "update")).toHaveLength(0);
    });

    it("紀錄時間是台北時間（UTC 16:30 = 台北隔天 00:30）", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-04T16:30:00Z"));
      try {
        await first();
        await second();
      } finally {
        vi.useRealTimers();
      }
      expect(rows.get("F01")!.systemNote).toContain("2026-12-05 00:30（台北時間）");
    });

    it("同一筆重複資料送很多次，系統標記只有一行；已綁定的帳號不受影響", async () => {
      await first();
      rows.get("F01")!.userId = 55;
      await second();
      const afterFirst = snapshot();
      await second();
      const res = await second();
      expect(res.status).toBe(409);
      expect(snapshot()).toBe(afterFirst);
      expect(rows.get("F01")!.systemNote!.split("\n")).toHaveLength(1);
      expect(rows.get("F01")!.userId).toBe(55);
    });

    it("另一位不同電話的人再誤填，會多一行（兩行各自只有一行）", async () => {
      await first();
      await second("0987654321", "李小華");
      await second("0911222333", "陳大文");
      await second("0911222333", "陳大文");
      const lines = rows.get("F01")!.systemNote!.split("\n");
      expect(lines).toHaveLength(2);
      expect(lines[0]).toContain("陳大文");
      expect(lines[1]).toContain("李小華");
    });

    it("既有那筆沒有電話、新的有：無法確認同一人，不覆蓋", async () => {
      await send({ values: { "研究編號": ["F01"], "姓名": ["王小明"] } });
      const res = await second("0987654321", "李小華");
      expect(res.status).toBe(409);
      expect(rows.get("F01")!.fullName).toBe("王小明");
      expect(rows.get("F01")!.contactPhone).toBeNull();
    });

    it("既有那筆有電話、新的沒有：不覆蓋", async () => {
      await first();
      const res = await send({ values: { "研究編號": ["F01"], "姓名": ["王小明"] } });
      expect(res.status).toBe(409);
      expect(rows.get("F01")!.contactPhone).toBe("0912345678");
      expect(rows.get("F01")!.systemNote).toContain("電話末 3 碼 （未填）");
    });

    it("兩邊都沒有電話：姓名相同才當同一人（不覆寫第一次的答案），姓名不同回 409", async () => {
      await send({ values: { "研究編號": ["F01"], "姓名": ["王小明"], "備註題": ["第一次"] } });
      const same = await send({ values: { "研究編號": ["F01"], "姓名": ["王小明"], "備註題": ["第二次"] } });
      expect(same.status).toBe(200);
      expect(rows.get("F01")!.formData).toMatchObject({ "備註題": ["第一次"] });
      const other = await send({ values: { "研究編號": ["F01"], "姓名": ["李小華"] } });
      expect(other.status).toBe(409);
    });

    it("同時有另一筆匯入先寫了標記：重讀後再加一行，兩個人的紀錄都在", async () => {
      await first();
      raceBeforeNoteWrite = () => {
        rows.get("F01")!.systemNote = "【編號重複】2026-12-05 09:00（台北時間）新送來：陳大文，電話末 3 碼 333。未匯入，請聯絡研究者。";
      };
      const res = await second();
      expect(res.status).toBe(409);
      const lines = rows.get("F01")!.systemNote!.split("\n");
      expect(lines).toHaveLength(2);
      expect(lines[0]).toContain("李小華");
      expect(lines[1]).toContain("陳大文");
    });

    it("同時有人先建立同一編號（唯一鍵衝突）：改走比對，不覆蓋、回 409", async () => {
      raceBeforeCreate = () => {
        rows.set("F01", {
          id: 99, studyId: "F01", userId: null, fullName: "王小明", contactPhone: "0912345678",
          formData: {}, formSubmittedAt: null, note: null, systemNote: null,
        });
      };
      const res = await second();
      expect(res.status).toBe(409);
      expect(rows.get("F01")!.fullName).toBe("王小明");
      expect(rows.get("F01")!.systemNote).toContain("李小華");
    });

    it("標記寫入失敗回 500，不回 409", async () => {
      await first();
      failWrites = true;
      expect((await second()).status).toBe(500);
    });
  });

  it("重送保留已綁定的帳號", async () => {
    await send(response("F01", "0912345678"));
    rows.get("F01")!.userId = 55;
    await send(response("F01", "0912345678"));
    expect(rows.get("F01")!.userId).toBe(55);
  });

  it("重送時沒帶送出時間，不清掉原本的送出時間", async () => {
    await send(response("F01", "0912345678"));
    await send({ values: response("F01", "0912345678").values, submittedAt: null });
    expect(rows.get("F01")!.formSubmittedAt?.toISOString()).toBe("2026-12-01T02:00:00.000Z");
  });

  it("密鑰缺少或錯誤回 401，不寫入", async () => {
    expect((await send(response("F01", "0912345678"), null)).status).toBe(401);
    expect((await send(response("F01", "0912345678"), "Bearer wrong")).status).toBe(401);
    expect((await send(response("F01", "0912345678"), SECRET)).status).toBe(401);
    expect(rows.size).toBe(0);
  });

  it("伺服器沒設密鑰回 500 not_configured", async () => {
    vi.stubEnv("FORM_IMPORT_SECRET", "");
    const res = await send(response("F01", "0912345678"));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "not_configured" });
  });

  it("找不到研究編號那題回 400，並列出收到的題目標題", async () => {
    const res = await send({ values: { "姓名": ["王小明"], "代號": [""] } });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "missing_study_id", receivedTitles: ["姓名", "代號"] });
    expect(rows.size).toBe(0);
  });

  it.each([
    ["超過 20 個字", "A".repeat(21)],
    ["含底線", "A_01"],
    ["含中文", "甲01"],
  ])("研究編號格式和加入研究頁不同（%s）：回 400 invalid_study_id，不建受測者", async (_label, id) => {
    const res = await send(response(id, "0912345678"));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("invalid_study_id");
    expect(rows.size).toBe(0);
  });

  it("研究編號答案空白也算沒有", async () => {
    const res = await send({ values: { "研究編號": ["  "] } });
    expect(res.status).toBe(400);
  });

  it("題目標題結尾有冒號或星號也對得上", async () => {
    const res = await send({ values: { "研究編號：": ["F02"], "聯絡電話 *": ["0911000222"] } });
    expect(res.status).toBe(200);
    expect(rows.get("F02")!.contactPhone).toBe("0911000222");
  });

  it("body 不是 JSON 或 values 形狀不對回 400", async () => {
    expect((await send("not json")).status).toBe(400);
    expect((await send({ values: { "研究編號": [1] } })).status).toBe(400);
    expect((await send({ values: ["F01"] })).status).toBe(400);
  });

  it("寫入失敗回 500", async () => {
    failWrites = true;
    const res = await send(response("F01", "0912345678"));
    expect(res.status).toBe(500);
  });
});
