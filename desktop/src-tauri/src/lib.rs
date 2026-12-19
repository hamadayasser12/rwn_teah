use tauri_plugin_sql::{Migration, MigrationKind};

const INIT_SQLITE_SQL: &str = r#"
CREATE TABLE IF NOT EXISTS sync_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS local_groups (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  name TEXT NOT NULL,
  grade_level TEXT NOT NULL,
  schedule_text TEXT NOT NULL,
  monthly_fee INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS local_students (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  group_id TEXT,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  guardian_phone TEXT NOT NULL,
  grade_level TEXT NOT NULL,
  barcode TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS local_lessons (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  group_id TEXT NOT NULL,
  title TEXT NOT NULL,
  lesson_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS local_attendance (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  lesson_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  group_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PRESENT',
  method TEXT NOT NULL DEFAULT 'OFFLINE_SYNC',
  scanned_at TEXT NOT NULL,
  UNIQUE(lesson_id, student_id)
);

CREATE TABLE IF NOT EXISTS local_payments (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  group_id TEXT,
  amount_due INTEGER NOT NULL,
  amount_paid INTEGER NOT NULL,
  remaining_amount INTEGER NOT NULL,
  status TEXT NOT NULL,
  billing_month TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  receipt_number TEXT NOT NULL,
  paid_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS local_exam_results (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  exam_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  score REAL NOT NULL,
  percentage REAL NOT NULL,
  rank INTEGER,
  UNIQUE(exam_id, student_id)
);

CREATE TABLE IF NOT EXISTS pending_sync_operations (
  operation_id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  client_timestamp TEXT NOT NULL,
  retry_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PENDING',
  last_error TEXT
);
"#;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migrations = vec![Migration {
        version: 1,
        description: "create_rwn_offline_sqlite_tables",
        sql: INIT_SQLITE_SQL,
        kind: MigrationKind::Up,
    }];

    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:rwn_teacher_os.db", migrations)
                .build(),
        )
        .run(tauri::generate_context!())
        .expect("خطأ أثناء تشغيل تطبيق RWN Teacher OS");
}
