/*
  Warnings:

  - Added the required column `updatedAt` to the `Inquiry` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Inquiry" ADD COLUMN     "updatedAt" TIMESTAMP(3);
UPDATE "Inquiry" SET "updatedAt" = "createdAt";
ALTER TABLE "Inquiry" ALTER COLUMN "updatedAt" SET NOT NULL;

-- CreateTable
CREATE TABLE "Note" (
    "id" SERIAL NOT NULL,
    "inquiryId" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Note_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StatusChange" (
    "id" SERIAL NOT NULL,
    "inquiryId" INTEGER NOT NULL,
    "status" "Status" NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StatusChange_pkey" PRIMARY KEY ("id")
);

-- Backfill
    INSERT INTO "StatusChange" ("inquiryId", "status", "changedAt")
    SELECT "id", "status", "updatedAt" FROM "Inquiry";

-- CreateIndex
CREATE INDEX "Note_inquiryId_idx" ON "Note"("inquiryId");

-- CreateIndex
CREATE INDEX "StatusChange_inquiryId_idx" ON "StatusChange"("inquiryId");

-- AddForeignKey
ALTER TABLE "Note" ADD CONSTRAINT "Note_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StatusChange" ADD CONSTRAINT "StatusChange_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
