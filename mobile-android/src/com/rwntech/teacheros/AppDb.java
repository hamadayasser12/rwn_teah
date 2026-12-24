package com.rwntech.teacheros;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteConstraintException;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.database.sqlite.SQLiteStatement;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Iterator;
import java.util.Locale;
import java.util.TimeZone;

public class AppDb extends SQLiteOpenHelper {

    public static final String DB_NAME = "rwn_teacher.db";
    public static final int DB_VERSION = 1;

    private static final String[] TABLES_INSERT_ORDER = new String[]{
            "groups",
            "students",
            "lessons",
            "attendance",
            "payments",
            "exams",
            "exam_results",
            "kv"
    };

    private static final String[] TABLES_DELETE_ORDER = new String[]{
            "exam_results",
            "exams",
            "payments",
            "attendance",
            "lessons",
            "students",
            "groups",
            "kv"
    };

    public AppDb(Context context) {
        super(context, DB_NAME, null, DB_VERSION);
        setWriteAheadLoggingEnabled(true);
    }

    @Override
    public void onConfigure(SQLiteDatabase db) {
        super.onConfigure(db);
        db.setForeignKeyConstraintsEnabled(true);
        db.enableWriteAheadLogging();
    }

    @Override
    public void onOpen(SQLiteDatabase db) {
        super.onOpen(db);
        if (!db.isReadOnly()) {
            db.execSQL("PRAGMA foreign_keys = ON;");
        }
    }

    @Override
    public void onCreate(SQLiteDatabase db) {
        db.execSQL(
                "CREATE TABLE IF NOT EXISTS groups (" +
                "  id TEXT PRIMARY KEY," +
                "  name TEXT NOT NULL UNIQUE," +
                "  grade_level TEXT," +
                "  schedule_text TEXT," +
                "  monthly_fee REAL NOT NULL DEFAULT 0," +
                "  notes TEXT," +
                "  is_active INTEGER NOT NULL DEFAULT 1," +
                "  created_at TEXT NOT NULL," +
                "  updated_at TEXT NOT NULL" +
                ");"
        );

        db.execSQL(
                "CREATE TABLE IF NOT EXISTS students (" +
                "  id TEXT PRIMARY KEY," +
                "  full_name TEXT NOT NULL," +
                "  phone TEXT NOT NULL DEFAULT ''," +
                "  guardian_phone TEXT," +
                "  grade_level TEXT," +
                "  group_id TEXT REFERENCES groups(id) ON DELETE SET NULL," +
                "  barcode TEXT NOT NULL UNIQUE," +
                "  status TEXT NOT NULL DEFAULT 'ACTIVE'," +
                "  notes TEXT," +
                "  enrolled_at TEXT," +
                "  created_at TEXT NOT NULL," +
                "  updated_at TEXT NOT NULL," +
                "  UNIQUE(full_name, phone)" +
                ");"
        );

        db.execSQL(
                "CREATE TABLE IF NOT EXISTS lessons (" +
                "  id TEXT PRIMARY KEY," +
                "  group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE," +
                "  title TEXT NOT NULL," +
                "  lesson_date TEXT NOT NULL," +
                "  start_time TEXT," +
                "  end_time TEXT," +
                "  status TEXT NOT NULL DEFAULT 'SCHEDULED'," +
                "  notes TEXT," +
                "  created_at TEXT NOT NULL," +
                "  updated_at TEXT NOT NULL" +
                ");"
        );

        db.execSQL(
                "CREATE TABLE IF NOT EXISTS attendance (" +
                "  id TEXT PRIMARY KEY," +
                "  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE," +
                "  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE," +
                "  status TEXT NOT NULL DEFAULT 'PRESENT'," +
                "  method TEXT NOT NULL DEFAULT 'MANUAL'," +
                "  scanned_at TEXT," +
                "  created_at TEXT NOT NULL," +
                "  updated_at TEXT NOT NULL," +
                "  UNIQUE(lesson_id, student_id)" +
                ");"
        );

        db.execSQL(
                "CREATE TABLE IF NOT EXISTS payments (" +
                "  id TEXT PRIMARY KEY," +
                "  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE," +
                "  group_id TEXT REFERENCES groups(id) ON DELETE SET NULL," +
                "  billing_month TEXT NOT NULL," +
                "  amount_due REAL NOT NULL DEFAULT 0," +
                "  amount_paid REAL NOT NULL DEFAULT 0," +
                "  remaining REAL NOT NULL DEFAULT 0," +
                "  status TEXT NOT NULL DEFAULT 'PAID'," +
                "  method TEXT NOT NULL DEFAULT 'CASH'," +
                "  receipt_number TEXT UNIQUE," +
                "  paid_at TEXT," +
                "  notes TEXT," +
                "  created_at TEXT NOT NULL," +
                "  updated_at TEXT NOT NULL" +
                ");"
        );

        db.execSQL(
                "CREATE TABLE IF NOT EXISTS exams (" +
                "  id TEXT PRIMARY KEY," +
                "  group_id TEXT REFERENCES groups(id) ON DELETE SET NULL," +
                "  title TEXT NOT NULL," +
                "  exam_date TEXT NOT NULL," +
                "  max_score REAL NOT NULL DEFAULT 100," +
                "  passing_score REAL NOT NULL DEFAULT 50," +
                "  created_at TEXT NOT NULL," +
                "  updated_at TEXT NOT NULL" +
                ");"
        );

        db.execSQL(
                "CREATE TABLE IF NOT EXISTS exam_results (" +
                "  id TEXT PRIMARY KEY," +
                "  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE," +
                "  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE," +
                "  score REAL NOT NULL DEFAULT 0," +
                "  percentage REAL NOT NULL DEFAULT 0," +
                "  rank INTEGER," +
                "  created_at TEXT NOT NULL," +
                "  updated_at TEXT NOT NULL," +
                "  UNIQUE(exam_id, student_id)" +
                ");"
        );

        db.execSQL(
                "CREATE TABLE IF NOT EXISTS kv (" +
                "  key TEXT PRIMARY KEY," +
                "  value TEXT" +
                ");"
        );

        // Indexes on foreign keys, barcode, dates, and billing_month
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_students_group_id ON students(group_id);");
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_students_barcode ON students(barcode);");
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_lessons_group_id ON lessons(group_id);");
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_lessons_date ON lessons(lesson_date);");
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_attendance_lesson_id ON attendance(lesson_id);");
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_attendance_student_id ON attendance(student_id);");
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_payments_student_id ON payments(student_id);");
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_payments_group_id ON payments(group_id);");
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_payments_billing_month ON payments(billing_month);");
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_exams_group_id ON exams(group_id);");
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_exam_results_exam_id ON exam_results(exam_id);");
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_exam_results_student_id ON exam_results(student_id);");
    }

