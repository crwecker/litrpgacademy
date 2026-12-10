-- AlterTable
ALTER TABLE "ExternalTierList" ADD COLUMN     "userId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "importSource" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ExternalTierList_userId_key" ON "ExternalTierList"("userId");

-- AddForeignKey
ALTER TABLE "ExternalTierList" ADD CONSTRAINT "ExternalTierList_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

