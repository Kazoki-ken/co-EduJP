-- Crashes and failed requests from the web app, the mobile app and the API.
CREATE TABLE "error_reports" (
    "id" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "platform" TEXT,
    "message" TEXT NOT NULL,
    "stack" TEXT,
    "location" TEXT,
    "app_version" TEXT,
    "user_agent" TEXT,
    "last_user_id" TEXT,
    "count" INTEGER NOT NULL DEFAULT 1,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "first_seen" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "error_reports_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "error_reports_fingerprint_key" ON "error_reports"("fingerprint");
CREATE INDEX "error_reports_resolved_last_seen_idx" ON "error_reports"("resolved", "last_seen");
