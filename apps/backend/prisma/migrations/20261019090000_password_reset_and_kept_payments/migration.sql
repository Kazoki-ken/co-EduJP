-- Telegram password reset: an auth session now says why it was started.
ALTER TABLE "auth_sessions" ADD COLUMN "purpose" TEXT NOT NULL DEFAULT 'LOGIN';

-- Payment requests and premium grants are financial records. Deleting an
-- account now keeps them (user_id becomes NULL) instead of erasing them.
ALTER TABLE "payment_requests" ALTER COLUMN "user_id" DROP NOT NULL;
ALTER TABLE "payment_requests" DROP CONSTRAINT IF EXISTS "payment_requests_user_id_fkey";
ALTER TABLE "payment_requests"
  ADD CONSTRAINT "payment_requests_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "premium_grants" ALTER COLUMN "user_id" DROP NOT NULL;
ALTER TABLE "premium_grants" DROP CONSTRAINT IF EXISTS "premium_grants_user_id_fkey";
ALTER TABLE "premium_grants"
  ADD CONSTRAINT "premium_grants_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
