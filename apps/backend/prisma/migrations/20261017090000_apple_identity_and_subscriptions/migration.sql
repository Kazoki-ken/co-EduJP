ALTER TYPE "GrantSource" ADD VALUE 'APPLE';
ALTER TABLE "users" ADD COLUMN "apple_account_token" TEXT;
CREATE UNIQUE INDEX "users_apple_account_token_key" ON "users"("apple_account_token");
CREATE TABLE "apple_identities" (
  "user_id" TEXT PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "subject" TEXT NOT NULL,
  "refresh_token_encrypted" TEXT NOT NULL
);
CREATE UNIQUE INDEX "apple_identities_subject_key" ON "apple_identities"("subject");
CREATE TABLE "apple_auth_challenges" (
  "hash" TEXT PRIMARY KEY,
  "purpose" TEXT NOT NULL,
  "user_id" TEXT,
  "expires_at" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "apple_auth_challenges_expires_at_idx" ON "apple_auth_challenges"("expires_at");
CREATE TABLE "apple_subscriptions" (
  "id" TEXT PRIMARY KEY,
  "original_transaction_id" TEXT NOT NULL,
  "environment" TEXT NOT NULL,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "product_id" TEXT NOT NULL,
  "transaction_id" TEXT NOT NULL,
  "expires_at" TIMESTAMP(3),
  "status" INTEGER NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT false,
  "checked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "apple_subscriptions_environment_original_transaction_id_key" ON "apple_subscriptions"("environment", "original_transaction_id");
CREATE INDEX "apple_subscriptions_user_id_idx" ON "apple_subscriptions"("user_id");
CREATE INDEX "apple_subscriptions_checked_at_idx" ON "apple_subscriptions"("checked_at");
