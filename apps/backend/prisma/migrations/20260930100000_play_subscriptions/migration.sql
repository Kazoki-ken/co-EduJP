ALTER TYPE "GrantSource" ADD VALUE 'PLAY';

CREATE TABLE "play_subscriptions" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "purchase_token" TEXT NOT NULL,
  "token_hash" TEXT NOT NULL,
  "product_id" TEXT NOT NULL,
  "base_plan_id" TEXT NOT NULL,
  "state" TEXT NOT NULL,
  "expires_at" TIMESTAMP(3),
  "checked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "play_subscriptions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "play_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "play_subscriptions_token_hash_key" ON "play_subscriptions"("token_hash");
CREATE INDEX "play_subscriptions_user_id_idx" ON "play_subscriptions"("user_id");
CREATE INDEX "play_subscriptions_checked_at_idx" ON "play_subscriptions"("checked_at");
