-- CreateTable
CREATE TABLE "DailySpecial" (
    "date" TEXT NOT NULL PRIMARY KEY,
    "passageId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DailySpecial_passageId_fkey" FOREIGN KEY ("passageId") REFERENCES "Passage" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DailyAttempt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" TEXT NOT NULL,
    "identityKey" TEXT NOT NULL,
    "userId" TEXT,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    "wpm" REAL,
    "accuracy" REAL,
    "durationMs" INTEGER
);

-- CreateIndex
CREATE INDEX "DailyAttempt_date_wpm_idx" ON "DailyAttempt"("date", "wpm");

-- CreateIndex
CREATE UNIQUE INDEX "DailyAttempt_date_identityKey_key" ON "DailyAttempt"("date", "identityKey");
