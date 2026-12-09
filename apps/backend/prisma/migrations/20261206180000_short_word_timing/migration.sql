-- Darslar: each piece of a subtitle line can carry its own time (the karaoke
-- follows the voice word by word) and a note for pieces with no dictionary
-- card (particles, names).
ALTER TABLE "short_line_words" ADD COLUMN "start_ms" INTEGER;
ALTER TABLE "short_line_words" ADD COLUMN "end_ms" INTEGER;
ALTER TABLE "short_line_words" ADD COLUMN "note" TEXT;
