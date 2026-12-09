-- Darslar: a piece of a line may now carry only a note (は — mavzu belgisi,
-- a name) or only a time, so it points at a dictionary word, a candidate, or
-- neither — never both. A time is given whole and runs forwards.
ALTER TABLE "short_line_words" DROP CONSTRAINT "short_line_words_one_target";
ALTER TABLE "short_line_words" ADD CONSTRAINT "short_line_words_one_target"
  CHECK (NOT ("word_id" IS NOT NULL AND "candidate_id" IS NOT NULL));
ALTER TABLE "short_line_words" ADD CONSTRAINT "short_line_words_time"
  CHECK (("start_ms" IS NULL AND "end_ms" IS NULL) OR ("start_ms" IS NOT NULL AND "end_ms" IS NOT NULL AND "end_ms" > "start_ms"));
