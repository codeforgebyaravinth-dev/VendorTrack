-- AlterTable
ALTER TABLE "User" ADD COLUMN     "address" TEXT,
ADD COLUMN     "avatarMimeType" TEXT,
ADD COLUMN     "avatarObjectKey" TEXT,
ADD COLUMN     "department" TEXT,
ADD COLUMN     "designation" TEXT,
ADD COLUMN     "deviceName" TEXT,
ADD COLUMN     "emergencyContact" TEXT,
ADD COLUMN     "employeeCode" TEXT,
ADD COLUMN     "joinedAt" TIMESTAMP(3),
ADD COLUMN     "notes" TEXT;
