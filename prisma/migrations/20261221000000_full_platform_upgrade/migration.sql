-- Add ASSISTANT to UserRole enum
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'ASSISTANT';

-- Add online exam fields to exams
ALTER TABLE "exams"
  ADD COLUMN IF NOT EXISTS "is_online" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "public_code" TEXT,
  ADD COLUMN IF NOT EXISTS "duration_minutes" INTEGER,
  ADD COLUMN IF NOT EXISTS "is_published" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS "exams_public_code_key" ON "exams"("public_code");

-- Add auto-graded fields to exam_results
ALTER TABLE "exam_results"
  ADD COLUMN IF NOT EXISTS "answers_json" JSONB,
  ADD COLUMN IF NOT EXISTS "auto_graded" BOOLEAN NOT NULL DEFAULT false;

-- Add payment receipt fields to add_on_requests
ALTER TABLE "add_on_requests"
  ADD COLUMN IF NOT EXISTS "payment_method" TEXT,
  ADD COLUMN IF NOT EXISTS "payment_phone" TEXT,
  ADD COLUMN IF NOT EXISTS "receipt_url" TEXT;

-- Create exam_questions table
CREATE TABLE IF NOT EXISTS "exam_questions" (
  "id" TEXT NOT NULL,
  "exam_id" TEXT NOT NULL,
  "order_index" INTEGER NOT NULL DEFAULT 0,
  "question_text" TEXT NOT NULL,
  "options_json" JSONB NOT NULL,
  "correct_index" INTEGER NOT NULL,
  "points" DOUBLE PRECISION NOT NULL DEFAULT 1,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "exam_questions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "exam_questions_exam_id_order_index_idx" ON "exam_questions"("exam_id", "order_index");
DO $$ BEGIN
  ALTER TABLE "exam_questions" ADD CONSTRAINT "exam_questions_exam_id_fkey"
    FOREIGN KEY ("exam_id") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Create teacher_assistants table
CREATE TABLE IF NOT EXISTS "teacher_assistants" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "teacher_id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "job_title" TEXT NOT NULL DEFAULT 'سكرتير / مساعد',
  "permissions_json" JSONB NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "teacher_assistants_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "teacher_assistants_user_id_key" ON "teacher_assistants"("user_id");
CREATE INDEX IF NOT EXISTS "teacher_assistants_tenant_id_idx" ON "teacher_assistants"("tenant_id");
CREATE INDEX IF NOT EXISTS "teacher_assistants_teacher_id_idx" ON "teacher_assistants"("teacher_id");
DO $$ BEGIN
  ALTER TABLE "teacher_assistants" ADD CONSTRAINT "teacher_assistants_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "teacher_assistants" ADD CONSTRAINT "teacher_assistants_teacher_id_fkey"
    FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "teacher_assistants" ADD CONSTRAINT "teacher_assistants_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Create password_reset_tokens table
CREATE TABLE IF NOT EXISTS "password_reset_tokens" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "code_hash" TEXT NOT NULL,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "used_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "password_reset_tokens_user_id_expires_at_idx" ON "password_reset_tokens"("user_id", "expires_at");
DO $$ BEGIN
  ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Create whatsapp_configs table
CREATE TABLE IF NOT EXISTS "whatsapp_configs" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "provider" TEXT NOT NULL DEFAULT 'WEBHOOK',
  "api_url" TEXT,
  "api_token" TEXT,
  "phone_number_id" TEXT,
  "auto_on_attendance" BOOLEAN NOT NULL DEFAULT true,
  "auto_on_absent" BOOLEAN NOT NULL DEFAULT true,
  "auto_on_exam_grade" BOOLEAN NOT NULL DEFAULT true,
  "auto_on_payment" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "whatsapp_configs_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "whatsapp_configs_tenant_id_key" ON "whatsapp_configs"("tenant_id");
DO $$ BEGIN
  ALTER TABLE "whatsapp_configs" ADD CONSTRAINT "whatsapp_configs_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Create whatsapp_message_logs table
CREATE TABLE IF NOT EXISTS "whatsapp_message_logs" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "student_id" TEXT,
  "recipient_phone" TEXT NOT NULL,
  "event_type" TEXT NOT NULL,
  "message_body" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'QUEUED',
  "provider_response" TEXT,
  "sent_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "whatsapp_message_logs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "whatsapp_message_logs_tenant_id_created_at_idx" ON "whatsapp_message_logs"("tenant_id", "created_at");
CREATE INDEX IF NOT EXISTS "whatsapp_message_logs_tenant_id_status_idx" ON "whatsapp_message_logs"("tenant_id", "status");
DO $$ BEGIN
  ALTER TABLE "whatsapp_message_logs" ADD CONSTRAINT "whatsapp_message_logs_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "whatsapp_message_logs" ADD CONSTRAINT "whatsapp_message_logs_student_id_fkey"
    FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
