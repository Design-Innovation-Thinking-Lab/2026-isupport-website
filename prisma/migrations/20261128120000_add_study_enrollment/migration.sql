-- CreateEnum
CREATE TYPE "participant_status" AS ENUM ('enrolled', 'completed', 'withdrawn');

-- CreateEnum
CREATE TYPE "contact_outcome" AS ENUM ('answered', 'no_answer', 'rescheduled', 'other');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "is_research_staff" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "participants" (
    "id" SERIAL NOT NULL,
    "study_id" TEXT NOT NULL,
    "user_id" INTEGER,
    "full_name" TEXT,
    "contact_phone" TEXT,
    "form_data" JSONB,
    "form_submitted_at" TIMESTAMP(3),
    "status" "participant_status" NOT NULL DEFAULT 'enrolled',
    "note" TEXT,
    "imported_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "bound_at" TIMESTAMP(3),
    "posttest_opened_at" TIMESTAMP(3),
    "posttest_done_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_logs" (
    "id" SERIAL NOT NULL,
    "participant_id" INTEGER NOT NULL,
    "staff_user_id" INTEGER NOT NULL,
    "contacted_at" TIMESTAMP(3) NOT NULL,
    "outcome" "contact_outcome" NOT NULL,
    "content" TEXT,
    "next_contact_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contact_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "page_views" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "path" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "page_views_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "login_events" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "method" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "participants_study_id_key" ON "participants"("study_id");

-- CreateIndex
CREATE UNIQUE INDEX "participants_user_id_key" ON "participants"("user_id");

-- CreateIndex
CREATE INDEX "contact_logs_participant_id_contacted_at_idx" ON "contact_logs"("participant_id", "contacted_at");

-- CreateIndex
CREATE INDEX "page_views_user_id_created_at_idx" ON "page_views"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "page_views_user_id_path_created_at_idx" ON "page_views"("user_id", "path", "created_at");

-- CreateIndex
CREATE INDEX "login_events_user_id_created_at_idx" ON "login_events"("user_id", "created_at");

-- AddForeignKey
ALTER TABLE "participants" ADD CONSTRAINT "participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_logs" ADD CONSTRAINT "contact_logs_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_logs" ADD CONSTRAINT "contact_logs_staff_user_id_fkey" FOREIGN KEY ("staff_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_views" ADD CONSTRAINT "page_views_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "login_events" ADD CONSTRAINT "login_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

