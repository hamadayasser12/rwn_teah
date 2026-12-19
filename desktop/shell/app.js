/**
 * RWN Teacher OS — Windows Desktop Offline Client (Tauri 2 + Local SQLite)
 *
 * - Reads & writes directly to `sqlite:rwn_teacher_os.db` via Tauri v2 `tauri-plugin-sql`.
 * - Falls back cleanly to localStorage if previewed outside Tauri.
 * - Never deletes local pending operations before explicit APPLIED/DUPLICATE ack from POST /api/sync.
 */

const DB_URL = "sqlite:rwn_teacher_os.db";

function uuid() {
  if (crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function genBarcode() {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return "RWN-" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function genReceipt() {
  const d = new Date();
  const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}`;
  return `RCP-${ym}-${Math.floor(100000 + Math.random() * 900000)}`;
}

// ============================================================================
// SQLite Bridge (Tauri v2 plugin:sql with browser localStorage fallback)
// ============================================================================
class DesktopDb {
  constructor() {
    this.isTauri = Boolean(window.__TAURI_INTERNALS__ && typeof window.__TAURI_INTERNALS__.invoke === "function");
    this.loaded = false;
  }

  async init() {
    if (this.loaded) return;
    if (this.isTauri) {
      await window.__TAURI_INTERNALS__.invoke("plugin:sql|load", { db: DB_URL });
    }
    this.loaded = true;
  }

  async select(query, values = []) {
    await this.init();
    if (this.isTauri) {
      return window.__TAURI_INTERNALS__.invoke("plugin:sql|select", {
        db: DB_URL,
        query,
        values,
      });
    }
    return [];
  }

  async execute(query, values = []) {
    await this.init();
    if (this.isTauri) {
      return window.__TAURI_INTERNALS__.invoke("plugin:sql|execute", {
        db: DB_URL,
        query,
        values,
      });
    }
    return { rowsAffected: 0 };
  }

  // Meta key/value helper (SQLite sync_meta + localStorage mirror)
  async getMeta(key, fallback = null) {
    if (this.isTauri) {
      const rows = await this.select("SELECT value FROM sync_meta WHERE key = $1", [key]);
      if (rows && rows[0]) return rows[0].value;
    }
    return localStorage.getItem("rwn_desktop_" + key) ?? fallback;
  }

  async setMeta(key, value) {
    if (value === null || value === undefined) {
      localStorage.removeItem("rwn_desktop_" + key);
      if (this.isTauri) {
        await this.execute("DELETE FROM sync_meta WHERE key = $1", [key]);
      }
      return;
    }
    localStorage.setItem("rwn_desktop_" + key, String(value));
    if (this.isTauri) {
      await this.execute(
        "INSERT OR REPLACE INTO sync_meta (key, value) VALUES ($1, $2)",
        [key, String(value)]
      );
    }
  }

  // Browser fallback JSON store when running outside Tauri
  _lsList(name) {
    try {
      return JSON.parse(localStorage.getItem("rwn_tbl_" + name) || "[]");
    } catch {
      return [];
    }
  }
  _lsSave(name, arr) {
    localStorage.setItem("rwn_tbl_" + name, JSON.stringify(arr));
  }

  async getGroups() {
    if (this.isTauri) return this.select("SELECT * FROM local_groups ORDER BY name ASC");
    return this._lsList("groups");
  }

  async getStudents() {
    if (this.isTauri) return this.select("SELECT * FROM local_students ORDER BY full_name ASC");
    return this._lsList("students");
  }

  async getLessons() {
    if (this.isTauri) return this.select("SELECT * FROM local_lessons ORDER BY lesson_date DESC");
    return this._lsList("lessons");
  }

  async getAttendance() {
    if (this.isTauri) return this.select("SELECT * FROM local_attendance ORDER BY scanned_at DESC LIMIT 100");
    return this._lsList("attendance");
  }

  async getPayments() {
    if (this.isTauri) return this.select("SELECT * FROM local_payments ORDER BY paid_at DESC LIMIT 100");
    return this._lsList("payments");
  }

  async getPendingOps() {
    if (this.isTauri) {
      return this.select(
        "SELECT * FROM pending_sync_operations WHERE status != 'SYNCED' ORDER BY client_timestamp ASC"
      );
    }
    return this._lsList("pending_ops").filter((o) => o.status !== "SYNCED");
  }

  async enqueueOp(entityType, entityId, action, payload) {
    const op = {
      operation_id: uuid(),
      entity_type: entityType,
      entity_id: entityId,
      action,
      payload_json: JSON.stringify(payload),
      client_timestamp: new Date().toISOString(),
      retry_count: 0,
      status: "PENDING",
      last_error: null,
    };

    if (this.isTauri) {
      await this.execute(
        `INSERT INTO pending_sync_operations
         (operation_id, entity_type, entity_id, action, payload_json, client_timestamp, retry_count, status, last_error)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          op.operation_id,
          op.entity_type,
          op.entity_id,
          op.action,
          op.payload_json,
          op.client_timestamp,
          op.retry_count,
          op.status,
          op.last_error,
        ]
      );
    } else {
      const list = this._lsList("pending_ops");
      list.push(op);
      this._lsSave("pending_ops", list);
    }
    return op;
  }

  async markOpSynced(operationId) {
    if (this.isTauri) {
      await this.execute(
        "UPDATE pending_sync_operations SET status = 'SYNCED', last_error = NULL WHERE operation_id = $1",
        [operationId]
      );
    } else {
      const list = this._lsList("pending_ops").map((o) =>
        o.operation_id === operationId ? { ...o, status: "SYNCED", last_error: null } : o
      );
      this._lsSave("pending_ops", list);
    }
  }

  async markOpRetry(operationId, errorMsg) {
    if (this.isTauri) {
      await this.execute(
        "UPDATE pending_sync_operations SET status = 'FAILED', retry_count = retry_count + 1, last_error = $2 WHERE operation_id = $1",
        [operationId, errorMsg]
      );
    } else {
      const list = this._lsList("pending_ops").map((o) =>
        o.operation_id === operationId
          ? { ...o, status: "FAILED", retry_count: (o.retry_count || 0) + 1, last_error: errorMsg }
          : o
      );
      this._lsSave("pending_ops", list);
    }
  }

  async saveLocalStudent(st) {
    if (this.isTauri) {
      await this.execute(
        `INSERT OR REPLACE INTO local_students
         (id, tenant_id, group_id, full_name, phone, guardian_phone, grade_level, barcode, status, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          st.id,
          st.tenant_id,
          st.group_id || null,
          st.full_name,
          st.phone,
          st.guardian_phone,
          st.grade_level,
          st.barcode,
          st.status || "ACTIVE",
          st.updated_at || new Date().toISOString(),
        ]
      );
    } else {
      const list = this._lsList("students").filter((x) => x.id !== st.id);
      list.unshift(st);
      this._lsSave("students", list);
    }
  }

  async saveLocalAttendance(att) {
    if (this.isTauri) {
      await this.execute(
        `INSERT OR REPLACE INTO local_attendance
         (id, tenant_id, lesson_id, student_id, group_id, status, method, scanned_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          att.id,
          att.tenant_id,
          att.lesson_id,
          att.student_id,
          att.group_id,
          att.status,
          att.method || "OFFLINE_SYNC",
          att.scanned_at,
        ]
      );
    } else {
      const list = this._lsList("attendance").filter(
        (x) => !(x.lesson_id === att.lesson_id && x.student_id === att.student_id)
      );
      list.unshift(att);
      this._lsSave("attendance", list);
    }
  }

  async saveLocalPayment(pay) {
    if (this.isTauri) {
      await this.execute(
        `INSERT OR REPLACE INTO local_payments
         (id, tenant_id, student_id, group_id, amount_due, amount_paid, remaining_amount, status, billing_month, payment_method, receipt_number, paid_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [
          pay.id,
          pay.tenant_id,
          pay.student_id,
          pay.group_id || null,
          pay.amount_due,
          pay.amount_paid,
          pay.remaining_amount,
          pay.status,
          pay.billing_month,
          pay.payment_method,
          pay.receipt_number,
          pay.paid_at,
        ]
      );
    } else {
      const list = this._lsList("payments").filter((x) => x.id !== pay.id);
      list.unshift(pay);
      this._lsSave("payments", list);
    }
  }

  async applyRemoteChanges(changes) {
    if (!changes) return;

    if (this.isTauri) {
      for (const g of changes.groups || []) {
        await this.execute(
          `INSERT OR REPLACE INTO local_groups (id, tenant_id, name, grade_level, schedule_text, monthly_fee, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [g.id, g.tenantId, g.name, g.gradeLevel, g.scheduleText, g.monthlyFee, g.updatedAt]
        );
      }
      for (const s of changes.students || []) {
        await this.saveLocalStudent({
          id: s.id,
          tenant_id: s.tenantId,
          group_id: s.groupId,
          full_name: s.fullName,
          phone: s.phone,
          guardian_phone: s.guardianPhone,
          grade_level: s.gradeLevel,
          barcode: s.barcode,
          status: s.status,
          updated_at: s.updatedAt,
        });
      }
      for (const l of changes.lessons || []) {
        await this.execute(
          `INSERT OR REPLACE INTO local_lessons (id, tenant_id, group_id, title, lesson_date, start_time, status, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [l.id, l.tenantId, l.groupId, l.title, l.lessonDate, l.startTime, l.status, l.updatedAt]
        );
      }
      for (const a of changes.attendance || []) {
        await this.saveLocalAttendance({
          id: a.id,
          tenant_id: a.tenantId,
          lesson_id: a.lessonId,
          student_id: a.studentId,
          group_id: a.groupId,
          status: a.status,
          method: a.method,
          scanned_at: a.scannedAt,
        });
      }
      for (const p of changes.payments || []) {
        await this.saveLocalPayment({
          id: p.id,
          tenant_id: p.tenantId,
          student_id: p.studentId,
          group_id: p.groupId,
          amount_due: p.amountDue,
          amount_paid: p.amountPaid,
          remaining_amount: p.remainingAmount,
          status: p.status,
          billing_month: p.billingMonth,
          payment_method: p.paymentMethod,
          receipt_number: p.receiptNumber,
          paid_at: p.paidAt,
        });
      }
    } else {
      if (changes.groups?.length) {
        this._lsSave(
          "groups",
          changes.groups.map((g) => ({
            id: g.id,
            tenant_id: g.tenantId,
            name: g.name,
            grade_level: g.gradeLevel,
            schedule_text: g.scheduleText,
            monthly_fee: g.monthlyFee,
            updated_at: g.updatedAt,
          }))
        );
      }
      if (changes.students?.length) {
        this._lsSave(
          "students",
          changes.students.map((s) => ({
            id: s.id,
            tenant_id: s.tenantId,
            group_id: s.groupId,
            full_name: s.fullName,
            phone: s.phone,
            guardian_phone: s.guardianPhone,
            grade_level: s.gradeLevel,
            barcode: s.barcode,
            status: s.status,
            updated_at: s.updatedAt,
          }))
        );
      }
      if (changes.lessons?.length) {
        this._lsSave(
          "lessons",
          changes.lessons.map((l) => ({
            id: l.id,
            tenant_id: l.tenantId,
            group_id: l.groupId,
            title: l.title,
            lesson_date: l.lessonDate,
            start_time: l.startTime,
            status: l.status,
            updated_at: l.updatedAt,
          }))
        );
      }
      if (changes.attendance?.length) {
        this._lsSave(
          "attendance",
          changes.attendance.map((a) => ({
            id: a.id,
            tenant_id: a.tenantId,
            lesson_id: a.lessonId,
            student_id: a.studentId,
            group_id: a.groupId,
            status: a.status,
            method: a.method,
            scanned_at: a.scannedAt,
          }))
        );
      }
      if (changes.payments?.length) {
        this._lsSave(
          "payments",
          changes.payments.map((p) => ({
            id: p.id,
            tenant_id: p.tenantId,
            student_id: p.studentId,
            group_id: p.groupId,
            amount_due: p.amountDue,
            amount_paid: p.amountPaid,
            remaining_amount: p.remainingAmount,
            status: p.status,
            billing_month: p.billingMonth,
            payment_method: p.paymentMethod,
            receipt_number: p.receiptNumber,
            paid_at: p.paidAt,
          }))
        );
      }
    }
  }
}

// ============================================================================
// UI Controller
// ============================================================================
const db = new DesktopDb();

const state = {
  apiUrl: "",
  token: "",
  tenantId: "",
  teacherName: "",
  centerName: "",
  deviceFp: "",
  activeTab: "students",
};

const $ = (id) => document.getElementById(id);

function showNotice(text, type = "ok") {
  const el = $("notice");
  el.textContent = text;
  el.className = `alert ${type}`;
  el.classList.remove("hidden");
}

function updateOnlineBadge() {
  const pill = $("netPill");
  if (navigator.onLine) {
    pill.textContent = "متصل بالإنترنت";
    pill.className = "pill online";
  } else {
    pill.textContent = "وضع أوفلاين (SQLite محلي)";
    pill.className = "pill offline";
  }
}

async function refreshAllViews() {
  const [groups, students, lessons, attendance, payments, pending] = await Promise.all([
    db.getGroups(),
    db.getStudents(),
    db.getLessons(),
    db.getAttendance(),
    db.getPayments(),
    db.getPendingOps(),
  ]);

  $("pendingPill").textContent = `${pending.length} عملية في انتظار المزامنة`;

  // Populate group select for new student
  const groupSel = $("stGroup");
  groupSel.innerHTML = `<option value="">بدون مجموعة</option>` +
    groups.map((g) => `<option value="${g.id}">${g.name}</option>`).join("");

  // Populate students table
  $("studentsBody").innerHTML = students.length
    ? students
        .map(
          (s) => `<tr>
            <td><strong>${s.full_name}</strong></td>
            <td class="ltr"><code>${s.barcode}</code></td>
            <td class="ltr">${s.phone}</td>
            <td>${s.grade_level}</td>
          </tr>`
        )
        .join("")
    : `<tr><td colspan="4">مفيش طلاب متزامنين لسه. اعمل مزامنة أو ضيف طالب أوفلاين.</td></tr>`;

  // Populate lessons select for offline barcode attendance
  const lessonSel = $("attLesson");
  lessonSel.innerHTML = lessons.length
    ? lessons.map((l) => `<option value="${l.id}">${l.title} (${l.start_time})</option>`).join("")
    : `<option value="">اعمل مزامنة الأول لجلب الحصص</option>`;

  // Populate attendance table
  const studentMap = new Map(students.map((s) => [s.id, s]));
  $("attendanceBody").innerHTML = attendance.length
    ? attendance
        .slice(0, 30)
        .map((a) => {
          const st = studentMap.get(a.student_id);
          return `<tr>
            <td><strong>${st ? st.full_name : a.student_id}</strong></td>
            <td class="ltr">${st ? st.barcode : "—"}</td>
            <td>${a.status === "PRESENT" ? "حاضر" : a.status}</td>
            <td>${new Date(a.scanned_at).toLocaleString("ar-EG")}</td>
          </tr>`;
        })
        .join("")
    : `<tr><td colspan="4">مفيش حضور مسجل لسه.</td></tr>`;

  // Populate payment student select & table
  $("payStudent").innerHTML = students.length
    ? students.map((s) => `<option value="${s.id}">${s.full_name} (${s.barcode})</option>`).join("")
    : `<option value="">مفيش طلاب</option>`;

  $("paymentsBody").innerHTML = payments.length
    ? payments
        .slice(0, 30)
        .map((p) => {
          const st = studentMap.get(p.student_id);
          return `<tr>
            <td class="ltr"><code>${p.receipt_number}</code></td>
            <td><strong>${st ? st.full_name : p.student_id}</strong></td>
            <td>${p.billing_month}</td>
            <td>${p.amount_paid} / ${p.amount_due} ج.م</td>
          </tr>`;
        })
        .join("")
    : `<tr><td colspan="4">مفيش مدفوعات مسجلة لسه.</td></tr>`;

  // Populate sync queue table
  $("syncQueueBody").innerHTML = pending.length
    ? pending
        .map(
          (op) => `<tr>
            <td class="ltr"><code>${op.operation_id.slice(0, 8)}…</code></td>
            <td>${op.entity_type}</td>
            <td>${op.action}</td>
            <td>${op.status} (محاولات: ${op.retry_count || 0})</td>
            <td>${op.last_error || "—"}</td>
          </tr>`
        )
        .join("")
    : `<tr><td colspan="5">كل البيانات متزامنة مع السيرفر بالكامل.</td></tr>`;
}

async function runSync() {
  if (!state.token || !state.apiUrl) {
    showNotice("لازم تسجل دخول الأول عشان تعمل مزامنة", "warn");
    return;
  }
  if (!navigator.onLine) {
    showNotice("أنت حالياً أوفلاين — البيانات محفوظة في SQLite وهتتزامن أول ما النت يرجع", "warn");
    return;
  }

  const syncBtn = $("syncNowBtn");
  syncBtn.disabled = true;
  syncBtn.textContent = "جاري المزامنة...";

  try {
    const pending = await db.getPendingOps();
    const lastSyncedAt = await db.getMeta("last_synced_at", null);

    const res = await fetch(`${state.apiUrl.replace(/\/$/, "")}/api/sync`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${state.token}`,
        "X-Device-Fingerprint": state.deviceFp,
      },
      body: JSON.stringify({
        deviceFingerprint: state.deviceFp,
        deviceName: "RWN Teacher OS Windows",
        lastSyncedAt,
        operations: pending.map((op) => ({
          operationId: op.operation_id,
          entityType: op.entity_type,
          entityId: op.entity_id,
          action: op.action,
          clientTimestamp: op.client_timestamp,
          payload: JSON.parse(op.payload_json),
        })),
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      for (const op of pending) {
        await db.markOpRetry(op.operation_id, data.error || `HTTP ${res.status}`);
      }
      showNotice(data.error || "فشلت المزامنة مع السيرفر", "err");
      await refreshAllViews();
      return;
    }

    let applied = 0;
    for (const r of data.operationResults || []) {
      if (r.status === "APPLIED" || r.status === "DUPLICATE" || r.status === "CONFLICT") {
        await db.markOpSynced(r.operationId);
        applied++;
      } else {
        await db.markOpRetry(r.operationId, r.message || "مرفوض");
      }
    }

    await db.applyRemoteChanges(data.remoteChanges);
    if (data.serverTimestamp) {
      await db.setMeta("last_synced_at", data.serverTimestamp);
    }

    showNotice(
      `تمت المزامنة بنجاح (${applied} عملية اتبعتت للسيرفر وتم تحديث البيانات المحلية).`,
      "ok"
    );
    await refreshAllViews();
  } catch (err) {
    showNotice("تعذر الاتصال بالسيرفر — بياناتك محفوظة بأمان في SQLite", "warn");
  } finally {
    syncBtn.disabled = false;
    syncBtn.textContent = "مزامنة دلوقتي";
  }
}

async function handleLogin(e) {
  e.preventDefault();
  const apiUrl = $("loginApiUrl").value.trim().replace(/\/$/, "");
  const identifier = $("loginIdentifier").value.trim();
  const password = $("loginPassword").value;

  try {
    const res = await fetch(`${apiUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier,
        password,
        deviceFingerprint: state.deviceFp,
        deviceName: "RWN Teacher OS Windows",
        platform: "WINDOWS_DESKTOP",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showNotice(data.error || "بيانات الدخول غلط", "err");
      return;
    }
    if (data.role !== "TEACHER") {
      showNotice("تطبيق سطح المكتب مخصص لحسابات المدرسين بس", "err");
      return;
    }

    state.apiUrl = apiUrl;
    state.token = data.token;
    state.tenantId = data.teacher.tenantId;
    state.teacherName = data.user.fullName;
    state.centerName = data.teacher.centerName || "السنتر التعليمي";

    await db.setMeta("api_url", state.apiUrl);
    await db.setMeta("token", state.token);
    await db.setMeta("tenant_id", state.tenantId);
    await db.setMeta("teacher_name", state.teacherName);
    await db.setMeta("center_name", state.centerName);

    renderAuthState();
    showNotice("تم تسجيل الدخول بنجاح! جاري مزامنة بياناتك...", "ok");
    await runSync();
  } catch {
    showNotice("تعذر الاتصال برابط السيرفر، اتأكد من الرابط والإنترنت", "err");
  }
}

function renderAuthState() {
  if (state.token) {
    $("loginView").classList.add("hidden");
    $("appView").classList.remove("hidden");
    $("centerSubtitle").textContent = `${state.centerName} — ${state.teacherName}`;
    $("syncNowBtn").classList.remove("hidden");
    $("logoutBtn").classList.remove("hidden");
  } else {
    $("loginView").classList.remove("hidden");
    $("appView").classList.add("hidden");
    $("centerSubtitle").textContent = "تطبيق ويندوز (دعم الأوفلاين و SQLite)";
    $("syncNowBtn").classList.add("hidden");
    $("logoutBtn").classList.add("hidden");
  }
}

function switchTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll(".tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tabName);
  });
  ["students", "attendance", "payments", "sync"].forEach((t) => {
    $(`tab-${t}`).classList.toggle("hidden", t !== tabName);
  });
}

async function initApp() {
  updateOnlineBadge();
  window.addEventListener("online", () => {
    updateOnlineBadge();
    if (state.token) runSync();
  });
  window.addEventListener("offline", updateOnlineBadge);

  let fp = await db.getMeta("device_fp", null);
  if (!fp) {
    fp = `win-${uuid()}`;
    await db.setMeta("device_fp", fp);
  }
  state.deviceFp = fp;
  state.apiUrl = await db.getMeta("api_url", "http://localhost:3000");
  state.token = await db.getMeta("token", "");
  state.tenantId = await db.getMeta("tenant_id", "");
  state.teacherName = await db.getMeta("teacher_name", "");
  state.centerName = await db.getMeta("center_name", "");

  $("loginApiUrl").value = state.apiUrl;
  $("payMonth").value = new Date().toISOString().slice(0, 7);

  renderAuthState();
  await refreshAllViews();

  // Wire events
  $("loginForm").addEventListener("submit", handleLogin);
  $("syncNowBtn").addEventListener("click", runSync);
  $("logoutBtn").addEventListener("click", async () => {
    await db.setMeta("token", null);
    state.token = "";
    renderAuthState();
  });

  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  // Add student offline
  $("studentForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = uuid();
    const barcode = genBarcode();
    const student = {
      id,
      tenant_id: state.tenantId,
      group_id: $("stGroup").value || null,
      full_name: $("stName").value.trim(),
      phone: $("stPhone").value.trim(),
      guardian_phone: $("stGuardian").value.trim(),
      grade_level: $("stGrade").value.trim(),
      barcode,
      status: "ACTIVE",
      updated_at: new Date().toISOString(),
    };
    await db.saveLocalStudent(student);
    await db.enqueueOp("student", id, "CREATE", {
      fullName: student.full_name,
      phone: student.phone,
      guardianPhone: student.guardian_phone,
      gradeLevel: student.grade_level,
      groupId: student.group_id,
      barcode: student.barcode,
    });
    e.target.reset();
    showNotice(`تم حفظ الطالب "${student.full_name}" محلياً بالباركود ${barcode}`, "ok");
    await refreshAllViews();
    if (navigator.onLine) runSync();
  });

  // Offline Code 128 barcode attendance
  $("attendanceForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const lessonId = $("attLesson").value;
    const code = $("attBarcode").value.trim().toUpperCase();
    if (!lessonId || !code) return;

    const students = await db.getStudents();
    const student = students.find((s) => s.barcode.toUpperCase() === code);
    if (!student) {
      showNotice(`مفيش طالب مسجل محلياً بالباركود ده (${code})`, "err");
      return;
    }

    const lessons = await db.getLessons();
    const lesson = lessons.find((l) => l.id === lessonId);
    const attId = uuid();
    const nowIso = new Date().toISOString();

    await db.saveLocalAttendance({
      id: attId,
      tenant_id: state.tenantId,
      lesson_id: lessonId,
      student_id: student.id,
      group_id: lesson ? lesson.group_id : student.group_id || "",
      status: "PRESENT",
      method: "OFFLINE_SYNC",
      scanned_at: nowIso,
    });

    await db.enqueueOp("attendance", attId, "CREATE", {
      lessonId,
      studentId: student.id,
      status: "PRESENT",
    });

    $("attBarcode").value = "";
    $("attBarcode").focus();
    showNotice(`تم تسجيل حضور ${student.full_name} بنجاح (محلياً)`, "ok");
    await refreshAllViews();
    if (navigator.onLine) runSync();
  });

  // Offline payment
  $("paymentForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const studentId = $("payStudent").value;
    if (!studentId) return;
    const due = Math.max(1, Number($("payDue").value || 0));
    const paid = Math.max(0, Math.min(due, Number($("payPaid").value || 0)));
    const rem = Math.max(0, due - paid);
    const status = rem === 0 ? "PAID" : paid > 0 ? "PARTIAL" : "UNPAID";
    const id = uuid();
    const receipt = genReceipt();
    const month = $("payMonth").value;
    const method = $("payMethod").value;

    await db.saveLocalPayment({
      id,
      tenant_id: state.tenantId,
      student_id: studentId,
      group_id: null,
      amount_due: due,
      amount_paid: paid,
      remaining_amount: rem,
      status,
      billing_month: month,
      payment_method: method,
      receipt_number: receipt,
      paid_at: new Date().toISOString(),
    });

    await db.enqueueOp("payment", id, "CREATE", {
      studentId,
      amountDue: due,
      amountPaid: paid,
      billingMonth: month,
      paymentMethod: method,
      receiptNumber: receipt,
    });

    showNotice(`تم تسجيل الدفع وإصدار إيصال ${receipt} محلياً`, "ok");
    await refreshAllViews();
    if (navigator.onLine) runSync();
  });
}

document.addEventListener("DOMContentLoaded", initApp);
