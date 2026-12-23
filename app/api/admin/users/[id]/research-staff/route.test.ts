import { beforeEach, describe, expect, it, vi } from "vitest";

let admin = true;
const update = vi.fn(async (args: unknown) => (args ? {} : {}));

vi.mock("@/lib/auth", () => ({ auth: async () => ({ user: { id: "900" } }) }));
vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: async ({ where }: { where: { id: number } }) => ({ id: where.id, isAdmin: admin }),
      update: (args: unknown) => update(args),
    },
  },
}));

const { PATCH } = await import("./route");

function call(id: string, body: unknown) {
  return PATCH(
    new Request("http://localhost/api/admin/users/" + id + "/research-staff", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  );
}

describe("PATCH /api/admin/users/[id]/research-staff", () => {
  beforeEach(() => {
    admin = true;
    update.mockClear();
  });

  it("設為研究助理會寫回資料庫", async () => {
    const res = await call("101", { isResearchStaff: true });
    expect(res.status).toBe(200);
    expect(update).toHaveBeenCalledWith({ where: { id: 101 }, data: { isResearchStaff: true } });
  });

  it("取消研究助理也會寫回資料庫", async () => {
    const res = await call("101", { isResearchStaff: false });
    expect(res.status).toBe(200);
    expect(update).toHaveBeenCalledWith({ where: { id: 101 }, data: { isResearchStaff: false } });
  });

  it("body 不是布林值回 400，不寫入", async () => {
    const res = await call("101", { isResearchStaff: "yes" });
    expect(res.status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it("非管理員回 403，不寫入", async () => {
    admin = false;
    const res = await call("101", { isResearchStaff: true });
    expect(res.status).toBe(403);
    expect(update).not.toHaveBeenCalled();
  });
});
