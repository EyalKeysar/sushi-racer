-- CreateTable
CREATE TABLE "KeyStat" (
    "userId" TEXT NOT NULL,
    "item" TEXT NOT NULL,
    "attempts" REAL NOT NULL,
    "errors" REAL NOT NULL,
    "totalMs" REAL NOT NULL,
    "samples" REAL NOT NULL,
    "updatedAt" DATETIME NOT NULL,

    PRIMARY KEY ("userId", "item"),
    CONSTRAINT "KeyStat_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
