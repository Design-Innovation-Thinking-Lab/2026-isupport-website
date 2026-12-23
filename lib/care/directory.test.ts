import { describe, expect, it } from "vitest";
import { directoryServices, fieldUrls, filterServices, ITEM_FIELDS, itemHref, itemSlug, serviceBySlug, topicsIn } from "./directory";
import { NOT_LISTED, SERVICES, TOPICS } from "./services";
import type { CityService } from "./types";

const ids = (xs: { id: string }[]) => xs.map((s) => s.id);

describe("單項資源頁的網址", () => {
  it("16 項服務各有一個不重複的網址代號，用代號找得回原本的服務", () => {
    expect(SERVICES).toHaveLength(16);
    const slugs = SERVICES.map((s) => itemSlug(s.id));
    expect(new Set(slugs).size).toBe(16);
    for (const s of SERVICES) expect(serviceBySlug(itemSlug(s.id))?.id).toBe(s.id);
    expect(itemHref("home_care")).toBe("/resources/item/home-care");
    expect(serviceBySlug("not-a-service")).toBeUndefined();
  });
});

describe("全部照顧資源的篩選", () => {
  it("拿掉該縣市不放的服務：臺北沒有到宅醫療、新北沒有衛星定位；其他縣市列全部", () => {
    expect(ids(directoryServices("taipei"))).not.toContain("home_medical");
    expect(ids(directoryServices("newtaipei"))).not.toContain("gps");
    expect(directoryServices("other")).toHaveLength(16);
    expect(directoryServices(null)).toHaveLength(16);
    for (const c of ["taipei", "newtaipei"] as const) expect(directoryServices(c)).toHaveLength(16 - NOT_LISTED[c].length);
  });

  it("依分類篩選：預防走失只剩手鍊、指紋捺印、衛星定位", () => {
    expect(ids(filterServices("taipei", { topic: "預防走失", channel: null }))).toEqual(["bracelet", "fingerprint", "gps"]);
  });

  it("申請方式依縣市判斷：家庭托顧在臺北只能打電話，新北可以線上申請", () => {
    const day = { topic: "白天有人照顧" as const, channel: "online" as const };
    expect(ids(filterServices("taipei", day))).toEqual(["home_care", "day_care"]);
    expect(ids(filterServices("newtaipei", day))).toEqual(["home_care", "day_care", "family_care"]);
    expect(ids(filterServices("taipei", { topic: null, channel: "phone" }))).toContain("family_care");
  });

  it("其他縣市不套用申請方式條件；條件太嚴時清單是空的", () => {
    expect(filterServices("other", { topic: null, channel: "online" })).toHaveLength(16);
    expect(filterServices("taipei", { topic: "預防走失", channel: "phone" })).toEqual([]);
  });

  it("分類按鈕只放清單裡有服務的分類，照 TOPICS 的順序", () => {
    const t = topicsIn(directoryServices("taipei"), TOPICS);
    expect(t[0]).toBe("白天有人照顧");
    expect(t.every((x, i) => i === 0 || TOPICS.indexOf(x) > TOPICS.indexOf(t[i - 1]))).toBe(true);
  });
});

describe("單項資源頁每個欄位都附官方出處", () => {
  it("雙北每項服務會顯示的欄位（這是什麼、辦理按鈕、申請細節）都找得到出處網址", () => {
    const shown: Array<keyof CityService> = ["what", "url", "alsoUrl", "form", "phones", ...ITEM_FIELDS.map((f) => f.key)];
    const bad: string[] = [];
    for (const city of ["taipei", "newtaipei"] as const)
      for (const s of directoryServices(city)) {
        const cd = s.city[city];
        for (const k of shown) {
          const v = cd[k];
          const has = Array.isArray(v) ? v.length > 0 : !!v;
          if (k === "what" && !cd.what) continue; // 全國相同的說明不分縣市，沿用服務本身的一句
          if (has && fieldUrls(s.id, city, k).length === 0) bad.push(`${city}/${s.id}/${k}`);
        }
      }
    expect(bad).toEqual([]);
  });

  it("檢查器本身會抓到沒有出處的欄位（拿一個沒有的欄位名試）", () => {
    expect(fieldUrls("home_care", "taipei", "no-such-field")).toEqual([]);
    expect(fieldUrls("home_care", "taipei", "step1").length).toBeGreaterThan(0);
  });
});
