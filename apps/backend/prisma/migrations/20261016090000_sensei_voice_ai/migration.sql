CREATE TABLE "ai_profiles" (
  "user_id" TEXT PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "terms_version" TEXT, "terms_at" TIMESTAMP(3), "adult_version" TEXT, "adult_at" TIMESTAMP(3),
  "token_limit" INTEGER CHECK ("token_limit" >= 0), "busy_until" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "ai_sessions" (
  "id" TEXT PRIMARY KEY, "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "persona_id" TEXT NOT NULL, "adult" BOOLEAN NOT NULL DEFAULT false,
  "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "deleted_at" TIMESTAMP(3)
);
CREATE INDEX "ai_sessions_user_id_started_at_idx" ON "ai_sessions"("user_id", "started_at");
CREATE TABLE "ai_turns" (
  "id" TEXT PRIMARY KEY, "session_id" TEXT NOT NULL REFERENCES "ai_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "request_id" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'PENDING',
  "input" TEXT NOT NULL DEFAULT '', "reply" TEXT NOT NULL DEFAULT '', "audio" BOOLEAN NOT NULL DEFAULT false,
  "input_tokens" INTEGER NOT NULL DEFAULT 0, "output_tokens" INTEGER NOT NULL DEFAULT 0,
  "total_tokens" INTEGER NOT NULL DEFAULT 0, "cost" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "tts_tokens" INTEGER NOT NULL DEFAULT 0, "tts_cost" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "ai_turns_session_id_request_id_key" ON "ai_turns"("session_id", "request_id");
CREATE INDEX "ai_turns_session_id_created_at_idx" ON "ai_turns"("session_id", "created_at");
