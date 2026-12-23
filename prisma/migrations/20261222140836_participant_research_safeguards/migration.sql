-- 院長收案前的研究資料護欄（2026-12-22，架構盤點 2026-12-08 第 1、6、8 項）
-- 只新增欄位與資料表，不刪、不改既有欄位；第 3～5 段整理既有資料。
-- 部署順序：先套這個 migration，再上新程式（新程式會讀這些欄位）。
--
-- 回退：先把第 4 段搬走的標記接回備註前面
--   UPDATE "participants" SET "note" = CASE WHEN "note" IS NULL THEN "system_note" ELSE "system_note" || E'\n' || "note" END
--     WHERE "system_note" IS NOT NULL;
-- 再移除 participant_bindings 表、participants 的 system_note 與 withdrawn_at 兩欄，以及 _prisma_migrations 裡這一筆。

-- 1. 退出時間與系統標記欄
ALTER TABLE "participants" ADD COLUMN     "system_note" TEXT,
ADD COLUMN     "withdrawn_at" TIMESTAMP(3);

-- 2. 綁定紀錄表
CREATE TABLE "participant_bindings" (
    "id" SERIAL NOT NULL,
    "participant_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "bound_at" TIMESTAMP(3) NOT NULL,
    "unbound_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "participant_bindings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "participant_bindings_participant_id_user_id_idx" ON "participant_bindings"("participant_id", "user_id");

-- AddForeignKey
ALTER TABLE "participant_bindings" ADD CONSTRAINT "participant_bindings_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "participants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participant_bindings" ADD CONSTRAINT "participant_bindings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 3. 目前已綁定的人補一筆綁定紀錄（沒有綁定時間的舊資料用匯入時間）
INSERT INTO "participant_bindings" ("participant_id", "user_id", "bound_at")
SELECT "id", "user_id", COALESCE("bound_at", "imported_at")
FROM "participants"
WHERE "user_id" IS NOT NULL;

-- 4. 備註裡系統寫的「【編號重複】」那幾行搬到 system_note，其餘留在 note（全部搬走後 note 變成空值）
UPDATE "participants" AS p
SET "system_note" = s.flagged,
    "note" = NULLIF(s.kept, '')
FROM (
    SELECT "id",
           string_agg(line, E'\n' ORDER BY n) FILTER (WHERE line LIKE '【編號重複】%') AS flagged,
           string_agg(line, E'\n' ORDER BY n) FILTER (WHERE line NOT LIKE '【編號重複】%') AS kept
    FROM "participants",
         regexp_split_to_table("note", E'\n') WITH ORDINALITY AS t(line, n)
    WHERE "note" LIKE '%【編號重複】%'
    GROUP BY "id"
) AS s
WHERE p."id" = s."id";

-- 5. 已經是「已退出」的人，退出時間先用最後修改時間（沒有更精確的紀錄）
UPDATE "participants" SET "withdrawn_at" = "updated_at" WHERE "status" = 'withdrawn' AND "withdrawn_at" IS NULL;
