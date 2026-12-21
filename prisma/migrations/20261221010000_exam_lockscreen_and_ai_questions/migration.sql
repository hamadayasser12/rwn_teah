-- Add difficulty and explanation columns to exam_questions
ALTER TABLE "exam_questions"
  ADD COLUMN IF NOT EXISTS "difficulty" TEXT NOT NULL DEFAULT 'MEDIUM',
  ADD COLUMN IF NOT EXISTS "explanation" TEXT;

-- Add violation_count to exam_results
ALTER TABLE "exam_results"
  ADD COLUMN IF NOT EXISTS "violation_count" INTEGER NOT NULL DEFAULT 0;

-- Create exam_attempts table for server-side lock screen & anti-cheat tracking
CREATE TABLE IF NOT EXISTS "exam_attempts" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "exam_id" TEXT NOT NULL,
  "student_id" TEXT NOT NULL,
  "entered_name" TEXT NOT NULL,
  "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "finished_at" TIMESTAMP(3),
  "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
  "violation_count" INTEGER NOT NULL DEFAULT 0,
  "violation_log_json" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "exam_attempts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "exam_attempts_exam_id_student_id_key" ON "exam_attempts"("exam_id", "student_id");
CREATE INDEX IF NOT EXISTS "exam_attempts_tenant_id_exam_id_idx" ON "exam_attempts"("tenant_id", "exam_id");

DO $$ BEGIN
  ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_exam_id_fkey"
    FOREIGN KEY ("exam_id") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_student_id_fkey"
    FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
