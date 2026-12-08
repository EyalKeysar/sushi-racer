-- CreateIndex
CREATE INDEX "GameResult_game_userId_score_durationMs_createdAt_idx" ON "GameResult"("game", "userId", "score" DESC, "durationMs", "createdAt");

