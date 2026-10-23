ALTER TABLE "users" ADD COLUMN "profile_gif_enabled" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "profile_gif_permission_changes" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL,
  "changed_by_id" TEXT,
  "note" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "profile_gif_permission_changes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "profile_gif_permission_changes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "profile_gif_permission_changes_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "profile_gif_permission_changes_user_id_created_at_idx" ON "profile_gif_permission_changes"("user_id", "created_at");
