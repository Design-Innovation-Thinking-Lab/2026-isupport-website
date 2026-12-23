/** @vitest-environment jsdom */

// 研究者 2026-11-18 核准的目標頁改版（docs/追溯表_目標頁_2026-11-17.md 第 1–32 項與外籍看護段）：
// 照顧者打開各頁時，改完的句子出現在追溯表說的位置。句子本身的官方原文由 lib/care/guides.test.ts 核對。

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getByRole, queryAllByRole } from "@/components/ui/test-role";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/resources/goal",
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const { default: ForeignPage } = await import("@/app/(main)/resources/goal/foreign/page");
const { default: DiagnosisPage } = await import("@/app/(main)/resources/goal/diagnosis/page");
const { default: CareGoalPage } = await import("@/app/(main)/resources/goal/care/page");
const { default: HospitalPage } = await import("@/app/(main)/resources/goal/hospital/page");
const { default: MoneyPage } = await import("@/app/(main)/resources/goal/money/page");
const { default: WanderingPage } = await import("@/app/(main)/resources/goal/wandering/page");
const { default: SupportPage } = await import("@/app/(main)/resources/goal/support/page");
const { default: PlanningPage } = await import("@/app/(main)/resources/goal/planning/page");
const { REV } = await import("@/lib/care/revisions");
const { REGION_KEY } = await import("@/lib/care/storage");

const flush = async () => {
  for (let i = 0; i < 4; i++) await act(async () => { await Promise.resolve(); });
};

