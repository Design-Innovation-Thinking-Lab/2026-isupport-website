// Seed script — ported from Rails db/seeds.rb
// Run: node prisma/seed.mjs

import { existsSync, readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client.ts";
import { config } from "dotenv";

config();

const __dirname = dirname(fileURLToPath(import.meta.url));

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const db = new PrismaClient({ adapter });

const AUDIO_URLS = [
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160855112.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160855462.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160856362.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160858502.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160902382.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160903102.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160906212.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160906362.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160906492.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160907002.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160907112.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160907212.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160907302.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160907392.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160907492.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160908012.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160908132.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160908242.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160908372.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160909302.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160909422.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160909532.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160910052.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160910242.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160910342.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160910442.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160910562.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160911082.mp3",
  "https://taiwanisupport.tmu.edu.tw/upload/article/202404160911172.mp3",
];

// 愛支援照顧指南原文（著作權屬北醫／WHO）不放進 repo：建庫時把 3 個檔放到 prisma/content/，
// 或用 SEED_CONTENT_DIR 指定所在資料夾。prisma/content/ 已列入 .gitignore。
const CONTENT_DIR = process.env.SEED_CONTENT_DIR || join(__dirname, "content");
const MD_FILES = [
  join(CONTENT_DIR, "愛支援-主題一二.md"),
  join(CONTENT_DIR, "愛支援-主題三四.md"),
  join(CONTENT_DIR, "愛支援-主題五六.md"),
];

function mdToHtml(text) {
  return text
    .replace(/^#### (.*)$/gm, "<h4>$1</h4>")
    .replace(/^### (.*)$/gm, "<h3>$1</h3>")
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
}

async function main() {
  const missing = MD_FILES.filter((f) => !existsSync(f));
  if (missing.length > 0) {
    throw new Error(
      `找不到照顧指南原始檔：${missing.join("、")}。這 3 個檔不在 repo 裡，請向專案負責人索取，放到 prisma/content/，或設定 SEED_CONTENT_DIR 指向所在資料夾後再執行。`
    );
  }

  // 只在空資料庫上建立內容：已有課程或資源時停下，不清除任何資料。學習紀錄都掛在課程底下，所以這裡沒有課程就不會有學習紀錄。
  const [modules, lessons, questions, resources] = await Promise.all([
    db.learningModule.count(),
    db.lesson.count(),
    db.quizQuestion.count(),
    db.externalResource.count(),
  ]);
  if (modules + lessons + questions + resources > 0) {
    throw new Error(
      `資料庫已有內容（主題 ${modules}、篇章 ${lessons}、題目 ${questions}、資源 ${resources}），seed 只能在空資料庫上執行，已停止。要重建請先重設資料庫。`
    );
  }

  console.log("解析 Markdown，建立課程內容…");

  let audioIdx = 0;
  let modulePos = 0;
  let lessonPos = 0;
  let currentModule = null;
  let currentLesson = null;
  let state = "none";
  let descLines = [];
  let currentQuiz = null;

  const saveQuiz = async (lesson, quiz) => {
    if (!quiz || !quiz.questionText) return;
    const opts = quiz.options;
    // clamp indices to 0-4 (5 DB columns a-e), then deduplicate & sort
    const correctIndices = [...new Set((quiz.correctIndices ?? []).map((i) => Math.min(i, 4)))].sort();
    const correctAns = correctIndices.map((i) => String.fromCharCode(97 + i)).join(",") || "a";
    await db.quizQuestion.create({
      data: {
        lessonId: lesson.id,
        questionText: quiz.questionText,
        optionA: opts[0] ?? "",
        optionB: opts[1] ?? "",
        optionC: opts[2] ?? "",
        optionD: opts[3] ?? "",
        optionE: opts[4] ?? null,
        correctOption: correctAns,
        explanation: quiz.explanation,
        wrongExplanation: `錯誤。請參考解答：\n${quiz.explanation}`,
        position: 1,
      },
    });
  };

  const saveDesc = async (lesson, lines) => {
    if (!lesson || lines.length === 0) return;
    const desc = mdToHtml(lines.join("\n").trim());
    await db.lesson.update({ where: { id: lesson.id }, data: { description: desc } });
  };

  for (const filePath of MD_FILES) {
    const content = readFileSync(filePath, "utf-8");
    const lines = content.split(/\r?\n/);

    for (const rawLine of lines) {
      const line = rawLine.trimEnd();

      // 大主題
      if (line.startsWith("# 主題")) {
        modulePos++;
        const title = line.replace(/^#\s*/, "");
        currentModule = await db.learningModule.create({
          data: { title, published: true, position: modulePos, difficulty: 1 },
        });
        state = "module_desc";
        continue;
      }

      // 主題描述
      if (state === "module_desc" && line.startsWith(">")) {
        await db.learningModule.update({
          where: { id: currentModule.id },
          data: { description: line.replace(/^>\s*/, "") },
        });
        state = "none";
        continue;
      }

      // 篇章（每個 ## 標題是一篇）
      if (line.startsWith("## ") && currentModule) {
        if (currentLesson && descLines.length > 0) {
          await saveDesc(currentLesson, descLines);
        }
        lessonPos++;
        const title = line.replace(/^##\s*/, "");
        currentLesson = await db.lesson.create({
          data: {
            learningModuleId: currentModule.id,
            title,
            position: lessonPos,
            audioUrl: AUDIO_URLS[audioIdx] ?? null,
            durationSeconds: 300,
          },
        });
        audioIdx++;
        descLines = [];
        state = "lesson_desc";
        continue;
      }

      // 時間資訊
      if (state === "lesson_desc" && line.includes("🎧 有聲書") && currentLesson) {
        const match = line.match(/約\s*(\d+)\s*分鐘/);
        if (match) {
          await db.lesson.update({
            where: { id: currentLesson.id },
            data: { durationSeconds: parseInt(match[1]) * 60 },
          });
        }
        continue;
      }

      // 進入測驗區段
      if (currentLesson && line.startsWith("### 📝 隨堂測驗")) {
        await saveDesc(currentLesson, descLines);
        descLines = [];
        state = "quiz_waiting";
        continue;
      }

      // 新測驗題目
      if (state === "quiz_waiting" && line.startsWith("#### 測驗")) {
        currentQuiz = { questionText: "", options: [], correctIndices: [], explanation: "" };
        state = "quiz_parsing";
        continue;
      }

      // 測驗解析
      if (state === "quiz_parsing" || state === "quiz_explanation") {
        if (line.startsWith("> **解答：")) {
          state = "quiz_explanation";
          currentQuiz.explanation = line.replace(/^> \*\*解答：.*?\*\*\s*/, "").trim();
        } else if (state === "quiz_explanation" && line.startsWith(">")) {
          currentQuiz.explanation += "\n" + line.replace(/^>\s*/, "").trim();
        } else if (state === "quiz_explanation" && line.trim() === "") {
          await saveQuiz(currentLesson, currentQuiz);
          currentQuiz = null;
          state = "quiz_waiting";
        } else if (state === "quiz_parsing") {
          if (line.startsWith("**") && line.endsWith("**")) {
            currentQuiz.questionText = line.replace(/\*\*/g, "").trim();
          } else if (line.startsWith("- ")) {
            let optText = line.replace(/^- (\[ \] |○ )?/, "").trim();
            const isCorrect = optText.endsWith("✓") || optText.endsWith("✔");
            if (isCorrect) {
              optText = optText.replace(/\s*[✓✔]$/, "");
              currentQuiz.correctIndices.push(currentQuiz.options.length);
            }
            optText = optText.replace(/^\([A-Za-z]\)\s*/, "").replace(/^[A-Za-z]\.\s*/, "");
            currentQuiz.options.push(optText);
          }
        }
        continue;
      }

      // 一般課堂描述
      if (state === "lesson_desc" && !line.includes("🎧 有聲書")) {
        descLines.push(line);
      }
    }

    // 檔案結尾
    if (state === "quiz_explanation" && currentLesson && currentQuiz) {
      await saveQuiz(currentLesson, currentQuiz);
    } else if ((state === "lesson_desc" || state === "quiz_waiting") && currentLesson && descLines.length > 0) {
      await saveDesc(currentLesson, descLines);
    }
    // reset for next file
    descLines = [];
  }

  // 外部資源
  console.log("建立外部資源…");

  async function fetchOgImage(url) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; iSupportBot/1.0)" },
        signal: AbortSignal.timeout(8000),
      });
      const html = await res.text();
      const match = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
        ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
      if (!match) return null;
      const imgUrl = match[1];
      // resolve relative URLs
      if (imgUrl.startsWith("http")) return imgUrl;
      const base = new URL(url);
      return new URL(imgUrl, base.origin).href;
    } catch {
      return null;
    }
  }

  const RESOURCES = [
    {
      title: "台灣失智症協會",
      url: "https://www.tada2002.org.tw",
      summary: "提供失智症衛教資訊、照護資源與支持團體資訊。電話：(02) 2598-8580。",
      category: "政府與協會",
    },
    {
      title: "衛生福利部長期照顧資源（1966）",
      url: "https://1966.gov.tw",
      summary: "1966 長照專線，提供居家照護、日間照顧、喘息服務等申請資訊。服務時間：週一至週五 8:30–17:30。",
      category: "政府與協會",
    },
    {
      title: "失智症共照中心查詢",
      url: "https://taiwanisupport.tmu.edu.tw/page/article/show.aspx?num=68",
      summary: "全台失智症共照中心地圖查詢，協助失智者及家屬就近取得整合性照護服務。",
      category: "醫療資源",
    },
    {
      title: "失智症照護管理專員查詢",
      url: "https://1966.gov.tw/LTC/cp-4016-62380-201.html",
      summary: "各縣市照護管理中心聯絡資訊，可協助評估長照需求並安排適合服務。",
      category: "醫療資源",
    },
    {
      title: "長照服務申請入口",
      url: "https://1966.gov.tw/LTC/cp-4495-48857-201.html",
      summary: "長照 2.0 服務申請說明，涵蓋居家服務、居家護理、日照中心、交通接送、輔具租賃等。",
      category: "醫療資源",
    },
    {
      title: "中華民國家庭照顧者關懷協會",
      url: "https://www.familycare.org.tw/service/892",
      summary: "提供照顧者支持服務、心理諮詢與喘息資源。免費諮詢專線：0800-507272。",
      category: "照顧者支持",
    },
    {
      title: "失智症社會資源中心",
      url: "http://tada2002.ehosting.com.tw/Support.Tada2002.org.tw/support_resources07.html",
      summary: "失智症家屬互助支持團體與社會資源整理，協助照顧者找到在地支持網絡。",
      category: "照顧者支持",
    },
    {
      title: "失智者就業與社會福利資源",
      url: "http://tada2002.ehosting.com.tw/Support.Tada2002.org.tw/support_welfare07.html",
      summary: "年輕型失智症就業輔導及社會福利相關資源，協助失智者維持社會參與。",
      category: "照顧者支持",
    },
    {
      title: "失智者法律與財產安全資源",
      url: "http://tada2002.ehosting.com.tw/Support.Tada2002.org.tw/support_welfare08.html",
      summary: "法律諮詢、財產信託、意定監護等資訊，協助家屬提前規劃失智者的財產與人身保障。",
      category: "照顧者支持",
    },
    {
      title: "社區心理衛生中心（衛福部）",
      url: "https://dep.mohw.gov.tw/domhaoh/cp-4558-49529-107.html",
      summary: "各縣市社區心理衛生中心查詢，提供免費心理諮詢服務，支持照顧者心理健康。",
      category: "心理健康",
    },
  ];

  for (const r of RESOURCES) {
    process.stdout.write(`  抓取 og:image: ${r.url} … `);
    const thumbnailUrl = await fetchOgImage(r.url);
    console.log(thumbnailUrl ? "✓" : "（無）");
    await db.externalResource.create({
      data: { ...r, thumbnailUrl, reviewedAt: new Date() },
    });
  }

  const modCount = await db.learningModule.count();
  const lesCount = await db.lesson.count();
  const quizCount = await db.quizQuestion.count();
  console.log(`完成！建立 ${modCount} 個主題，${lesCount} 篇，${quizCount} 題測驗。`);

  await db.$disconnect();
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
