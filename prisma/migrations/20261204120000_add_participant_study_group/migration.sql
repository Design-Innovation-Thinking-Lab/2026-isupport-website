-- CreateEnum
CREATE TYPE "study_group" AS ENUM ('intervention', 'waitlist');

-- AlterTable
ALTER TABLE "participants" ADD COLUMN     "study_group" "study_group",
ADD COLUMN     "usage_start_on" DATE;