    @Override
    public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        // Schema v1 initial release
    }

    public String queryJson(String sql, String paramsJson) {
        JSONArray rows = new JSONArray();
        Cursor cursor = null;
        try {
            SQLiteDatabase db = getReadableDatabase();
            String[] selectionArgs = parseSelectionArgs(paramsJson);
            cursor = db.rawQuery(sql, selectionArgs);
            int colCount = cursor.getColumnCount();
            while (cursor.moveToNext()) {
                JSONObject row = new JSONObject();
                for (int i = 0; i < colCount; i++) {
                    String colName = cursor.getColumnName(i);
                    int type = cursor.getType(i);
                    switch (type) {
                        case Cursor.FIELD_TYPE_NULL:
                            row.put(colName, JSONObject.NULL);
                            break;
                        case Cursor.FIELD_TYPE_INTEGER:
                            row.put(colName, cursor.getLong(i));
                            break;
                        case Cursor.FIELD_TYPE_FLOAT:
                            row.put(colName, cursor.getDouble(i));
                            break;
                        case Cursor.FIELD_TYPE_STRING:
                            row.put(colName, cursor.getString(i));
                            break;
                        case Cursor.FIELD_TYPE_BLOB:
                            row.put(colName, "");
                            break;
                    }
                }
                rows.put(row);
            }
        } catch (Exception e) {
            return "[]";
        } finally {
            if (cursor != null) {
                cursor.close();
            }
        }
        return rows.toString();
    }

    public String execJson(String sql, String paramsJson) {
        JSONObject result = new JSONObject();
        try {
            SQLiteDatabase db = getWritableDatabase();
            JSONArray params = parseJsonArray(paramsJson);
            long[] stats = executeStatement(db, sql, params);
            result.put("ok", true);
            result.put("changes", stats[0]);
            result.put("lastId", stats[1]);
        } catch (SQLiteConstraintException e) {
            putError(result, e, classifyConstraintError(e.getMessage()));
        } catch (Exception e) {
            putError(result, e, "SQL_ERROR");
        }
        return result.toString();
    }

    public String batchJson(String statementsJson) {
        JSONObject result = new JSONObject();
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            JSONArray statements = parseJsonArray(statementsJson);
            long totalChanges = 0;
            for (int i = 0; i < statements.length(); i++) {
                JSONObject item = statements.getJSONObject(i);
                String sql = item.getString("sql");
                JSONArray params = item.optJSONArray("params");
                long[] stats = executeStatement(db, sql, params);
                totalChanges += stats[0];
            }
            db.setTransactionSuccessful();
            result.put("ok", true);
            result.put("changes", totalChanges);
            result.put("count", statements.length());
        } catch (SQLiteConstraintException e) {
            putError(result, e, classifyConstraintError(e.getMessage()));
        } catch (Exception e) {
            putError(result, e, "BATCH_ERROR");
        } finally {
            db.endTransaction();
        }
        return result.toString();
    }

    public String exportBackupJson() throws JSONException {
        JSONObject root = new JSONObject();
        SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US);
        iso.setTimeZone(TimeZone.getTimeZone("UTC"));
        root.put("app", "RWN Teacher OS");
        root.put("schemaVersion", DB_VERSION);
        root.put("exportedAt", iso.format(new Date()));

        JSONObject tables = new JSONObject();
        for (String table : TABLES_INSERT_ORDER) {
            String rowsStr = queryJson("SELECT * FROM " + table, "[]");
            tables.put(table, new JSONArray(rowsStr));
        }
        root.put("tables", tables);
        return root.toString(2);
    }

    public int importBackupJson(String jsonContent) throws Exception {
        JSONObject root = new JSONObject(jsonContent);
        JSONObject tables = root.optJSONObject("tables");
        if (tables == null) {
            throw new IllegalArgumentException("ملف النسخة الاحتياطية غير صالح");
        }

        SQLiteDatabase db = getWritableDatabase();
        int totalImported = 0;
        db.beginTransaction();
        try {
            for (String table : TABLES_DELETE_ORDER) {
                db.delete(table, null, null);
            }
            for (String table : TABLES_INSERT_ORDER) {
                JSONArray rows = tables.optJSONArray(table);
                if (rows == null) continue;
                for (int i = 0; i < rows.length(); i++) {
                    JSONObject row = rows.optJSONObject(i);
                    if (row == null) continue;
                    ContentValues cv = jsonToContentValues(row);
                    db.insertWithOnConflict(table, null, cv, SQLiteDatabase.CONFLICT_REPLACE);
                    totalImported++;
                }
            }
            db.setTransactionSuccessful();
        } finally {
            db.endTransaction();
        }
        return totalImported;
    }

    private long[] executeStatement(SQLiteDatabase db, String sql, JSONArray params) throws JSONException {
        String trimmed = sql == null ? "" : sql.trim();
        String upper = trimmed.toUpperCase(Locale.US);
        SQLiteStatement stmt = db.compileStatement(trimmed);
        try {
            bindParams(stmt, params);
            if (upper.startsWith("INSERT")) {
                long lastId = stmt.executeInsert();
                return new long[]{lastId >= 0 ? 1 : 0, lastId};
            } else if (upper.startsWith("UPDATE") || upper.startsWith("DELETE")) {
                int changes = stmt.executeUpdateDelete();
                return new long[]{changes, -1};
            } else {
                stmt.execute();
                return new long[]{0, -1};
            }
        } finally {
            stmt.close();
        }
    }

    private void bindParams(SQLiteStatement stmt, JSONArray params) throws JSONException {
        if (params == null) return;
        for (int i = 0; i < params.length(); i++) {
            int bindIdx = i + 1;
            if (params.isNull(i)) {
                stmt.bindNull(bindIdx);
            } else {
                Object val = params.get(i);
                if (val instanceof Integer || val instanceof Long) {
                    stmt.bindLong(bindIdx, ((Number) val).longValue());
                } else if (val instanceof Double || val instanceof Float) {
                    stmt.bindDouble(bindIdx, ((Number) val).doubleValue());
                } else if (val instanceof Boolean) {
                    stmt.bindLong(bindIdx, ((Boolean) val) ? 1L : 0L);
                } else {
                    stmt.bindString(bindIdx, String.valueOf(val));
                }
            }
        }
    }

    private String[] parseSelectionArgs(String paramsJson) throws JSONException {
        JSONArray arr = parseJsonArray(paramsJson);
        if (arr.length() == 0) return new String[0];
        String[] out = new String[arr.length()];
        for (int i = 0; i < arr.length(); i++) {
            if (arr.isNull(i)) {
                out[i] = "";
            } else {
                out[i] = String.valueOf(arr.get(i));
            }
        }
        return out;
    }

    private JSONArray parseJsonArray(String json) throws JSONException {
        if (json == null || json.trim().isEmpty()) {
            return new JSONArray();
        }
        return new JSONArray(json);
    }

    private ContentValues jsonToContentValues(JSONObject row) throws JSONException {
        ContentValues cv = new ContentValues();
        Iterator<String> keys = row.keys();
        while (keys.hasNext()) {
            String key = keys.next();
            if (row.isNull(key)) {
                cv.putNull(key);
            } else {
                Object val = row.get(key);
                if (val instanceof Integer) {
                    cv.put(key, (Integer) val);
                } else if (val instanceof Long) {
                    cv.put(key, (Long) val);
                } else if (val instanceof Double) {
                    cv.put(key, (Double) val);
                } else if (val instanceof Boolean) {
                    cv.put(key, ((Boolean) val) ? 1 : 0);
                } else {
                    cv.put(key, String.valueOf(val));
                }
            }
        }
        return cv;
    }

    private String classifyConstraintError(String msg) {
        if (msg == null) return "UNIQUE";
        String upper = msg.toUpperCase(Locale.US);
        if (upper.contains("UNIQUE") || upper.contains("PRIMARY KEY")) {
            return "UNIQUE";
        }
        if (upper.contains("FOREIGN KEY")) {
            return "FOREIGN_KEY";
        }
        return "UNIQUE";
    }

    private void putError(JSONObject result, Exception e, String code) {
        try {
            result.put("ok", false);
            result.put("code", code);
            result.put("error", e.getMessage() != null ? e.getMessage() : code);
        } catch (JSONException ignored) {
        }
    }
}