describe("目標頁 11/18 改版內容", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    window.sessionStorage.clear();
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  const render = async (el: React.ReactElement, city?: "taipei" | "newtaipei" | "other") => {
    if (city) window.sessionStorage.setItem(REGION_KEY, JSON.stringify({ city }));
    await act(async () => root.render(el));
    await flush();
  };
  const text = () => container.textContent ?? "";
  const card = (id: string) => container.querySelector(`[data-guide="${id}"]`);
  const h2s = () => queryAllByRole(container, "heading").filter((h) => h.tagName === "H2").map((h) => h.textContent);

  describe("確認失智（第 1–3 項）", () => {
    it("共照中心名單標題下說明共照中心做什麼，頁首那句「還沒確診也可以找」不重複", async () => {
      await render(<DiagnosisPage />);
      const units = container.querySelector("#g-units")!;
      expect(units.textContent).toContain("共照中心可以協助診斷，也提供生活照顧與醫療照護的諮詢。");
      expect(units.textContent).not.toContain("還沒確診也可以找");
    });

    it("臺北卡與新北卡各有一顆「找附近的失智共照中心」，連到同一頁的共照中心名單", async () => {
      await render(<DiagnosisPage />, "taipei");
      const tp = card("dx-dept")!;
      expect(getByRole(tp as HTMLElement, "link", "找附近的失智共照中心").getAttribute("href")).toBe("#g-units");
      await act(async () => root.unmount());
      root = createRoot(container);
      await render(<DiagnosisPage />, "newtaipei");
      expect(getByRole(card("dx-ntpc") as HTMLElement, "link", "找附近的失智共照中心").getAttribute("href")).toBe("#g-units");
    });

    it("臺北卡寫臺北市立聯合醫院的初診預約與報到時限，不寫「提前報到」；新北看不到", async () => {
      await render(<DiagnosisPage />, "taipei");
      const tp = card("dx-dept")!.textContent!;
      for (const s of ["臺北市立聯合醫院的初診可以預約掛號。", "就診當日，先到櫃檯完成初診報到。", "上午診 11 時 30 分前、下午診 16 時 30 分前、夜診 20 時前要報到。"]) expect(tp).toContain(s);
      expect(text()).not.toContain("提前報到");
      expect(text()).not.toContain("本網站不推薦個別醫師");
    });
  });

  describe("找人照顧家人（第 7–10 項）", () => {
    it("外籍看護連結上方加等待期間先打 1966 的兩句；喘息服務說明下方加三種方式與混合搭配", async () => {
      await render(<CareGoalPage />, "taipei");
      const t = text();
      expect(t).toContain(REV.foreignWait1966.text);
      expect(t).toContain(REV.foreignWaitLevel.text);
      expect(t).toContain("喘息服務有三種方式：居家、社區、機構。");
      expect(t).toContain("可以依需要選擇，也可以混合搭配。");
      // 機構挑病人官方沒寫，不加
      expect(t).not.toContain("挑病人");
    });

    it("臺北日照的資格句改成「由長期照顧管理中心評估核定」，並加兩種日照；舊的資格句只剩居家與家托", async () => {
      await render(<CareGoalPage />, "taipei");
      expect(text()).toContain("資格：長照等級第 2 級以上，由長期照顧管理中心評估核定。");
      expect(text()).toContain("臺北市的日間照顧機構依主要服務對象，分失能身心障礙者日照與老人日照。");
    });

    it("機構的全國通用卡在新北與其他縣市也看得到失智照顧型、團體家屋與精神護理之家名單", async () => {
      for (const city of ["newtaipei", "other"] as const) {
        await render(<CareGoalPage />, city);
        const c = card("res-all-types")!;
        expect(c.textContent, city).toContain("失智照顧型機構收失智症中度以上、具行動能力的家人。");
        expect(c.textContent, city).toContain("團體家屋屬於社區式服務，在社區裡提供服務。");
        expect(getByRole(c as HTMLElement, "link", /全國精神護理之家名單（115 年 6 月底）/).getAttribute("target")).toBe("_blank");
        await act(async () => root.unmount());
        root = createRoot(container);
      }
    });
  });

  describe("家人正在住院（第 11–13 項）", () => {
    it("按鈕和標題都寫「出院準備小組」，說明句沒有 PAC，第 1 步寫回家第一週的簡易照顧計畫", async () => {
      await render(<HospitalPage />, "taipei");
      expect(getByRole(container, "link", "向出院準備小組詢問").getAttribute("href")).toBe("#r-how");
      expect(text()).not.toContain("PAC");
      expect(text()).toContain("也會判斷家人是否符合收案條件");
      expect(text()).toContain("並針對回家第一週的需求，擬定簡易照顧計畫");
    });
  });

  describe("錢與補助（第 14–18 項）", () => {
    it("試算的「不含」加長期照顧保險並說明是另外購買的保險，拿掉版面說明句", async () => {
      await render(<MoneyPage />, "taipei");
      expect(text()).toContain("這個試算不含　特別照顧津貼、身心障礙證明相關補助、輔具補助、交通接送、長期照顧保險。長期照顧保險是另外購買的保險商品。");
      expect(text()).not.toContain("寫在各項裡");
    });

    it("身心障礙證明卡寫 CDR 與程度 1、2、3 的對照與申請鑑定的流程，不寫輕中重", async () => {
      await render(<MoneyPage />, "newtaipei");
      const c = container.querySelector('[data-aid="disability_cert"]')!.textContent!;
      expect(c).toContain(REV.disabilityCdr.text);
      expect(c).toContain(REV.disabilityAssess.text);
      expect(c).toContain(REV.disabilityRecords.text);
      // 附表只寫程度 1、2、3（新北卡原本就有的「長期重度昏迷」是到宅鑑定條件，不算）
      for (const r of [REV.disabilityCdr, REV.disabilityAssess, REV.disabilityRecords]) expect(r.text).not.toMatch(/輕度|中度|重度/);
    });

    it("臺北市：二手輔具借用、住院臨時看護補助的資格三類與 3 個月內申請，不寫承辦人", async () => {
      await render(<MoneyPage />, "taipei");
      expect(container.querySelector('[data-aid="loan-aids"]')!.textContent).toContain("每次借用 3 個月，期滿前可以續借 1 次，最長合計 6 個月。");
      const ew = container.querySelector('[data-aid="hospital-care-subsidy"]')!.textContent!;
      expect(ew).toContain("資格有三類");
      expect(ew).toContain("看護服務結束日起 3 個月內要提出申請，逾期不補助。");
      expect(ew).not.toMatch(/先生|小姐/);
    });
  });

  describe("預防走失（第 20–23 項）", () => {
    it("臺北：頁首加「走失時報案」，「家人走失了」在「可以先辦的事」上方，有報案與兩支協尋電話；手鍊寫沒有 GPS；加在家預防走失", async () => {
      await render(<WanderingPage />, "taipei");
      expect(container.querySelector(".tw-ghero p")!.textContent).toBe("預防走失手鍊、指紋捺印、衛星定位、走失時報案，選家人住的縣市就會列出怎麼申請。");
      expect(h2s().slice(0, 2)).toEqual(["家人走失了", "可以先辦的事"]);
      expect(text()).toContain("立即報案。失智者走失報案不需等待 24 小時，報案後務必拿到報案單。");
      expect(container.querySelector('#w-lost a[href="tel:0225971700"]')).toBeTruthy();
      expect(container.querySelector('#w-lost a[href="tel:0223880066"]')).toBeTruthy();
      expect(text()).toContain("記載個案編號及24小時服務專線，並無GPS定位功能。");
      expect(text()).not.toContain("可以看下面的衛星定位");
      expect(card("home-prevent")!.textContent).toContain("可以加裝複雜的鎖、在門上掛畫或窗簾、加裝風鈴或感應式門鈴。");
    });

    it("新北與其他縣市：「家人走失了」只放警察機關立即受理的規定；新北手鍊不加沒有 GPS 那句，也沒有在家預防走失", async () => {
      for (const city of ["newtaipei", "other"] as const) {
        await render(<WanderingPage />, city);
        const lost = container.querySelector("#w-lost")!.textContent!;
        expect(lost, city).toContain("警察機關對失蹤人口報案，不分本轄或他轄，都要立即受理，不得拒絕或推諉。");
        expect(lost, city).not.toContain("2597-1700");
        expect(text(), city).not.toContain("並無GPS定位功能。");
        expect(card("home-prevent"), city).toBeNull();
        await act(async () => root.unmount());
        root = createRoot(container);
      }
    });
  });

  describe("照顧者的心理支持（第 24、27 項與區塊標題）", () => {
    it("區塊標題、目錄改成「參加照顧技巧訓練與支持團體」，整頁的標題與目錄都沒有「課程」", async () => {
      await render(<SupportPage />, "taipei");
      expect(h2s()).toContain("參加照顧技巧訓練與支持團體");
      const toc = getByRole(container, "navigation", "本頁內容");
      expect(toc.textContent).toContain("參加照顧技巧訓練與支持團體");
      expect(toc.textContent).not.toContain("課程");
      expect(h2s().join("")).not.toContain("課程");
    });
  });

  describe("預先安排（第 28–31 項）", () => {
    it("監護宣告移到第一區，頁首照新順序；監護宣告卡寫可以自己聲請與訴訟輔導科", async () => {
      await render(<PlanningPage />, "taipei");
      expect(container.querySelector(".tw-ghero p")!.textContent).toBe("監護與財產、醫療決定、安寧意願。");
      expect(h2s()[0]).toBe("家人已經無法自己處理事情：向法院聲請監護或輔助");
      const g = card("guardianship")!.textContent!;
      expect(g).toContain("可以自己向法院聲請。要委任代理人時，原則上委任律師。");
      expect(g).toContain("有疑問，可以向各地方（少年及家事）法院的訴訟輔導科洽詢。");
    });

    it("安養信託加但書與自益信託，新增以房養老與居家安寧卡；不寫可不可行", async () => {
      await render(<PlanningPage />, "taipei");
      expect(card("trust")!.textContent).toContain("但信託契約另有訂定的，不在此限。");
      expect(card("trust")!.textContent).toContain("家屬可以協助失智患者辦理自益信託");
      expect(card("reverse-mortgage")).toBeTruthy();
      expect(card("home-hospice")).toBeTruthy();
      expect(text()).not.toMatch(/可行/);
    });
  });

  describe("聘請外籍看護（外籍看護段）", () => {
    it("「誰可以申請」「怎麼申請」「要付哪些費用」各直接展開兩張卡；薪資卡排在就業安定費前面", async () => {
      await render(<ForeignPage />, "taipei");
      const recs = (sid: string) => [...container.querySelectorAll(`[data-section="${sid}"] [data-rec]`)].map((e) => e.getAttribute("data-guide"));
      expect(recs("who")).toEqual(["who-dementia", "who-doc"]);
      expect(recs("how")).toEqual(["how-order", "how-where"]);
      expect(recs("fee")).toEqual(["fee-salary", "fee-amount"]);
      expect(card("fee-salary")!.textContent).toContain("自111年8月10日起，已調整家事移工由每月薪資1.7萬調高至2萬元。");
    });

    it("「要等多久」標題下說明這些是政府流程的天數；仲介那條路直接看得到", async () => {
      await render(<ForeignPage />, "taipei");
      expect(container.querySelector('[data-section="wait"] .tw-sec-note')!.textContent).toBe("政府流程的天數不含仲介與來源國的作業時間，看護實際到家會更久。");
      expect(text()).not.toContain("下面是政府流程");
      const where = card("how-where")!;
      expect(where.closest("details")).toBeNull();
      expect(where.textContent).toContain("可以委託仲介公司辦理國內求才。");
    });

    it("申請的順序、等外籍看護時、看護行蹤不明時三張卡排成編號步驟，標題下用珊瑚虛線", async () => {
      await render(<ForeignPage />, "taipei");
      for (const id of ["how-order", "bridge-ltc", "faq-absconded"]) {
        const c = card(id)!;
        expect(c.querySelector("h3")!.className, id).toContain("tw-cl");
        expect(c.querySelectorAll("ol.tw-steps > li").length, id).toBe(3);
      }
      expect([...card("bridge-ltc")!.querySelectorAll("ol.tw-steps > li > b")].map((b) => b.textContent)).toEqual(["打 1966", "評估符合長照需要等級第 2 至 8 級", "名下聘有看護工"]);
      // 其他卡標題下不換色
      expect(card("who-dementia")!.querySelector("h3")!.className).not.toContain("tw-cl");
    });

    it("其他常見問題加換看護、照顧技巧、說明需求，工作內容卡寫休息時間；家人過世卡獨立", async () => {
      await render(<ForeignPage />, "taipei");
      // 推薦卡標題前有「推薦」小標，比對時拿掉
      const titles = [...container.querySelectorAll('[data-section="faq"] [data-guide] > h3')].map((h) => h.textContent!.replace(/^推薦/, ""));
      expect(titles).toEqual([
        "看護行蹤不明時",
        "看護做得不如預期，想換人時",
        "看護照顧技巧不熟悉時",
        "選看護前，怎麼說明家人的需求",
        "家人過世時",
        "看護的工作內容、休息時間與承接限制",
        "承接轉出的看護與查詢仲介公司",
      ]);
      expect(card("faq-work")!.textContent).toContain("每天至少要有 8 小時休息時間，每週至少 1 天例假日。");
      expect(card("faq-change")!.textContent).toContain("簽約後 40 日內");
    });

    it("目錄每步一句重點：「怎麼申請」只列三個步驟名稱，不寫官方沒有的「共 3 步」", async () => {
      await render(<ForeignPage />, "taipei");
      const toc = getByRole(container, "navigation", "本頁內容");
      expect(toc.textContent).toContain("國內推介 → 招募許可 → 聘僱許可");
      expect(toc.textContent).not.toContain("共 3 步");
    });
  });
});
