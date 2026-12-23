import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const connectionString = process.env.DATABASE_URL!;
const adapter = new PrismaPg({ connectionString });
const db = new PrismaClient({ adapter });

const RESOURCES = [
  // ── 政府與協會 ────────────────────────────────────────────────
  {
    title: "台灣失智症協會",
    url: "https://www.tada2002.org.tw/",
    summary: "全台最主要的失智症公益組織，提供免費諮詢專線 0800-474-580、家屬服務、瑞智學堂、記憶咖啡館等資源。",
    category: "政府與協會",
  },
  {
    title: "衛福部長照服務網（撥打 1966）",
    url: "https://1966.gov.tw/",
    summary: "長照 3.0 申請單一窗口，撥打 1966 由照管專員到宅評估，安排居家、社區、住宿等長照資源。",
    category: "政府與協會",
  },
  {
    title: "中華民國失智者照顧協會",
    url: "https://www.cdca.org.tw/",
    summary: "提供失智症家庭支持中心、社區照顧關懷據點、彩憶農園與愛心手鍊申請等服務。",
    category: "政府與協會",
  },

  // ── 醫療資源 ─────────────────────────────────────────────────
  {
    title: "衛福部失智照護服務計畫",
    url: "https://1966.gov.tw/LTC/cp-6456-70024-207.html",
    summary: "全台失智共照中心與社區服務據點查詢，協助疑似患者完成診斷並轉介長照資源。",
    category: "醫療資源",
  },
  {
    title: "台大醫院記憶門診",
    url: "https://www.ntuh.gov.tw/neur/Fpage.action?fid=4200",
    summary: "台大神經部失智症整合門診，提供神經心理評估（MMSE、CDR）、神經影像及多科整合照護。",
    category: "醫療資源",
  },
  {
    title: "台灣臨床失智症學會",
    url: "http://www.tds.org.tw/",
    summary: "失智症診療認證醫師推薦查詢，協助民眾找尋具有失智症診療認證資格的專科醫師。",
    category: "醫療資源",
  },

  // ── 照顧者支持 ────────────────────────────────────────────────
  {
    title: "中華民國家庭照顧者關懷總會",
    url: "https://www.familycare.org.tw/",
    summary: "提供喘息服務、照顧技巧指導、支持性團體及心理協談，關懷專線 0800-507-272（有你真好真好）。",
    category: "照顧者支持",
  },
  {
    title: "家庭照顧者支持性服務資源地圖",
    url: "https://carersupport.com.tw/",
    summary: "依縣市查詢附近照顧者支持服務據點，提供地圖搜尋、活動資訊與資源轉介。",
    category: "照顧者支持",
  },
  {
    title: "失智症社會支持中心",
    url: "https://ssc.tada2002.org.tw/",
    summary: "台灣失智症協會設立，提供家屬支持團體、資源整理、福利資訊與照顧諮詢服務。",
    category: "照顧者支持",
  },
  {
    title: "臺北市失智症服務網",
    url: "https://dementia.gov.taipei/",
    summary: "臺北市政府資源機構查詢地圖，含社區服務據點、家屬照護技巧指南與下載資源。",
    category: "照顧者支持",
  },

  // ── 心理健康 ──────────────────────────────────────────────────
  {
    title: "衛福部全國心理健康諮詢專線",
    url: "https://dep.mohw.gov.tw/domhaoh/cp-6435-70356-107.html",
    summary: "全國社區心理衛生中心通訊錄，提供各縣市心理健康服務窗口；安心專線 1925（24 小時）。",
    category: "心理健康",
  },
  {
    title: "衛福部身心障礙者服務",
    url: "https://www.mohw.gov.tw/cp-88-235-1.html",
    summary: "身心障礙補助申請、輔具租借、復康巴士與 1957 福利諮詢專線，適用持有身心障礙證明者。",
    category: "心理健康",
  },
  {
    title: "法務部失智症財產保護資源",
    url: "https://www.moj.gov.tw/2204/2473/2492/156690/",
    summary: "說明監護宣告、輔助宣告、自益信託與金融註記四種保護機制，防止失智症患者財產遭不當侵占。",
    category: "心理健康",
  },
];

// Titles of records to delete (duplicates or embedded-map duplicates)
const DELETE_TITLES = [
  "失智症共照中心查詢",
  "長照服務申請入口",
  "失智症照護管理專員查詢",
  "衛生福利部長期照顧資源（1966）",
  // broken links being replaced
  "社區心理衛生中心（衛福部）",
  "失智者法律與財產安全資源",
  "失智者就業與社會福利資源",
  "失智症社會資源中心",
];

async function main() {
  // Delete stale / duplicate / broken records by title
  for (const title of DELETE_TITLES) {
    await db.externalResource.deleteMany({ where: { title } });
  }

  // Upsert verified resources keyed by url (findFirst + update/create, no unique constraint needed)
  for (const resource of RESOURCES) {
    const existing = await db.externalResource.findFirst({ where: { url: resource.url } });
    if (existing) {
      await db.externalResource.update({
        where: { id: existing.id },
        data: {
          title: resource.title,
          summary: resource.summary,
          category: resource.category,
          reviewedAt: new Date(),
        },
      });
    } else {
      await db.externalResource.create({
        data: {
          title: resource.title,
          url: resource.url,
          summary: resource.summary,
          category: resource.category,
          reviewedAt: new Date(),
        },
      });
    }
  }

  const count = await db.externalResource.count();
  console.log(`ExternalResource count: ${count}`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());
