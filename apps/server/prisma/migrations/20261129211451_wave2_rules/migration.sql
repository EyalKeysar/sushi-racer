-- CreateTable
CREATE TABLE "GameResult" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "guestId" TEXT,
    "game" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "meta" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GameResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_RaceResult" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "raceId" TEXT NOT NULL,
    "userId" TEXT,
    "guestId" TEXT,
    "isBot" BOOLEAN NOT NULL DEFAULT false,
    "displayName" TEXT NOT NULL,
    "sushi" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "slot" INTEGER NOT NULL,
    "place" INTEGER,
    "finished" BOOLEAN NOT NULL,
    "wpm" REAL NOT NULL,
    "accuracy" REAL,
    "durationMs" INTEGER,
    "progressChars" INTEGER NOT NULL,
    "rules" TEXT NOT NULL DEFAULT '',
    "ranked" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RaceResult_raceId_fkey" FOREIGN KEY ("raceId") REFERENCES "Race" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RaceResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "RaceResult_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "Guest" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_RaceResult" ("accuracy", "createdAt", "displayName", "durationMs", "finished", "guestId", "id", "isBot", "mode", "place", "progressChars", "raceId", "slot", "sushi", "userId", "wpm") SELECT "accuracy", "createdAt", "displayName", "durationMs", "finished", "guestId", "id", "isBot", "mode", "place", "progressChars", "raceId", "slot", "sushi", "userId", "wpm" FROM "RaceResult";
DROP TABLE "RaceResult";
ALTER TABLE "new_RaceResult" RENAME TO "RaceResult";
CREATE INDEX "RaceResult_userId_createdAt_idx" ON "RaceResult"("userId", "createdAt");
CREATE INDEX "RaceResult_guestId_idx" ON "RaceResult"("guestId");
CREATE INDEX "RaceResult_mode_createdAt_idx" ON "RaceResult"("mode", "createdAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "GameResult_game_score_idx" ON "GameResult"("game", "score");

-- CreateIndex
CREATE INDEX "GameResult_userId_game_createdAt_idx" ON "GameResult"("userId", "game", "createdAt");

-- CreateIndex
CREATE INDEX "GameResult_guestId_idx" ON "GameResult"("guestId");
