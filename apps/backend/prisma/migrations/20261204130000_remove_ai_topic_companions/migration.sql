-- The "Suhbat" tab (AI topic companions) is removed. Sensei AI keeps
-- ai_profiles, ai_sessions and ai_turns; only the companion parts go.
-- On 2026-12-04 the tables held no learner data (0 topics, 0 favorites,
-- 0 sessions), only the 5 seeded characters.

-- DropForeignKey
ALTER TABLE "ai_profiles" DROP CONSTRAINT IF EXISTS "ai_profiles_character_id_fkey";
ALTER TABLE "ai_sessions" DROP CONSTRAINT IF EXISTS "ai_sessions_topic_id_fkey";

-- DropIndex
DROP INDEX IF EXISTS "ai_sessions_topic_id_idx";

-- AlterTable
ALTER TABLE "ai_profiles" DROP COLUMN IF EXISTS "character_id";
ALTER TABLE "ai_sessions" DROP COLUMN IF EXISTS "kind",
DROP COLUMN IF EXISTS "topic_id";

-- DropTable
DROP TABLE IF EXISTS "ai_topic_favorites";
DROP TABLE IF EXISTS "ai_topics";
DROP TABLE IF EXISTS "ai_characters";
