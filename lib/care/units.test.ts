import { afterEach, describe, expect, it, vi } from "vitest";
import taipeiRaw from "@/data/taipei-dementia-units.json";
import { DISTRICTS, NEARBY_LIMIT, NTPC_CC, UNITS_SRC, dialNumber, listUnits, nearUnits, otherDistrictUnits, placedUnits } from "./units";
import { loadPrototype } from "./prototype-source";
import type { CareUnit, CityCode, UnitType } from "./types";

const TYPES: UnitType[] = ["cc", "unit"];
const json = <T,>(v: T): unknown => JSON.parse(JSON.stringify(v));

describe("行政區", () => {
  it("臺北 12 區、新北 29 區，和原型相同", () => {
    expect(DISTRICTS.taipei).toHaveLength(12);
    expect(DISTRICTS.newtaipei).toHaveLength(29);
    expect(json(DISTRICTS)).toEqual(json(loadPrototype().run("DISTRICTS")));
  });
});

describe("臺北名單讀官方通訊錄 JSON", () => {
  it("臺北每個行政區都有至少一家共照中心與一家據點", () => {
    for (const d of DISTRICTS.taipei) for (const type of TYPES) expect(listUnits({ city: "taipei", district: d, type }).length, `${d} ${type}`).toBeGreaterThanOrEqual(1);
  });

  it("名單裡每一筆都能在 JSON 找到（名稱、行政區、類型、電話逐字相同），且 review_status 是 verified", () => {
    const src = taipeiRaw.units.filter((u) => u.review_status === "verified");
    for (const d of DISTRICTS.taipei)
      for (const type of TYPES)
        for (const u of listUnits({ city: "taipei", district: d, type })) {
          const hit = src.find((s) => s.official_name === u.name && s.official_district === d && s.type === (type === "cc" ? "cc" : "general") && s.phone === u.phone);
          expect(hit, `${d} ${u.name}`).toBeTruthy();
        }
  });

  it("沒有手機號碼（09 開頭），電話連結是 02 開頭的市話，分機用逗號接在後面", () => {
    for (const d of DISTRICTS.taipei)
      for (const type of TYPES)
        for (const u of listUnits({ city: "taipei", district: d, type })) {
          expect(/(?<![\d-])09\d{2}-?\d{3}-?\d{3}(?!\d)/.test(u.phone), u.name).toBe(false);
          expect(u.tel, u.name).toMatch(/^02\d{8}(,\d+)?$/);
        }
  });

  it("通訊錄裡電話欄有手機號碼的單位（含接在市話後面的）不列入", () => {
    const withMobile = taipeiRaw.units.filter((u) => /(?<![\d-])09\d{2}-?\d{3}-?\d{3}(?!\d)/.test(u.phone));
    expect(withMobile.length).toBeGreaterThanOrEqual(5);
    for (const u of withMobile)
      for (const type of TYPES) expect(listUnits({ city: "taipei", district: u.official_district, type }).map((x) => x.name + "|" + x.phone)).not.toContain(u.official_name + "|" + u.phone);
  });

  it("只有名稱、電話、服務時間，沒有聯絡人姓名欄位", () => {
    for (const d of DISTRICTS.taipei)
      for (const type of TYPES)
        for (const u of listUnits({ city: "taipei", district: d, type })) expect(Object.keys(u).every((k) => ["name", "phone", "tel", "hours"].includes(k))).toBe(true);
  });

  it("臺北名單和原型嵌入的 UNITS.taipei 逐筆相同（名稱、電話、撥號、服務時間），只有一處撥號不同", () => {
    const proto = loadPrototype().run<Record<string, { cc: CareUnit[]; unit: CareUnit[] }>>("UNITS.taipei");
    // 永和耕莘醫院官方寫「#101、108」兩個分機；原型把撥號接成「,101108」（撥到錯的分機），這裡只撥第一個分機 101。
    const fix = (list: CareUnit[]) => list.map((u) => (u.phone === "(02)2778-5153 #101、108" ? { ...u, tel: "0227785153,101" } : u));
    let fixed = 0;
    for (const d of DISTRICTS.taipei) {
      expect(json(listUnits({ city: "taipei", district: d, type: "cc" })), `${d} cc`).toEqual(json(fix(proto[d].cc)));
      expect(json(listUnits({ city: "taipei", district: d, type: "unit" })), `${d} unit`).toEqual(json(fix(proto[d].unit)));
      fixed += proto[d].unit.filter((u) => u.phone === "(02)2778-5153 #101、108").length;
    }
    expect(fixed).toBe(1);
  });

  it("沒有行政區、或行政區不存在時回傳空陣列（只做精確比對）", () => {
    expect(listUnits({ city: "taipei", district: "", type: "cc" })).toEqual([]);
    expect(listUnits({ city: "taipei", district: "火星區", type: "cc" })).toEqual([]);
    expect(listUnits({ city: "newtaipei", district: "", type: "cc" })).toEqual([]);
  });

  it("全市的共照中心與權責型據點不列入（原型也沒有放）", () => {
    const names = DISTRICTS.taipei.flatMap((d) => TYPES.flatMap((type) => listUnits({ city: "taipei", district: d, type }).map((u) => u.name)));
    expect(names).not.toContain("景美醫院");
    expect(names).not.toContain("臺北市立聯合醫院松德院區(信義2站)");
  });
});

