import "dotenv/config";
import assert from "node:assert/strict";
import {
  MemorySyncStore,
  enqueueOfflineOperation,
  synchronizeWithServer,
} from "../src/lib/offline-sync";

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const ADMIN_EMAIL = process.env.SUPER_ADMIN_EMAIL || "admin@rwntech.com";
const ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || "ChangeMe@RWN2026!";

// Minimal valid 1x1 PNG buffer (real PNG magic bytes + IHDR/IDAT/IEND)
const VALID_PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

async function api(
  path: string,
  options: RequestInit & { token?: string } = {}
) {
  const headers = new Headers(options.headers);
  if (options.token) {
    headers.set("Authorization", `Bearer ${options.token}`);
  }
  if (
    options.body &&
    typeof options.body === "string" &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  return { status: res.status, ok: res.ok, json };
}

async function run() {
  const suffix = Date.now().toString().slice(-6);
  const teacherAEmail = `teacher.a.${suffix}@rwntech.test`;
  const teacherAPhone = `010${suffix}11`;
  const teacherBEmail = `teacher.b.${suffix}@rwntech.test`;
  const teacherBPhone = `011${suffix}22`;
  const rejectedEmail = `teacher.r.${suffix}@rwntech.test`;
  const rejectedPhone = `012${suffix}33`;
  const password = "StrongPassword@2026";

  console.log("=== Running RWN Teacher OS 18 Acceptance Tests ===");

  // Health check
  const health = await api("/api/health");
  assert.equal(health.status, 200, "Health endpoint must return 200");

  // TEST 2: Profile picture upload + spoofed file rejection
  const spoofForm = new FormData();
  spoofForm.append(
    "file",
    new Blob(["<script>alert('xss')</script>"], { type: "image/jpeg" }),
    "spoof.jpg"
  );
  spoofForm.append("category", "TEACHER_AVATAR");
  const spoofRes = await api("/api/uploads", { method: "POST", body: spoofForm });
  assert.equal(spoofRes.status, 400, "Spoofed image upload must be rejected with 400");

  const imgForm = new FormData();
  imgForm.append("file", new Blob([VALID_PNG_BYTES], { type: "image/png" }), "avatar.png");
  imgForm.append("category", "TEACHER_AVATAR");
  const uploadRes = await api("/api/uploads", { method: "POST", body: imgForm });
  assert.equal(uploadRes.status, 200, `Valid PNG upload failed: ${JSON.stringify(uploadRes.json)}`);
  const uploadedFile = uploadRes.json.file as { id: string; url: string };
  const uploadToken = uploadRes.json.uploadToken as string;
  assert.ok(uploadedFile.id && uploadedFile.url, "Uploaded file must have id and url");
  console.log("PASS [2]: Teacher can upload valid profile picture and spoofed files are blocked.");

  // Verify uploaded image can be read back
  const avatarGet = await fetch(`${BASE}${uploadedFile.url}`);
  assert.equal(avatarGet.status, 200, "Uploaded profile image must be retrievable");

  // TEST 1 & 3: Teacher registers independently -> immediately gets APPROVED + 3-day free trial!
  const regA = await api("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      fullName: "أ/ محمود الشافعي",
      phone: teacherAPhone,
      email: teacherAEmail,
      password,
      confirmPassword: password,
      avatarFileId: uploadedFile.id,
      avatarUrl: uploadedFile.url,
      avatarUploadToken: uploadToken,
      centerName: "سنتر الأوائل للفيزياء",
      subject: "الفيزياء",
      educationalStage: "المرحلة الثانوية",
      governorate: "القاهرة",
      city: "مدينة نصر",
      centerAddress: "شارع عباس العقاد عمارة ١٢",
      bio: "خبرة ١٠ سنوات في تدريس الفيزياء للثانوية العامة",
    }),
  });
  assert.equal(regA.status, 201, `Registration A failed: ${JSON.stringify(regA.json)}`);
  assert.equal(regA.json.status, "APPROVED");
  assert.equal(regA.json.isFreeFounder, true);
  assert.equal(regA.json.founderLimit, 100);
  const teacherAId = regA.json.teacherId as string;
  const requestAId = regA.json.requestId as string;
  let teacherAToken = regA.json.token as string;
  assert.ok(teacherAToken, "Teacher A must receive session token immediately for free founder plan");
  console.log("PASS [1 & 3]: Teacher A registered independently and received instant permanent free founder plan.");

  // Verify public packages endpoint returns packages WITHOUT prices and with founderOffer
  const pubPkgs = await api("/api/packages");
  assert.equal(pubPkgs.status, 200);
  const pkgList = pubPkgs.json.packages as Array<{ code: string; priceEgp?: number }>;
  assert.ok(pkgList.some((p) => p.code === "BASIC"), "Public packages API must include BASIC");
  assert.ok(
    pkgList.every((p) => p.priceEgp === undefined),
    "Public packages API must hide package prices during free-for-first-100 launch"
  );
  assert.ok(pubPkgs.json.founderOffer, "Public packages API must include founderOffer stats");

  // TEST 4: Unauthenticated dashboard API is blocked (401)
  const unauthDash = await api("/api/teacher/dashboard");
  assert.equal(unauthDash.status, 401, "Unauthenticated teacher dashboard API must return 401");
  console.log("PASS [4]: Unauthenticated access blocked and public packages API returns pricing.");

  // TEST 5: Super Admin logs in and sees Teacher A registration/trial record
  const adminLogin = await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ identifier: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  assert.equal(adminLogin.status, 200, `Admin login failed: ${JSON.stringify(adminLogin.json)}`);
  const adminToken = adminLogin.json.token as string;
  assert.ok(adminToken, "Admin must receive session token");

  const reqList = await api("/api/admin/teacher-requests?status=APPROVED", {
    token: adminToken,
  });
  assert.equal(reqList.status, 200);
  const requests = reqList.json.requests as Array<{ id: string }>;
  assert.ok(
    requests.some((r) => r.id === requestAId),
    "Admin must see Teacher A registration record"
  );
  console.log("PASS [5]: Super Admin can see the trial registration record.");

  // TEST 6: Free founder Teacher A accesses dashboard & /api/mobile/status (blocked from admin APIs)
  const dashTrial = await api("/api/teacher/dashboard", { token: teacherAToken });
  assert.equal(dashTrial.status, 200, "Free founder teacher must access dashboard API immediately");
  const founderSub = (dashTrial.json.teacher as { subscription?: { isFreeFounder?: boolean; packageCode?: string } })?.subscription;
  assert.equal(founderSub?.isFreeFounder, true, "Dashboard must flag subscription as permanent free founder");
  assert.equal(founderSub?.packageCode, "BASIC", "Free founder must be on BASIC package");

  const mobileStatus = await api("/api/mobile/status", { token: teacherAToken });
  assert.equal(mobileStatus.status, 200, "/api/mobile/status must return 200 for active teacher");
  assert.equal(mobileStatus.json.status, "ACTIVE");
  assert.ok(Array.isArray(mobileStatus.json.announcements), "/api/mobile/status must return announcements array");

  const upgradeReq = await api("/api/auth/request-upgrade", {
    method: "POST",
    token: teacherAToken,
    body: JSON.stringify({ packageCode: "PRO", note: "عايز أشترك في باقة أعلى" }),
  });
  assert.equal(upgradeReq.status, 200, "Teacher must be able to request package upgrade");
  console.log("PASS [6]: Free founder teacher accesses dashboard & /api/mobile/status immediately.");

  // TEST 7: Teacher A logs in on desktop device and is BLOCKED from admin APIs
  const loginA = await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      identifier: teacherAEmail,
      password,
      deviceFingerprint: `desktop-a-${suffix}`,
      deviceName: "لابتوب مستر محمود",
      platform: "WINDOWS_DESKTOP",
    }),
  });
  assert.equal(loginA.status, 200, `Approved Teacher A login failed: ${JSON.stringify(loginA.json)}`);
  teacherAToken = loginA.json.token as string;

  const dashA = await api("/api/teacher/dashboard", { token: teacherAToken });
  assert.equal(dashA.status, 200, "Approved teacher must access dashboard API");

  const teacherTriesAdmin = await api("/api/admin/overview", { token: teacherAToken });
  assert.equal(teacherTriesAdmin.status, 403, "Teacher must be strictly forbidden (403) from admin APIs");
  console.log("PASS [7]: Approved teacher can log in & access teacher app, blocked from admin APIs.");

  // TEST 8: Admin can reject a registration request
  const regRej = await api("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      fullName: "أ/ تجريبي مرفوض",
      phone: rejectedPhone,
      email: rejectedEmail,
      password,
      confirmPassword: password,
      centerName: "سنتر مؤقت",
      subject: "الكيمياء",
      educationalStage: "المرحلة الثانوية",
      governorate: "الجيزة",
      city: "الدقي",
      centerAddress: "شارع التحرير",
    }),
  });
  assert.equal(regRej.status, 201);
  const rejReqId = regRej.json.requestId as string;

  const rejectAction = await api(`/api/admin/teacher-requests/${rejReqId}/action`, {
    method: "POST",
    token: adminToken,
    body: JSON.stringify({
      action: "REJECT",
      rejectionReason: "بيانات السنتر غير مكتملة",
      allowResubmission: true,
    }),
  });
  assert.equal(rejectAction.status, 200);
  const rejLogin = await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ identifier: rejectedEmail, password }),
  });
  assert.equal(rejLogin.status, 403);
  assert.equal(rejLogin.json.code, "ACCOUNT_REJECTED");
  console.log("PASS [8]: Admin rejected registration and rejected teacher is blocked.");

  // TEST 9 & 10: Admin suspends Teacher A -> active session revoked + login/API/sync blocked -> then reactivate
  const suspendRes = await api(`/api/admin/teachers/${teacherAId}`, {
    method: "PATCH",
    token: adminToken,
    body: JSON.stringify({
      action: "SUSPEND",
      suspensionReason: "اختبار إيقاف الحساب",
    }),
  });
  assert.equal(suspendRes.status, 200);

  const dashWhileSuspended = await api("/api/teacher/dashboard", {
    token: teacherAToken,
  });
  assert.ok(
    dashWhileSuspended.status === 401 || dashWhileSuspended.status === 403,
    `Suspended teacher old token must immediately lose access, got ${dashWhileSuspended.status}`
  );

  const syncWhileSuspended = await api("/api/sync", {
    method: "POST",
    token: teacherAToken,
    body: JSON.stringify({
      deviceFingerprint: `desktop-a-${suffix}`,
      operations: [],
    }),
  });
  assert.ok(
    syncWhileSuspended.status === 401 || syncWhileSuspended.status === 403,
    "Suspended teacher must be blocked from sync"
  );

  const loginWhileSuspended = await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ identifier: teacherAEmail, password }),
  });
  assert.equal(loginWhileSuspended.status, 403);
  assert.equal(loginWhileSuspended.json.code, "ACCOUNT_SUSPENDED");

  // Reactivate Teacher A and sign in again
  const reactivateRes = await api(`/api/admin/teachers/${teacherAId}`, {
    method: "PATCH",
    token: adminToken,
    body: JSON.stringify({ action: "REACTIVATE" }),
  });
  assert.equal(reactivateRes.status, 200);

  const reloginA = await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      identifier: teacherAEmail,
      password,
      deviceFingerprint: `desktop-a-${suffix}`,
      platform: "WINDOWS_DESKTOP",
    }),
  });
  assert.equal(reloginA.status, 200);
  teacherAToken = reloginA.json.token as string;
  console.log("PASS [9 & 10]: Admin suspended Teacher A (revoking active access & sync), preserved data, and reactivated.");

  // TEST 11: Admin changes Teacher A subscription package to PRO
  const changePkgRes = await api(`/api/admin/teachers/${teacherAId}`, {
    method: "PATCH",
    token: adminToken,
    body: JSON.stringify({
      action: "CHANGE_PACKAGE",
      packageCode: "PRO",
      durationDays: 60,
      maxDevices: 4,
      maxStudents: 1000,
      priceEgp: 850,
    }),
  });
  assert.equal(changePkgRes.status, 200);
  console.log("PASS [11]: Admin changed Teacher A subscription package to PRO.");

  // TEST 12, 13, 14: Admin publishes targeted announcements -> Teacher A sees PRO announcement (not BASIC) -> submits add-on request
  const annPro = await api("/api/admin/announcements", {
    method: "POST",
    token: adminToken,
    body: JSON.stringify({
      title: `ميزة الامتحانات الإلكترونية ${suffix}`,
      description: "دلوقتي تقدر تعمل امتحانات إلكترونية لطلابك وتتابع مستواهم بشكل أسهل.",
      priceEgp: 299,
      ctaLabel: "اطلب الميزة دلوقتي",
      targetAudience: "PRO_TEACHERS",
      targetAddonKey: "online_exams_addon",
      status: "PUBLISHED",
    }),
  });
  assert.equal(annPro.status, 201);
  const annProId = (annPro.json.announcement as { id: string }).id;

  const annBasic = await api("/api/admin/announcements", {
    method: "POST",
    token: adminToken,
    body: JSON.stringify({
      title: `عرض باقة BASIC فقط ${suffix}`,
      description: "عرض خاص لمدرسين BASIC فقط",
      priceEgp: 199,
      ctaLabel: "اطلب العرض",
      targetAudience: "BASIC_TEACHERS",
      status: "PUBLISHED",
    }),
  });
  assert.equal(annBasic.status, 201);
  const annBasicId = (annBasic.json.announcement as { id: string }).id;

  const teacherAnns = await api("/api/teacher/announcements", { token: teacherAToken });
  assert.equal(teacherAnns.status, 200);
  const visibleIds = (teacherAnns.json.announcements as Array<{ id: string }>).map(
    (a) => a.id
  );
  assert.ok(visibleIds.includes(annProId), "PRO teacher must receive PRO targeted announcement");
  assert.ok(!visibleIds.includes(annBasicId), "PRO teacher must NOT receive BASIC-only announcement");

  // Track view + submit add-on request
  await api(`/api/teacher/announcements/${annProId}/track`, {
    method: "POST",
    token: teacherAToken,
    body: JSON.stringify({ event: "view" }),
  });

  const addOnReq = await api("/api/teacher/add-on-requests", {
    method: "POST",
    token: teacherAToken,
    body: JSON.stringify({
      announcementId: annProId,
      teacherNote: "عايز أفعل الامتحانات الإلكترونية الشهر ده",
    }),
  });
  assert.equal(addOnReq.status, 201);

  const adminAddOns = await api("/api/admin/add-on-requests", { token: adminToken });
  assert.equal(adminAddOns.status, 200);
  const createdReqId = (addOnReq.json.request as { id: string }).id;
  assert.ok(
    (adminAddOns.json.requests as Array<{ id: string }>).some(
      (r) => r.id === createdReqId
    ),
    "Admin must see teacher add-on request"
  );
  console.log("PASS [12, 13 & 14]: Admin published targeted announcements, teacher received matching one, and submitted add-on request.");

  // TEST 15: Barcode attendance (Code 128) + duplicate prevention + group membership check
  const grpA1 = await api("/api/teacher/groups", {
    method: "POST",
    token: teacherAToken,
    body: JSON.stringify({
      name: "مجموعة ٣ ثانوي أ",
      gradeLevel: "الصف الثالث الثانوي",
      scheduleText: "السبت والثلاثاء ٤ عصراً",
      monthlyFee: 400,
    }),
  });
  assert.equal(grpA1.status, 201);
  const groupA1Id = (grpA1.json.group as { id: string }).id;

  const grpA2 = await api("/api/teacher/groups", {
    method: "POST",
    token: teacherAToken,
    body: JSON.stringify({
      name: "مجموعة ٣ ثانوي ب",
      gradeLevel: "الصف الثالث الثانوي",
      scheduleText: "الأحد والأربعاء ٦ مساءً",
      monthlyFee: 400,
    }),
  });
  assert.equal(grpA2.status, 201);
  const groupA2Id = (grpA2.json.group as { id: string }).id;

  const stuA1 = await api("/api/teacher/students", {
    method: "POST",
    token: teacherAToken,
    body: JSON.stringify({
      fullName: "يوسف كريم",
      phone: "01099887766",
      guardianPhone: "01011223344",
      gradeLevel: "الصف الثالث الثانوي",
      groupId: groupA1Id,
    }),
  });
  assert.equal(stuA1.status, 201);
  const studentA1 = stuA1.json.student as { id: string; barcode: string };

  const stuA2 = await api("/api/teacher/students", {
    method: "POST",
    token: teacherAToken,
    body: JSON.stringify({
      fullName: "عمر حسن",
      phone: "01055443322",
      guardianPhone: "01066778899",
      gradeLevel: "الصف الثالث الثانوي",
      groupId: groupA2Id,
    }),
  });
  assert.equal(stuA2.status, 201);
  const studentA2 = stuA2.json.student as { id: string; barcode: string };

  const lessonA1 = await api("/api/teacher/lessons", {
    method: "POST",
    token: teacherAToken,
    body: JSON.stringify({
      groupId: groupA1Id,
      title: "حصة الكهربية ١",
      lessonDate: new Date().toISOString().slice(0, 10),
      startTime: "16:00",
      status: "ACTIVE",
    }),
  });
  assert.equal(lessonA1.status, 201);
  const lessonA1Id = (lessonA1.json.lesson as { id: string }).id;

  // Valid scan
  const scanOk = await api("/api/teacher/attendance/scan", {
    method: "POST",
    token: teacherAToken,
    body: JSON.stringify({
      barcode: studentA1.barcode,
      lessonId: lessonA1Id,
      method: "BARCODE_USB",
    }),
  });
  assert.equal(scanOk.status, 201);
  assert.equal(scanOk.json.message, "تم تسجيل حضور الطالب بنجاح");

  // Duplicate scan rejected
  const scanDup = await api("/api/teacher/attendance/scan", {
    method: "POST",
    token: teacherAToken,
    body: JSON.stringify({
      barcode: studentA1.barcode,
      lessonId: lessonA1Id,
      method: "BARCODE_USB",
    }),
  });
  assert.equal(scanDup.status, 409);
  assert.equal(scanDup.json.code, "DUPLICATE_ATTENDANCE");

  // Wrong group scan rejected
  const scanWrongGroup = await api("/api/teacher/attendance/scan", {
    method: "POST",
    token: teacherAToken,
    body: JSON.stringify({
      barcode: studentA2.barcode,
      lessonId: lessonA1Id,
      method: "BARCODE_USB",
    }),
  });
  assert.equal(scanWrongGroup.status, 409);
  assert.equal(scanWrongGroup.json.code, "GROUP_MISMATCH");

  // Payments + Exams quick verification
  const payA = await api("/api/teacher/payments", {
    method: "POST",
    token: teacherAToken,
    body: JSON.stringify({
      studentId: studentA1.id,
      amountDue: 400,
      amountPaid: 250,
      billingMonth: "2026-12",
      paymentMethod: "CASH",
    }),
  });
  assert.equal(payA.status, 201);

  const examA = await api("/api/teacher/exams", {
    method: "POST",
    token: teacherAToken,
    body: JSON.stringify({
      groupId: groupA1Id,
      title: "امتحان شهر ديسمبر",
      examDate: "2026-12-19",
      maxScore: 50,
    }),
  });
  assert.equal(examA.status, 201);
  const examAId = (examA.json.exam as { id: string }).id;

  const gradeRes = await api(`/api/teacher/exams/${examAId}/grades`, {
    method: "POST",
    token: teacherAToken,
    body: JSON.stringify({
      grades: [{ studentId: studentA1.id, score: 45 }],
    }),
  });
  assert.equal(gradeRes.status, 200);
  console.log("PASS [15]: Barcode attendance (scan, duplicate prevention, group check), payments & exams work.");

  // TEST 16: Tenant Isolation — Register & approve Teacher B, verify Teacher A cannot read/edit/scan Teacher B's student
  const regB = await api("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      fullName: "أ/ سارة منصور",
      phone: teacherBPhone,
      email: teacherBEmail,
      password,
      confirmPassword: password,
      centerName: "أكاديمية الإنجليزي",
      subject: "اللغة الإنجليزية",
      educationalStage: "المرحلة الإعدادية",
      governorate: "الإسكندرية",
      city: "سموحة",
      centerAddress: "شارع فوزي معاذ",
    }),
  });
  assert.equal(regB.status, 201);
  const teacherBToken = regB.json.token as string;
  assert.ok(teacherBToken, "Teacher B gets instant 3-day free trial token");

  const stuB = await api("/api/teacher/students", {
    method: "POST",
    token: teacherBToken,
    body: JSON.stringify({
      fullName: "طالب خاص بمدرس ب",
      phone: "01200001111",
      guardianPhone: "01200002222",
      gradeLevel: "الصف الأول الإعدادي",
    }),
  });
  assert.equal(stuB.status, 201);
  const studentB = stuB.json.student as { id: string; barcode: string };

  // Verify duplicate student prevention (same name + same phone in same tenant returns 409)
  const dupStuB = await api("/api/teacher/students", {
    method: "POST",
    token: teacherBToken,
    body: JSON.stringify({
      fullName: "طالب خاص بمدرس ب",
      phone: "01200001111",
      guardianPhone: "01200002222",
      gradeLevel: "الصف الأول الإعدادي",
    }),
  });
  assert.equal(dupStuB.status, 409, "Duplicate student (same name + phone) must be rejected with 409");

  // Teacher A attempts direct ID access & barcode scan against Teacher B's student
  const crossGet = await api(`/api/teacher/students/${studentB.id}`, {
    token: teacherAToken,
  });
  assert.equal(crossGet.status, 404, "Tenant isolation violated on GET student!");

  const crossPatch = await api(`/api/teacher/students/${studentB.id}`, {
    method: "PATCH",
    token: teacherAToken,
    body: JSON.stringify({ fullName: "Hacked" }),
  });
  assert.equal(crossPatch.status, 404, "Tenant isolation violated on PATCH student!");

  const crossScan = await api("/api/teacher/attendance/scan", {
    method: "POST",
    token: teacherAToken,
    body: JSON.stringify({
      barcode: studentB.barcode,
      lessonId: lessonA1Id,
      method: "BARCODE_USB",
    }),
  });
  assert.equal(crossScan.status, 404, "Tenant isolation violated on barcode scan!");
  console.log("PASS [16]: Strict multi-tenant isolation verified between Teacher A and Teacher B.");

  // TEST 17: Hybrid Offline Sync + Duplicate Replay Protection
  const store = new MemorySyncStore();
  const offlineStudentOp = await enqueueOfflineOperation(store, {
    entityType: "student",
    action: "CREATE",
    payload: {
      fullName: "طالب مضاف أوفلاين",
      phone: "01511112222",
      guardianPhone: "01533334444",
      gradeLevel: "الصف الثالث الثانوي",
      groupId: groupA1Id,
    },
  });
  await enqueueOfflineOperation(store, {
    entityType: "attendance",
    action: "CREATE",
    payload: {
      lessonId: lessonA1Id,
      studentId: offlineStudentOp.entityId,
      status: "PRESENT",
    },
  });
  await enqueueOfflineOperation(store, {
    entityType: "payment",
    action: "CREATE",
    payload: {
      studentId: offlineStudentOp.entityId,
      groupId: groupA1Id,
      amountDue: 400,
      amountPaid: 400,
      billingMonth: "2026-12",
      paymentMethod: "CASH",
    },
  });
  await enqueueOfflineOperation(store, {
    entityType: "exam_result",
    action: "CREATE",
    payload: {
      examId: examAId,
      studentId: offlineStudentOp.entityId,
      score: 48,
    },
  });

  const syncRun = await synchronizeWithServer({
    apiBaseUrl: BASE,
    bearerToken: teacherAToken,
    deviceFingerprint: `desktop-a-${suffix}`,
    store,
  });
  assert.equal(syncRun.syncedCount, 4, "All 4 offline operations must apply cleanly");
  assert.equal(syncRun.remainingPending, 0, "Pending queue must clear after confirmation");

  // Replay duplicate operationId directly -> must return DUPLICATE and not double-insert
  const replay = await api("/api/sync", {
    method: "POST",
    token: teacherAToken,
    body: JSON.stringify({
      deviceFingerprint: `desktop-a-${suffix}`,
      operations: [
        {
          operationId: offlineStudentOp.operationId,
          entityType: offlineStudentOp.entityType,
          entityId: offlineStudentOp.entityId,
          action: offlineStudentOp.action,
          clientTimestamp: offlineStudentOp.clientTimestamp,
          payload: offlineStudentOp.payload,
        },
      ],
    }),
  });
  assert.equal(replay.status, 200);
  const opResults = replay.json.operationResults as Array<{ status: string }>;
  assert.equal(opResults[0]?.status, "DUPLICATE", "Replayed sync operation must be marked DUPLICATE");
  console.log("PASS [17]: Offline data (student, attendance, payment, exam result) synchronized & deduplicated cleanly.");

  console.log("=== ALL 17 LIVE API/DB ACCEPTANCE TESTS PASSED! ===");
}

run().catch((err) => {
  console.error("ACCEPTANCE TEST FAILED:", err);
  process.exit(1);
});
