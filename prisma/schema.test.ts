import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("QuizResponse schema", () => {
  it("keeps attempt numbers unique per user and quiz question", async () => {
    const schema = await readFile(
      new URL("./schema.prisma", import.meta.url),
      "utf8"
    );
    const quizResponseModel = schema.match(
      /model QuizResponse \{(?<body>[\s\S]*?)\n\}/
    )?.groups?.body;

    expect(quizResponseModel).toBeDefined();
    expect(quizResponseModel).toContain(
      "@@unique([userId, quizQuestionId, attemptNumber])"
    );
  });
});

describe("Participant study group schema", () => {
  const readSchema = () => readFile(new URL("./schema.prisma", import.meta.url), "utf8");

  it("has a nullable studyGroup enum (intervention, waitlist) and a nullable date-only usageStartOn", async () => {
    const schema = await readSchema();
    const enumBody = schema.match(/enum StudyGroup \{(?<body>[\s\S]*?)\n\}/)?.groups?.body ?? "";
    expect(enumBody.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("@@"))).toEqual([
      "intervention",
      "waitlist",
    ]);
    expect(enumBody).toContain('@@map("study_group")');

    const model = schema.match(/model Participant \{(?<body>[\s\S]*?)\n\}/)?.groups?.body ?? "";
    expect(model).toMatch(/studyGroup\s+StudyGroup\?\s+@map\("study_group"\)/);
    expect(model).toMatch(/usageStartOn\s+DateTime\?\s+@db\.Date\s+@map\("usage_start_on"\)/);
  });

  it("migration only adds the enum type and two nullable columns (no change or drop of existing structure)", async () => {
    const sql = await readFile(
      new URL("./migrations/20261204120000_add_participant_study_group/migration.sql", import.meta.url),
      "utf8",
    );
    const statements = sql
      .split("\n")
      .filter((l) => !l.trim().startsWith("--"))
      .join("\n")
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);
    expect(statements).toHaveLength(2);
    expect(statements[0]).toBe(`CREATE TYPE "study_group" AS ENUM ('intervention', 'waitlist')`);
    expect(statements[1].replace(/\s+/g, " ")).toBe(
      `ALTER TABLE "participants" ADD COLUMN "study_group" "study_group", ADD COLUMN "usage_start_on" DATE`,
    );
    expect(sql).not.toMatch(/DROP|ALTER COLUMN|NOT NULL|DELETE|TRUNCATE/i);
  });
});