describe("新北名單", () => {
  it("共照中心 14 家，每家只有名稱、行政區、電話、撥號", () => {
    expect(NTPC_CC).toHaveLength(14);
    for (const u of NTPC_CC) expect(Object.keys(u).sort().join()).toBe("district,name,phone,tel");
  });
  it("電話連結是 02 開頭的市話，沒有手機號碼", () => {
    for (const u of NTPC_CC) expect(u.tel).toMatch(/^02\d{8}(,\d+)*$/);
  });
  it("新北沒有據點名單：type 為 unit 時回傳空陣列", () => {
    for (const d of DISTRICTS.newtaipei) expect(listUnits({ city: "newtaipei", district: d, type: "unit" })).toEqual([]);
  });
  it("依行政區精確比對，和原型相同", () => {
    const proto = loadPrototype().run<CareUnit[]>("UNITS.newtaipei.cc");
    expect(json(NTPC_CC)).toEqual(json(proto));
    for (const d of DISTRICTS.newtaipei) expect(json(listUnits({ city: "newtaipei", district: d, type: "cc" }))).toEqual(json(proto.filter((u) => u.district === d)));
  });
  it("名單出處：臺北與新北各一筆，有名稱、網址、查核日", () => {
    for (const c of ["taipei", "newtaipei"] as CityCode[]) {
      expect(UNITS_SRC[c].label.length).toBeGreaterThan(0);
      expect(UNITS_SRC[c].url).toMatch(/^https:\/\//);
      expect(UNITS_SRC[c].checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});

describe("附近的單位最多列 3 家", () => {
  it("nearUnits 是 listUnits 的前 3 家", () => {
    expect(NEARBY_LIMIT).toBe(3);
    for (const d of DISTRICTS.taipei) {
      const all = listUnits({ city: "taipei", district: d, type: "unit" });
      const near = nearUnits({ city: "taipei", district: d, type: "unit" });
      expect(near).toEqual(all.slice(0, 3));
      expect(near.length).toBeLessThanOrEqual(3);
    }
  });
});

describe("單位卡片用的名單（帶地址）", () => {
  it("placedUnits 的名單、順序和 listUnits 相同，臺北每一家都有地址，新北名單沒有地址欄", () => {
    for (const c of ["taipei", "newtaipei"] as CityCode[])
      for (const d of DISTRICTS[c])
        for (const type of TYPES) {
          const placed = placedUnits({ city: c, district: d, type });
          expect(placed.map((u) => [u.name, u.phone, u.tel]), `${c} ${d} ${type}`).toEqual(listUnits({ city: c, district: d, type }).map((u) => [u.name, u.phone, u.tel]));
          for (const u of placed) {
            expect(u.district).toBe(d);
            if (c === "taipei") expect(u.addr, u.name).toMatch(/^臺北市/);
            else expect(u.addr).toBeUndefined();
          }
        }
  });

  it("這一區沒有時，改列同縣市其他行政區的單位：依行政區順序、最多 3 家、不含這一區", () => {
    const others = otherDistrictUnits({ city: "newtaipei", district: "林口區", type: "cc" });
    expect(listUnits({ city: "newtaipei", district: "林口區", type: "cc" })).toEqual([]);
    expect(others).toHaveLength(3);
    expect(others.every((u) => u.district !== "林口區")).toBe(true);
    expect(others.map((u) => u.district)).toEqual(["板橋區", "三重區", "中和區"]);
  });

  it("新北沒有據點名單：其他區也沒有，回傳空陣列", () => {
    expect(otherDistrictUnits({ city: "newtaipei", district: "板橋區", type: "unit" })).toEqual([]);
    expect(placedUnits({ city: "newtaipei", district: "板橋區", type: "unit" })).toEqual([]);
  });

  it("沒有行政區時回傳空陣列", () => {
    expect(placedUnits({ city: "taipei", district: "", type: "cc" })).toEqual([]);
  });
});

describe("電話轉成可撥的號碼", () => {
  it("區碼補 02，分機用逗號接在後面", () => {
    expect(dialNumber("2871-2121#86765")).toBe("0228712121,86765");
    expect(dialNumber("(02)2858-7000#8132")).toBe("0228587000,8132");
    expect(dialNumber("(02)2835-3456 #5178")).toBe("0228353456,5178");
    expect(dialNumber("02-23031111分機5802")).toBe("0223031111,5802");
    expect(dialNumber("(02)77518057 #11")).toBe("0277518057,11");
    expect(dialNumber("(02)2895-2630")).toBe("0228952630");
    expect(dialNumber("(02)2778-5153 #101、108")).toBe("0227785153,101");
    expect(dialNumber("(02)2388-9595轉2638")).toBe("0223889595,2638");
  });
});

describe("只回傳 review_status 為 verified 的臺北單位", () => {
  afterEach(() => {
    vi.doUnmock("@/data/taipei-dementia-units.json");
    vi.resetModules();
  });
  it("待審的單位不出現在名單裡", async () => {
    const unit = (id: string, status: string) => ({ id, type: "cc", official_name: "測試單位" + id, official_district: "大安區", phone: "(02)2700-0000", hours: null, review_status: status });
    vi.resetModules();
    vi.doMock("@/data/taipei-dementia-units.json", () => ({ default: { units: [unit("a", "verified"), unit("b", "pending"), unit("c", "rejected")] } }));
    const mod = await import("./units");
    const names = mod.listUnits({ city: "taipei", district: "大安區", type: "cc" }).map((u) => u.name);
    expect(names).toEqual(["測試單位a"]);
  });
});
