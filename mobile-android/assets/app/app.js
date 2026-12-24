/* ============================================================
   RWN Teacher OS — Offline-First Android App (v2.0.0)
   All business data stored 100% locally in Android SQLite.
   ============================================================ */
(function () {
  "use strict";

  // ---------- Constants ----------
  const WHATSAPP_URL = "https://wa.me/201032190560";
  const PHONE_REGEX = /^01[0125]\d{8}$/;

  const SUBJECTS = [
    "اللغة العربية", "اللغة الإنجليزية", "الرياضيات", "العلوم",
    "الفيزياء", "الكيمياء", "الأحياء", "الدراسات الاجتماعية",
    "التاريخ", "الجغرافيا", "الفلسفة وعلم النفس", "اللغة الفرنسية",
    "اللغة الألمانية", "الحاسب الآلي", "التربية الدينية", "أخرى"
  ];

  const STAGES = [
    "المرحلة الابتدائية", "المرحلة الإعدادية", "المرحلة الثانوية",
    "مرحلة رياض الأطفال", "الجامعة", "أخرى"
  ];

  const GOVERNORATES = [
    "القاهرة", "الجيزة", "الإسكندرية", "الدقهلية", "البحر الأحمر",
    "البحيرة", "الفيوم", "الغربية", "الإسماعيلية", "المنوفية",
    "المنيا", "القليوبية", "الوادي الجديد", "السويس", "أسوان",
    "أسيوط", "بني سويف", "بورسعيد", "دمياط", "الشرقية",
    "جنوب سيناء", "كفر الشيخ", "مطروح", "الأقصر", "قنا",
    "شمال سيناء", "سوهاج"
  ];

  const ATT_LABELS = {
    PRESENT: "حاضر",
    ABSENT: "غايب",
    LATE: "متأخر",
    EXCUSED: "بعذر"
  };

  const LESSON_STATUS_LABELS = {
    SCHEDULED: "مجدولة",
    ONGOING: "شغالة",
    COMPLETED: "منتهية",
    CANCELLED: "ملغية"
  };

  const PAY_METHODS = [
    { v: "CASH", l: "كاش" },
    { v: "VODAFONE_CASH", l: "فودافون كاش" },
    { v: "INSTAPAY", l: "إنستاباي" },
    { v: "BANK", l: "تحويل بنكي" }
  ];

  // ---------- Native Bridge Adapter ----------
  const hasNative = typeof window.RWN !== "undefined" && window.RWN !== null;

  const Native = {
    query(sql, params) {
      if (!hasNative) return [];
      try {
        return JSON.parse(window.RWN.query(sql, JSON.stringify(params || []))) || [];
      } catch (e) {
        return [];
      }
    },
    exec(sql, params) {
      if (!hasNative) return { ok: false, error: "NO_NATIVE" };
      try {
        return JSON.parse(window.RWN.exec(sql, JSON.stringify(params || [])));
      } catch (e) {
        return { ok: false, error: String(e) };
      }
    },
    batch(statements) {
      if (!hasNative) return { ok: false, error: "NO_NATIVE" };
      try {
        return JSON.parse(window.RWN.batch(JSON.stringify(statements || [])));
      } catch (e) {
        return { ok: false, error: String(e) };
      }
    },
    setToken(t) { if (hasNative) window.RWN.setToken(t || ""); },
    getToken() { return hasNative ? (window.RWN.getToken() || "") : ""; },
    clearSession() { if (hasNative) window.RWN.clearSession(); },
    getDeviceId() { return hasNative ? window.RWN.getDeviceId() : "dev-preview"; },
    appVersion() { return hasNative ? window.RWN.appVersion() : "2.0.0"; },
    toast(msg) { if (hasNative) window.RWN.toast(String(msg)); },
    vibrate(ms) { if (hasNative) window.RWN.vibrate(ms || 50); },
    openExternal(url) {
      if (hasNative) window.RWN.openExternal(url);
      else window.open(url, "_blank");
    },
    shareText(text) {
      if (hasNative) window.RWN.shareText(text);
    },
    exportBackup() { return hasNative ? (window.RWN.exportBackup() || "") : ""; },
    importBackup() { if (hasNative) window.RWN.importBackup(); },
    requestNotificationPermission() { if (hasNative) window.RWN.requestNotificationPermission(); },
    showNotification(title, body) { if (hasNative) window.RWN.showNotification(title, body); },
    markAnnouncementNotified(id) {
      if (hasNative && typeof window.RWN.markAnnouncementNotified === "function") {
        window.RWN.markAnnouncementNotified(String(id));
      }
    },
    ready() { if (hasNative) window.RWN.ready(); }
  };

  // ---------- Async HTTP Request Bridge ----------
  const pendingHttp = new Map();
  let httpSeq = 0;

  const API = {
    request(method, path, bodyObj) {
      return new Promise((resolve) => {
        if (!hasNative) {
          resolve({ status: -1, data: null, raw: "", offline: true });
          return;
        }
        const cbId = "req_" + (++httpSeq) + "_" + Date.now();
        const timer = setTimeout(() => {
          if (pendingHttp.has(cbId)) {
            pendingHttp.delete(cbId);
            resolve({ status: -1, data: null, raw: "", offline: true });
          }
        }, 25000);
        pendingHttp.set(cbId, { resolve, timer });
        const bodyJson = bodyObj !== undefined && bodyObj !== null ? JSON.stringify(bodyObj) : "";
        window.RWN.request(cbId, method, path, bodyJson);
      });
    }
  };

  // ---------- KV Helper (SQLite kv table) ----------
  const KV = {
    get(key, fallback) {
      const rows = Native.query("SELECT value FROM kv WHERE key = ?", [key]);
      if (!rows.length || rows[0].value === null || rows[0].value === undefined) return fallback;
      return rows[0].value;
    },
    getJson(key, fallback) {
      const raw = KV.get(key, null);
      if (!raw) return fallback;
      try { return JSON.parse(raw); } catch (e) { return fallback; }
    },
    set(key, val) {
      const str = typeof val === "string" ? val : JSON.stringify(val);
      Native.exec("INSERT OR REPLACE INTO kv(key, value) VALUES(?, ?)", [key, str]);
    },
    del(key) {
      Native.exec("DELETE FROM kv WHERE key = ?", [key]);
    }
  };

  // ---------- Utilities ----------
  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function nowIso() { return new Date().toISOString(); }

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function currentMonthStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  function formatMoney(n) {
    const num = Number(n) || 0;
    return num.toLocaleString("ar-EG", { maximumFractionDigits: 2 });
  }

  function formatArabicDate(dateStr) {
    try {
      const d = dateStr ? new Date(dateStr + (dateStr.length === 10 ? "T12:00:00" : "")) : new Date();
      return d.toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    } catch (e) {
      return dateStr || todayStr();
    }
  }

  function formatShortDate(iso) {
    if (!iso) return "";
    try {
      const d = new Date(iso.length === 10 ? iso + "T12:00:00" : iso);
      return d.toLocaleDateString("ar-EG", { day: "numeric", month: "short" });
    } catch (e) {
      return String(iso).slice(0, 10);
    }
  }

  function esc(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function initials(name) {
    const parts = String(name || "؟").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "؟";
    if (parts.length === 1) return parts[0].slice(0, 2);
    return (parts[0][0] || "") + (parts[1][0] || "");
  }

  function nextStudentBarcode() {
    const rows = Native.query("SELECT barcode FROM students", []);
    let maxNum = 200;
    for (const r of rows) {
      const b = String(r.barcode || "").trim();
      if (/^\d+$/.test(b)) {
        const val = parseInt(b, 10);
        if (val > maxNum) maxNum = val;
      }
    }
    return String(maxNum + 1);
  }

  function generateReceiptNumber(billingMonth) {
    const ym = (billingMonth || currentMonthStr()).replace("-", "");
    const rand = String(Math.floor(10000 + Math.random() * 90000));
    return `RCP-${ym}-${rand}`;
  }

  // Pleasant Web Audio beep on barcode scan
  let audioCtx = null;
  function playBeep(ok) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = ok ? "sine" : "triangle";
      osc.frequency.setValueAtTime(ok ? 980 : 340, audioCtx.currentTime);
      if (ok) osc.frequency.exponentialRampToValueAtTime(1320, audioCtx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.16, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.15);
    } catch (e) {}
  }

  function animateCounters(container) {
    const els = container.querySelectorAll("[data-count]");
    els.forEach((el) => {
      const target = Number(el.getAttribute("data-count")) || 0;
      const isMoney = el.getAttribute("data-money") === "1";
      const suffix = el.getAttribute("data-suffix") || "";
      if (target === 0) {
        el.innerHTML = (isMoney ? "0" : "0") + (suffix ? `<small>${esc(suffix)}</small>` : "");
        return;
      }
      const start = performance.now();
      const dur = 420;
      function step(now) {
        const p = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        const cur = isMoney ? Math.round(target * eased) : Math.round(target * eased);
        el.innerHTML = cur.toLocaleString("ar-EG") + (suffix ? `<small>${esc(suffix)}</small>` : "");
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  // ---------- App Global State ----------
  const State = {
    screen: "home",
    offline: false,
    profile: KV.getJson("profile_json", null),
    announcements: KV.getJson("announcements_json", []),
    statusState: "ACTIVE",
    statusMessage: "",
    // Onboarding / Auth
    onbSlide: 0,
    authMode: "login",
    regStep: 1,
    regDraft: {},
    // Filters
    studentSearch: "",
    studentStatus: "ACTIVE",
    studentGroup: "ALL",
    lessonGroup: "ALL",
    lessonDate: "",
    attLessonId: "",
    attMode: "camera", // camera | usb | manual
    attSearch: "",
    attAlert: null,
    payMonth: currentMonthStr(),
    payStatus: "ALL",
    reportMonth: currentMonthStr(),
    // Runtime handles
    sheetOpen: false,
    modalOpen: false,
    scannerActive: false,
    scannerControls: null,
    scannerStream: null,
    lastScannedCode: "",
    lastScannedAt: 0,
    announcementQueue: [],
    statusTimer: null,
    snackbarTimer: null
  };

  // ---------- DOM References ----------
  const $ = (id) => document.getElementById(id);
  const elAppShell = $("appShell");
  const elGateRoot = $("gateRoot");
  const elScreenRoot = $("screenRoot");
  const elAppBarTitle = $("appBarTitle");
  const elAppBarSub = $("appBarSub");
  const elAppBarBackBtn = $("appBarBackBtn");
  const elAppBarLogo = $("appBarLogo");
  const elOfflineChip = $("offlineChip");
  const elNotifBellBtn = $("notifBellBtn");
  const elNotifBadge = $("notifBadge");
  const elFabBtn = $("fabBtn");
  const elBottomNav = $("bottomNav");
  const elSheetBackdrop = $("sheetBackdrop");
  const elSheetTitle = $("sheetTitle");
  const elSheetBody = $("sheetBody");
  const elSheetCloseBtn = $("sheetCloseBtn");
  const elModalBackdrop = $("modalBackdrop");
  const elModalBox = $("modalBox");
  const elSnackbar = $("snackbar");

  // ---------- Snackbar, Bottom Sheet & Modal ----------
  function showSnack(msg, type) {
    if (!msg) return;
    clearTimeout(State.snackbarTimer);
    elSnackbar.className = "snackbar" + (type ? " " + type : "");
    elSnackbar.textContent = msg;
    elSnackbar.classList.remove("hidden");
    State.snackbarTimer = setTimeout(() => {
      elSnackbar.classList.add("hidden");
    }, 3000);
  }

  function openSheet(title, htmlContent, onMount) {
    elSheetTitle.textContent = title || "";
    elSheetBody.innerHTML = htmlContent || "";
    elSheetBackdrop.classList.remove("hidden");
    State.sheetOpen = true;
    if (typeof onMount === "function") onMount(elSheetBody);
  }

  function closeSheet() {
    elSheetBackdrop.classList.add("hidden");
    elSheetBody.innerHTML = "";
    State.sheetOpen = false;
  }

  function openModal(htmlContent, onMount) {
    elModalBox.innerHTML = htmlContent || "";
    elModalBackdrop.classList.remove("hidden");
    State.modalOpen = true;
    if (typeof onMount === "function") onMount(elModalBox);
  }

  function closeModal() {
    elModalBackdrop.classList.add("hidden");
    elModalBox.innerHTML = "";
    State.modalOpen = false;
  }

  elSheetCloseBtn.addEventListener("click", closeSheet);
  elSheetBackdrop.addEventListener("click", (e) => {
    if (e.target === elSheetBackdrop) closeSheet();
  });
  elModalBackdrop.addEventListener("click", (e) => {
    if (e.target === elModalBackdrop) closeModal();
  });

  // ---------- Status Polling & Announcements ----------
  function getSeenIds() {
    const arr = KV.getJson("seen_announcements", []);
    return new Set(Array.isArray(arr) ? arr : []);
  }

  function markSeenId(id) {
    const set = getSeenIds();
    set.add(String(id));
    KV.set("seen_announcements", Array.from(set));
    Native.markAnnouncementNotified(String(id));
    updateNotifBadge();
  }

  function updateNotifBadge() {
    const seen = getSeenIds();
    const unread = (State.announcements || []).filter((a) => a && a.id && !seen.has(String(a.id))).length;
    if (unread > 0) {
      elNotifBadge.textContent = unread > 9 ? "9+" : String(unread);
      elNotifBadge.classList.remove("hidden");
    } else {
      elNotifBadge.classList.add("hidden");
    }
  }

  function setOfflineUi(isOffline) {
    State.offline = isOffline;
    elOfflineChip.classList.toggle("hidden", !isOffline);
  }

  async function refreshMobileStatus(silent) {
    const token = Native.getToken();
    if (!token) return;

    const res = await API.request("GET", "/api/mobile/status");
    if (res.status === -1) {
      setOfflineUi(true);
      if (!silent) showSnack("شغال أوفلاين — بياناتك المحلية متاحة بالكامل", "warn");
      return;
    }

    setOfflineUi(false);

    if (res.status === 401) {
      Native.clearSession();
      stopCameraScanner();
      showSnack("انتهت الجلسة، سجل دخول مرة تانية", "warn");
      showAuthGate("login");
      return;
    }

    if (res.status >= 200 && res.status < 300 && res.data) {
      const d = res.data;
      State.statusState = d.status || "ACTIVE";
      State.statusMessage = d.message || "";

      if (d.profile) {
        State.profile = d.profile;
        KV.set("profile_json", d.profile);
      }

      if (Array.isArray(d.announcements)) {
        State.announcements = d.announcements;
        KV.set("announcements_json", d.announcements);
        updateNotifBadge();
      }

      if (["SUSPENDED", "REJECTED", "DEVICE_BLOCKED", "EXPIRED"].includes(State.statusState)) {
        stopCameraScanner();
        closeSheet();
        closeModal();
        showBlockedGate(State.statusState, State.statusMessage);
        return;
      }

      if (State.statusState === "PENDING_APPROVAL") {
        stopCameraScanner();
        showPendingGate(State.statusMessage);
        return;
      }

      // Active! Ensure main shell is visible
      if (elAppShell.classList.contains("hidden")) {
        enterAppShell();
      } else if (State.screen === "home" || State.screen === "announcements") {
        renderCurrentScreen();
      }

      // Queue unseen announcements for automatic popup
      const seen = getSeenIds();
      const unseen = (State.announcements || []).filter((a) => a && a.id && !seen.has(String(a.id)));
      if (unseen.length > 0 && !State.modalOpen) {
        State.announcementQueue = unseen;
        showNextAnnouncementPopup();
      }
    }
  }

  function showNextAnnouncementPopup() {
    if (!State.announcementQueue.length) return;
    if (elAppShell.classList.contains("hidden")) return;
    const ann = State.announcementQueue.shift();
    if (!ann || !ann.id) return;

    markSeenId(ann.id);
    API.request("POST", `/api/teacher/announcements/${encodeURIComponent(ann.id)}/track`, { event: "view" });

    const ctaText = ann.ctaLabel || "مهتم / اطلب الإضافة";
    const imgHtml = ann.imageUrl
      ? `<img src="${esc(ann.imageUrl)}" alt="" class="ann-img" onerror="this.style.display='none'" />`
      : "";

    openModal(`
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
        <span class="badge badge-sky">إعلان جديد من RWN Tech</span>
        <button id="annCloseX" class="icon-btn sm" type="button" aria-label="إغلاق">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
      </div>
      ${imgHtml}
      <h2 style="margin:0 0 6px;font-size:17px;font-weight:800">${esc(ann.title)}</h2>
      <p style="margin:0 0 12px;font-size:13px;color:var(--text-2);line-height:1.7;white-space:pre-line">${esc(ann.description || "")}</p>
      ${ann.requested ? `<div class="callout callout-emerald">تم إرسال طلبك للإعلان ده بالفعل</div>` : `
        <div class="field">
          <label>ملاحظة اختيارية للإدارة</label>
          <textarea id="annNoteInput" class="textarea" rows="2" placeholder="اكتب أي استفسار أو ملاحظة (اختياري)..."></textarea>
        </div>
      `}
      <div class="btn-row mt-8">
        ${ann.requested ? "" : `<button id="annCtaBtn" class="btn btn-primary" type="button">${esc(ctaText)}</button>`}
        <button id="annOkBtn" class="btn btn-secondary" type="button">تمام</button>
      </div>
    `, (box) => {
      const finish = () => {
        closeModal();
        if (State.announcementQueue.length) {
          setTimeout(showNextAnnouncementPopup, 260);
        }
      };
      box.querySelector("#annCloseX").addEventListener("click", finish);
      box.querySelector("#annOkBtn").addEventListener("click", finish);
      const ctaBtn = box.querySelector("#annCtaBtn");
      if (ctaBtn) {
        ctaBtn.addEventListener("click", async () => {
          ctaBtn.disabled = true;
          ctaBtn.textContent = "جاري الإرسال...";
          const note = (box.querySelector("#annNoteInput")?.value || "").trim();
          API.request("POST", `/api/teacher/announcements/${encodeURIComponent(ann.id)}/track`, { event: "click" });
          const r = await API.request("POST", "/api/teacher/add-on-requests", {
            announcementId: ann.id,
            title: ann.title,
            teacherNote: note
          });
          if (r.status >= 200 && r.status < 300) {
            ann.requested = true;
            KV.set("announcements_json", State.announcements);
            showSnack((r.data && r.data.message) || "تم إرسال طلبك بنجاح!", "ok");
            finish();
          } else {
            ctaBtn.disabled = false;
            ctaBtn.textContent = ctaText;
            showSnack((r.data && r.data.error) || "تأكد من الاتصال بالإنترنت وحاول تاني", "err");
          }
        });
      }
    });
  }

  // ---------- Onboarding, Auth, Pending & Blocked Gates ----------
  function showGate(html, onMount) {
    elAppShell.classList.add("hidden");
    elGateRoot.classList.remove("hidden");
    elGateRoot.innerHTML = html;
    elGateRoot.scrollTop = 0;
    if (typeof onMount === "function") onMount(elGateRoot);
  }

  function enterAppShell() {
    elGateRoot.classList.add("hidden");
    elGateRoot.innerHTML = "";
    elAppShell.classList.remove("hidden");
    updateNotifBadge();
    renderCurrentScreen();
    if (!State.statusTimer) {
      State.statusTimer = setInterval(() => refreshMobileStatus(true), 5 * 60 * 1000);
    }
  }

  function robotMascotSvg() {
    return `
      <div class="robot-scene">
        <svg class="robot-svg" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="rbBody" x1="40" y1="30" x2="160" y2="170" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#3b82f6"/>
              <stop offset="100%" stop-color="#1d4ed8"/>
            </linearGradient>
            <linearGradient id="rbScreen" x1="60" y1="55" x2="140" y2="105" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#0b1326"/>
              <stop offset="100%" stop-color="#111f3f"/>
            </linearGradient>
          </defs>
          <!-- Antenna -->
          <line x1="100" y1="22" x2="100" y2="44" stroke="#38bdf8" stroke-width="5" stroke-linecap="round"/>
          <circle class="robot-antenna-tip" cx="100" cy="18" r="8" fill="#38bdf8"/>
          <circle cx="100" cy="18" r="14" fill="#38bdf8" fill-opacity="0.22"/>
          <!-- Ears -->
          <rect x="34" y="66" width="14" height="30" rx="7" fill="#2563eb"/>
          <rect x="152" y="66" width="14" height="30" rx="7" fill="#2563eb"/>
          <!-- Head -->
          <rect x="46" y="42" width="108" height="76" rx="26" fill="url(#rbBody)" stroke="#60a5fa" stroke-width="2.5"/>
          <!-- Face Visor -->
          <rect x="58" y="54" width="84" height="50" rx="16" fill="url(#rbScreen)" stroke="#1e3a8a" stroke-width="2"/>
          <!-- Eyes -->
          <g class="robot-eye">
            <circle cx="82" cy="76" r="8" fill="#38bdf8"/>
            <circle cx="85" cy="73" r="2.5" fill="#ffffff"/>
          </g>
          <g class="robot-eye">
            <circle cx="118" cy="76" r="8" fill="#38bdf8"/>
            <circle cx="121" cy="73" r="2.5" fill="#ffffff"/>
          </g>
          <!-- Cute Smile -->
          <path d="M88 92 Q100 101 112 92" stroke="#10b981" stroke-width="4" stroke-linecap="round" fill="none"/>
          <!-- Body -->
          <rect x="58" y="124" width="84" height="54" rx="20" fill="#0e1629" stroke="#3b82f6" stroke-width="2.5"/>
          <rect x="78" y="138" width="44" height="22" rx="8" fill="#132347" stroke="#38bdf8" stroke-width="1.5"/>
          <circle cx="90" cy="149" r="4" fill="#10b981"/>
          <circle cx="100" cy="149" r="4" fill="#38bdf8"/>
          <circle cx="110" cy="149" r="4" fill="#f59e0b"/>
          <!-- Left Arm -->
          <rect x="36" y="130" width="16" height="36" rx="8" fill="#2563eb"/>
          <!-- Waving Right Arm -->
          <g class="robot-arm-wave">
            <rect x="148" y="102" width="16" height="38" rx="8" fill="#38bdf8" transform="rotate(24 156 121)"/>
            <circle cx="164" cy="100" r="8" fill="#6ee7b7"/>
          </g>
        </svg>
      </div>
    `;
  }

  function showOnboardingGate() {
    const slides = [
      {
        art: robotMascotSvg(),
        badge: "مجاني بالكامل لأول ١٠٠ مدرس",
        title: "أهلاً بيك في RWN Teacher OS",
        desc: "نظام ذكي وسريع لإدارة طلابك، مجموعاتك، حضورك، ومصاريفك من موبايلك — شغال أوفلاين ١٠٠٪ بدون ما تحتاج نت في السنتر!"
      },
      {
        art: `
          <div class="robot-scene">
            <svg width="150" height="150" viewBox="0 0 160 160" fill="none">
              <rect x="18" y="28" width="124" height="104" rx="22" fill="#0e1629" stroke="#3b82f6" stroke-width="2.5"/>
              <path d="M36 52V42H48M112 42H124V52M124 108V118H112M48 118H36V108" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/>
              <rect x="46" y="56" width="6" height="48" rx="2" fill="#e2e8f0"/>
              <rect x="57" y="56" width="3" height="48" rx="1.5" fill="#e2e8f0"/>
              <rect x="65" y="56" width="8" height="48" rx="2" fill="#e2e8f0"/>
              <rect x="78" y="56" width="4" height="48" rx="1.5" fill="#e2e8f0"/>
              <rect x="87" y="56" width="9" height="48" rx="2" fill="#e2e8f0"/>
              <rect x="101" y="56" width="4" height="48" rx="1.5" fill="#e2e8f0"/>
              <rect x="110" y="56" width="5" height="48" rx="2" fill="#e2e8f0"/>
              <line x1="30" y1="80" x2="130" y2="80" stroke="#10b981" stroke-width="4" stroke-linecap="round"/>
            </svg>
          </div>
        `,
        badge: "باركود Code 128 مدمج",
        title: "تسجيل حضور في أقل من ثانية",
        desc: "كل طالب بياخد رقم باركود تلقائي، تقدر تمسحه بكاميرا الموبايل أو سكانر USB وتاخد تنبيه فوري لو عليه مصاريف أو في مجموعة تانية."
      },
      {
        art: `
          <div class="robot-scene">
            <svg width="150" height="150" viewBox="0 0 160 160" fill="none">
              <path d="M80 18L130 38V78C130 110 108 134 80 144C52 134 30 110 30 78V38L80 18Z" fill="#0e1629" stroke="#10b981" stroke-width="3"/>
              <path d="M60 82L74 96L104 64" stroke="#10b981" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>
        `,
        badge: "خصوصية كاملة ١٠٠٪",
        title: "بياناتك محفوظة على موبايلك بس",
        desc: "كل الطلاب والحضور والمدفوعات والامتحانات بتتخزن محلياً على تليفونك — مفيش أي حد يقدر يشوفها، ومعاك نسخ احتياطي واستعادة بضغطة واحدة."
      }
    ];

    const s = slides[State.onbSlide] || slides[0];
    const isLast = State.onbSlide === slides.length - 1;

    showGate(`
      <div class="onb-wrap">
        <div class="onb-top">
          <div class="onb-brand">
            <img src="rwn_logo.png" alt="RWN" />
            <span>RWN Teacher OS</span>
          </div>
          <button id="onbSkipBtn" class="btn btn-xs btn-ghost" type="button">تخطي</button>
        </div>

        <div class="onb-stage">
          ${s.art}
          <span class="free-pill">${esc(s.badge)}</span>
          <h1 class="onb-title">${esc(s.title)}</h1>
          <p class="onb-desc">${esc(s.desc)}</p>
        </div>

        <div>
          <div class="onb-dots">
            ${slides.map((_, idx) => `<span class="onb-dot ${idx === State.onbSlide ? "active" : ""}"></span>`).join("")}
          </div>
          <div class="btn-row">
            ${State.onbSlide > 0 ? `<button id="onbPrevBtn" class="btn btn-secondary" style="flex:0.45" type="button">السابق</button>` : ""}
            <button id="onbNextBtn" class="btn btn-primary" type="button">${isLast ? "ابدأ دلوقتي" : "التالي"}</button>
          </div>
        </div>
      </div>
    `, (root) => {
      root.querySelector("#onbSkipBtn").addEventListener("click", () => {
        KV.set("onboarding_done", "1");
        showAuthGate("login");
      });
      const prevBtn = root.querySelector("#onbPrevBtn");
      if (prevBtn) {
        prevBtn.addEventListener("click", () => {
          State.onbSlide = Math.max(0, State.onbSlide - 1);
          showOnboardingGate();
        });
      }
      root.querySelector("#onbNextBtn").addEventListener("click", () => {
        if (isLast) {
          KV.set("onboarding_done", "1");
          showAuthGate("register");
        } else {
          State.onbSlide++;
          showOnboardingGate();
        }
      });
    });
  }

  function showAuthGate(mode) {
    if (mode) State.authMode = mode;
    const isLogin = State.authMode === "login";
    const d = State.regDraft;

    showGate(`
      <div class="auth-wrap">
        <div class="auth-header">
          <img src="rwn_logo.png" alt="RWN" />
          <h1>RWN Teacher OS</h1>
          <p>مجاني بالكامل لأول ١٠٠ مدرس • بياناتك محلية على موبايلك</p>
        </div>

        <div class="segmented">
          <button id="tabLogin" class="seg-btn ${isLogin ? "active" : ""}" type="button">تسجيل الدخول</button>
          <button id="tabRegister" class="seg-btn ${!isLogin ? "active" : ""}" type="button">حساب جديد</button>
        </div>

        <div class="card">
          ${isLogin ? `
            <form id="loginForm" novalidate>
              <div class="field">
                <label>رقم الموبايل أو البريد الإلكتروني</label>
                <input id="loginId" class="input" type="text" autocomplete="username" placeholder="010xxxxxxxx أو email@example.com" required />
              </div>
              <div class="field">
                <label>كلمة المرور</label>
                <div class="pass-wrap">
                  <input id="loginPass" class="input" type="password" autocomplete="current-password" placeholder="••••••••" required />
                  <button class="pass-toggle" type="button" data-toggle-pass="loginPass">👁</button>
                </div>
              </div>
              <div id="authError" class="field-err mb-8 hidden"></div>
              <button id="loginSubmitBtn" class="btn btn-primary" type="submit">دخول</button>
            </form>
          ` : `
            <div class="step-indicator">
              <div class="step-pill ${State.regStep === 1 ? "active" : "done"}">١. بياناتك الشخصية</div>
              <div class="step-pill ${State.regStep === 2 ? "active" : ""}">٢. بيانات السنتر</div>
            </div>
            <form id="registerForm" novalidate>
              ${State.regStep === 1 ? `
                <div class="field">
                  <label>الاسم بالكامل *</label>
                  <input id="regName" class="input" type="text" value="${esc(d.fullName || "")}" placeholder="مثال: أ. أحمد محمد علي" required />
                </div>
                <div class="field">
                  <label>رقم الموبايل المصري *</label>
                  <input id="regPhone" class="input" type="tel" inputmode="numeric" maxlength="11" value="${esc(d.phone || "")}" placeholder="01012345678" required />
                </div>
                <div class="field">
                  <label>البريد الإلكتروني *</label>
                  <input id="regEmail" class="input" type="email" value="${esc(d.email || "")}" placeholder="teacher@example.com" required />
                </div>
                <div class="field">
                  <label>كلمة المرور (8 حروف على الأقل) *</label>
                  <div class="pass-wrap">
                    <input id="regPass" class="input" type="password" value="${esc(d.password || "")}" placeholder="••••••••" required />
                    <button class="pass-toggle" type="button" data-toggle-pass="regPass">👁</button>
                  </div>
                </div>
                <div class="field">
                  <label>تأكيد كلمة المرور *</label>
                  <div class="pass-wrap">
                    <input id="regPass2" class="input" type="password" value="${esc(d.confirmPassword || "")}" placeholder="••••••••" required />
                    <button class="pass-toggle" type="button" data-toggle-pass="regPass2">👁</button>
                  </div>
                </div>
                <div id="authError" class="field-err mb-8 hidden"></div>
                <button id="regNextBtn" class="btn btn-primary" type="submit">التالي: بيانات السنتر</button>
              ` : `
                <div class="field">
                  <label>اسم السنتر أو الأكاديمية *</label>
                  <input id="regCenter" class="input" type="text" value="${esc(d.centerName || "")}" placeholder="مثال: سنتر التفوق" required />
                </div>
                <div class="input-row">
                  <div class="field">
                    <label>المادة الدراسية *</label>
                    <select id="regSubject" class="select">
                      <option value="">اختار المادة</option>
                      ${SUBJECTS.map((s) => `<option value="${esc(s)}" ${d.subject === s ? "selected" : ""}>${esc(s)}</option>`).join("")}
                    </select>
                  </div>
                  <div class="field">
                    <label>المرحلة التعليمية *</label>
                    <select id="regStage" class="select">
                      <option value="">اختار المرحلة</option>
                      ${STAGES.map((s) => `<option value="${esc(s)}" ${d.educationalStage === s ? "selected" : ""}>${esc(s)}</option>`).join("")}
                    </select>
                  </div>
                </div>
                <div class="input-row">
                  <div class="field">
                    <label>المحافظة *</label>
                    <select id="regGov" class="select">
                      <option value="">اختار المحافظة</option>
                      ${GOVERNORATES.map((g) => `<option value="${esc(g)}" ${d.governorate === g ? "selected" : ""}>${esc(g)}</option>`).join("")}
                    </select>
                  </div>
                  <div class="field">
                    <label>المدينة / المنطقة *</label>
                    <input id="regCity" class="input" type="text" value="${esc(d.city || "")}" placeholder="مثال: مدينة نصر" required />
                  </div>
                </div>
                <div class="field">
                  <label>عنوان السنتر التفصيلي (4 حروف على الأقل) *</label>
                  <input id="regAddr" class="input" type="text" value="${esc(d.centerAddress || "")}" placeholder="الشارع / الدور / علامة مميزة" required />
                </div>
                <div class="field">
                  <label>نبذة قصيرة (اختياري)</label>
                  <textarea id="regBio" class="textarea" rows="2" placeholder="خبرتك أو ملاحظات عن السنتر...">${esc(d.bio || "")}</textarea>
                </div>
                <div id="authError" class="field-err mb-8 hidden"></div>
                <div class="btn-row">
                  <button id="regBackBtn" class="btn btn-secondary" style="flex:0.42" type="button">رجوع</button>
                  <button id="regSubmitBtn" class="btn btn-primary" type="submit">إنشاء الحساب</button>
                </div>
              `}
            </form>
          `}
        </div>

        <div style="text-align:center;margin-top:12px">
          <button id="authSupportBtn" class="btn btn-sm btn-ghost" type="button">محتاج مساعدة؟ تواصل معنا على واتساب</button>
        </div>
      </div>
    `, (root) => {
      root.querySelector("#tabLogin").addEventListener("click", () => { State.authMode = "login"; showAuthGate("login"); });
      root.querySelector("#tabRegister").addEventListener("click", () => { State.authMode = "register"; State.regStep = 1; showAuthGate("register"); });
      root.querySelector("#authSupportBtn").addEventListener("click", () => Native.openExternal(WHATSAPP_URL));

      root.querySelectorAll("[data-toggle-pass]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const inp = root.querySelector("#" + btn.getAttribute("data-toggle-pass"));
          if (inp) inp.type = inp.type === "password" ? "text" : "password";
        });
      });

      const showErr = (msg) => {
        const box = root.querySelector("#authError");
        if (!box) return;
        box.textContent = msg;
        box.classList.remove("hidden");
      };

      const loginForm = root.querySelector("#loginForm");
      if (loginForm) {
        loginForm.addEventListener("submit", async (e) => {
          e.preventDefault();
          const identifier = root.querySelector("#loginId").value.trim();
          const password = root.querySelector("#loginPass").value;
          if (!identifier || !password) {
            showErr("اكتب رقم الموبايل أو الإيميل وكلمة المرور");
            return;
          }
          const btn = root.querySelector("#loginSubmitBtn");
          btn.disabled = true;
          btn.textContent = "جاري تسجيل الدخول...";

          const res = await API.request("POST", "/api/auth/login", {
            identifier,
            password,
            deviceFingerprint: Native.getDeviceId(),
            deviceName: "تطبيق أندرويد",
            platform: "WEB",
            appVersion: Native.appVersion()
          });

          if (res.status === -1) {
            btn.disabled = false;
            btn.textContent = "دخول";
            showErr("مفيش اتصال بالإنترنت — لازم نت لأول تسجيل دخول بس");
            return;
          }

          if (res.status >= 200 && res.status < 300 && res.data && res.data.token) {
            Native.setToken(res.data.token);
            const prof = {
              fullName: (res.data.user && res.data.user.fullName) || "",
              email: (res.data.user && res.data.user.email) || "",
              centerName: (res.data.teacher && res.data.teacher.centerName) || ""
            };
            State.profile = Object.assign({}, State.profile || {}, prof);
            KV.set("profile_json", State.profile);
            Native.requestNotificationPermission();
            enterAppShell();
            refreshMobileStatus(true);
            return;
          }

          btn.disabled = false;
          btn.textContent = "دخول";
          const code = res.data && res.data.code;
          const errMsg = (res.data && res.data.error) || "بيانات الدخول غير صحيحة";
          if (code === "PENDING_APPROVAL") {
            showPendingGate(errMsg);
          } else {
            showErr(errMsg);
          }
        });
      }

      const regForm = root.querySelector("#registerForm");
      if (regForm) {
        const backBtn = root.querySelector("#regBackBtn");
        if (backBtn) {
          backBtn.addEventListener("click", () => {
            saveRegStep2(root);
            State.regStep = 1;
            showAuthGate("register");
          });
        }
        regForm.addEventListener("submit", async (e) => {
          e.preventDefault();
          if (State.regStep === 1) {
            const fullName = root.querySelector("#regName").value.trim();
            const phone = root.querySelector("#regPhone").value.trim();
            const email = root.querySelector("#regEmail").value.trim();
            const password = root.querySelector("#regPass").value;
            const confirmPassword = root.querySelector("#regPass2").value;

            if (fullName.length < 3) return showErr("اكتب اسمك بالكامل (3 حروف على الأقل)");
            if (!PHONE_REGEX.test(phone)) return showErr("رقم الموبايل لازم يكون مصري صحيح (010 / 011 / 012 / 015)");
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showErr("اكتب بريد إلكتروني صحيح");
            if (password.length < 8) return showErr("كلمة المرور لازم تكون 8 حروف على الأقل");
            if (password !== confirmPassword) return showErr("كلمة المرور وتأكيدها مش متطابقين");

            Object.assign(State.regDraft, { fullName, phone, email, password, confirmPassword });
            State.regStep = 2;
            showAuthGate("register");
            return;
          }

          saveRegStep2(root);
          const payload = Object.assign({}, State.regDraft, {
            deviceFingerprint: Native.getDeviceId()
          });

          if (!payload.centerName || payload.centerName.length < 2) return showErr("اكتب اسم السنتر أو الأكاديمية");
          if (!payload.subject) return showErr("اختار المادة الدراسية");
          if (!payload.educationalStage) return showErr("اختار المرحلة التعليمية");
          if (!payload.governorate) return showErr("اختار المحافظة");
          if (!payload.city || payload.city.length < 2) return showErr("اكتب المدينة أو المنطقة");
          if (!payload.centerAddress || payload.centerAddress.length < 4) return showErr("اكتب عنوان السنتر (4 حروف على الأقل)");

          const btn = root.querySelector("#regSubmitBtn");
          btn.disabled = true;
          btn.textContent = "جاري إنشاء الحساب...";

          const res = await API.request("POST", "/api/auth/register", payload);
          if (res.status === -1) {
            btn.disabled = false;
            btn.textContent = "إنشاء الحساب";
            showErr("مفيش اتصال بالإنترنت — اتأكد من الشبكة وحاول تاني");
            return;
          }

          if (res.status >= 200 && res.status < 300 && res.data) {
            State.regDraft = {};
            State.regStep = 1;
            if (res.data.status === "APPROVED" && res.data.token) {
              Native.setToken(res.data.token);
              State.profile = {
                fullName: payload.fullName,
                phone: payload.phone,
                email: payload.email,
                centerName: payload.centerName,
                subject: payload.subject,
                educationalStage: payload.educationalStage,
                governorate: payload.governorate,
                city: payload.city,
                centerAddress: payload.centerAddress,
                bio: payload.bio || ""
              };
              KV.set("profile_json", State.profile);
              Native.requestNotificationPermission();
              showSnack("أهلاً بيك! تم تفعيل حسابك المجاني بنجاح", "ok");
              enterAppShell();
              refreshMobileStatus(true);
              return;
            }
            if (res.data.status === "PENDING_APPROVAL") {
              if (res.data.token) Native.setToken(res.data.token);
              showPendingGate(res.data.message || "تم تسجيل حسابك بنجاح وفي انتظار موافقة إدارة RWN Tech.");
              return;
            }
          }

          btn.disabled = false;
          btn.textContent = "إنشاء الحساب";
          showErr((res.data && res.data.error) || "حصل خطأ أثناء التسجيل، راجع البيانات وحاول تاني");
        });
      }
    });
  }

  function saveRegStep2(root) {
    State.regDraft.centerName = (root.querySelector("#regCenter")?.value || "").trim();
    State.regDraft.subject = root.querySelector("#regSubject")?.value || "";
    State.regDraft.educationalStage = root.querySelector("#regStage")?.value || "";
    State.regDraft.governorate = root.querySelector("#regGov")?.value || "";
    State.regDraft.city = (root.querySelector("#regCity")?.value || "").trim();
    State.regDraft.centerAddress = (root.querySelector("#regAddr")?.value || "").trim();
    State.regDraft.bio = (root.querySelector("#regBio")?.value || "").trim();
  }

  function showPendingGate(message) {
    showGate(`
      <div class="onb-wrap" style="justify-content:center;gap:16px">
        <div class="card" style="text-align:center;padding:24px 18px">
          ${robotMascotSvg()}
          <span class="badge badge-amber" style="margin:8px 0">في انتظار المراجعة</span>
          <h2 style="margin:6px 0 8px;font-size:19px;font-weight:800">حسابك قيد المراجعة</h2>
          <p style="margin:0 0 18px;font-size:13.5px;color:var(--text-2);line-height:1.7">
            ${esc(message || "تم استلام طلب تسجيلك بنجاح، وهنراجع حسابك ونفعّله في أقرب وقت.")}
          </p>
          <div class="btn-row mb-8">
            <button id="pendingRefreshBtn" class="btn btn-primary" type="button">تحديث الحالة</button>
          </div>
          <div class="btn-row">
            <button id="pendingWaBtn" class="btn btn-secondary btn-sm" type="button">تواصل واتساب</button>
            <button id="pendingBackBtn" class="btn btn-ghost btn-sm" type="button">تسجيل الدخول</button>
          </div>
        </div>
      </div>
    `, (root) => {
      root.querySelector("#pendingRefreshBtn").addEventListener("click", async () => {
        if (!Native.getToken()) {
          showAuthGate("login");
          return;
        }
        showSnack("جاري التحقق من حالة الحساب...", "");
        await refreshMobileStatus(false);
      });
      root.querySelector("#pendingWaBtn").addEventListener("click", () => Native.openExternal(WHATSAPP_URL));
      root.querySelector("#pendingBackBtn").addEventListener("click", () => {
        Native.clearSession();
        showAuthGate("login");
      });
    });
  }

  function showBlockedGate(status, message) {
    const titles = {
      SUSPENDED: "تم إيقاف حسابك مؤقتاً",
      REJECTED: "لم يتم قبول الطلب",
      DEVICE_BLOCKED: "الجهاز غير مصرح له",
      EXPIRED: "انتهت صلاحية الحساب"
    };
    showGate(`
      <div class="onb-wrap" style="justify-content:center;gap:16px">
        <div class="card" style="text-align:center;padding:24px 18px;border-color:rgba(239,68,68,0.45)">
          <div class="empty-ico" style="background:rgba(239,68,68,0.16);color:#fca5a5">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>
          </div>
          <h2 style="margin:6px 0 8px;font-size:19px;font-weight:800">${esc(titles[status] || "تعذر الدخول")}</h2>
          <p style="margin:0 0 14px;font-size:13.5px;color:var(--text-2);line-height:1.7">
            ${esc(message || "برجاء التواصل مع الدعم الفني لـ RWN Tech للمساعدة.")}
          </p>
          <div class="callout callout-emerald" style="text-align:right">
            اطمئن: كل بيانات طلابك ومجموعاتك محفوظة بأمان محلياً على موبايلك ومحدش مسحها.
          </div>
          <button id="blkRefreshBtn" class="btn btn-primary mb-8" type="button">تحديث الحالة</button>
          <button id="blkWaBtn" class="btn btn-emerald mb-8" type="button">تواصل مع الدعم واتساب</button>
          <div class="btn-row">
            <button id="blkBackupBtn" class="btn btn-secondary btn-sm" type="button">تصدير نسخة احتياطية</button>
            <button id="blkLogoutBtn" class="btn btn-danger btn-sm" type="button">تسجيل الخروج</button>
          </div>
        </div>
      </div>
    `, (root) => {
      root.querySelector("#blkRefreshBtn").addEventListener("click", () => refreshMobileStatus(false));
      root.querySelector("#blkWaBtn").addEventListener("click", () => Native.openExternal(WHATSAPP_URL));
      root.querySelector("#blkBackupBtn").addEventListener("click", () => {
        const fn = Native.exportBackup();
        showSnack(fn ? `تم حفظ النسخة في التنزيلات: ${fn}` : "تعذر تصدير النسخة الاحتياطية", fn ? "ok" : "err");
      });
      root.querySelector("#blkLogoutBtn").addEventListener("click", () => {
        Native.clearSession();
        showAuthGate("login");
      });
    });
  }

  // ---------- Screen Router & Chrome ----------
  const SCREEN_META = {
    home: { title: "الرئيسية", sub: "RWN Teacher OS", tab: "home", fab: null, secondary: false },
    students: { title: "الطلاب", sub: "إدارة الطلاب والباركود", tab: "students", fab: "student", secondary: false },
    attendance: { title: "الحضور", sub: "باركود وكاميرا وكشف يدوي", tab: "attendance", fab: null, secondary: false },
    payments: { title: "المدفوعات", sub: "المصاريف والإيصالات", tab: "payments", fab: "payment", secondary: false },
    groups: { title: "المجموعات", sub: "إدارة المجموعات والمواعيد", tab: "more", fab: "group", secondary: true },
    lessons: { title: "الحصص", sub: "جدول الحصص اليومية", tab: "more", fab: "lesson", secondary: true },
    exams: { title: "الامتحانات", sub: "الدرجات والترتيب التلقائي", tab: "more", fab: "exam", secondary: true },
    reports: { title: "التقارير", sub: "ملخص محلي وتصدير CSV", tab: "more", fab: null, secondary: true },
    announcements: { title: "الإعلانات", sub: "أخبار وتحديثات RWN Tech", tab: "more", fab: null, secondary: true },
    settings: { title: "الإعدادات", sub: "الحساب والنسخ الاحتياطي", tab: "more", fab: null, secondary: true }
  };

  function navigateTo(screen) {
    if (State.screen === "attendance" && screen !== "attendance") {
      stopCameraScanner();
    }
    State.screen = SCREEN_META[screen] ? screen : "home";
    renderCurrentScreen();
  }

  function renderCurrentScreen() {
    const meta = SCREEN_META[State.screen] || SCREEN_META.home;
    elAppBarTitle.textContent = meta.title;
    elAppBarSub.textContent = (State.screen === "home" && State.profile && State.profile.centerName)
      ? State.profile.centerName
      : meta.sub;

    elAppBarBackBtn.classList.toggle("hidden", !meta.secondary);
    elAppBarLogo.classList.toggle("hidden", meta.secondary);
    elFabBtn.classList.toggle("hidden", !meta.fab);

    elBottomNav.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === meta.tab);
    });

    elScreenRoot.scrollTop = 0;

    switch (State.screen) {
      case "home": renderHomeScreen(); break;
      case "students": renderStudentsScreen(); break;
      case "attendance": renderAttendanceScreen(); break;
      case "payments": renderPaymentsScreen(); break;
      case "groups": renderGroupsScreen(); break;
      case "lessons": renderLessonsScreen(); break;
      case "exams": renderExamsScreen(); break;
      case "reports": renderReportsScreen(); break;
      case "announcements": renderAnnouncementsScreen(); break;
      case "settings": renderSettingsScreen(); break;
      default: renderHomeScreen();
    }
  }

  // Bottom Nav & AppBar Events
  elBottomNav.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.getAttribute("data-tab");
      if (tab === "more") {
        openMoreSheet();
      } else {
        navigateTo(tab);
      }
    });
  });

  elAppBarBackBtn.addEventListener("click", () => navigateTo("home"));
  elNotifBellBtn.addEventListener("click", () => navigateTo("announcements"));

  elFabBtn.addEventListener("click", () => {
    const meta = SCREEN_META[State.screen];
    if (!meta || !meta.fab) return;
    if (meta.fab === "student") openStudentFormSheet(null);
    else if (meta.fab === "group") openGroupFormSheet(null);
    else if (meta.fab === "lesson") openLessonFormSheet(null);
    else if (meta.fab === "payment") openPaymentFormSheet(null);
    else if (meta.fab === "exam") openExamFormSheet(null);
  });

  function openMoreSheet() {
    const seen = getSeenIds();
    const unread = (State.announcements || []).filter((a) => a && a.id && !seen.has(String(a.id))).length;

    openSheet("المزيد", `
      <div class="more-grid">
        <button class="more-tile" data-go="groups" type="button">
          <span class="more-tile-ico" style="background:rgba(37,99,235,0.18);color:var(--primary-light)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </span>
          <strong>المجموعات</strong>
          <small>المواعيد والمصاريف</small>
        </button>

        <button class="more-tile" data-go="lessons" type="button">
          <span class="more-tile-ico" style="background:rgba(56,189,248,0.16);color:var(--sky)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
          </span>
          <strong>الحصص</strong>
          <small>إنشاء وإدارة الحصص</small>
        </button>

        <button class="more-tile" data-go="exams" type="button">
          <span class="more-tile-ico" style="background:rgba(245,158,11,0.16);color:var(--amber)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
          </span>
          <strong>الامتحانات</strong>
          <small>رصد الدرجات والترتيب</small>
        </button>

        <button class="more-tile" data-go="reports" type="button">
          <span class="more-tile-ico" style="background:rgba(16,185,129,0.16);color:var(--emerald)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>
          </span>
          <strong>التقارير</strong>
          <small>ملخصات وتصدير CSV</small>
        </button>

        <button class="more-tile" data-go="announcements" type="button">
          <span class="more-tile-ico" style="background:rgba(59,130,246,0.18);color:var(--sky)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
          </span>
          <strong>الإعلانات ${unread > 0 ? `<span class="badge badge-rose">${unread}</span>` : ""}</strong>
          <small>إشعارات RWN Tech</small>
        </button>

        <button class="more-tile" data-go="settings" type="button">
          <span class="more-tile-ico" style="background:rgba(148,163,184,0.16);color:var(--text-2)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09c-.66 0-1.25.4-1.51 1z"/></svg>
          </span>
          <strong>الإعدادات</strong>
          <small>البروفايل والنسخ الاحتياطي</small>
        </button>
      </div>

      <div class="mt-12" style="display:flex;flex-direction:column;gap:8px">
        <button id="moreWaBtn" class="btn btn-emerald" type="button">تواصل مع الدعم واتساب</button>
        <button id="moreLogoutBtn" class="btn btn-danger" type="button">تسجيل الخروج</button>
      </div>
    `, (body) => {
      body.querySelectorAll("[data-go]").forEach((btn) => {
        btn.addEventListener("click", () => {
          closeSheet();
          navigateTo(btn.getAttribute("data-go"));
        });
      });
      body.querySelector("#moreWaBtn").addEventListener("click", () => {
        closeSheet();
        Native.openExternal(WHATSAPP_URL);
      });
      body.querySelector("#moreLogoutBtn").addEventListener("click", () => {
        closeSheet();
        confirmLogout();
      });
    });
  }

  function confirmLogout() {
    openModal(`
      <h3 style="margin:0 0 8px;font-size:17px;font-weight:800">تسجيل الخروج؟</h3>
      <p style="margin:0 0 14px;font-size:13px;color:var(--text-2);line-height:1.6">
        بيانات الطلاب والحضور والمدفوعات المحفوظة على موبايلك هتفضل موجودة بأمان ومش هتتمسح.
      </p>
      <div class="btn-row">
        <button id="lgYes" class="btn btn-danger" type="button">خروج</button>
        <button id="lgNo" class="btn btn-secondary" type="button">إلغاء</button>
      </div>
    `, (box) => {
      box.querySelector("#lgNo").addEventListener("click", closeModal);
      box.querySelector("#lgYes").addEventListener("click", async () => {
        closeModal();
        API.request("POST", "/api/auth/logout", {});
        Native.clearSession();
        stopCameraScanner();
        if (State.statusTimer) {
          clearInterval(State.statusTimer);
          State.statusTimer = null;
        }
        showAuthGate("login");
      });
    });
  }

  // ============================================================
  // 1. HOME SCREEN
  // ============================================================
  function renderHomeScreen() {
    const today = todayStr();
    const month = currentMonthStr();
    const firstName = (State.profile && State.profile.fullName)
      ? State.profile.fullName.trim().split(/\s+/)[0]
      : "مستر";
    const centerName = (State.profile && State.profile.centerName) || "السنتر بتاعك";

    const studentsCount = (Native.query("SELECT COUNT(*) AS c FROM students WHERE status = 'ACTIVE'", [])[0] || {}).c || 0;
    const groupsCount = (Native.query("SELECT COUNT(*) AS c FROM groups WHERE is_active = 1", [])[0] || {}).c || 0;
    const todayLessons = Native.query(
      "SELECT l.*, g.name AS group_name, (SELECT COUNT(*) FROM attendance a WHERE a.lesson_id = l.id AND a.status IN ('PRESENT','LATE')) AS present_count " +
      "FROM lessons l LEFT JOIN groups g ON g.id = l.group_id WHERE l.lesson_date = ? ORDER BY l.start_time ASC, l.created_at DESC",
      [today]
    );
    const todayAttRow = Native.query(
      "SELECT SUM(CASE WHEN a.status IN ('PRESENT','LATE') THEN 1 ELSE 0 END) AS p, " +
      "SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END) AS ab " +
      "FROM attendance a JOIN lessons l ON l.id = a.lesson_id WHERE l.lesson_date = ?",
      [today]
    )[0] || {};
    const todayPresent = Number(todayAttRow.p) || 0;
    const todayAbsent = Number(todayAttRow.ab) || 0;

    const payRow = Native.query(
      "SELECT COALESCE(SUM(amount_paid),0) AS paid, COALESCE(SUM(remaining),0) AS rem FROM payments WHERE billing_month = ?",
      [month]
    )[0] || {};
    const collected = Number(payRow.paid) || 0;
    const remaining = Number(payRow.rem) || 0;

    const recent = Native.query(
      "SELECT 'ATT' AS kind, s.full_name AS title, ('حضور: ' || COALESCE(l.title,'')) AS subtitle, a.status AS meta, a.updated_at AS ts " +
      "FROM attendance a JOIN students s ON s.id = a.student_id LEFT JOIN lessons l ON l.id = a.lesson_id " +
      "UNION ALL " +
      "SELECT 'PAY' AS kind, s.full_name AS title, ('دفعة ' || CAST(p.amount_paid AS TEXT) || ' ج.م — ' || p.billing_month) AS subtitle, p.status AS meta, p.created_at AS ts " +
      "FROM payments p JOIN students s ON s.id = p.student_id " +
      "UNION ALL " +
      "SELECT 'STU' AS kind, full_name AS title, ('طالب جديد — باركود #' || barcode) AS subtitle, status AS meta, created_at AS ts " +
      "FROM students " +
      "ORDER BY ts DESC LIMIT 8",
      []
    );

    elScreenRoot.innerHTML = `
      <div class="screen-anim">
        <div class="hero-card">
          <p class="hero-greeting">أهلاً يا ${esc(firstName)} 👋</p>
          <p class="hero-sub">${esc(centerName)} • كل بياناتك محفوظة محلياً وأوفلاين</p>
          <span class="hero-date-pill">📅 ${esc(formatArabicDate(today))}</span>
        </div>

        <div class="quick-pills">
          <button class="quick-pill primary" id="qaScan" type="button">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M8 8v8M12 8v8M16 8v8"/></svg>
            تسجيل حضور
          </button>
          <button class="quick-pill" id="qaAddStudent" type="button">➕ إضافة طالب</button>
          <button class="quick-pill" id="qaAddPayment" type="button">💳 تسجيل دفعة</button>
          <button class="quick-pill" id="qaAddLesson" type="button">🗓 حصة جديدة</button>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card" data-jump="students">
            <div class="kpi-top">
              <span class="kpi-label">إجمالي الطلاب</span>
              <span class="kpi-ico blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></span>
            </div>
            <div class="kpi-val" data-count="${studentsCount}">0</div>
            <span class="kpi-sub">طالب نشط</span>
          </div>

          <div class="kpi-card" data-jump="groups">
            <div class="kpi-top">
              <span class="kpi-label">المجموعات</span>
              <span class="kpi-ico sky"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg></span>
            </div>
            <div class="kpi-val" data-count="${groupsCount}">0</div>
            <span class="kpi-sub">مجموعة شغالة</span>
          </div>

          <div class="kpi-card" data-jump="lessons">
            <div class="kpi-top">
              <span class="kpi-label">حصص النهاردة</span>
              <span class="kpi-ico sky"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg></span>
            </div>
            <div class="kpi-val" data-count="${todayLessons.length}">0</div>
            <span class="kpi-sub">حصة بتاريخ اليوم</span>
          </div>

          <div class="kpi-card" data-jump="attendance">
            <div class="kpi-top">
              <span class="kpi-label">حضور / غياب اليوم</span>
              <span class="kpi-ico emerald"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg></span>
            </div>
            <div class="kpi-val"><span class="text-emerald">${todayPresent}</span> <small>/</small> <span class="text-rose">${todayAbsent}</span></div>
            <span class="kpi-sub">حاضر مقابل غايب</span>
          </div>

          <div class="kpi-card" data-jump="payments">
            <div class="kpi-top">
              <span class="kpi-label">المحصل الشهر ده</span>
              <span class="kpi-ico emerald"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg></span>
            </div>
            <div class="kpi-val text-emerald" data-count="${Math.round(collected)}" data-money="1" data-suffix="ج.م">0</div>
            <span class="kpi-sub">شهر ${esc(month)}</span>
          </div>

          <div class="kpi-card" data-jump="payments">
            <div class="kpi-top">
              <span class="kpi-label">المتبقي الشهر ده</span>
              <span class="kpi-ico amber"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg></span>
            </div>
            <div class="kpi-val text-amber" data-count="${Math.round(remaining)}" data-money="1" data-suffix="ج.م">0</div>
            <span class="kpi-sub">مبالغ لم تُسدّد</span>
          </div>
        </div>

        <div class="section-head">
          <h2 class="section-title">حصص النهاردة</h2>
          <button class="section-link" id="homeAllLessons" type="button">كل الحصص</button>
        </div>
        ${todayLessons.length ? todayLessons.map((l) => `
          <div class="list-card" data-open-att="${esc(l.id)}">
            <div class="avatar" style="background:linear-gradient(135deg,#0284c7,#2563eb)">🗓</div>
            <div class="list-body">
              <p class="list-title">${esc(l.title)}</p>
              <div class="list-meta">
                <span class="badge badge-sky">${esc(l.group_name || "بدون مجموعة")}</span>
                ${l.start_time ? `<span>⏰ ${esc(l.start_time)}</span>` : ""}
                <span class="badge badge-emerald">حاضر: ${l.present_count || 0}</span>
              </div>
            </div>
            <span class="badge badge-blue">حضور</span>
          </div>
        `).join("") : `
          <div class="card" style="text-align:center;padding:18px">
            <p class="text-muted fs-12" style="margin:0 0 10px">مفيش حصص متسجلة النهاردة لسه</p>
            <button id="homeNewLessonBtn" class="btn btn-sm btn-secondary" type="button">+ إضافة حصة للنهاردة</button>
          </div>
        `}

        <div class="section-head">
          <h2 class="section-title">آخر النشاطات</h2>
        </div>
        ${recent.length ? recent.map((item) => {
          const ico = item.kind === "PAY" ? "💳" : (item.kind === "ATT" ? "✅" : "👤");
          return `
            <div class="list-card">
              <div class="avatar" style="width:38px;height:38px;font-size:15px;background:var(--surface-2);border:1px solid var(--border)">${ico}</div>
              <div class="list-body">
                <p class="list-title">${esc(item.title)}</p>
                <div class="list-meta"><span>${esc(item.subtitle)}</span><span>•</span><span>${esc(formatShortDate(item.ts))}</span></div>
              </div>
            </div>
          `;
        }).join("") : `
          <div class="empty-state">
            <div class="empty-ico">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
            </div>
            <h3>ابدأ بتجهيز سنترك في دقيقة!</h3>
            <p>أضف أول مجموعة وأول طالب، وهتظهرلك كل الإحصائيات والنشاطات هنا فوراً.</p>
            <div class="btn-row">
              <button id="emptyAddGroup" class="btn btn-primary btn-sm" type="button">+ مجموعة جديدة</button>
              <button id="emptyAddStudent" class="btn btn-secondary btn-sm" type="button">+ طالب جديد</button>
            </div>
          </div>
        `}
      </div>
    `;

    animateCounters(elScreenRoot);

    elScreenRoot.querySelector("#qaScan").addEventListener("click", () => navigateTo("attendance"));
    elScreenRoot.querySelector("#qaAddStudent").addEventListener("click", () => openStudentFormSheet(null));
    elScreenRoot.querySelector("#qaAddPayment").addEventListener("click", () => openPaymentFormSheet(null));
    elScreenRoot.querySelector("#qaAddLesson").addEventListener("click", () => openLessonFormSheet(null));
    elScreenRoot.querySelector("#homeAllLessons").addEventListener("click", () => navigateTo("lessons"));

    elScreenRoot.querySelectorAll("[data-jump]").forEach((c) => {
      c.addEventListener("click", () => navigateTo(c.getAttribute("data-jump")));
    });
    elScreenRoot.querySelectorAll("[data-open-att]").forEach((c) => {
      c.addEventListener("click", () => {
        State.attLessonId = c.getAttribute("data-open-att");
        navigateTo("attendance");
      });
    });

    const newL = elScreenRoot.querySelector("#homeNewLessonBtn");
    if (newL) newL.addEventListener("click", () => openLessonFormSheet(null));
    const eg = elScreenRoot.querySelector("#emptyAddGroup");
    if (eg) eg.addEventListener("click", () => openGroupFormSheet(null));
    const es = elScreenRoot.querySelector("#emptyAddStudent");
    if (es) es.addEventListener("click", () => openStudentFormSheet(null));
  }

  // ============================================================
  // 2. STUDENTS SCREEN
  // ============================================================
  function renderStudentsScreen() {
    const groups = Native.query("SELECT id, name FROM groups ORDER BY name ASC", []);
    let sql = "SELECT s.*, g.name AS group_name FROM students s LEFT JOIN groups g ON g.id = s.group_id WHERE 1=1";
    const params = [];

    if (State.studentStatus !== "ALL") {
      sql += " AND s.status = ?";
      params.push(State.studentStatus);
    }
    if (State.studentGroup !== "ALL") {
      sql += " AND s.group_id = ?";
      params.push(State.studentGroup);
    }
    if (State.studentSearch.trim()) {
      const q = "%" + State.studentSearch.trim() + "%";
      sql += " AND (s.full_name LIKE ? OR s.phone LIKE ? OR s.guardian_phone LIKE ? OR s.barcode LIKE ?)";
      params.push(q, q, q, q);
    }
    sql += " ORDER BY s.created_at DESC";
    const students = Native.query(sql, params);

    elScreenRoot.innerHTML = `
      <div class="screen-anim">
        <div class="search-bar">
          <svg class="search-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
          <input id="stuSearchInp" class="input" type="search" value="${esc(State.studentSearch)}" placeholder="ابحث بالاسم أو الموبايل أو الباركود..." />
        </div>

        <div class="filter-row">
          <button class="chip ${State.studentStatus === "ACTIVE" ? "active" : ""}" data-st="ACTIVE" type="button">النشطين</button>
          <button class="chip ${State.studentStatus === "ARCHIVED" ? "active" : ""}" data-st="ARCHIVED" type="button">المؤرشفين</button>
          <button class="chip ${State.studentStatus === "ALL" ? "active" : ""}" data-st="ALL" type="button">الكل</button>
        </div>

        ${groups.length ? `
          <div class="field mb-12">
            <select id="stuGroupFilter" class="select">
              <option value="ALL" ${State.studentGroup === "ALL" ? "selected" : ""}>كل المجموعات</option>
              ${groups.map((g) => `<option value="${esc(g.id)}" ${State.studentGroup === g.id ? "selected" : ""}>${esc(g.name)}</option>`).join("")}
            </select>
          </div>
        ` : ""}

        <div class="fs-12 text-muted mb-8">النتائج: ${students.length} طالب</div>

        ${students.length ? students.map((s) => `
          <div class="list-card" data-open-stu="${esc(s.id)}">
            <div class="avatar">${esc(initials(s.full_name))}</div>
            <div class="list-body">
              <p class="list-title">${esc(s.full_name)}</p>
              <div class="list-meta">
                <span class="badge badge-sky mono">#${esc(s.barcode)}</span>
                ${s.group_name ? `<span class="badge badge-blue">${esc(s.group_name)}</span>` : ""}
                ${s.status === "ARCHIVED" ? `<span class="badge badge-amber">مؤرشف</span>` : ""}
                ${s.phone ? `<span class="mono">${esc(s.phone)}</span>` : ""}
              </div>
            </div>
          </div>
        `).join("") : `
          <div class="empty-state">
            <div class="empty-ico">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg>
            </div>
            <h3>مفيش طلاب هنا لسه</h3>
            <p>اضغط على زر الإضافة عشان تسجل أول طالب وياخد رقم باركود تلقائي يبدأ من 201.</p>
            <button id="emptyStuAdd" class="btn btn-primary btn-sm" type="button">+ إضافة طالب</button>
          </div>
        `}
      </div>
    `;

    const searchInp = elScreenRoot.querySelector("#stuSearchInp");
    searchInp.addEventListener("input", (e) => {
      State.studentSearch = e.target.value;
      const pos = searchInp.selectionStart;
      renderStudentsScreen();
      const again = elScreenRoot.querySelector("#stuSearchInp");
      if (again) { again.focus(); again.setSelectionRange(pos, pos); }
    });

    elScreenRoot.querySelectorAll("[data-st]").forEach((btn) => {
      btn.addEventListener("click", () => {
        State.studentStatus = btn.getAttribute("data-st");
        renderStudentsScreen();
      });
    });

    const gf = elScreenRoot.querySelector("#stuGroupFilter");
    if (gf) {
      gf.addEventListener("change", () => {
        State.studentGroup = gf.value;
        renderStudentsScreen();
      });
    }

    elScreenRoot.querySelectorAll("[data-open-stu]").forEach((card) => {
      card.addEventListener("click", () => openStudentProfileSheet(card.getAttribute("data-open-stu")));
    });

    const emptyAdd = elScreenRoot.querySelector("#emptyStuAdd");
    if (emptyAdd) emptyAdd.addEventListener("click", () => openStudentFormSheet(null));
  }

  function openStudentFormSheet(student) {
    const isEdit = Boolean(student);
    const groups = Native.query("SELECT id, name FROM groups WHERE is_active = 1 ORDER BY name ASC", []);
    const defaultBarcode = isEdit ? student.barcode : nextStudentBarcode();

    openSheet(isEdit ? "تعديل بيانات الطالب" : "إضافة طالب جديد", `
      <form id="stuForm" novalidate>
        <div class="field">
          <label>اسم الطالب بالكامل *</label>
          <input id="fStuName" class="input" type="text" value="${esc(isEdit ? student.full_name : "")}" placeholder="مثال: يوسف خالد محمود" required />
        </div>
        <div class="input-row">
          <div class="field">
            <label>موبايل الطالب</label>
            <input id="fStuPhone" class="input" type="tel" inputmode="numeric" value="${esc(isEdit ? student.phone : "")}" placeholder="01xxxxxxxxx" />
          </div>
          <div class="field">
            <label>موبايل ولي الأمر</label>
            <input id="fStuGuard" class="input" type="tel" inputmode="numeric" value="${esc(isEdit ? (student.guardian_phone || "") : "")}" placeholder="01xxxxxxxxx" />
          </div>
        </div>
        <div class="input-row">
          <div class="field">
            <label>المجموعة</label>
            <select id="fStuGroup" class="select">
              <option value="">بدون مجموعة</option>
              ${groups.map((g) => `<option value="${esc(g.id)}" ${isEdit && student.group_id === g.id ? "selected" : ""}>${esc(g.name)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>الصف الدراسي</label>
            <input id="fStuGrade" class="input" type="text" value="${esc(isEdit ? (student.grade_level || "") : "")}" placeholder="مثال: تالتة ثانوي" />
          </div>
        </div>
        <div class="field">
          <label>كود الباركود (Code 128) *</label>
          <input id="fStuBarcode" class="input mono" type="text" value="${esc(defaultBarcode)}" required />
        </div>
        <div class="field">
          <label>ملاحظات</label>
          <textarea id="fStuNotes" class="textarea" rows="2" placeholder="أي ملاحظات عن الطالب...">${esc(isEdit ? (student.notes || "") : "")}</textarea>
        </div>
        <div id="stuFormErr" class="field-err mb-8 hidden"></div>
        <button id="stuSaveBtn" class="btn btn-primary" type="submit">${isEdit ? "حفظ التعديلات" : "إضافة الطالب"}</button>
      </form>
    `, (body) => {
      let isSaving = false;
      const form = body.querySelector("#stuForm");
      const saveBtn = body.querySelector("#stuSaveBtn");
      const errEl = body.querySelector("#stuFormErr");

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (isSaving) return;

        const fullName = body.querySelector("#fStuName").value.trim();
        const phone = body.querySelector("#fStuPhone").value.trim();
        const guardianPhone = body.querySelector("#fStuGuard").value.trim();
        const groupId = body.querySelector("#fStuGroup").value || null;
        const gradeLevel = body.querySelector("#fStuGrade").value.trim();
        const barcode = body.querySelector("#fStuBarcode").value.trim();
        const notes = body.querySelector("#fStuNotes").value.trim();

        if (!fullName) {
          errEl.textContent = "اكتب اسم الطالب";
          errEl.classList.remove("hidden");
          return;
        }
        if (!barcode) {
          errEl.textContent = "كود الباركود مطلوب";
          errEl.classList.remove("hidden");
          return;
        }

        isSaving = true;
        saveBtn.disabled = true;
        saveBtn.textContent = "جاري الحفظ...";

        const ts = nowIso();
        let res;
        if (isEdit) {
          res = Native.exec(
            "UPDATE students SET full_name=?, phone=?, guardian_phone=?, grade_level=?, group_id=?, barcode=?, notes=?, updated_at=? WHERE id=?",
            [fullName, phone, guardianPhone, gradeLevel, groupId, barcode, notes, ts, student.id]
          );
        } else {
          res = Native.exec(
            "INSERT INTO students(id, full_name, phone, guardian_phone, grade_level, group_id, barcode, status, notes, enrolled_at, created_at, updated_at) VALUES(?,?,?,?,?,?,?,'ACTIVE',?,?,?,?)",
            [uuid(), fullName, phone, guardianPhone, gradeLevel, groupId, barcode, notes, todayStr(), ts, ts]
          );
        }

        if (!res.ok) {
          isSaving = false;
          saveBtn.disabled = false;
          saveBtn.textContent = isEdit ? "حفظ التعديلات" : "إضافة الطالب";
          if (res.code === "UNIQUE") {
            const msg = String(res.error || "").toLowerCase().includes("barcode")
              ? "رقم الباركود ده مستخدم لطالب تاني"
              : "الطالب ده متسجل قبل كده";
            errEl.textContent = msg;
          } else {
            errEl.textContent = "حصل خطأ أثناء الحفظ، حاول تاني";
          }
          errEl.classList.remove("hidden");
          return;
        }

        closeSheet();
        showSnack(isEdit ? "تم تحديث بيانات الطالب" : `تم تسجيل الطالب بنجاح (باركود #${barcode})`, "ok");
        renderCurrentScreen();
      });
    });
  }

  function openStudentProfileSheet(studentId) {
    const stu = Native.query(
      "SELECT s.*, g.name AS group_name FROM students s LEFT JOIN groups g ON g.id = s.group_id WHERE s.id = ?",
      [studentId]
    )[0];
    if (!stu) return;

    const attList = Native.query(
      "SELECT a.*, l.title AS lesson_title, l.lesson_date FROM attendance a LEFT JOIN lessons l ON l.id = a.lesson_id WHERE a.student_id = ? ORDER BY a.created_at DESC LIMIT 20",
      [studentId]
    );
    const payList = Native.query(
      "SELECT * FROM payments WHERE student_id = ? ORDER BY billing_month DESC, created_at DESC LIMIT 20",
      [studentId]
    );
    const examList = Native.query(
      "SELECT r.*, e.title AS exam_title, e.max_score, e.exam_date FROM exam_results r JOIN exams e ON e.id = r.exam_id WHERE r.student_id = ? ORDER BY e.exam_date DESC LIMIT 20",
      [studentId]
    );

    openSheet("ملف الطالب", `
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">
        <div class="avatar" style="width:52px;height:52px;font-size:18px">${esc(initials(stu.full_name))}</div>
        <div style="flex:1;min-width:0">
          <h3 style="margin:0 0 3px;font-size:16px;font-weight:800">${esc(stu.full_name)}</h3>
          <div class="list-meta">
            <span class="badge badge-sky mono">#${esc(stu.barcode)}</span>
            ${stu.group_name ? `<span class="badge badge-blue">${esc(stu.group_name)}</span>` : ""}
            <span class="badge ${stu.status === "ACTIVE" ? "badge-emerald" : "badge-amber"}">${stu.status === "ACTIVE" ? "نشط" : "مؤرشف"}</span>
          </div>
        </div>
      </div>

      <div class="barcode-wrap">
        <svg id="stuBarcodeSvg"></svg>
      </div>

      <div class="btn-row mb-12">
        <button id="stuShareCode" class="btn btn-primary btn-sm" type="button">مشاركة الباركود</button>
        <button id="stuEditBtn" class="btn btn-secondary btn-sm" type="button">تعديل</button>
        <button id="stuArchBtn" class="btn btn-amber btn-sm" type="button">${stu.status === "ACTIVE" ? "أرشفة" : "استعادة"}</button>
      </div>

      ${(stu.phone || stu.guardian_phone) ? `
        <div class="card" style="padding:10px 12px">
          ${stu.phone ? `<div class="receipt-row"><span>موبايل الطالب</span><a href="tel:${esc(stu.phone)}" class="text-sky mono fw-800">${esc(stu.phone)}</a></div>` : ""}
          ${stu.guardian_phone ? `<div class="receipt-row"><span>موبايل ولي الأمر</span><a href="tel:${esc(stu.guardian_phone)}" class="text-emerald mono fw-800">${esc(stu.guardian_phone)}</a></div>` : ""}
          ${stu.grade_level ? `<div class="receipt-row"><span>الصف الدراسي</span><strong>${esc(stu.grade_level)}</strong></div>` : ""}
        </div>
      ` : ""}

      <div class="segmented" id="stuProfTabs">
        <button class="seg-btn active" data-ptab="att" type="button">الحضور (${attList.length})</button>
        <button class="seg-btn" data-ptab="pay" type="button">المدفوعات (${payList.length})</button>
        <button class="seg-btn" data-ptab="exm" type="button">الامتحانات (${examList.length})</button>
      </div>

      <div id="stuProfTabContent"></div>

      <div class="mt-12">
        <button id="stuDeleteBtn" class="btn btn-danger btn-sm" style="width:100%" type="button">حذف الطالب نهائياً</button>
      </div>
    `, (body) => {
      try {
        if (typeof window.JsBarcode === "function") {
          window.JsBarcode(body.querySelector("#stuBarcodeSvg"), String(stu.barcode), {
            format: "CODE128",
            lineColor: "#080c16",
            width: 2.2,
            height: 62,
            displayValue: true,
            fontSize: 15,
            margin: 6
          });
        }
      } catch (e) {}

      const renderTab = (tab) => {
        const box = body.querySelector("#stuProfTabContent");
        if (tab === "att") {
          box.innerHTML = attList.length ? attList.map((a) => `
            <div class="receipt-row">
              <span>${esc(a.lesson_title || "حصة")} • ${esc(a.lesson_date || "")}</span>
              <span class="badge ${a.status === "PRESENT" ? "badge-emerald" : (a.status === "ABSENT" ? "badge-rose" : "badge-amber")}">${esc(ATT_LABELS[a.status] || a.status)}</span>
            </div>
          `).join("") : `<p class="text-muted fs-12" style="text-align:center">مفيش سجل حضور لسه</p>`;
        } else if (tab === "pay") {
          box.innerHTML = payList.length ? payList.map((p) => `
            <div class="receipt-row">
              <span>شهر ${esc(p.billing_month)} • ${esc(p.receipt_number || "")}</span>
              <strong class="text-emerald">${formatMoney(p.amount_paid)} ج.م ${Number(p.remaining) > 0 ? `<small class="text-amber">(متبقي ${formatMoney(p.remaining)})</small>` : ""}</strong>
            </div>
          `).join("") : `<p class="text-muted fs-12" style="text-align:center">مفيش مدفوعات مسجلة</p>`;
        } else {
          box.innerHTML = examList.length ? examList.map((r) => `
            <div class="receipt-row">
              <span>${esc(r.exam_title)}</span>
              <strong>${r.score} / ${r.max_score} <span class="badge badge-sky">${Math.round(r.percentage)}% ${r.rank ? `• مركز ${r.rank}` : ""}</span></strong>
            </div>
          `).join("") : `<p class="text-muted fs-12" style="text-align:center">مفيش نتائج امتحانات</p>`;
        }
      };

      renderTab("att");
      body.querySelectorAll("[data-ptab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          body.querySelectorAll("[data-ptab]").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          renderTab(btn.getAttribute("data-ptab"));
        });
      });

      body.querySelector("#stuShareCode").addEventListener("click", () => {
        const center = (State.profile && State.profile.centerName) || "RWN Teacher OS";
        const msg = `كارت الطالب - ${center}\nالاسم: ${stu.full_name}\nالمجموعة: ${stu.group_name || "—"}\nرقم الباركود (Code 128): ${stu.barcode}`;
        Native.shareText(msg);
      });

      body.querySelector("#stuEditBtn").addEventListener("click", () => {
        closeSheet();
        openStudentFormSheet(stu);
      });

      body.querySelector("#stuArchBtn").addEventListener("click", () => {
        const nextStatus = stu.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE";
        Native.exec("UPDATE students SET status = ?, updated_at = ? WHERE id = ?", [nextStatus, nowIso(), stu.id]);
        closeSheet();
        showSnack(nextStatus === "ARCHIVED" ? "تم أرشفة الطالب" : "تم استعادة الطالب", "ok");
        renderCurrentScreen();
      });

      body.querySelector("#stuDeleteBtn").addEventListener("click", () => {
        closeSheet();
        openModal(`
          <h3 style="margin:0 0 8px">حذف الطالب ${esc(stu.full_name)}؟</h3>
          <p class="text-muted fs-12" style="margin:0 0 14px">هيتم حذف سجل الحضور والمدفوعات والدرجات المرتبطة بالطالب ده.</p>
          <div class="btn-row">
            <button id="delStuYes" class="btn btn-danger" type="button">حذف نهائي</button>
            <button id="delStuNo" class="btn btn-secondary" type="button">إلغاء</button>
          </div>
        `, (m) => {
          m.querySelector("#delStuNo").addEventListener("click", closeModal);
          m.querySelector("#delStuYes").addEventListener("click", () => {
            Native.exec("DELETE FROM students WHERE id = ?", [stu.id]);
            closeModal();
            showSnack("تم حذف الطالب", "ok");
            renderCurrentScreen();
          });
        });
      });
    });
  }

  // ============================================================
  // 3. ATTENDANCE SCREEN (Camera + USB + Manual Roster)
  // ============================================================
  function stopCameraScanner() {
    State.scannerActive = false;
    if (State.scannerControls) {
      try { State.scannerControls.stop(); } catch (e) {}
      State.scannerControls = null;
    }
    if (State.scannerStream) {
      try { State.scannerStream.getTracks().forEach((t) => t.stop()); } catch (e) {}
      State.scannerStream = null;
    }
    const vid = document.getElementById("scannerVideo");
    if (vid && vid.srcObject) {
      try { vid.srcObject.getTracks().forEach((t) => t.stop()); } catch (e) {}
      vid.srcObject = null;
    }
  }

  function renderAttendanceScreen() {
    const today = todayStr();
    const lessons = Native.query(
      "SELECT l.*, g.name AS group_name FROM lessons l LEFT JOIN groups g ON g.id = l.group_id ORDER BY CASE WHEN l.lesson_date = ? THEN 0 ELSE 1 END, l.lesson_date DESC, l.created_at DESC LIMIT 30",
      [today]
    );

    if (lessons.length && (!State.attLessonId || !lessons.some((l) => l.id === State.attLessonId))) {
      const todayOne = lessons.find((l) => l.lesson_date === today);
      State.attLessonId = (todayOne || lessons[0]).id;
    }

    const activeLesson = lessons.find((l) => l.id === State.attLessonId) || null;
    let stats = { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 };
    let roster = [];

    if (activeLesson) {
      const attRows = Native.query("SELECT * FROM attendance WHERE lesson_id = ?", [activeLesson.id]);
      const attMap = new Map();
      attRows.forEach((a) => {
        attMap.set(a.student_id, a);
        if (stats[a.status] !== undefined) stats[a.status]++;
      });

      const groupStudents = Native.query(
        "SELECT * FROM students WHERE status = 'ACTIVE' AND group_id = ? ORDER BY full_name ASC",
        [activeLesson.group_id]
      );
      // Include cross-group scanned students too
      const seenIds = new Set(groupStudents.map((s) => s.id));
      const extraIds = attRows.map((a) => a.student_id).filter((id) => !seenIds.has(id));
      let extras = [];
      if (extraIds.length) {
        const placeholders = extraIds.map(() => "?").join(",");
        extras = Native.query(`SELECT * FROM students WHERE id IN (${placeholders})`, extraIds);
      }

      roster = groupStudents.concat(extras).map((s) => ({
        student: s,
        att: attMap.get(s.id) || null,
        otherGroup: s.group_id !== activeLesson.group_id
      }));
    }

    const filteredRoster = State.attSearch.trim()
      ? roster.filter((r) =>
          (r.student.full_name || "").includes(State.attSearch.trim()) ||
          String(r.student.barcode || "").includes(State.attSearch.trim())
        )
      : roster;

    elScreenRoot.innerHTML = `
      <div class="screen-anim">
        <div class="card" style="padding:12px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px">
            <label style="font-size:12px;font-weight:800;color:var(--text-2)">الحصة الحالية</label>
            <button id="attQuickLessonBtn" class="btn btn-xs btn-primary" type="button">+ حصة سريعة</button>
          </div>
          ${lessons.length ? `
            <select id="attLessonSelect" class="select">
              ${lessons.map((l) => `<option value="${esc(l.id)}" ${l.id === State.attLessonId ? "selected" : ""}>${esc(l.lesson_date === today ? "اليوم — " : l.lesson_date + " — ")}${esc(l.title)} (${esc(l.group_name || "")})</option>`).join("")}
            </select>
          ` : `
            <div class="callout callout-amber" style="margin:0">
              مفيش حصص لسه — اضغط <strong>+ حصة سريعة</strong> عشان تبدأ تسجل الحضور فوراً.
            </div>
          `}
        </div>

        ${activeLesson ? `
          <div class="att-stats-bar">
            <div class="att-stat"><strong class="text-emerald">${stats.PRESENT}</strong><span>حاضر</span></div>
            <div class="att-stat"><strong class="text-rose">${stats.ABSENT}</strong><span>غايب</span></div>
            <div class="att-stat"><strong class="text-amber">${stats.LATE}</strong><span>متأخر</span></div>
            <div class="att-stat"><strong class="text-sky">${stats.EXCUSED}</strong><span>بعذر</span></div>
          </div>

          <div class="segmented">
            <button class="seg-btn ${State.attMode === "camera" ? "active" : ""}" data-amode="camera" type="button">📷 كاميرا</button>
            <button class="seg-btn ${State.attMode === "usb" ? "active" : ""}" data-amode="usb" type="button">⚡ سكانر / كود</button>
            <button class="seg-btn ${State.attMode === "manual" ? "active" : ""}" data-amode="manual" type="button">📋 كشف يدوي</button>
          </div>

          ${State.attAlert ? `
            <div class="scan-alert ${esc(State.attAlert.type)}">
              <div>${esc(State.attAlert.title)}</div>
              ${State.attAlert.warnings && State.attAlert.warnings.length ? State.attAlert.warnings.map((w) => `<div style="margin-top:4px;font-size:12px">⚠️ ${esc(w)}</div>`).join("") : ""}
            </div>
          ` : ""}

          ${State.attMode === "camera" ? `
            <div class="scanner-box">
              <video id="scannerVideo" playsinline muted autoplay></video>
              <div class="scanner-frame ${State.scannerActive ? "" : "hidden"}" id="scannerFrame">
                <div class="scanner-laser"></div>
              </div>
              <div class="scanner-placeholder ${State.scannerActive ? "hidden" : ""}" id="scannerPlaceholder">
                <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                <span class="fs-12">اضغط تشغيل الكاميرا لمسح باركود Code 128</span>
              </div>
            </div>
            <div class="btn-row mb-12">
              <button id="btnToggleCam" class="btn ${State.scannerActive ? "btn-danger" : "btn-primary"}" type="button">
                ${State.scannerActive ? "إيقاف الكاميرا" : "تشغيل الكاميرا للمسح"}
              </button>
            </div>
          ` : ""}

          ${State.attMode === "usb" ? `
            <div class="card">
              <label style="display:block;font-size:12px;font-weight:700;color:var(--text-2);margin-bottom:6px">
                وجّه سكانر الـ USB أو البلوتوث هنا (أو اكتب رقم الباركود واضغط Enter)
              </label>
              <form id="usbScanForm" class="btn-row">
                <input id="usbScanInput" class="input mono" type="text" placeholder="مثال: 201" autocomplete="off" style="flex:1" />
                <button class="btn btn-primary btn-sm" type="submit">تسجيل</button>
              </form>
            </div>
          ` : ""}

          ${State.attMode === "manual" ? `
            <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px">
              <input id="attSearchInp" class="input" type="search" value="${esc(State.attSearch)}" placeholder="ابحث في كشف المجموعة..." style="flex:1" />
              <button id="markRestAbsentBtn" class="btn btn-danger btn-xs" type="button">الباقي غياب</button>
            </div>

            ${filteredRoster.length ? filteredRoster.map(({ student, att, otherGroup }) => {
              const st = att ? att.status : "";
              return `
                <div class="card" style="padding:11px 12px;margin-bottom:8px">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                    <strong style="font-size:14px">${esc(student.full_name)}</strong>
                    <div style="display:flex;gap:5px;align-items:center">
                      ${otherGroup ? `<span class="badge badge-amber">مجموعة تانية</span>` : ""}
                      <span class="badge badge-sky mono">#${esc(student.barcode)}</span>
                    </div>
                  </div>
                  <div class="att-pills">
                    ${["PRESENT", "ABSENT", "LATE", "EXCUSED"].map((code) => `
                      <button class="att-pill ${st === code ? "active-" + code : ""}" data-mark-stu="${esc(student.id)}" data-mark-st="${code}" type="button">${ATT_LABELS[code]}</button>
                    `).join("")}
                  </div>
                </div>
              `;
            }).join("") : `
              <div class="empty-state">
                <h3>مفيش طلاب في المجموعة دي</h3>
                <p>اربط طلاب بالمجموعة دي من شاشة الطلاب عشان يظهروا في الكشف اليدوي.</p>
              </div>
            `}
          ` : ""}
        ` : ""}
      </div>
    `;

    elScreenRoot.querySelector("#attQuickLessonBtn").addEventListener("click", openQuickLessonSheet);
    const sel = elScreenRoot.querySelector("#attLessonSelect");
    if (sel) {
      sel.addEventListener("change", () => {
        stopCameraScanner();
        State.attLessonId = sel.value;
        State.attAlert = null;
        renderAttendanceScreen();
      });
    }

    elScreenRoot.querySelectorAll("[data-amode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextMode = btn.getAttribute("data-amode");
        if (nextMode !== "camera") stopCameraScanner();
        State.attMode = nextMode;
        renderAttendanceScreen();
      });
    });

    if (activeLesson && State.attMode === "camera") {
      const toggleBtn = elScreenRoot.querySelector("#btnToggleCam");
      toggleBtn.addEventListener("click", () => {
        if (State.scannerActive) {
          stopCameraScanner();
          renderAttendanceScreen();
        } else {
          startCameraScanner(activeLesson);
        }
      });
      if (State.scannerActive) {
        startCameraScanner(activeLesson);
      }
    }

    if (activeLesson && State.attMode === "usb") {
      const inp = elScreenRoot.querySelector("#usbScanInput");
      if (inp) setTimeout(() => inp.focus(), 60);
      const form = elScreenRoot.querySelector("#usbScanForm");
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const code = inp.value.trim();
        inp.value = "";
        if (code) handleBarcodeScan(activeLesson, code, "USB_SCANNER");
        setTimeout(() => {
          const again = elScreenRoot.querySelector("#usbScanInput");
          if (again) again.focus();
        }, 50);
      });
    }

    if (activeLesson && State.attMode === "manual") {
      const searchInp = elScreenRoot.querySelector("#attSearchInp");
      if (searchInp) {
        searchInp.addEventListener("input", (e) => {
          State.attSearch = e.target.value;
          const pos = searchInp.selectionStart;
          renderAttendanceScreen();
          const again = elScreenRoot.querySelector("#attSearchInp");
          if (again) { again.focus(); again.setSelectionRange(pos, pos); }
        });
      }
      elScreenRoot.querySelectorAll("[data-mark-stu]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const stuId = btn.getAttribute("data-mark-stu");
          const st = btn.getAttribute("data-mark-st");
          upsertAttendance(activeLesson.id, stuId, st, "MANUAL");
          Native.vibrate(25);
          renderAttendanceScreen();
        });
      });
      const markAbsentBtn = elScreenRoot.querySelector("#markRestAbsentBtn");
      if (markAbsentBtn) {
        markAbsentBtn.addEventListener("click", () => {
          const ts = nowIso();
          const stmts = [];
          roster.forEach(({ student, att }) => {
            if (!att) {
              stmts.push({
                sql: "INSERT INTO attendance(id, lesson_id, student_id, status, method, scanned_at, created_at, updated_at) VALUES(?,?,?,'ABSENT','MANUAL',?,?,?)",
                params: [uuid(), activeLesson.id, student.id, ts, ts, ts]
              });
            }
          });
          if (!stmts.length) {
            showSnack("كل الطلاب متسجلين بالفعل", "");
            return;
          }
          Native.batch(stmts);
          showSnack(`تم تسجيل ${stmts.length} طالب غياب`, "ok");
          renderAttendanceScreen();
        });
      }
    }
  }

  async function startCameraScanner(lesson) {
    stopCameraScanner();
    const videoEl = document.getElementById("scannerVideo");
    const frameEl = document.getElementById("scannerFrame");
    const phEl = document.getElementById("scannerPlaceholder");
    const toggleBtn = document.getElementById("btnToggleCam");
    if (!videoEl) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showSnack("الكاميرا غير مدعومة على الجهاز ده — استخدم السكانر أو الكشف اليدوي", "err");
      return;
    }

    try {
      State.scannerActive = true;
      if (frameEl) frameEl.classList.remove("hidden");
      if (phEl) phEl.classList.add("hidden");
      if (toggleBtn) {
        toggleBtn.className = "btn btn-danger";
        toggleBtn.textContent = "إيقاف الكاميرا";
      }

      if (window.ZXingBrowser && window.ZXingBrowser.BrowserMultiFormatReader) {
        const reader = new window.ZXingBrowser.BrowserMultiFormatReader();
        const controls = await reader.decodeFromConstraints(
          {
            audio: false,
            video: {
              facingMode: { ideal: "environment" },
              width: { ideal: 1280 },
              height: { ideal: 720 }
            }
          },
          videoEl,
          (result, err) => {
            if (!State.scannerActive) return;
            if (result) {
              const code = (typeof result.getText === "function" ? result.getText() : String(result.text || "")).trim();
              const now = Date.now();
              if (code && (code !== State.lastScannedCode || now - State.lastScannedAt > 2000)) {
                State.lastScannedCode = code;
                State.lastScannedAt = now;
                handleBarcodeScan(lesson, code, "CAMERA_BARCODE", true);
              }
            }
          }
        );
        State.scannerControls = controls;
      } else {
        throw new Error("ZXing unavailable");
      }
    } catch (e) {
      stopCameraScanner();
      showSnack("تعذر فتح الكاميرا — اتأكد إنك سمحت بصلاحية الكاميرا", "err");
      renderAttendanceScreen();
    }
  }

  function upsertAttendance(lessonId, studentId, status, method) {
    const ts = nowIso();
    const existing = Native.query(
      "SELECT id, status FROM attendance WHERE lesson_id = ? AND student_id = ?",
      [lessonId, studentId]
    )[0];
    if (existing) {
      Native.exec(
        "UPDATE attendance SET status = ?, method = ?, scanned_at = ?, updated_at = ? WHERE id = ?",
        [status, method, ts, ts, existing.id]
      );
      return { updated: true, prevStatus: existing.status };
    } else {
      Native.exec(
        "INSERT INTO attendance(id, lesson_id, student_id, status, method, scanned_at, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?)",
        [uuid(), lessonId, studentId, status, method, ts, ts, ts]
      );
      return { updated: false };
    }
  }

  function handleBarcodeScan(lesson, rawCode, method, keepCameraAlive) {
    const code = String(rawCode || "").trim();
    const stu = Native.query(
      "SELECT s.*, g.name AS group_name, g.monthly_fee AS group_fee FROM students s LEFT JOIN groups g ON g.id = s.group_id WHERE s.barcode = ?",
      [code]
    )[0];

    if (!stu) {
      playBeep(false);
      Native.vibrate(140);
      State.attAlert = { type: "err", title: `مفيش طالب مسجل بالباركود #${code}`, warnings: [] };
      if (!keepCameraAlive) renderAttendanceScreen();
      else updateScannerFeedbackDom();
      return;
    }

    const warnings = [];
    if (stu.group_id && stu.group_id !== lesson.group_id) {
      warnings.push(`الطالب ده تبع مجموعة "${stu.group_name || "مجموعة أخرى"}" مش المجموعة دي!`);
    }

    // Check unpaid balance for current month
    const month = currentMonthStr();
    const payRows = Native.query(
      "SELECT amount_paid, remaining FROM payments WHERE student_id = ? AND billing_month = ?",
      [stu.id, month]
    );
    if (payRows.length > 0) {
      const rem = payRows.reduce((acc, p) => acc + (Number(p.remaining) || 0), 0);
      if (rem > 0) {
        warnings.push(`تنبيه مالي: الطالب عليه متبقي ${formatMoney(rem)} ج.م لشهر ${month}`);
      }
    } else if (Number(stu.group_fee) > 0) {
      warnings.push(`تنبيه مالي: الطالب مدفعش مصاريف شهر ${month} (${formatMoney(stu.group_fee)} ج.م)`);
    }

    const res = upsertAttendance(lesson.id, stu.id, "PRESENT", method);
    playBeep(true);
    Native.vibrate(60);

    State.attAlert = {
      type: warnings.length ? "warn" : "ok",
      title: res.updated
        ? `تم تحديث حضور ${stu.full_name} (#${stu.barcode}) — كان متسجل قبل كده`
        : `تم تسجيل حضور ${stu.full_name} (#${stu.barcode}) بنجاح ✅`,
      warnings
    };

    if (keepCameraAlive) {
      updateScannerFeedbackDom();
    } else {
      renderAttendanceScreen();
    }
  }

  function updateScannerFeedbackDom() {
    // Update stats & alert smoothly without tearing down the live camera video element
    const activeLessonId = State.attLessonId;
    const attRows = Native.query("SELECT status FROM attendance WHERE lesson_id = ?", [activeLessonId]);
    const stats = { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 };
    attRows.forEach((a) => { if (stats[a.status] !== undefined) stats[a.status]++; });
    const statEls = elScreenRoot.querySelectorAll(".att-stat strong");
    if (statEls.length === 4) {
      statEls[0].textContent = stats.PRESENT;
      statEls[1].textContent = stats.ABSENT;
      statEls[2].textContent = stats.LATE;
      statEls[3].textContent = stats.EXCUSED;
    }

    let alertBox = elScreenRoot.querySelector(".scan-alert");
    const html = `
      <div>${esc(State.attAlert.title)}</div>
      ${State.attAlert.warnings && State.attAlert.warnings.length ? State.attAlert.warnings.map((w) => `<div style="margin-top:4px;font-size:12px">⚠️ ${esc(w)}</div>`).join("") : ""}
    `;
    if (alertBox) {
      alertBox.className = "scan-alert " + State.attAlert.type;
      alertBox.innerHTML = html;
    } else {
      const seg = elScreenRoot.querySelector(".segmented");
      if (seg) {
        alertBox = document.createElement("div");
        alertBox.className = "scan-alert " + State.attAlert.type;
        alertBox.innerHTML = html;
        seg.insertAdjacentElement("afterend", alertBox);
      }
    }
  }

  function openQuickLessonSheet() {
    const groups = Native.query("SELECT id, name FROM groups WHERE is_active = 1 ORDER BY name ASC", []);
    if (!groups.length) {
      showSnack("أضف مجموعة الأول قبل إنشاء حصة", "warn");
      openGroupFormSheet(null);
      return;
    }
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");

    openSheet("إنشاء حصة سريعة للنهاردة", `
      <form id="qLessonForm">
        <div class="field">
          <label>اختار المجموعة *</label>
          <select id="qlGroup" class="select">
            ${groups.map((g) => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label>عنوان الحصة *</label>
          <input id="qlTitle" class="input" type="text" value="حصة ${esc(formatShortDate(todayStr()))}" required />
        </div>
        <button class="btn btn-primary" type="submit">ابدأ الحصة وسجل الحضور</button>
      </form>
    `, (body) => {
      body.querySelector("#qLessonForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const groupId = body.querySelector("#qlGroup").value;
        const title = body.querySelector("#qlTitle").value.trim() || "حصة اليوم";
        const id = uuid();
        const ts = nowIso();
        Native.exec(
          "INSERT INTO lessons(id, group_id, title, lesson_date, start_time, status, created_at, updated_at) VALUES(?,?,?,?,?,'ONGOING',?,?)",
          [id, groupId, title, todayStr(), `${hh}:${mm}`, ts, ts]
        );
        State.attLessonId = id;
        State.attAlert = null;
        closeSheet();
        showSnack("تم إنشاء الحصة وفتح سجل الحضور", "ok");
        renderAttendanceScreen();
      });
    });
  }

  // ============================================================
  // 4. PAYMENTS SCREEN
  // ============================================================
  function renderPaymentsScreen() {
    let sql = "SELECT p.*, s.full_name AS student_name, s.barcode, g.name AS group_name FROM payments p JOIN students s ON s.id = p.student_id LEFT JOIN groups g ON g.id = p.group_id WHERE 1=1";
    const params = [];
    if (State.payMonth) {
      sql += " AND p.billing_month = ?";
      params.push(State.payMonth);
    }
    if (State.payStatus !== "ALL") {
      sql += " AND p.status = ?";
      params.push(State.payStatus);
    }
    sql += " ORDER BY p.created_at DESC";
    const list = Native.query(sql, params);

    const sumRow = Native.query(
      "SELECT COALESCE(SUM(amount_paid),0) AS paid, COALESCE(SUM(remaining),0) AS rem, COUNT(*) AS cnt FROM payments WHERE billing_month = ?",
      [State.payMonth]
    )[0] || {};

    elScreenRoot.innerHTML = `
      <div class="screen-anim">
        <div class="card" style="padding:12px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
            <label style="font-size:12.5px;font-weight:800;color:var(--text-2)">شهر التحصيل</label>
            <input id="payMonthInp" class="input" type="month" value="${esc(State.payMonth)}" style="width:165px;padding:7px 10px" />
          </div>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card">
            <span class="kpi-label">إجمالي المحصل</span>
            <div class="kpi-val text-emerald">${formatMoney(sumRow.paid)} <small>ج.م</small></div>
            <span class="kpi-sub">${sumRow.cnt || 0} إيصال</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">إجمالي المتبقي</span>
            <div class="kpi-val text-amber">${formatMoney(sumRow.rem)} <small>ج.م</small></div>
            <span class="kpi-sub">دفعات جزئية/متبقية</span>
          </div>
        </div>

        <div class="filter-row">
          <button class="chip ${State.payStatus === "ALL" ? "active" : ""}" data-pst="ALL" type="button">الكل</button>
          <button class="chip ${State.payStatus === "PAID" ? "active" : ""}" data-pst="PAID" type="button">مدفوع بالكامل</button>
          <button class="chip ${State.payStatus === "PARTIAL" ? "active" : ""}" data-pst="PARTIAL" type="button">دفع جزئي</button>
          <button class="chip ${State.payStatus === "UNPAID" ? "active" : ""}" data-pst="UNPAID" type="button">غير مدفوع</button>
        </div>

        ${list.length ? list.map((p) => {
          const stBadge = p.status === "PAID"
            ? `<span class="badge badge-emerald">مدفوع</span>`
            : (p.status === "PARTIAL" ? `<span class="badge badge-amber">متبقي ${formatMoney(p.remaining)} ج.م</span>` : `<span class="badge badge-rose">غير مدفوع</span>`);
          return `
            <div class="list-card" data-open-pay="${esc(p.id)}">
              <div class="avatar" style="background:linear-gradient(135deg,#059669,#10b981)">💳</div>
              <div class="list-body">
                <p class="list-title">${esc(p.student_name)}</p>
                <div class="list-meta">
                  <strong class="text-emerald">${formatMoney(p.amount_paid)} ج.م</strong>
                  ${stBadge}
                  <span class="mono">${esc(p.receipt_number || "")}</span>
                </div>
              </div>
            </div>
          `;
        }).join("") : `
          <div class="empty-state">
            <div class="empty-ico">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>
            </div>
            <h3>مفيش مدفوعات للشهر ده</h3>
            <p>سجل أول دفعة وهيتطلع إيصال برقم فريد جاهز للمشاركة مع ولي الأمر.</p>
            <button id="emptyPayAdd" class="btn btn-primary btn-sm" type="button">+ تسجيل دفعة</button>
          </div>
        `}
      </div>
    `;

    elScreenRoot.querySelector("#payMonthInp").addEventListener("change", (e) => {
      State.payMonth = e.target.value || currentMonthStr();
      renderPaymentsScreen();
    });

    elScreenRoot.querySelectorAll("[data-pst]").forEach((btn) => {
      btn.addEventListener("click", () => {
        State.payStatus = btn.getAttribute("data-pst");
        renderPaymentsScreen();
      });
    });

    elScreenRoot.querySelectorAll("[data-open-pay]").forEach((c) => {
      c.addEventListener("click", () => openReceiptSheet(c.getAttribute("data-open-pay")));
    });

    const ep = elScreenRoot.querySelector("#emptyPayAdd");
    if (ep) ep.addEventListener("click", () => openPaymentFormSheet(null));
  }

  function openPaymentFormSheet(presetStudentId) {
    const students = Native.query(
      "SELECT s.id, s.full_name, s.barcode, s.group_id, g.name AS group_name, COALESCE(g.monthly_fee, 0) AS fee " +
      "FROM students s LEFT JOIN groups g ON g.id = s.group_id WHERE s.status = 'ACTIVE' ORDER BY s.full_name ASC",
      []
    );
    if (!students.length) {
      showSnack("سجل طالب الأول عشان تسجل له دفعة", "warn");
      return;
    }

    openSheet("تسجيل دفعة جديدة", `
      <form id="payForm">
        <div class="field">
          <label>الطالب *</label>
          <select id="fpStudent" class="select" required>
            <option value="">اختار الطالب...</option>
            ${students.map((s) => `<option value="${esc(s.id)}" data-gid="${esc(s.group_id || "")}" data-fee="${s.fee}" ${presetStudentId === s.id ? "selected" : ""}>${esc(s.full_name)} (#${esc(s.barcode)})${s.group_name ? " — " + esc(s.group_name) : ""}</option>`).join("")}
          </select>
        </div>
        <div class="input-row">
          <div class="field">
            <label>شهر التحصيل *</label>
            <input id="fpMonth" class="input" type="month" value="${esc(State.payMonth || currentMonthStr())}" required />
          </div>
          <div class="field">
            <label>طريقة الدفع</label>
            <select id="fpMethod" class="select">
              ${PAY_METHODS.map((m) => `<option value="${m.v}">${m.l}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="input-row">
          <div class="field">
            <label>المطلوب (ج.م) *</label>
            <input id="fpDue" class="input" type="number" min="0" step="0.5" value="0" required />
          </div>
          <div class="field">
            <label>المدفوع (ج.م) *</label>
            <input id="fpPaid" class="input" type="number" min="0" step="0.5" value="0" required />
          </div>
        </div>
        <div id="fpPreview" class="callout callout-blue" style="margin-bottom:12px">المتبقي: 0 ج.م</div>
        <div class="field">
          <label>ملاحظات</label>
          <input id="fpNotes" class="input" type="text" placeholder="ملاحظة اختيارية..." />
        </div>
        <button id="fpSaveBtn" class="btn btn-primary" type="submit">حفظ وإصدار إيصال</button>
      </form>
    `, (body) => {
      const selStu = body.querySelector("#fpStudent");
      const dueInp = body.querySelector("#fpDue");
      const paidInp = body.querySelector("#fpPaid");
      const preview = body.querySelector("#fpPreview");

      const updateCalc = () => {
        const due = Math.max(0, Number(dueInp.value) || 0);
        const paid = Math.max(0, Number(paidInp.value) || 0);
        const rem = Math.max(0, due - paid);
        const label = rem === 0 && paid > 0 ? "مدفوع بالكامل ✅" : (paid > 0 ? `دفع جزئي — متبقي ${formatMoney(rem)} ج.م` : "غير مدفوع");
        preview.textContent = label;
      };

      selStu.addEventListener("change", () => {
        const opt = selStu.options[selStu.selectedIndex];
        const fee = Number(opt && opt.getAttribute("data-fee")) || 0;
        if (fee > 0) {
          dueInp.value = fee;
          paidInp.value = fee;
          updateCalc();
        }
      });

      dueInp.addEventListener("input", updateCalc);
      paidInp.addEventListener("input", updateCalc);

      let saving = false;
      body.querySelector("#payForm").addEventListener("submit", (e) => {
        e.preventDefault();
        if (saving) return;
        const studentId = selStu.value;
        if (!studentId) { showSnack("اختار الطالب الأول", "warn"); return; }
        const opt = selStu.options[selStu.selectedIndex];
        const groupId = opt.getAttribute("data-gid") || null;
        const billingMonth = body.querySelector("#fpMonth").value || currentMonthStr();
        const method = body.querySelector("#fpMethod").value;
        const due = Math.max(0, Number(dueInp.value) || 0);
        const paid = Math.max(0, Number(paidInp.value) || 0);
        const remaining = Math.max(0, due - paid);
        const status = remaining === 0 && paid > 0 ? "PAID" : (paid > 0 ? "PARTIAL" : "UNPAID");
        const notes = body.querySelector("#fpNotes").value.trim();

        saving = true;
        const btn = body.querySelector("#fpSaveBtn");
        btn.disabled = true;

        const id = uuid();
        const receiptNumber = generateReceiptNumber(billingMonth);
        const ts = nowIso();
        const res = Native.exec(
          "INSERT INTO payments(id, student_id, group_id, billing_month, amount_due, amount_paid, remaining, status, method, receipt_number, paid_at, notes, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
          [id, studentId, groupId, billingMonth, due, paid, remaining, status, method, receiptNumber, ts, notes, ts, ts]
        );

        if (!res.ok) {
          saving = false;
          btn.disabled = false;
          showSnack("تعذر حفظ الدفعة، حاول تاني", "err");
          return;
        }

        State.payMonth = billingMonth;
        closeSheet();
        showSnack(`تم إصدار الإيصال ${receiptNumber}`, "ok");
        renderCurrentScreen();
        openReceiptSheet(id);
      });
    });
  }

  function openReceiptSheet(paymentId) {
    const p = Native.query(
      "SELECT p.*, s.full_name AS student_name, s.barcode, g.name AS group_name FROM payments p JOIN students s ON s.id = p.student_id LEFT JOIN groups g ON g.id = p.group_id WHERE p.id = ?",
      [paymentId]
    )[0];
    if (!p) return;

    const methodObj = PAY_METHODS.find((m) => m.v === p.method) || { l: p.method || "كاش" };
    const center = (State.profile && State.profile.centerName) || "RWN Teacher OS";

    openSheet("إيصال الدفع", `
      <div class="receipt-box">
        <div style="text-align:center;margin-bottom:12px">
          <strong style="font-size:16px">${esc(center)}</strong>
          <div class="text-sky mono fs-12">${esc(p.receipt_number || "")}</div>
        </div>
        <div class="receipt-row"><span>الطالب</span><strong>${esc(p.student_name)} (#${esc(p.barcode)})</strong></div>
        <div class="receipt-row"><span>المجموعة</span><strong>${esc(p.group_name || "—")}</strong></div>
        <div class="receipt-row"><span>عن شهر</span><strong>${esc(p.billing_month)}</strong></div>
        <div class="receipt-row"><span>المطلوب</span><strong>${formatMoney(p.amount_due)} ج.م</strong></div>
        <div class="receipt-row"><span>المدفوع</span><strong class="text-emerald">${formatMoney(p.amount_paid)} ج.م</strong></div>
        <div class="receipt-row"><span>المتبقي</span><strong class="${Number(p.remaining) > 0 ? "text-amber" : "text-emerald"}">${formatMoney(p.remaining)} ج.م</strong></div>
        <div class="receipt-row"><span>طريقة الدفع</span><strong>${esc(methodObj.l)}</strong></div>
        <div class="receipt-row"><span>التاريخ</span><strong>${esc(formatShortDate(p.paid_at || p.created_at))}</strong></div>
        ${p.notes ? `<div class="receipt-row"><span>ملاحظات</span><strong>${esc(p.notes)}</strong></div>` : ""}
      </div>

      <div class="btn-row mt-12">
        <button id="rcpShareBtn" class="btn btn-primary" type="button">مشاركة الإيصال</button>
        ${Number(p.remaining) > 0 ? `<button id="rcpSettleBtn" class="btn btn-emerald" type="button">سداد المتبقي</button>` : ""}
      </div>
      <button id="rcpDelBtn" class="btn btn-danger btn-sm mt-8" style="width:100%" type="button">حذف الإيصال</button>
    `, (body) => {
      body.querySelector("#rcpShareBtn").addEventListener("click", () => {
        const text = `إيصال دفع — ${center}\nرقم الإيصال: ${p.receipt_number}\nالطالب: ${p.student_name} (#${p.barcode})\nالمجموعة: ${p.group_name || "—"}\nعن شهر: ${p.billing_month}\nالمدفوع: ${formatMoney(p.amount_paid)} ج.م\nالمتبقي: ${formatMoney(p.remaining)} ج.م\nالطريقة: ${methodObj.l}`;
        Native.shareText(text);
      });

      const settleBtn = body.querySelector("#rcpSettleBtn");
      if (settleBtn) {
        settleBtn.addEventListener("click", () => {
          const ts = nowIso();
          Native.exec(
            "UPDATE payments SET amount_paid = amount_due, remaining = 0, status = 'PAID', paid_at = ?, updated_at = ? WHERE id = ?",
            [ts, ts, p.id]
          );
          closeSheet();
          showSnack("تم سداد المتبقي بالكامل ✅", "ok");
          renderCurrentScreen();
        });
      }

      body.querySelector("#rcpDelBtn").addEventListener("click", () => {
        Native.exec("DELETE FROM payments WHERE id = ?", [p.id]);
        closeSheet();
        showSnack("تم حذف الإيصال", "ok");
        renderCurrentScreen();
      });
    });
  }

  // ============================================================
  // 5. GROUPS SCREEN
  // ============================================================
  function renderGroupsScreen() {
    const groups = Native.query(
      "SELECT g.*, (SELECT COUNT(*) FROM students s WHERE s.group_id = g.id AND s.status = 'ACTIVE') AS stu_count FROM groups g ORDER BY g.is_active DESC, g.name ASC",
      []
    );

    elScreenRoot.innerHTML = `
      <div class="screen-anim">
        ${groups.length ? groups.map((g) => `
          <div class="card card-press" data-edit-grp="${esc(g.id)}">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
              <div>
                <p class="list-title">${esc(g.name)}</p>
                <div class="list-meta mt-8">
                  <span class="badge badge-blue">👥 ${g.stu_count || 0} طالب</span>
                  ${g.grade_level ? `<span class="badge badge-sky">${esc(g.grade_level)}</span>` : ""}
                  <span class="badge badge-emerald">${formatMoney(g.monthly_fee)} ج.م / شهر</span>
                  ${g.is_active ? "" : `<span class="badge badge-amber">متوقفة</span>`}
                </div>
              </div>
            </div>
            ${g.schedule_text ? `<p class="fs-12 text-muted" style="margin:8px 0 0">🗓 ${esc(g.schedule_text)}</p>` : ""}
          </div>
        `).join("") : `
          <div class="empty-state">
            <h3>مفيش مجموعات لسه</h3>
            <p>اعمل أول مجموعة وحدد مواعيدها والمصروف الشهري بتاعها.</p>
            <button id="emptyGrpAdd" class="btn btn-primary btn-sm" type="button">+ إضافة مجموعة</button>
          </div>
        `}
      </div>
    `;

    elScreenRoot.querySelectorAll("[data-edit-grp]").forEach((c) => {
      c.addEventListener("click", () => {
        const grp = groups.find((x) => x.id === c.getAttribute("data-edit-grp"));
        if (grp) openGroupFormSheet(grp);
      });
    });

    const ea = elScreenRoot.querySelector("#emptyGrpAdd");
    if (ea) ea.addEventListener("click", () => openGroupFormSheet(null));
  }

  function openGroupFormSheet(group) {
    const isEdit = Boolean(group);
    openSheet(isEdit ? "تعديل المجموعة" : "إضافة مجموعة جديدة", `
      <form id="grpForm">
        <div class="field">
          <label>اسم المجموعة *</label>
          <input id="fgName" class="input" type="text" value="${esc(isEdit ? group.name : "")}" placeholder="مثال: تالتة ثانوي — سبت وتلات 4م" required />
        </div>
        <div class="input-row">
          <div class="field">
            <label>الصف الدراسي</label>
            <input id="fgGrade" class="input" type="text" value="${esc(isEdit ? (group.grade_level || "") : "")}" placeholder="تالتة ثانوي" />
          </div>
          <div class="field">
            <label>المصروف الشهري (ج.م)</label>
            <input id="fgFee" class="input" type="number" min="0" step="1" value="${isEdit ? (group.monthly_fee || 0) : 0}" />
          </div>
        </div>
        <div class="field">
          <label>المواعيد</label>
          <input id="fgSched" class="input" type="text" value="${esc(isEdit ? (group.schedule_text || "") : "")}" placeholder="مثال: السبت والثلاثاء الساعة 4 عصراً" />
        </div>
        <div class="field">
          <label>ملاحظات</label>
          <textarea id="fgNotes" class="textarea" rows="2">${esc(isEdit ? (group.notes || "") : "")}</textarea>
        </div>
        <div id="grpErr" class="field-err mb-8 hidden"></div>
        <button id="fgSaveBtn" class="btn btn-primary" type="submit">${isEdit ? "حفظ التعديلات" : "إضافة المجموعة"}</button>
        ${isEdit ? `
          <div class="btn-row mt-8">
            <button id="fgToggleBtn" class="btn btn-amber btn-sm" type="button">${group.is_active ? "إيقاف المجموعة" : "تفعيل المجموعة"}</button>
            <button id="fgDelBtn" class="btn btn-danger btn-sm" type="button">حذف المجموعة</button>
          </div>
        ` : ""}
      </form>
    `, (body) => {
      let saving = false;
      body.querySelector("#grpForm").addEventListener("submit", (e) => {
        e.preventDefault();
        if (saving) return;
        const name = body.querySelector("#fgName").value.trim();
        const grade = body.querySelector("#fgGrade").value.trim();
        const fee = Math.max(0, Number(body.querySelector("#fgFee").value) || 0);
        const sched = body.querySelector("#fgSched").value.trim();
        const notes = body.querySelector("#fgNotes").value.trim();
        if (!name) return;

        saving = true;
        body.querySelector("#fgSaveBtn").disabled = true;
        const ts = nowIso();
        let res;
        if (isEdit) {
          res = Native.exec(
            "UPDATE groups SET name=?, grade_level=?, schedule_text=?, monthly_fee=?, notes=?, updated_at=? WHERE id=?",
            [name, grade, sched, fee, notes, ts, group.id]
          );
        } else {
          res = Native.exec(
            "INSERT INTO groups(id, name, grade_level, schedule_text, monthly_fee, notes, is_active, created_at, updated_at) VALUES(?,?,?,?,?,?,1,?,?)",
            [uuid(), name, grade, sched, fee, notes, ts, ts]
          );
        }
        if (!res.ok) {
          saving = false;
          body.querySelector("#fgSaveBtn").disabled = false;
          const errEl = body.querySelector("#grpErr");
          errEl.textContent = res.code === "UNIQUE" ? "اسم المجموعة موجود قبل كده" : "تعذر حفظ المجموعة";
          errEl.classList.remove("hidden");
          return;
        }
        closeSheet();
        showSnack(isEdit ? "تم تعديل المجموعة" : "تم إضافة المجموعة بنجاح", "ok");
        renderCurrentScreen();
      });

      if (isEdit) {
        body.querySelector("#fgToggleBtn").addEventListener("click", () => {
          const next = group.is_active ? 0 : 1;
          Native.exec("UPDATE groups SET is_active=?, updated_at=? WHERE id=?", [next, nowIso(), group.id]);
          closeSheet();
          showSnack(next ? "تم تفعيل المجموعة" : "تم إيقاف المجموعة", "ok");
          renderCurrentScreen();
        });
        body.querySelector("#fgDelBtn").addEventListener("click", () => {
          Native.exec("DELETE FROM groups WHERE id=?", [group.id]);
          closeSheet();
          showSnack("تم حذف المجموعة", "ok");
          renderCurrentScreen();
        });
      }
    });
  }

  // ============================================================
  // 6. LESSONS SCREEN
  // ============================================================
  function renderLessonsScreen() {
    const groups = Native.query("SELECT id, name FROM groups ORDER BY name ASC", []);
    let sql = "SELECT l.*, g.name AS group_name, (SELECT COUNT(*) FROM attendance a WHERE a.lesson_id = l.id AND a.status IN ('PRESENT','LATE')) AS p_cnt FROM lessons l LEFT JOIN groups g ON g.id = l.group_id WHERE 1=1";
    const params = [];
    if (State.lessonGroup !== "ALL") {
      sql += " AND l.group_id = ?";
      params.push(State.lessonGroup);
    }
    if (State.lessonDate) {
      sql += " AND l.lesson_date = ?";
      params.push(State.lessonDate);
    }
    sql += " ORDER BY l.lesson_date DESC, l.start_time DESC, l.created_at DESC LIMIT 60";
    const lessons = Native.query(sql, params);

    elScreenRoot.innerHTML = `
      <div class="screen-anim">
        <div class="input-row mb-12">
          <select id="lesGroupFilter" class="select">
            <option value="ALL">كل المجموعات</option>
            ${groups.map((g) => `<option value="${esc(g.id)}" ${State.lessonGroup === g.id ? "selected" : ""}>${esc(g.name)}</option>`).join("")}
          </select>
          <input id="lesDateFilter" class="input" type="date" value="${esc(State.lessonDate)}" />
        </div>

        ${lessons.length ? lessons.map((l) => `
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
              <div>
                <p class="list-title">${esc(l.title)}</p>
                <div class="list-meta mt-8">
                  <span class="badge badge-sky">${esc(l.group_name || "—")}</span>
                  <span>📅 ${esc(l.lesson_date)}</span>
                  ${l.start_time ? `<span>⏰ ${esc(l.start_time)}</span>` : ""}
                  <span class="badge ${l.status === "COMPLETED" ? "badge-emerald" : (l.status === "CANCELLED" ? "badge-rose" : "badge-blue")}">${LESSON_STATUS_LABELS[l.status] || l.status}</span>
                </div>
              </div>
              <span class="badge badge-emerald">حاضر: ${l.p_cnt || 0}</span>
            </div>
            <div class="btn-row mt-12">
              <button class="btn btn-primary btn-xs" data-les-att="${esc(l.id)}" type="button">تسجيل الحضور</button>
              ${l.status !== "COMPLETED" ? `<button class="btn btn-emerald btn-xs" data-les-done="${esc(l.id)}" type="button">إنهاء الحصة</button>` : ""}
              <button class="btn btn-secondary btn-xs" data-les-edit="${esc(l.id)}" type="button">تعديل</button>
            </div>
          </div>
        `).join("") : `
          <div class="empty-state">
            <h3>مفيش حصص مسجلة</h3>
            <p>أنشئ حصة لمجموعتك وابدأ سجل حضور الطلاب بالباركود أو الكشف اليدوي.</p>
            <button id="emptyLesAdd" class="btn btn-primary btn-sm" type="button">+ إضافة حصة</button>
          </div>
        `}
      </div>
    `;

    elScreenRoot.querySelector("#lesGroupFilter").addEventListener("change", (e) => {
      State.lessonGroup = e.target.value;
      renderLessonsScreen();
    });
    elScreenRoot.querySelector("#lesDateFilter").addEventListener("change", (e) => {
      State.lessonDate = e.target.value;
      renderLessonsScreen();
    });

    elScreenRoot.querySelectorAll("[data-les-att]").forEach((btn) => {
      btn.addEventListener("click", () => {
        State.attLessonId = btn.getAttribute("data-les-att");
        navigateTo("attendance");
      });
    });
    elScreenRoot.querySelectorAll("[data-les-done]").forEach((btn) => {
      btn.addEventListener("click", () => {
        Native.exec("UPDATE lessons SET status='COMPLETED', updated_at=? WHERE id=?", [nowIso(), btn.getAttribute("data-les-done")]);
        showSnack("تم إنهاء الحصة ✅", "ok");
        renderLessonsScreen();
      });
    });
    elScreenRoot.querySelectorAll("[data-les-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const l = lessons.find((x) => x.id === btn.getAttribute("data-les-edit"));
        if (l) openLessonFormSheet(l);
      });
    });

    const el = elScreenRoot.querySelector("#emptyLesAdd");
    if (el) el.addEventListener("click", () => openLessonFormSheet(null));
  }

  function openLessonFormSheet(lesson) {
    const isEdit = Boolean(lesson);
    const groups = Native.query("SELECT id, name FROM groups WHERE is_active = 1 ORDER BY name ASC", []);
    if (!groups.length && !isEdit) {
      showSnack("أضف مجموعة الأول قبل إنشاء حصة", "warn");
      openGroupFormSheet(null);
      return;
    }

    openSheet(isEdit ? "تعديل الحصة" : "إضافة حصة جديدة", `
      <form id="lesForm">
        <div class="field">
          <label>المجموعة *</label>
          <select id="flGroup" class="select" required>
            ${groups.map((g) => `<option value="${esc(g.id)}" ${isEdit && lesson.group_id === g.id ? "selected" : ""}>${esc(g.name)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label>عنوان الحصة *</label>
          <input id="flTitle" class="input" type="text" value="${esc(isEdit ? lesson.title : "حصة " + formatShortDate(todayStr()))}" required />
        </div>
        <div class="input-row">
          <div class="field">
            <label>التاريخ *</label>
            <input id="flDate" class="input" type="date" value="${esc(isEdit ? lesson.lesson_date : todayStr())}" required />
          </div>
          <div class="field">
            <label>الحالة</label>
            <select id="flStatus" class="select">
              ${Object.keys(LESSON_STATUS_LABELS).map((k) => `<option value="${k}" ${isEdit && lesson.status === k ? "selected" : ""}>${LESSON_STATUS_LABELS[k]}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="input-row">
          <div class="field">
            <label>وقت البداية</label>
            <input id="flStart" class="input" type="time" value="${esc(isEdit ? (lesson.start_time || "") : "")}" />
          </div>
          <div class="field">
            <label>وقت النهاية</label>
            <input id="flEnd" class="input" type="time" value="${esc(isEdit ? (lesson.end_time || "") : "")}" />
          </div>
        </div>
        <div class="field">
          <label>ملاحظات</label>
          <textarea id="flNotes" class="textarea" rows="2">${esc(isEdit ? (lesson.notes || "") : "")}</textarea>
        </div>
        <button class="btn btn-primary" type="submit">${isEdit ? "حفظ التعديلات" : "إنشاء الحصة"}</button>
        ${isEdit ? `<button id="flDelBtn" class="btn btn-danger btn-sm mt-8" style="width:100%" type="button">حذف الحصة</button>` : ""}
      </form>
    `, (body) => {
      body.querySelector("#lesForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const groupId = body.querySelector("#flGroup").value;
        const title = body.querySelector("#flTitle").value.trim();
        const date = body.querySelector("#flDate").value || todayStr();
        const status = body.querySelector("#flStatus").value || "SCHEDULED";
        const start = body.querySelector("#flStart").value;
        const end = body.querySelector("#flEnd").value;
        const notes = body.querySelector("#flNotes").value.trim();
        if (!groupId || !title) return;

        const ts = nowIso();
        if (isEdit) {
          Native.exec(
            "UPDATE lessons SET group_id=?, title=?, lesson_date=?, start_time=?, end_time=?, status=?, notes=?, updated_at=? WHERE id=?",
            [groupId, title, date, start, end, status, notes, ts, lesson.id]
          );
        } else {
          const id = uuid();
          Native.exec(
            "INSERT INTO lessons(id, group_id, title, lesson_date, start_time, end_time, status, notes, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
            [id, groupId, title, date, start, end, status, notes, ts, ts]
          );
          State.attLessonId = id;
        }
        closeSheet();
        showSnack(isEdit ? "تم تعديل الحصة" : "تم إنشاء الحصة بنجاح", "ok");
        renderCurrentScreen();
      });

      if (isEdit) {
        body.querySelector("#flDelBtn").addEventListener("click", () => {
          Native.exec("DELETE FROM lessons WHERE id=?", [lesson.id]);
          closeSheet();
          showSnack("تم حذف الحصة", "ok");
          renderCurrentScreen();
        });
      }
    });
  }

  // ============================================================
  // 7. EXAMS SCREEN
  // ============================================================
  function renderExamsScreen() {
    const exams = Native.query(
      "SELECT e.*, g.name AS group_name, " +
      "(SELECT COUNT(*) FROM exam_results r WHERE r.exam_id = e.id) AS graded_cnt, " +
      "(SELECT AVG(percentage) FROM exam_results r WHERE r.exam_id = e.id) AS avg_pct " +
      "FROM exams e LEFT JOIN groups g ON g.id = e.group_id ORDER BY e.exam_date DESC, e.created_at DESC",
      []
    );

    elScreenRoot.innerHTML = `
      <div class="screen-anim">
        ${exams.length ? exams.map((ex) => `
          <div class="card card-press" data-open-exam="${esc(ex.id)}">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
              <div>
                <p class="list-title">${esc(ex.title)}</p>
                <div class="list-meta mt-8">
                  ${ex.group_name ? `<span class="badge badge-sky">${esc(ex.group_name)}</span>` : `<span class="badge badge-muted">عام</span>`}
                  <span>📅 ${esc(ex.exam_date)}</span>
                  <span class="badge badge-blue">الدرجة: ${ex.max_score}</span>
                </div>
              </div>
              <div style="text-align:left">
                <span class="badge badge-emerald">تم رصد ${ex.graded_cnt || 0}</span>
                ${ex.graded_cnt > 0 ? `<div class="fs-12 text-sky fw-800 mt-8">متوسط ${Math.round(ex.avg_pct || 0)}%</div>` : ""}
              </div>
            </div>
          </div>
        `).join("") : `
          <div class="empty-state">
            <h3>مفيش امتحانات لسه</h3>
            <p>اعمل امتحان وارصد درجات طلاب المجموعة في شاشة واحدة مع حساب النسبة والترتيب تلقائياً.</p>
            <button id="emptyExamAdd" class="btn btn-primary btn-sm" type="button">+ إضافة امتحان</button>
          </div>
        `}
      </div>
    `;

    elScreenRoot.querySelectorAll("[data-open-exam]").forEach((c) => {
      c.addEventListener("click", () => openExamGradesSheet(c.getAttribute("data-open-exam")));
    });

    const ee = elScreenRoot.querySelector("#emptyExamAdd");
    if (ee) ee.addEventListener("click", () => openExamFormSheet(null));
  }

  function openExamFormSheet(exam) {
    const isEdit = Boolean(exam);
    const groups = Native.query("SELECT id, name FROM groups WHERE is_active = 1 ORDER BY name ASC", []);

    openSheet(isEdit ? "تعديل الامتحان" : "إضافة امتحان جديد", `
      <form id="examForm">
        <div class="field">
          <label>اسم الامتحان *</label>
          <input id="feTitle" class="input" type="text" value="${esc(isEdit ? exam.title : "")}" placeholder="مثال: امتحان شهر أكتوبر — الوحدة الأولى" required />
        </div>
        <div class="field">
          <label>المجموعة</label>
          <select id="feGroup" class="select">
            <option value="">كل الطلاب النشطين</option>
            ${groups.map((g) => `<option value="${esc(g.id)}" ${isEdit && exam.group_id === g.id ? "selected" : ""}>${esc(g.name)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label>تاريخ الامتحان *</label>
          <input id="feDate" class="input" type="date" value="${esc(isEdit ? exam.exam_date : todayStr())}" required />
        </div>
        <div class="input-row">
          <div class="field">
            <label>الدرجة النهائية *</label>
            <input id="feMax" class="input" type="number" min="1" step="0.5" value="${isEdit ? exam.max_score : 100}" required />
          </div>
          <div class="field">
            <label>درجة النجاح *</label>
            <input id="fePass" class="input" type="number" min="0" step="0.5" value="${isEdit ? exam.passing_score : 50}" required />
          </div>
        </div>
        <button class="btn btn-primary" type="submit">${isEdit ? "حفظ التعديلات" : "إنشاء الامتحان ورصد الدرجات"}</button>
      </form>
    `, (body) => {
      body.querySelector("#examForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const title = body.querySelector("#feTitle").value.trim();
        const groupId = body.querySelector("#feGroup").value || null;
        const date = body.querySelector("#feDate").value || todayStr();
        const maxScore = Math.max(1, Number(body.querySelector("#feMax").value) || 100);
        const passScore = Math.max(0, Number(body.querySelector("#fePass").value) || 50);
        if (!title) return;

        const ts = nowIso();
        let examId;
        if (isEdit) {
          examId = exam.id;
          Native.exec(
            "UPDATE exams SET group_id=?, title=?, exam_date=?, max_score=?, passing_score=?, updated_at=? WHERE id=?",
            [groupId, title, date, maxScore, passScore, ts, examId]
          );
        } else {
          examId = uuid();
          Native.exec(
            "INSERT INTO exams(id, group_id, title, exam_date, max_score, passing_score, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?)",
            [examId, groupId, title, date, maxScore, passScore, ts, ts]
          );
        }
        closeSheet();
        renderCurrentScreen();
        openExamGradesSheet(examId);
      });
    });
  }

  function openExamGradesSheet(examId) {
    const exam = Native.query(
      "SELECT e.*, g.name AS group_name FROM exams e LEFT JOIN groups g ON g.id = e.group_id WHERE e.id = ?",
      [examId]
    )[0];
    if (!exam) return;

    const students = exam.group_id
      ? Native.query("SELECT * FROM students WHERE status='ACTIVE' AND group_id=? ORDER BY full_name ASC", [exam.group_id])
      : Native.query("SELECT * FROM students WHERE status='ACTIVE' ORDER BY full_name ASC", []);

    const existing = Native.query("SELECT * FROM exam_results WHERE exam_id=?", [examId]);
    const resMap = new Map();
    existing.forEach((r) => resMap.set(r.student_id, r));

    const gradedCount = existing.length;
    const passedCount = existing.filter((r) => Number(r.score) >= Number(exam.passing_score)).length;
    const avgPct = gradedCount ? Math.round(existing.reduce((a, r) => a + Number(r.percentage || 0), 0) / gradedCount) : 0;

    openSheet(`درجات: ${exam.title}`, `
      <div class="callout callout-blue" style="display:flex;justify-content:space-between;align-items:center">
        <span>الدرجة النهائية: <strong>${exam.max_score}</strong> • النجاح: <strong>${exam.passing_score}</strong></span>
        ${gradedCount ? `<span class="badge badge-emerald">متوسط ${avgPct}% (${passedCount}/${gradedCount})</span>` : ""}
      </div>

      ${students.length ? `
        <form id="gradesForm">
          ${students.map((s) => {
            const r = resMap.get(s.id);
            const val = r !== undefined ? r.score : "";
            const badge = r ? `<span class="badge ${Number(r.score) >= Number(exam.passing_score) ? "badge-emerald" : "badge-rose"}">${Math.round(r.percentage)}% ${r.rank ? "• #" + r.rank : ""}</span>` : "";
            return `
              <div class="grade-row">
                <div style="min-width:0;flex:1">
                  <div class="fw-800" style="font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s.full_name)}</div>
                  <div class="list-meta"><span class="mono">#${esc(s.barcode)}</span> ${badge}</div>
                </div>
                <input class="input grade-inp" type="number" min="0" max="${exam.max_score}" step="0.5" data-sid="${esc(s.id)}" value="${val}" placeholder="—" />
              </div>
            `;
          }).join("")}
          <button id="saveGradesBtn" class="btn btn-primary mt-12" type="submit">حفظ الدرجات وحساب الترتيب</button>
        </form>
      ` : `<p class="text-muted" style="text-align:center">مفيش طلاب نشطين في المجموعة دي</p>`}

      <div class="btn-row mt-8">
        <button id="exEditMeta" class="btn btn-secondary btn-sm" type="button">تعديل الامتحان</button>
        <button id="exDelBtn" class="btn btn-danger btn-sm" type="button">حذف الامتحان</button>
      </div>
    `, (body) => {
      const form = body.querySelector("#gradesForm");
      if (form) {
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const entries = [];
          body.querySelectorAll(".grade-inp").forEach((inp) => {
            const raw = inp.value.trim();
            if (raw === "") return;
            const score = Math.max(0, Math.min(Number(exam.max_score), Number(raw) || 0));
            const pct = Math.round((score / Number(exam.max_score)) * 1000) / 10;
            entries.push({ studentId: inp.getAttribute("data-sid"), score, pct });
          });

          // Sort descending to compute standard competition ranks (1, 2, 2, 4...)
          entries.sort((a, b) => b.score - a.score);
          let lastScore = null;
          let currentRank = 0;
          entries.forEach((item, idx) => {
            if (item.score !== lastScore) {
              currentRank = idx + 1;
              lastScore = item.score;
            }
            item.rank = currentRank;
          });

          const ts = nowIso();
          const stmts = [{ sql: "DELETE FROM exam_results WHERE exam_id = ?", params: [examId] }];
          entries.forEach((item) => {
            stmts.push({
              sql: "INSERT INTO exam_results(id, exam_id, student_id, score, percentage, rank, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?)",
              params: [uuid(), examId, item.studentId, item.score, item.pct, item.rank, ts, ts]
            });
          });

          const res = Native.batch(stmts);
          if (res.ok) {
            closeSheet();
            showSnack(`تم حفظ ${entries.length} درجة وحساب الترتيب ✅`, "ok");
            renderCurrentScreen();
          } else {
            showSnack("تعذر حفظ الدرجات", "err");
          }
        });
      }

      body.querySelector("#exEditMeta").addEventListener("click", () => {
        closeSheet();
        openExamFormSheet(exam);
      });
      body.querySelector("#exDelBtn").addEventListener("click", () => {
        Native.exec("DELETE FROM exams WHERE id=?", [examId]);
        closeSheet();
        showSnack("تم حذف الامتحان", "ok");
        renderCurrentScreen();
      });
    });
  }

  // ============================================================
  // 8. REPORTS SCREEN (Local SQLite Analytics + CSV Export)
  // ============================================================
  function renderReportsScreen() {
    const month = State.reportMonth;
    const likeMonth = month + "%";

    const attTotals = Native.query(
      "SELECT COUNT(*) AS total, SUM(CASE WHEN a.status IN ('PRESENT','LATE') THEN 1 ELSE 0 END) AS present " +
      "FROM attendance a JOIN lessons l ON l.id = a.lesson_id WHERE l.lesson_date LIKE ?",
      [likeMonth]
    )[0] || {};
    const attPct = attTotals.total ? Math.round(((Number(attTotals.present) || 0) / Number(attTotals.total)) * 100) : 0;

    const groupAtt = Native.query(
      "SELECT g.name, COUNT(a.id) AS total, SUM(CASE WHEN a.status IN ('PRESENT','LATE') THEN 1 ELSE 0 END) AS present " +
      "FROM groups g LEFT JOIN lessons l ON l.group_id = g.id AND l.lesson_date LIKE ? " +
      "LEFT JOIN attendance a ON a.lesson_id = l.id GROUP BY g.id ORDER BY g.name ASC",
      [likeMonth]
    );

    const paySummary = Native.query(
      "SELECT COALESCE(SUM(amount_due),0) AS due, COALESCE(SUM(amount_paid),0) AS paid, COALESCE(SUM(remaining),0) AS rem " +
      "FROM payments WHERE billing_month = ?",
      [month]
    )[0] || {};
    const paidPct = Number(paySummary.due) > 0 ? Math.min(100, Math.round((Number(paySummary.paid) / Number(paySummary.due)) * 100)) : 0;

    const topStudents = Native.query(
      "SELECT s.full_name, s.barcode, ROUND(AVG(r.percentage), 1) AS avg_pct, COUNT(r.id) AS exams_cnt " +
      "FROM exam_results r JOIN students s ON s.id = r.student_id " +
      "GROUP BY s.id ORDER BY avg_pct DESC, exams_cnt DESC LIMIT 8",
      []
    );

    elScreenRoot.innerHTML = `
      <div class="screen-anim">
        <div class="card" style="padding:12px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
            <label style="font-size:12.5px;font-weight:800;color:var(--text-2)">تقرير شهر</label>
            <input id="repMonthInp" class="input" type="month" value="${esc(month)}" style="width:165px;padding:7px 10px" />
          </div>
        </div>

        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h3 class="section-title">نسبة الحضور للشهر</h3>
            <span class="badge badge-sky">${attPct}%</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${attPct}%"></div></div>
          <p class="fs-12 text-muted mt-8" style="margin-bottom:0">إجمالي التسجيلات: ${attTotals.total || 0} (حاضر/متأخر: ${attTotals.present || 0})</p>

          ${groupAtt.filter((g) => g.total > 0).map((g) => {
            const p = Math.round(((Number(g.present) || 0) / Number(g.total)) * 100);
            return `
              <div class="mt-12">
                <div style="display:flex;justify-content:space-between;font-size:12px">
                  <span>${esc(g.name)}</span><strong>${p}%</strong>
                </div>
                <div class="bar-track"><div class="bar-fill emerald" style="width:${p}%"></div></div>
              </div>
            `;
          }).join("")}
        </div>

        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h3 class="section-title">ملخص التحصيل المالي</h3>
            <span class="badge badge-emerald">${paidPct}%</span>
          </div>
          <div class="bar-track"><div class="bar-fill emerald" style="width:${paidPct}%"></div></div>
          <div class="receipt-row mt-8"><span>المحصل</span><strong class="text-emerald">${formatMoney(paySummary.paid)} ج.م</strong></div>
          <div class="receipt-row"><span>المتبقي</span><strong class="text-amber">${formatMoney(paySummary.rem)} ج.م</strong></div>
        </div>

        <div class="card">
          <h3 class="section-title mb-8">أوائل الطلاب (متوسط الامتحانات)</h3>
          ${topStudents.length ? topStudents.map((t, i) => `
            <div class="receipt-row">
              <span>${i + 1}. ${esc(t.full_name)} <small class="mono text-muted">#${esc(t.barcode)}</small></span>
              <span class="badge badge-emerald">${t.avg_pct}% (${t.exams_cnt} امتحان)</span>
            </div>
          `).join("") : `<p class="fs-12 text-muted" style="margin:0">ارصد درجات امتحانات عشان يظهرلك أوائل الطلاب هنا.</p>`}
        </div>

        <div class="card">
          <h3 class="section-title mb-8">تصدير ومشاركة تقارير CSV</h3>
          <div style="display:flex;flex-direction:column;gap:8px">
            <button id="csvStudents" class="btn btn-secondary btn-sm" style="width:100%" type="button">📤 مشاركة كشف الطلاب (CSV)</button>
            <button id="csvAttendance" class="btn btn-secondary btn-sm" style="width:100%" type="button">📤 مشاركة حضور شهر ${esc(month)} (CSV)</button>
            <button id="csvPayments" class="btn btn-secondary btn-sm" style="width:100%" type="button">📤 مشاركة مدفوعات شهر ${esc(month)} (CSV)</button>
          </div>
        </div>
      </div>
    `;

    elScreenRoot.querySelector("#repMonthInp").addEventListener("change", (e) => {
      State.reportMonth = e.target.value || currentMonthStr();
      renderReportsScreen();
    });

    const toCsv = (headers, rows) => {
      const q = (v) => `"${String(v === null || v === undefined ? "" : v).replace(/"/g, '""')}"`;
      return [headers.map(q).join(",")].concat(rows.map((r) => r.map(q).join(","))).join("\n");
    };

    elScreenRoot.querySelector("#csvStudents").addEventListener("click", () => {
      const rows = Native.query("SELECT s.barcode, s.full_name, s.phone, s.guardian_phone, g.name AS grp, s.status FROM students s LEFT JOIN groups g ON g.id = s.group_id ORDER BY s.full_name ASC", []);
      const csv = toCsv(["الباركود", "الاسم", "الموبايل", "ولي الأمر", "المجموعة", "الحالة"], rows.map((r) => [r.barcode, r.full_name, r.phone, r.guardian_phone, r.grp, r.status]));
      Native.shareText(csv);
    });

    elScreenRoot.querySelector("#csvAttendance").addEventListener("click", () => {
      const rows = Native.query(
        "SELECT l.lesson_date, l.title, s.barcode, s.full_name, a.status, a.method FROM attendance a JOIN lessons l ON l.id = a.lesson_id JOIN students s ON s.id = a.student_id WHERE l.lesson_date LIKE ? ORDER BY l.lesson_date DESC",
        [likeMonth]
      );
      const csv = toCsv(["التاريخ", "الحصة", "الباركود", "الطالب", "الحالة", "الطريقة"], rows.map((r) => [r.lesson_date, r.title, r.barcode, r.full_name, ATT_LABELS[r.status] || r.status, r.method]));
      Native.shareText(csv);
    });

    elScreenRoot.querySelector("#csvPayments").addEventListener("click", () => {
      const rows = Native.query(
        "SELECT p.receipt_number, p.billing_month, s.full_name, p.amount_due, p.amount_paid, p.remaining, p.status FROM payments p JOIN students s ON s.id = p.student_id WHERE p.billing_month = ? ORDER BY p.created_at DESC",
        [month]
      );
      const csv = toCsv(["رقم الإيصال", "الشهر", "الطالب", "المطلوب", "المدفوع", "المتبقي", "الحالة"], rows.map((r) => [r.receipt_number, r.billing_month, r.full_name, r.amount_due, r.amount_paid, r.remaining, r.status]));
      Native.shareText(csv);
    });
  }

  // ============================================================
  // 9. ANNOUNCEMENTS SCREEN
  // ============================================================
  function renderAnnouncementsScreen() {
    const list = State.announcements || [];
    // Mark all currently listed announcements as seen when visiting screen
    list.forEach((a) => { if (a && a.id) markSeenId(a.id); });

    elScreenRoot.innerHTML = `
      <div class="screen-anim">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <span class="fs-12 text-muted">إعلانات وعروض RWN Tech</span>
          <button id="annRefreshBtn" class="btn btn-xs btn-secondary" type="button">🔄 تحديث</button>
        </div>

        ${list.length ? list.map((a) => `
          <div class="card">
            ${a.imageUrl ? `<img src="${esc(a.imageUrl)}" alt="" class="ann-img" onerror="this.style.display='none'" />` : ""}
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">
              <strong style="font-size:15px">${esc(a.title)}</strong>
              ${a.requested ? `<span class="badge badge-emerald">تم الطلب ✓</span>` : `<span class="badge badge-sky">${esc(formatShortDate(a.publishedAt))}</span>`}
            </div>
            <p style="margin:0 0 12px;font-size:13px;color:var(--text-2);line-height:1.65;white-space:pre-line">${esc(a.description || "")}</p>
            ${a.requested ? "" : `<button class="btn btn-primary btn-sm" style="width:100%" data-req-ann="${esc(a.id)}" type="button">${esc(a.ctaLabel || "مهتم / اطلب الإضافة")}</button>`}
          </div>
        `).join("") : `
          <div class="empty-state">
            <h3>مفيش إعلانات حالياً</h3>
            <p>أول ما ينزل تحديث أو إضافة جديدة من RWN Tech هيوصلك إشعار فوراً.</p>
          </div>
        `}
      </div>
    `;

    elScreenRoot.querySelector("#annRefreshBtn").addEventListener("click", async () => {
      showSnack("جاري تحديث الإعلانات...", "");
      await refreshMobileStatus(false);
      renderAnnouncementsScreen();
    });

    elScreenRoot.querySelectorAll("[data-req-ann]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ann = list.find((x) => String(x.id) === btn.getAttribute("data-req-ann"));
        if (!ann) return;
        State.announcementQueue = [ann];
        showNextAnnouncementPopup();
      });
    });
  }

  // ============================================================
  // 10. SETTINGS SCREEN
  // ============================================================
  function renderSettingsScreen() {
    const p = State.profile || {};

    elScreenRoot.innerHTML = `
      <div class="screen-anim">
        <div class="callout callout-amber">
          <strong>تنبيه مهم عن بياناتك:</strong><br/>
          كل بيانات الطلاب والمجموعات والحضور والمدفوعات والامتحانات محفوظة <strong>محلياً على موبايلك فقط</strong> ومش مرفوعة على السيرفر. اعمل نسخة احتياطية بانتظام عشان متضيعش بياناتك لو غيرت الموبايل.
        </div>

        <div class="card">
          <h3 class="section-title mb-12">النسخ الاحتياطي والاستعادة</h3>
          <div class="btn-row">
            <button id="setExportBtn" class="btn btn-primary btn-sm" type="button">💾 تصدير نسخة (JSON)</button>
            <button id="setImportBtn" class="btn btn-secondary btn-sm" type="button">📥 استعادة نسخة</button>
          </div>
        </div>

        <div class="card">
          <h3 class="section-title mb-12">بيانات الحساب والسنتر</h3>
          <form id="profileForm">
            <div class="field">
              <label>الاسم بالكامل</label>
              <input id="spName" class="input" type="text" value="${esc(p.fullName || "")}" required />
            </div>
            <div class="field">
              <label>اسم السنتر / الأكاديمية</label>
              <input id="spCenter" class="input" type="text" value="${esc(p.centerName || "")}" required />
            </div>
            <div class="input-row">
              <div class="field">
                <label>المادة</label>
                <select id="spSubject" class="select">
                  ${SUBJECTS.map((s) => `<option value="${esc(s)}" ${p.subject === s ? "selected" : ""}>${esc(s)}</option>`).join("")}
                </select>
              </div>
              <div class="field">
                <label>المرحلة</label>
                <select id="spStage" class="select">
                  ${STAGES.map((s) => `<option value="${esc(s)}" ${p.educationalStage === s ? "selected" : ""}>${esc(s)}</option>`).join("")}
                </select>
              </div>
            </div>
            <div class="input-row">
              <div class="field">
                <label>المحافظة</label>
                <select id="spGov" class="select">
                  ${GOVERNORATES.map((g) => `<option value="${esc(g)}" ${p.governorate === g ? "selected" : ""}>${esc(g)}</option>`).join("")}
                </select>
              </div>
              <div class="field">
                <label>المدينة / المنطقة</label>
                <input id="spCity" class="input" type="text" value="${esc(p.city || "")}" />
              </div>
            </div>
            <div class="field">
              <label>عنوان السنتر</label>
              <input id="spAddr" class="input" type="text" value="${esc(p.centerAddress || "")}" />
            </div>
            <div class="field">
              <label>نبذة</label>
              <textarea id="spBio" class="textarea" rows="2">${esc(p.bio || "")}</textarea>
            </div>
            <button id="spSaveBtn" class="btn btn-primary" type="submit">حفظ تحديث البروفايل</button>
          </form>
        </div>

        <div class="card">
          <h3 class="section-title mb-8">الإشعارات والدعم</h3>
          <button id="setNotifBtn" class="btn btn-secondary mb-8" type="button">🔔 تفعيل إشعارات التطبيق</button>
          <button id="setWaBtn" class="btn btn-emerald mb-8" type="button">💬 تواصل مع الدعم واتساب</button>
          <div class="receipt-row"><span>إصدار التطبيق</span><strong class="mono">v${esc(Native.appVersion())}</strong></div>
          <div class="receipt-row"><span>معرف الجهاز</span><strong class="mono fs-12">${esc(Native.getDeviceId().slice(0, 18))}…</strong></div>
        </div>

        <div class="card" style="border-color:rgba(239,68,68,0.35)">
          <h3 class="section-title mb-8 text-rose">إدارة الجلسة والبيانات</h3>
          <button id="setLogoutBtn" class="btn btn-secondary mb-8" type="button">تسجيل الخروج (الاحتفاظ بالبيانات المحلية)</button>
          <button id="setWipeBtn" class="btn btn-danger" type="button">مسح كل البيانات المحلية نهائياً</button>
        </div>
      </div>
    `;

    elScreenRoot.querySelector("#setExportBtn").addEventListener("click", () => {
      const fn = Native.exportBackup();
      if (fn) showSnack(`تم حفظ النسخة في التنزيلات: ${fn}`, "ok");
      else showSnack("تعذر تصدير النسخة الاحتياطية", "err");
    });

    elScreenRoot.querySelector("#setImportBtn").addEventListener("click", () => {
      openModal(`
        <h3 style="margin:0 0 8px">استعادة نسخة احتياطية؟</h3>
        <p class="text-muted fs-12" style="margin:0 0 14px">استعادة ملف JSON هتستبدل البيانات المحلية الحالية ببيانات النسخة المختارة.</p>
        <div class="btn-row">
          <button id="impGo" class="btn btn-primary" type="button">اختار الملف</button>
          <button id="impNo" class="btn btn-secondary" type="button">إلغاء</button>
        </div>
      `, (m) => {
        m.querySelector("#impNo").addEventListener("click", closeModal);
        m.querySelector("#impGo").addEventListener("click", () => {
          closeModal();
          Native.importBackup();
        });
      });
    });

    elScreenRoot.querySelector("#profileForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = elScreenRoot.querySelector("#spSaveBtn");
      btn.disabled = true;
      btn.textContent = "جاري الحفظ...";
      const payload = {
        fullName: elScreenRoot.querySelector("#spName").value.trim(),
        centerName: elScreenRoot.querySelector("#spCenter").value.trim(),
        subject: elScreenRoot.querySelector("#spSubject").value,
        educationalStage: elScreenRoot.querySelector("#spStage").value,
        governorate: elScreenRoot.querySelector("#spGov").value,
        city: elScreenRoot.querySelector("#spCity").value.trim(),
        centerAddress: elScreenRoot.querySelector("#spAddr").value.trim(),
        bio: elScreenRoot.querySelector("#spBio").value.trim()
      };
      const res = await API.request("PATCH", "/api/teacher/profile", payload);
      btn.disabled = false;
      btn.textContent = "حفظ تحديث البروفايل";

      if (res.status >= 200 && res.status < 300) {
        State.profile = Object.assign({}, State.profile || {}, payload);
        KV.set("profile_json", State.profile);
        showSnack("تم تحديث بيانات البروفايل بنجاح ✅", "ok");
      } else if (res.status === -1) {
        showSnack("تعديل البروفايل محتاج اتصال بالإنترنت عشان يتحدث على السيرفر", "warn");
      } else {
        showSnack((res.data && res.data.error) || "تعذر تحديث البروفايل", "err");
      }
    });

    elScreenRoot.querySelector("#setNotifBtn").addEventListener("click", () => Native.requestNotificationPermission());
    elScreenRoot.querySelector("#setWaBtn").addEventListener("click", () => Native.openExternal(WHATSAPP_URL));
    elScreenRoot.querySelector("#setLogoutBtn").addEventListener("click", confirmLogout);

    elScreenRoot.querySelector("#setWipeBtn").addEventListener("click", () => {
      openModal(`
        <h3 style="margin:0 0 8px" class="text-rose">تحذير: مسح كل البيانات!</h3>
        <p class="text-muted fs-12" style="margin:0 0 12px">هيتم مسح كل الطلاب والمجموعات والحصص والحضور والمدفوعات والامتحانات من الموبايل نهائياً ولا يمكن التراجع.</p>
        <div class="field">
          <label>اكتب كلمة <strong>مسح</strong> للتأكيد</label>
          <input id="wipeConfirmInp" class="input" type="text" placeholder="اكتب: مسح" />
        </div>
        <div class="btn-row">
          <button id="wipeYes" class="btn btn-danger" type="button">تأكيد المسح</button>
          <button id="wipeNo" class="btn btn-secondary" type="button">إلغاء</button>
        </div>
      `, (m) => {
        m.querySelector("#wipeNo").addEventListener("click", closeModal);
        m.querySelector("#wipeYes").addEventListener("click", () => {
          const v = m.querySelector("#wipeConfirmInp").value.trim();
          if (v !== "مسح") {
            showSnack("اكتب كلمة مسح بالضبط للتأكيد", "warn");
            return;
          }
          Native.batch([
            { sql: "DELETE FROM exam_results", params: [] },
            { sql: "DELETE FROM exams", params: [] },
            { sql: "DELETE FROM payments", params: [] },
            { sql: "DELETE FROM attendance", params: [] },
            { sql: "DELETE FROM lessons", params: [] },
            { sql: "DELETE FROM students", params: [] },
            { sql: "DELETE FROM groups", params: [] }
          ]);
          closeModal();
          showSnack("تم مسح جميع البيانات المحلية", "ok");
          navigateTo("home");
        });
      });
    });
  }

  // ---------- Window Bridge Callbacks (called by Java) ----------
  window.RWNBridge = {
    resolve(callbackId, status, bodyText) {
      const entry = pendingHttp.get(callbackId);
      if (!entry) return;
      clearTimeout(entry.timer);
      pendingHttp.delete(callbackId);
      let data = null;
      if (bodyText) {
        try { data = JSON.parse(bodyText); } catch (e) {}
      }
      entry.resolve({ status, data, raw: bodyText || "", offline: status === -1 });
    },

    onBack() {
      if (State.modalOpen) {
        closeModal();
        return "handled";
      }
      if (State.sheetOpen) {
        closeSheet();
        return "handled";
      }
      if (State.scannerActive) {
        stopCameraScanner();
        renderAttendanceScreen();
        return "handled";
      }
      if (!elAppShell.classList.contains("hidden") && State.screen !== "home") {
        navigateTo("home");
        return "handled";
      }
      return "";
    },

    openTab(tab) {
      if (!Native.getToken()) return;
      closeSheet();
      closeModal();
      navigateTo(tab || "home");
    },

    onResume() {
      if (Native.getToken()) {
        refreshMobileStatus(true);
      }
    },

    onBackupImported(ok, message) {
      showSnack(message || (ok ? "تمت الاستعادة بنجاح" : "فشلت الاستعادة"), ok ? "ok" : "err");
      if (ok && !elAppShell.classList.contains("hidden")) {
        State.profile = KV.getJson("profile_json", State.profile);
        renderCurrentScreen();
      }
    }
  };

  // ---------- Bootstrap ----------
  function init() {
    const token = Native.getToken();
    if (!token) {
      const onbDone = KV.get("onboarding_done", "0") === "1";
      if (onbDone) showAuthGate("login");
      else showOnboardingGate();
    } else {
      enterAppShell();
      refreshMobileStatus(true);
    }
    Native.ready();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
