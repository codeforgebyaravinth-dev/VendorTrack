-- CreateEnum
CREATE TYPE "PurchaseRecordType" AS ENUM ('PURCHASE', 'ENQUIRY');

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "expectedDate" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Purchase" ADD COLUMN     "batchId" TEXT,
ADD COLUMN     "billNumber" TEXT,
ADD COLUMN     "recordType" "PurchaseRecordType" NOT NULL DEFAULT 'PURCHASE';

-- CreateIndex
CREATE INDEX "Purchase_batchId_idx" ON "Purchase"("batchId");

-- CreateIndex
CREATE INDEX "Purchase_recordType_idx" ON "Purchase"("recordType");
