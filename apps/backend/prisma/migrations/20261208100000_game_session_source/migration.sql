-- Kanji games run through the same game sessions as words.
ALTER TABLE "game_sessions" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'words';
ALTER TABLE "game_sessions" ADD COLUMN "kanji_mode" TEXT;
