-- CreateTable
CREATE TABLE "ExternalTierList" (
    "id" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "collectedFrom" TEXT,
    "tiers" TEXT[],
    "publishedAt" TIMESTAMP(3),
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExternalTierList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalTierEntry" (
    "id" TEXT NOT NULL,
    "listId" TEXT NOT NULL,
    "rawTitle" TEXT NOT NULL,
    "rawAuthor" TEXT,
    "tierIndex" INTEGER NOT NULL,
    "bookId" TEXT,
    "matchMethod" TEXT,

    CONSTRAINT "ExternalTierEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ExternalTierList_sourceKey_key" ON "ExternalTierList"("sourceKey");

-- CreateIndex
CREATE INDEX "ExternalTierEntry_bookId_idx" ON "ExternalTierEntry"("bookId");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalTierEntry_listId_rawTitle_key" ON "ExternalTierEntry"("listId", "rawTitle");

-- AddForeignKey
ALTER TABLE "ExternalTierEntry" ADD CONSTRAINT "ExternalTierEntry_listId_fkey" FOREIGN KEY ("listId") REFERENCES "ExternalTierList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalTierEntry" ADD CONSTRAINT "ExternalTierEntry_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE SET NULL ON UPDATE CASCADE;
