(() => {
  "use strict";

  /* =========================================================
     1. HELPERS & FORMATTERS
     ========================================================= */
  const $ = (s) => document.querySelector(s);
  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));

  const pad = (n) => String(n).padStart(2, "0");
  const ds = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const pd = (s) => {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  const add = (s, n) => {
    const d = pd(s);
    d.setDate(d.getDate() + n);
    return ds(d);
  };
  const diff = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
  const TODAY = ds(new Date());

  const inr = (n) => (n < 0 ? "−" : "") + "₹" + Math.abs(Math.round(n)).toLocaleString("en-IN");
  const fd = (s) => pd(s).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const wd = (s) => pd(s).toLocaleDateString("en-IN", { weekday: "short" });
  const now = () => {
    const d = new Date();
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  const pct = (x) => Math.round(x * 100) + "%";

  /* =========================================================
     2. DEFAULT DOMAIN CONFIGURATION & SETTINGS
     ========================================================= */
  const DEFAULT_SETTINGS = {
    hotelName: "K Hotels",
    subtitle: "",
    address: "24 Lavelle Road, Bengaluru, Karnataka 560001",
    phone: "+91 80 4120 8890",
    email: "desk@khotels.in",
    gstin: "29AABCH4821K1Z5",
    logo: "",
    checkInTime: "14:00",
    checkOutTime: "11:00",
    earlyCheckInFee: 2000,
    lateCheckOutFee: 2000,
    discountApprovalPct: 0,
    tax: {
      zeroMax: 1000,
      midMax: 7500,
      midPct: 5,
      highPct: 18,
      extraPct: 18
    },
    roomTypes: {
      DLX: { name: "Deluxe King", rate: 6500, cap: 2 },
      PRT: { name: "Premier Twin", rate: 8200, cap: 3 },
      JST: { name: "Junior Suite", rate: 12500, cap: 3 },
      STE: { name: "Signature Suite", rate: 18000, cap: 4 }
    },
    idTypes: [
      "Aadhaar Card",
      "PAN Card",
      "Voter ID Card",
      "Passport",
      "Driving Licence",
      "Government-issued Photo ID",
      "College-issued Photo ID (where accepted)",
      "Others"
    ]
  };

  const DEFAULT_STAFF = [
    { id: "ST101", name: "Meera Nair", role: "owner", pin: "1234", active: true },
    { id: "ST102", name: "Rohan Sharma", role: "frontdesk", pin: "2345", active: true },
    { id: "ST103", name: "Kavya Iyer", role: "frontdesk", pin: "3456", active: true },
    { id: "ST104", name: "Arjun Das", role: "housekeeping", pin: "4567", active: true }
  ];

  const ROLE_LABELS = {
    owner: "Owner / Manager",
    frontdesk: "Front Desk",
    housekeeping: "Housekeeping"
  };

  const SRC = [
    "Direct", "Direct", "Walk-in",
    "Booking.com", "Booking.com",
    "Expedia", "MakeMyTrip", "Agoda", "Corporate"
  ];
  const OTA = ["Booking.com", "Expedia", "MakeMyTrip", "Agoda"];
  const METH = ["UPI", "Card", "Cash", "Bank transfer", "OTA prepaid"];
  const HK = {
    clean: "Clean",
    inspected: "Inspected",
    dirty: "Dirty",
    ooo: "Out of order"
  };

  const getTY = () => (S && S.settings && S.settings.roomTypes) || DEFAULT_SETTINGS.roomTypes;
  const getIdTypes = () => (S && S.settings && Array.isArray(S.settings.idTypes) && S.settings.idTypes.length)
    ? S.settings.idTypes
    : DEFAULT_SETTINGS.idTypes;
  const getExtras = () => [
    ["Airport transfer", 1800],
    ["Laundry", 650],
    ["Extra bed", 1500],
    ["Early check-in", Number(S?.settings?.earlyCheckInFee ?? 2000)],
    ["Late check-out", Number(S?.settings?.lateCheckOutFee ?? 2000)]
  ];

  /* =========================================================
     3. FOLIO ENGINE (DISCOUNTS, DEPOSITS, REFUNDS, CANCELLATION/NO-SHOW)
     ========================================================= */
  function fol(b, settingsOverride) {
    const cfg = settingsOverride || (typeof S !== "undefined" && S && S.settings) || DEFAULT_SETTINGS;
    const taxCfg = cfg.tax || DEFAULT_SETTINGS.tax;
    const n = Math.max(1, diff(b.ci, b.co));
    const isCancelledOrNoShow = b.status === "cancelled" || b.status === "noshow";

    const grossRoom = isCancelledOrNoShow ? 0 : b.rate * n;
    const rawDiscounts = Array.isArray(b.discounts) ? b.discounts : [];
    const discountAmt = isCancelledOrNoShow
      ? 0
      : Math.min(
          grossRoom,
          rawDiscounts.reduce((sum, d) => {
            const val = d.type === "pct" ? Math.round((grossRoom * Number(d.val || 0)) / 100) : Math.round(Number(d.val || 0));
            return sum + Math.max(0, val);
          }, 0)
        );
    const room = Math.max(0, grossRoom - discountAmt);
    const penaltyFee = isCancelledOrNoShow ? Math.max(0, Number(b.penaltyFee || 0)) : 0;
    const ex = (b.extras || []).reduce((a, e) => a + Number(e.amt || 0), 0);

    const effNightly = n ? room / n : 0;
    const tr =
      room === 0
        ? 0
        : effNightly <= Number(taxCfg.zeroMax ?? 1000)
        ? 0
        : effNightly <= Number(taxCfg.midMax ?? 7500)
        ? Number(taxCfg.midPct ?? 5) / 100
        : Number(taxCfg.highPct ?? 18) / 100;
    const er = Number(taxCfg.extraPct ?? 18) / 100;

    const tax = Math.round(room * tr + (ex + penaltyFee) * er);
    const tot = room + penaltyFee + ex + tax;

    const payments = b.payments || [];
    const paid = payments.reduce((a, p) => a + Number(p.amt || 0), 0);
    const deposits = payments
      .filter((p) => p.amt > 0 && (p.kind === "deposit" || p.kind === "security"))
      .reduce((a, p) => a + Number(p.amt || 0), 0);
    const securityHeld = payments
      .filter((p) => p.kind === "security")
      .reduce((a, p) => a + Number(p.amt || 0), 0);
    const refunds = payments
      .filter((p) => p.amt < 0)
      .reduce((a, p) => a + Math.abs(Number(p.amt || 0)), 0);

    return {
      n,
      grossRoom,
      discountAmt,
      room,
      penaltyFee,
      ex,
      tr,
      er,
      tax,
      tot,
      paid,
      deposits,
      securityHeld,
      refunds,
      bal: tot - paid
    };
  }

  /* =========================================================
     4. SEEDING, STATE & ROLE SESSION
     ========================================================= */
  function seed() {
    let s = 20261204;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const pick = (a) => a[Math.floor(r() * a.length)];

    const settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    const staff = JSON.parse(JSON.stringify(DEFAULT_STAFF));
    const TY = settings.roomTypes;

    const IF = [
      "Aarav", "Ananya", "Rohan", "Priya", "Vikram", "Meera", "Kabir", "Isha", "Arjun",
      "Diya", "Karan", "Nisha", "Siddharth", "Tara", "Aditya", "Kavya", "Rahul", "Sneha"
    ];
    const IL = [
      "Sharma", "Iyer", "Mehta", "Kapoor", "Reddy", "Nair", "Bose",
      "Malhotra", "Desai", "Banerjee", "Gupta", "Menon", "Rao", "Pillai"
    ];
    const IC = [
      "Mumbai", "Bengaluru", "Delhi", "Pune", "Chennai",
      "Hyderabad", "Kolkata", "Ahmedabad", "Jaipur", "Kochi"
    ];
    const FF = [
      "James", "Emma", "Lucas", "Sofia", "Hiro", "Yuki",
      "Omar", "Layla", "Daniel", "Chloe", "Mateo", "Elena"
    ];
    const FL = [
      "Carter", "Muller", "Tanaka", "Haddad", "Rossi",
      "Laurent", "Garcia", "Okafor", "Lindqvist", "Novak"
    ];
    const FC = [
      ["London", "UK"], ["Berlin", "Germany"], ["Tokyo", "Japan"], ["Dubai", "UAE"],
      ["Paris", "France"], ["Singapore", "Singapore"], ["New York", "USA"], ["Sydney", "Australia"]
    ];
    const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ";

    const guests = [];
    for (let i = 0; i < 72; i++) {
      const ind = r() < 0.7;
      const name = ind ? `${pick(IF)} ${pick(IL)}` : `${pick(FF)} ${pick(FL)}`;
      const c = ind ? [pick(IC), "India"] : pick(FC);
      const dig = () => Math.floor(r() * 10);
      const panPrefix = Array.from({ length: 5 }, () => ALPHA[Math.floor(r() * ALPHA.length)]).join("");
      const panSuffix = ALPHA[Math.floor(r() * ALPHA.length)];

      guests.push({
        id: "G" + (1001 + i),
        name,
        phone: ind
          ? `+91 9${Array.from({ length: 4 }, dig).join("")} ${Array.from({ length: 5 }, dig).join("")}`
          : `+${pick(["44", "49", "81", "971", "33", "65", "1", "61"])} ${Array.from({ length: 9 }, dig).join("")}`,
        email: name.toLowerCase().replace(" ", ".") + "@" + pick(["gmail.com", "outlook.com", "yahoo.com", "company.com"]),
        city: c[0],
        country: c[1],
        idType: ind ? pick(["PAN Card", "Driving Licence", "Voter ID Card"]) : "Passport",
        idNo: ind
          ? `${panPrefix}${1000 + Math.floor(r() * 9000)}${panSuffix}`
          : `P${Math.floor(1e6 + r() * 9e6)}`,
        vip: r() < 0.1,
        notes: ""
      });
    }

    const plan = {
      1: ["DLX", "DLX", "DLX", "DLX", "DLX", "DLX"],
      2: ["DLX", "DLX", "DLX", "PRT", "PRT", "PRT"],
      3: ["PRT", "PRT", "PRT", "PRT", "JST", "JST"],
      4: ["PRT", "PRT", "JST", "JST", "STE", "STE"]
    };

    const rooms = [];
    for (const f of [1, 2, 3, 4]) {
      plan[f].forEach((t, i) => rooms.push({ no: `${f}0${i + 1}`, floor: f, type: t, hk: "clean", note: "" }));
    }

    const bookings = [];
    let id = 10240;

    rooms.forEach((rm) => {
      const ooo = rm.no === "206";
      if (ooo) {
        rm.hk = "ooo";
        rm.note = "Bathroom re-tiling, back in service in 5 days";
      }
      let d = add(TODAY, -34 + Math.floor(r() * 4));
      let prevDue = false;

      while (diff(TODAY, d) < 30) {
        d = add(d, r() < 0.45 ? 0 : 1 + Math.floor(r() * 3));
        if (ooo && diff(TODAY, d) > -4 && diff(TODAY, d) < 5) {
          d = add(TODAY, 5);
          continue;
        }
        const n = 1 + Math.floor(r() * (rm.type === "STE" ? 3 : 4));
        const T = TY[rm.type];
        const src = pick(SRC);
        const rate = Math.round((T.rate * (0.88 + r() * 0.24)) / 50) * 50;
        const b = {
          id: "KH" + id++,
          guest: pick(guests).id,
          room: rm.no,
          ci: d,
          co: add(d, n),
          adults: 1 + Math.floor(r() * Math.min(2, T.cap)),
          children: r() < 0.18 ? 1 : 0,
          source: src,
          rate,
          status: "reserved",
          payments: [],
          extras: [],
          discounts: [],
          splits: null,
          groupId: "",
          groupName: "",
          penaltyFee: 0,
          cancelReason: "",
          note: "",
          created: add(d, -Math.floor(2 + r() * 35)),
          inAt: "",
          outAt: ""
        };

        if (b.co < TODAY) b.status = "out";
        else if (b.ci < TODAY) b.status = b.co === TODAY && r() < 0.35 ? "out" : "in";
        else if (b.ci === TODAY) b.status = !prevDue && r() < 0.3 ? "in" : "reserved";
        else if (r() < 0.06) b.status = "cancelled";

        prevDue = b.co === TODAY && b.status === "in";

        if (b.status === "in" || b.status === "out") {
          b.inAt = `${b.ci} ${pad(13 + Math.floor(r() * 7))}:${pad(Math.floor(r() * 60))}`;
          if (r() < 0.3) {
            const e = pick(getExtras());
            b.extras.push({ item: e[0], amt: e[1], at: b.ci });
          }
        }
        if (b.status === "out") {
          b.outAt = `${b.co} ${pad(8 + Math.floor(r() * 4))}:${pad(Math.floor(r() * 60))}`;
        }

        const f = fol(b, settings);
        if (OTA.includes(src) && r() < 0.5) {
          b.payments.push({ amt: f.tot, kind: "payment", method: "OTA prepaid", at: b.created, ref: "Virtual card" });
        } else if (b.status === "out") {
          b.payments.push({ amt: f.tot, kind: "payment", method: pick(["UPI", "Card", "Card", "Cash", "Bank transfer"]), at: b.co, ref: "" });
        } else if (b.status === "in") {
          b.payments.push({
            amt: r() < 0.5 ? f.tot : Math.round(f.tot * 0.3),
            kind: r() < 0.5 ? "payment" : "deposit",
            method: pick(["UPI", "Card", "Cash"]),
            at: b.ci,
            ref: ""
          });
        } else if (b.status === "reserved" && r() < 0.6) {
          b.payments.push({ amt: b.rate, kind: "deposit", method: pick(["UPI", "Card", "Bank transfer"]), at: b.created, ref: "Advance deposit" });
        }

        bookings.push(b);
        d = b.co;
      }
    });

    rooms.forEach((rm) => {
      if (rm.hk === "ooo") return;
      const inh = bookings.find((b) => b.room === rm.no && b.status === "in");
      const left = bookings.find((b) => b.room === rm.no && b.status === "out" && b.co === TODAY);
      rm.hk = inh ? (r() < 0.5 ? "clean" : "dirty") : left ? "dirty" : r() < 0.65 ? "inspected" : "clean";
    });

    return {
      v: 3,
      day: TODAY,
      settings,
      staff,
      rooms,
      guests,
      bookings,
      cashDrawer: { date: TODAY, openingFloat: 5000 },
      shiftCloses: [],
      nightAudits: [],
      auditLog: [],
      seq: id,
      gseq: 1073,
      grpSeq: 101
    };
  }

  const KEY = "khotels-desk-v1";
  const LEGACY_KEYS = ["kgroup-desk-v1", "haven-frontdesk-v3"];
  const SESSION_KEY = "khotels-staff-session-v1";
  let S = null;
  try {
    const rawSaved = localStorage.getItem(KEY) || LEGACY_KEYS.map((k) => localStorage.getItem(k)).find(Boolean);
    S = JSON.parse(rawSaved || "null");
  } catch (e) {
    S = null;
  }
  if (!S || S.v !== 3 || !Array.isArray(S.rooms) || !Array.isArray(S.bookings)) {
    S = seed();
  }
  S.settings = { ...DEFAULT_SETTINGS, ...(S.settings || {}), tax: { ...DEFAULT_SETTINGS.tax, ...(S.settings?.tax || {}) } };
  if (/^(haven|k\s*group|k\s*hotel)$/i.test(String(S.settings.hotelName || "").trim())) {
    S.settings.hotelName = "K Hotels";
  }
  if (/^(front\s*desk|haven\s*boutique)/i.test(String(S.settings.subtitle || "").trim())) {
    S.settings.subtitle = "";
  }
  if (["desk@havenhotel.in", "desk@kgroup.in"].includes(String(S.settings.email || "").toLowerCase())) {
    S.settings.email = "desk@khotels.in";
  }
  if (!Array.isArray(S.staff) || !S.staff.length) S.staff = JSON.parse(JSON.stringify(DEFAULT_STAFF));
  if (!S.cashDrawer) S.cashDrawer = { date: TODAY, openingFloat: 5000 }; else S.cashDrawer.date = TODAY;
  if (!Array.isArray(S.shiftCloses)) S.shiftCloses = [];
  if (!Array.isArray(S.nightAudits)) S.nightAudits = [];
  if (!Array.isArray(S.auditLog)) S.auditLog = [];

  const USE_SUPABASE = document.body?.dataset?.auth === "supabase";
  let sbAuthError = "";
  let currentStaffId = "";
  if (!USE_SUPABASE) {
    try {
      currentStaffId = sessionStorage.getItem(SESSION_KEY) || "";
    } catch (e) {
      currentStaffId = "";
    }
  }
  let selectedLoginId = S.staff[0]?.id || "";

  const currentUser = () => S.staff.find((u) => u.id === currentStaffId && u.active !== false) || null;
  // Master switch: false grants every signed-in staff category full Owner-level access.
  // Flip to true whenever you want to re-enable Owner / Front Desk / Housekeeping restrictions.
  const ENFORCE_ROLE_RESTRICTIONS = false;
  const isOwner = () => currentUser()?.role === "owner";
  const hasOwnerAccess = () => Boolean(currentUser()) && (!ENFORCE_ROLE_RESTRICTIONS || isOwner());
  const isFrontDeskOrOwner = () => Boolean(currentUser()) && (!ENFORCE_ROLE_RESTRICTIONS || ["owner", "frontdesk"].includes(currentUser()?.role));
  const isHousekeeping = () => ENFORCE_ROLE_RESTRICTIONS && currentUser()?.role === "housekeeping";
  const canAccessSettings = () => hasOwnerAccess();

  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
    } catch (e) {
      toast("Could not save changes in this browser", false);
    }
  };

  const hist = [];
  const ui = { rackStart: add(TODAY, -2), resTab: "all", roomF: "all", q: "" };
  let pendingIdFile = null;

  const fmtBytes = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);

  function compressImage(file, maxW = 1200) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxW / img.width);
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.78));
        };
        img.onerror = () => resolve("");
        img.src = reader.result;
      };
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
  }

  function handleIdFileInput(file, metaEl, targetCallback) {
    if (!file) {
      pendingIdFile = null;
      if (metaEl) metaEl.textContent = "Image or PDF (optional)";
      if (targetCallback) targetCallback(null);
      return;
    }
    const doc = { name: file.name, type: file.type || "application/octet-stream", size: file.size, dataUrl: "" };
    pendingIdFile = doc;
    if (metaEl) metaEl.textContent = `Reading ${file.name} (${fmtBytes(file.size)})…`;

    if (file.type.startsWith("image/") && file.size > 500 * 1024) {
      compressImage(file).then((dataUrl) => {
        if (pendingIdFile !== doc) return;
        doc.dataUrl = dataUrl;
        doc.type = "image/jpeg";
        if (metaEl) metaEl.textContent = dataUrl ? `${file.name} (compressed)` : `${file.name} (filename saved)`;
        if (targetCallback) targetCallback(doc);
      });
    } else if (file.size <= 750 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        if (pendingIdFile !== doc) return;
        doc.dataUrl = typeof reader.result === "string" ? reader.result : "";
        if (metaEl) metaEl.textContent = `${file.name} (${fmtBytes(file.size)}) — attached`;
        if (targetCallback) targetCallback(doc);
      };
      reader.onerror = () => {
        if (pendingIdFile !== doc) return;
        if (metaEl) metaEl.textContent = `${file.name} (filename saved)`;
        if (targetCallback) targetCallback(doc);
      };
      reader.readAsDataURL(file);
    } else {
      if (metaEl) metaEl.textContent = `${file.name} (${fmtBytes(file.size)}) — filename saved`;
      if (targetCallback) targetCallback(doc);
    }
  }

  /* =========================================================
     5. BUSINESS RULES & HELPERS
     ========================================================= */
  const gst = (id) =>
    S.guests.find((g) => g.id === id) || {
      id: "",
      name: "Unknown guest",
      phone: "",
      email: "",
      city: "",
      country: "",
      idType: "",
      idNo: "",
      vip: false,
      notes: ""
    };
  const rm = (no) => S.rooms.find((r) => r.no === no);
  const bk = (id) => S.bookings.find((b) => b.id === id);
  const live = (b) => b.status !== "cancelled" && b.status !== "noshow";
  const sur = (n) => n.trim().split(/\s+/).slice(-1)[0] || n;
  const sellable = () => S.rooms.filter((r) => r.hk !== "ooo").length;
  const floorsList = () => [...new Set(S.rooms.map((r) => Number(r.floor)))].sort((a, b) => b - a);

  function day(d) {
    const bs = S.bookings.filter((b) => live(b) && b.ci <= d && d < b.co);
    const rev = bs.reduce((a, b) => a + b.rate, 0);
    const av = sellable();
    return {
      sold: bs.length,
      av,
      occ: av ? bs.length / av : 0,
      rev,
      adr: bs.length ? rev / bs.length : 0,
      revpar: av ? rev / av : 0,
      pax: bs.reduce((a, b) => a + b.adults + b.children, 0)
    };
  }

  function rstate(r) {
    if (r.hk === "ooo") return { k: "ooo", label: "Out of order" };
    const cur = S.bookings.find((b) => b.room === r.no && b.status === "in");
    const arr = S.bookings.find((b) => b.room === r.no && b.status === "reserved" && b.ci <= TODAY);
    if (cur) return cur.co <= TODAY ? { k: "due", label: "Due out", b: cur, arr } : { k: "occ", label: "Occupied", b: cur };
    if (arr) return { k: "arr", label: "Arriving", b: arr };
    return { k: "vac", label: "Vacant" };
  }

  const free = (ci, co, type, except) =>
    S.rooms.filter(
      (r) =>
        r.hk !== "ooo" &&
        (!type || r.type === type) &&
        !S.bookings.some((b) => b.id !== except && live(b) && b.room === r.no && b.ci < co && ci < b.co)
    );

  const stPill = (b) => {
    const labelMap = {
      reserved: b.ci <= TODAY ? "Arriving" : "Reserved",
      in: b.co <= TODAY ? "Due out" : "In house",
      out: "Checked out",
      cancelled: "Cancelled",
      noshow: "No-show"
    };
    return `<span class="pill p-${b.status}">${labelMap[b.status] || esc(b.status)}</span>`;
  };

  function gStats(g) {
    const bs = S.bookings.filter((b) => b.guest === g.id && live(b));
    return {
      bs,
      stays: bs.length,
      nights: bs.reduce((a, b) => a + Math.max(1, diff(b.ci, b.co)), 0),
      spend: bs.filter((b) => b.status !== "reserved").reduce((a, b) => a + fol(b).tot, 0),
      last: bs.map((b) => b.ci).sort().pop()
    };
  }

  let toastTimer;
  function toast(msg, showUndo = true) {
    $("#tmsg").textContent = msg;
    const btn = $('#toast [data-act="undo"]');
    if (btn) btn.style.display = showUndo && hist.length ? "" : "none";
    $("#toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("#toast").classList.remove("show"), 5000);
  }

  function mutate(fn, msg) {
    hist.push(JSON.stringify(S));
    if (hist.length > 30) hist.shift();
    fn();
    const u = currentUser();
    if (u && msg) {
      S.auditLog.unshift({
        at: `${TODAY} ${now()}`,
        staff: u.name,
        role: ROLE_LABELS[u.role] || u.role,
        action: msg
      });
      if (S.auditLog.length > 150) S.auditLog.length = 150;
    }
    save();
    applyBranding();
    render();
    if (msg) toast(msg, true);
  }

  function exportCsv() {
    if (!S.bookings.length) {
      toast("No reservations to export yet", false);
      return;
    }
    const TY = getTY();
    const headers = [
      "Booking ID", "Group", "Guest", "Phone", "Email", "Room", "Room Type",
      "Check-in", "Check-out", "Nights", "Source", "Nightly Rate",
      "Discount", "Total (incl. GST)", "Paid", "Balance", "Status", "Note"
    ];
    const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = S.bookings.map((b) => {
      const g = gst(b.guest);
      const r = rm(b.room);
      const f = fol(b);
      return [
        b.id, b.groupName || "", g.name, g.phone, g.email, b.room, r && TY[r.type] ? TY[r.type].name : "",
        b.ci, b.co, f.n, b.source, b.rate,
        f.discountAmt, f.tot, f.paid, f.bal, b.status, b.note
      ].map(cell).join(",");
    });
    const csv = [headers.map(cell).join(","), ...rows].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${S.settings.hotelName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-reservations-${TODAY}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast("Reservations exported to CSV", false);
  }

  /* =========================================================
     6. BRANDING & STAFF LOGIN GATE
     ========================================================= */
  const BRAND_LOGOS = {
    favicon: document.querySelector('link[rel="icon"]')?.href || "K@0.5x.png",
    mark: document.querySelector('link[rel="apple-touch-icon"]')?.href || "K@1x.png",
    lockup: "K%20Hotels@1x.png",
    print: "K%20Hotels@2x.png"
  };

  function logoHtml(variant = "mark", cls = "") {
    const src = S.settings.logo || BRAND_LOGOS[variant] || BRAND_LOGOS.mark;
    return `<img${cls ? ` class="${cls}"` : ""} src="${src}" alt="${esc(S.settings.hotelName)} logo">`;
  }

  function applyBranding() {
    const sub = String(S.settings.subtitle || "").trim();
    document.title = sub ? `${S.settings.hotelName} — ${sub}` : S.settings.hotelName;
    const bn = $("#brandName");
    const bs = $("#brandSub");
    const bl = $("#brandLogo");
    if (bn) bn.textContent = S.settings.hotelName;
    if (bs) {
      bs.textContent = sub;
      bs.style.display = sub ? "" : "none";
    }
    if (bl) bl.innerHTML = logoHtml();

    const u = currentUser();
    const sf = $("#sideFoot");
    if (sf) {
      if (u) {
        sf.innerHTML = `<div class="user-box">
          <div class="u-row">
            <div><b>${esc(u.name)}</b><span>${esc(ROLE_LABELS[u.role] || u.role)}</span></div>
            <div style="display:flex;gap:6px">
              ${USE_SUPABASE ? "" : '<button type="button" class="btn sm ghost" data-act="mypin" title="Change your PIN">PIN</button>'}
              <button type="button" class="btn sm" data-act="logout">${USE_SUPABASE ? "Sign out" : "Switch"}</button>
            </div>
          </div>
          <div style="font-size:12px">${esc(S.settings.hotelName)} · ${USE_SUPABASE ? "Cloud synced" : "Local storage"}</div>
        </div>`;
      } else {
        sf.textContent = `${S.settings.hotelName} · Sign in required`;
      }
    }

    // Role visibility on nav & top bar
    document.querySelectorAll("#nav a").forEach((a) => {
      const r = a.dataset.r;
      if (!u) {
        a.style.display = "none";
        return;
      }
      if (hasOwnerAccess()) a.style.display = "";
      else if (u.role === "frontdesk") a.style.display = r === "settings" && !canAccessSettings() ? "none" : "";
      else a.style.display = ["dashboard", "rooms"].includes(r) || (r === "settings" && canAccessSettings()) ? "" : "none";
    });

    const hkMode = !u || isHousekeeping();
    if ($("#topSearchWrap")) $("#topSearchWrap").style.display = hkMode ? "none" : "";
    if ($("#btnGroupNew")) $("#btnGroupNew").style.display = hkMode ? "none" : "";
    if ($("#btnNewRes")) $("#btnNewRes").style.display = hkMode ? "none" : "";
  }

  function renderLoginGate() {
    const gate = $("#loginGate");
    const u = currentUser();
    if (u) {
      gate.classList.remove("show");
      gate.innerHTML = "";
      return;
    }

    const headHtml = S.settings.logo
      ? `<div class="login-head">
          ${logoHtml("mark")}
          <div>
            <b id="loginTitle" style="font:600 18px/1.1 'Inter Tight',sans-serif;display:block">${esc(S.settings.hotelName)}</b>
            <span class="mute" style="font-size:13px">${USE_SUPABASE ? "Staff sign-in" : "Staff sign-in · Select your profile"}</span>
          </div>
        </div>`
      : `<div class="login-head centered">
          ${logoHtml("lockup", "login-logo")}
          <span id="loginTitle" class="mute" style="font-size:13px">${USE_SUPABASE ? "Staff sign-in" : "Staff sign-in · Select your profile"}</span>
        </div>`;

    if (USE_SUPABASE) {
      const authState = window.KHotelsAuthState || "loading";
      if (authState === "loading") {
        gate.innerHTML = `
          <div class="login-card">
            ${headHtml}
            <p class="note" style="text-align:center;margin:0">Checking staff session…</p>
          </div>`;
        gate.classList.add("show");
        return;
      }

      if (authState === "error") {
        gate.innerHTML = `
          <div class="login-card">
            ${headHtml}
            <p class="err" id="login-err" style="margin:0">${esc(sbAuthError || "Could not load your staff profile from Supabase.")}</p>
            <div class="acts" style="border:0;padding-top:4px">
              <button type="button" class="btn pri" data-act="logout" style="width:100%">Sign out &amp; try again</button>
            </div>
          </div>`;
        gate.classList.add("show");
        return;
      }

      gate.innerHTML = `
        <div class="login-card">
          ${headHtml}
          <form data-form="sb-login">
            <div class="fgrid">
              <label class="full">Staff email
                <input id="sb-email" type="email" required autocomplete="username" placeholder="name@khotels.in">
              </label>
              <label class="full">Password
                <input id="sb-pass" type="password" required autocomplete="current-password" placeholder="Enter your password">
              </label>
            </div>
            <p class="err" id="login-err">${esc(sbAuthError)}</p>
            <div class="acts" style="border:0;padding-top:4px">
              <button type="submit" class="btn pri" id="sb-login-btn" style="width:100%">Sign in</button>
            </div>
          </form>
        </div>`;
      gate.classList.add("show");
      setTimeout(() => $("#sb-email")?.focus(), 40);
      return;
    }

    const activeStaff = S.staff.filter((s) => s.active !== false);
    if (!activeStaff.some((s) => s.id === selectedLoginId)) {
      selectedLoginId = activeStaff[0]?.id || "";
    }
    const chosen = activeStaff.find((s) => s.id === selectedLoginId) || activeStaff[0];

    gate.innerHTML = `
      <div class="login-card">
        ${headHtml}

        <div class="staff-grid">
          ${activeStaff
            .map(
              (st) => `<button type="button" class="staff-opt ${st.id === selectedLoginId ? "on" : ""}" data-act="pickstaff" data-id="${st.id}">
                <b>${esc(st.name)}</b>
                <span class="role-badge r-${st.role}">${esc(ROLE_LABELS[st.role])}</span>
              </button>`
            )
            .join("")}
        </div>

        <form data-form="login">
          <label style="display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:500;color:var(--mute)">
            Staff PIN ${chosen ? `for ${esc(chosen.name)}` : ""}
            <input id="login-pin" type="password" inputmode="numeric" maxlength="6" required placeholder="Enter 4-digit PIN" autocomplete="off">
          </label>
          <p class="err" id="login-err"></p>
          <div class="acts" style="border:0;padding-top:4px">
            <button type="submit" class="btn pri" style="width:100%">Sign in</button>
          </div>
        </form>

        <p class="note" style="margin:0">Default PINs — Meera (Owner): <code>1234</code> · Rohan (Front Desk): <code>2345</code> · Kavya (Front Desk): <code>3456</code> · Arjun (Housekeeping): <code>4567</code></p>
      </div>`;
    gate.classList.add("show");
    setTimeout(() => $("#login-pin")?.focus(), 40);
  }

  /* =========================================================
     7. VIEWS
     ========================================================= */
  function vDashboard() {
    const TY = getTY();
    const hkOnly = isHousekeeping();
    const t = day(TODAY);
    const y = day(add(TODAY, -1));
    const arrP = S.bookings.filter((b) => b.status === "reserved" && b.ci <= TODAY);
    const arrD = S.bookings.filter((b) => b.status === "in" && b.ci === TODAY);
    const depP = S.bookings.filter((b) => b.status === "in" && b.co <= TODAY);
    const depD = S.bookings.filter((b) => b.status === "out" && b.co === TODAY);
    const inh = S.bookings.filter((b) => b.status === "in");
    const open = inh.reduce((a, b) => a + Math.max(0, fol(b).bal), 0);
    const dp = Math.round((t.occ - y.occ) * 100);
    const hk = Object.keys(HK).map((k) => [k, S.rooms.filter((r) => r.hk === k).length]);

    const floors = floorsList()
      .map(
        (f) => `<div class="fl"><div class="fl-l">Floor ${f}</div><div class="floor">${S.rooms
          .filter((r) => Number(r.floor) === f)
          .map((r) => {
            const s = rstate(r);
            const g = s.b ? gst(s.b.guest) : null;
            const rt = TY[r.type] ? TY[r.type].name : r.type;
            const act = hkOnly
              ? `data-act="go" data-h="rooms"`
              : s.k === "vac"
              ? `data-act="new" data-room="${r.no}"`
              : s.k === "ooo"
              ? `data-act="go" data-h="rooms"`
              : `data-act="bk" data-id="${s.b.id}"`;
            return `<button type="button" class="tile t-${s.k}" ${act} aria-label="Room ${r.no}, ${s.label}"><span class="no">${r.no}</span><span class="ty">${esc(rt)}</span><span class="gn">${g ? esc(sur(g.name)) + (s.k === "due" ? ", due out" : "") : s.label}</span>${r.hk !== "ooo" ? `<i class="hk hk-${r.hk}" title="${HK[r.hk]}"></i>` : ""}</button>`;
          })
          .join("")}</div></div>`
      )
      .join("");

    const li = (b, kind) => {
      const g = gst(b.guest);
      const r = rm(b.room);
      const rt = r && TY[r.type] ? TY[r.type].name : "";
      const n = Math.max(1, diff(b.ci, b.co));
      const done = kind === "ad" || kind === "dd";
      const btn =
        kind === "a"
          ? `<button type="button" class="btn sm acc" data-act="ci" data-id="${b.id}">Check in</button>`
          : kind === "d"
          ? `<button type="button" class="btn sm pri" data-act="co" data-id="${b.id}">Check out</button>`
          : `<span class="pill p-out">${kind === "ad" ? "In " + esc(b.inAt.slice(11)) : "Out " + esc(b.outAt.slice(11))}</span>`;
      return `<div class="li"><div><b data-act="bk" data-id="${b.id}">${esc(g.name)}${g.vip ? ' <span class="pill">VIP</span>' : ""}${b.groupName ? ` <span class="pill p-reserved">${esc(b.groupName)}</span>` : ""}</b><span>Room ${r ? r.no : b.room}, ${esc(rt)}, ${n} night${n > 1 ? "s" : ""}${done ? "" : ", " + esc(b.source)}${kind === "d" && fol(b).bal > 0 ? ", balance " + inr(fol(b).bal) : ""}</span></div>${btn}</div>`;
    };

    const fc = Array.from({ length: 14 }, (_, i) => {
      const d = add(TODAY, i);
      const o = day(d).occ;
      const w = [5, 6].includes(pd(d).getDay());
      return `<div class="${w ? "wk" : ""}"><small class="v">${pct(o)}</small><i style="height:${Math.max(2, o * 100)}%"></i><small class="${i % 2 ? "alt" : ""}">${i === 0 ? "Today" : wd(d).slice(0, 2) + " " + pd(d).getDate()}</small></div>`;
    }).join("");

    const kpiHtml = hkOnly
      ? `<div class="kpis kpis-8">
          <div class="kpi"><span>Occupancy</span><b>${pct(t.occ)}</b><em>${t.sold} of ${t.av} rooms</em></div>
          <div class="kpi"><span>Clean &amp; inspected</span><b>${S.rooms.filter((r) => r.hk === "clean" || r.hk === "inspected").length}</b><em>Ready rooms</em></div>
          <div class="kpi"><span>Dirty rooms</span><b>${S.rooms.filter((r) => r.hk === "dirty").length}</b><em>Needs cleaning</em></div>
          <div class="kpi"><span>Out of order</span><b>${S.rooms.filter((r) => r.hk === "ooo").length}</b><em>Maintenance</em></div>
          <div class="kpi"><span>Guests in house</span><b>${inh.reduce((a, b) => a + b.adults + b.children, 0)}</b><em>${inh.length} rooms</em></div>
          <div class="kpi"><span>Due out today</span><b>${depP.length}</b><em>Pending check-outs</em></div>
          <div class="kpi"><span>Today's arrivals</span><b>${arrP.length + arrD.length}</b><em>${arrD.length} in · ${arrP.length} pending</em></div>
          <div class="kpi"><span>Today's departures</span><b>${depP.length + depD.length}</b><em>${depD.length} out · ${depP.length} pending</em></div>
        </div>`
      : `<div class="kpis kpis-8">
          <div class="kpi"><span>Occupancy</span><b>${pct(t.occ)}</b><em>${dp >= 0 ? "+" : ""}${dp} pts vs last night</em></div>
          <div class="kpi"><span>ADR</span><b>${inr(t.adr)}</b><em>Average daily rate</em></div>
          <div class="kpi"><span>RevPAR</span><b>${inr(t.revpar)}</b><em>Per available room</em></div>
          <div class="kpi"><span>Room revenue tonight</span><b>${inr(t.rev)}</b><em>Before GST</em></div>
          <div class="kpi"><span>Guests in house</span><b>${inh.reduce((a, b) => a + b.adults + b.children, 0)}</b><em>${inh.length} rooms</em></div>
          <div class="kpi"><span>Open balances</span><b>${inr(open)}</b><em>In-house folios</em></div>
          <div class="kpi"><span>Today's arrivals</span><b>${arrP.length + arrD.length}</b><em>${arrD.length} in · ${arrP.length} pending</em></div>
          <div class="kpi"><span>Today's departures</span><b>${depP.length + depD.length}</b><em>${depD.length} out · ${depP.length} pending</em></div>
        </div>`;

    return `
      <div class="head">
        <div>
          <h1>${pct(t.occ)} occupied tonight</h1>
          <p class="sub">${t.sold} of ${t.av} sellable rooms sold. ${arrP.length} arrival${arrP.length === 1 ? "" : "s"} still to check in and ${depP.length} departure${depP.length === 1 ? "" : "s"} still to check out.</p>
        </div>
      </div>

      ${kpiHtml}

      <div class="dash">
        <section class="panel">
          <div class="board-h">
            <h2 style="margin:0">Room board</h2>
            <div class="legend">
              <span><i style="background:var(--ink)"></i>Occupied</span>
              <span><i style="background:var(--accs);border-color:var(--acc)"></i>Arriving</span>
              <span><i style="background:var(--ink);box-shadow:inset 0 0 0 2px var(--acc)"></i>Due out</span>
              <span><i></i>Vacant</span>
              <span><i style="background:var(--warn);border-radius:50%;border:0"></i>Dirty</span>
            </div>
          </div>
          ${floors}
        </section>

        ${
          hkOnly
            ? `<div class="col">
                <section class="panel">
                  <h2>Housekeeping</h2>
                  ${hk
                    .map(
                      ([k, n]) =>
                        `<div class="hbar"><span>${HK[k]}</span><div class="tr"><i style="width:${(n / Math.max(S.rooms.length, 1)) * 100}%;${k === "dirty" ? "background:var(--warn)" : ""}"></i></div><span class="num">${n}</span></div>`
                    )
                    .join("")}
                  <p class="note" style="margin:12px 0 0"><a class="btn sm pri" href="#rooms">Update room status</a></p>
                </section>
                <section class="panel">
                  <h2>Rooms needing attention</h2>
                  ${S.rooms
                    .filter((r) => r.hk === "dirty" || r.hk === "ooo")
                    .map(
                      (r) => `<div class="li"><div><b>Room ${r.no} · ${esc(TY[r.type]?.name || r.type)}</b><span>${HK[r.hk]}${r.note ? " — " + esc(r.note) : ""}</span></div><a class="btn sm" href="#rooms">Open</a></div>`
                    )
                    .join("") || '<p class="mute">All rooms clean or inspected.</p>'}
                </section>
              </div>`
            : `<div class="col">
                <section class="panel">
                  <h2>Arrivals<span class="cnt">${arrD.length} of ${arrP.length + arrD.length} in</span></h2>
                  ${arrP.map((b) => li(b, "a")).join("") + arrD.map((b) => li(b, "ad")).join("") || '<p class="mute">No arrivals today.</p>'}
                </section>
                <section class="panel">
                  <h2>Departures<span class="cnt">${depD.length} of ${depP.length + depD.length} out</span></h2>
                  ${depP.map((b) => li(b, "d")).join("") + depD.map((b) => li(b, "dd")).join("") || '<p class="mute">No departures today.</p>'}
                </section>
              </div>

              <section class="panel">
                <h2>Occupancy, next 14 days</h2>
                <div class="fc">${fc}</div>
                <p class="note" style="margin:10px 0 0">Blue bars are Friday and Saturday nights.</p>
              </section>

              <section class="panel">
                <h2>Housekeeping</h2>
                ${hk
                  .map(
                    ([k, n]) =>
                      `<div class="hbar"><span>${HK[k]}</span><div class="tr"><i style="width:${(n / Math.max(S.rooms.length, 1)) * 100}%;${k === "dirty" ? "background:var(--warn)" : ""}"></i></div><span class="num">${n}</span></div>`
                  )
                  .join("")}
                <p class="note" style="margin:12px 0 0"><a class="btn sm" href="#rooms">Open room status</a></p>
              </section>`
        }
      </div>`;
  }

  function vRack() {
    const TY = getTY();
    const st = ui.rackStart;
    const D = 14;
    const end = add(st, D);
    const ti = diff(st, TODAY);

    const head = `<div class="rk-row rk-hd"><div class="rk-l"><b>Room</b><span>Occupancy</span></div><div class="rk-days">${Array.from(
      { length: D },
      (_, i) => {
        const d = add(st, i);
        return `<div class="${d === TODAY ? "td" : ""}">${wd(d)}<b>${pd(d).getDate()}</b>${pct(day(d).occ)}</div>`;
      }
    ).join("")}</div></div>`;

    const rows = [...new Set(S.rooms.map((r) => Number(r.floor)))]
      .sort((a, b) => a - b)
      .map(
        (f) =>
          `<div class="rk-row"><div class="rk-fl">Floor ${f}</div></div>` +
          S.rooms
            .filter((r) => Number(r.floor) === f)
            .map((r) => {
              const bars = S.bookings
                .filter((b) => b.status === "in" && b.room === r.no && b.ci < end && b.co > st)
                .map((b) => {
                  const a = Math.max(0, diff(st, b.ci));
                  const z = Math.min(D, diff(st, b.co));
                  const g = gst(b.guest);
                  return `<button type="button" class="bar b-${b.status}" style="left:calc(${(a / D) * 100}% + 3px);width:calc(${((z - a) / D) * 100}% - 6px)" data-act="bk" data-id="${b.id}" title="${esc(g.name)}, ${fd(b.ci)} to ${fd(b.co)}">${esc(g.name)}</button>`;
                })
                .join("");

              const ooo =
                r.hk === "ooo"
                  ? (() => {
                      const a = Math.max(0, ti);
                      const z = Math.min(D, ti + 5);
                      return z > a
                        ? `<div class="bar b-ooo" style="left:calc(${(a / D) * 100}% + 3px);width:calc(${((z - a) / D) * 100}% - 6px)">Out of order</div>`
                        : "";
                    })()
                  : "";

              return `<div class="rk-row"><div class="rk-l"><b>${r.no}</b><span>${esc(TY[r.type]?.name || r.type)}</span></div><div class="rk-t" data-act="slot" data-room="${r.no}">${ti >= 0 && ti < D ? `<div class="rk-today" style="left:${(ti / D) * 100}%;width:${100 / D}%"></div>` : ""}${bars}${ooo}</div></div>`;
            })
            .join("")
      )
      .join("");

    return `
      <div class="head">
        <div>
          <h1>Room rack</h1>
          <p class="sub">${fd(st)} to ${fd(add(end, -1))}. Showing current in-house guests only. Click a stay to open it, or an available night to create a reservation.</p>
        </div>
        <div class="rk-ctl">
          <button type="button" class="btn" data-act="rk" data-n="-7" aria-label="Previous week">‹ Week</button>
          <button type="button" class="btn" data-act="rk" data-n="0">Today</button>
          <button type="button" class="btn" data-act="rk" data-n="7" aria-label="Next week">Week ›</button>
        </div>
      </div>

      <div class="legend" style="margin-bottom:12px">
        <span><i style="background:var(--ink)"></i>In house</span>
        <span><i style="background:repeating-linear-gradient(135deg,var(--soft) 0 3px,transparent 3px 6px)"></i>Out of order</span>
      </div>

      <div class="rk-wrap"><div class="rk">${head}${rows}</div></div>`;
  }

  function vRooms() {
    const TY = getTY();
    const hkOnly = isHousekeeping();
    const F = [
      ["all", "All"],
      ["vac", "Vacant"],
      ["occ", "Occupied"],
      ["arr", "Arriving"],
      ["due", "Due out"],
      ["dirty", "Dirty"],
      ["ooo", "Out of order"]
    ];
    const list = S.rooms
      .map((r) => [r, rstate(r)])
      .filter(([r, s]) => ui.roomF === "all" || (ui.roomF === "dirty" ? r.hk === "dirty" : s.k === ui.roomF));
    const cnt = (k) =>
      k === "all"
        ? S.rooms.length
        : k === "dirty"
        ? S.rooms.filter((r) => r.hk === "dirty").length
        : S.rooms.filter((r) => rstate(r).k === k).length;

    return `
      <div class="head">
        <div>
          <h1>Rooms</h1>
          <p class="sub">Live status and housekeeping for all ${S.rooms.length} rooms. Change housekeeping status directly from each card.</p>
        </div>
      </div>

      <div class="chips" style="margin-bottom:18px">
        ${F.map(([k, l]) => `<button type="button" class="chip ${ui.roomF === k ? "on" : ""}" data-act="rf" data-k="${k}">${l} ${cnt(k)}</button>`).join("")}
      </div>

      <div class="rooms-g">
        ${
          list
            .map(([r, s]) => {
              const g = s.b ? gst(s.b.guest) : null;
              const meta = s.b
                ? `${esc(g.name)}<br>${fd(s.b.ci)} to ${fd(s.b.co)}`
                : r.hk === "ooo"
                ? esc(r.note || "Out of service")
                : "Ready to sell from " + fd(TODAY);
              const act = hkOnly
                ? ""
                : s.k === "arr"
                ? `<button type="button" class="btn sm acc" data-act="ci" data-id="${s.b.id}">Check in</button>`
                : s.k === "occ" || s.k === "due"
                ? `<button type="button" class="btn sm ${s.k === "due" ? "pri" : ""}" data-act="${s.k === "due" ? "co" : "bk"}" data-id="${s.b.id}">${s.k === "due" ? "Check out" : "Open stay"}</button>`
                : s.k === "vac"
                ? `<button type="button" class="btn sm" data-act="new" data-room="${r.no}">Book</button>`
                : "";
              return `<div class="rc">
                <div class="rc-h">
                  <div>
                    <b>${r.no}</b>
                    <div class="mute" style="font-size:13px;margin-top:4px">${esc(TY[r.type]?.name || r.type)}, floor ${r.floor}</div>
                  </div>
                  <span class="pill ${s.k === "occ" || s.k === "due" ? "p-in" : s.k === "arr" ? "p-reserved" : ""}">${s.label}</span>
                </div>
                <div class="meta">${meta}</div>
                <div class="row">
                  <select data-act="hk" data-no="${r.no}" aria-label="Housekeeping status for room ${r.no}">
                    ${Object.keys(HK).map((k) => `<option value="${k}" ${r.hk === k ? "selected" : ""}>${HK[k]}</option>`).join("")}
                  </select>
                  ${act}
                </div>
              </div>`;
            })
            .join("") || '<p class="empty">No rooms match this filter.</p>'
        }
      </div>`;
  }

  const match = (b, q) => {
    if (!q) return true;
    const g = gst(b.guest);
    return [b.id, b.room, b.groupId, b.groupName, g.name, g.phone, g.email, b.source].join(" ").toLowerCase().includes(q);
  };

  function vRes() {
    const TY = getTY();
    const T = [
      ["all", "All"],
      ["arr", "Arriving today"],
      ["up", "Upcoming"],
      ["in", "In house"],
      ["out", "Checked out"],
      ["groups", "Groups"],
      ["cancelled", "Cancelled / No-show"]
    ];
    const filterFn = {
      all: () => true,
      arr: (b) => b.status === "reserved" && b.ci <= TODAY,
      up: (b) => b.status === "reserved",
      in: (b) => b.status === "in",
      out: (b) => b.status === "out",
      groups: (b) => Boolean(b.groupId),
      cancelled: (b) => b.status === "cancelled" || b.status === "noshow"
    }[ui.resTab];

    const q = ui.q.trim().toLowerCase();
    const list = S.bookings
      .filter((b) => filterFn(b) && match(b, q))
      .sort((a, b) => Math.abs(diff(TODAY, a.ci)) - Math.abs(diff(TODAY, b.ci)) || a.ci.localeCompare(b.ci))
      .slice(0, 200);

    return `
      <div class="head">
        <div>
          <h1>Reservations</h1>
          <p class="sub">${q ? `Results for “${esc(ui.q)}”. ` : ""}Showing ${list.length} booking${list.length === 1 ? "" : "s"}, nearest dates first.</p>
        </div>
        <div class="head-acts">
          <button type="button" class="btn" data-act="csv">Export CSV</button>
          <button type="button" class="btn" data-act="groupnew">Group booking</button>
          <button type="button" class="btn pri" data-act="new">New reservation</button>
        </div>
      </div>

      <div class="chips" style="margin-bottom:16px">
        ${T.map(([k, l]) => `<button type="button" class="chip ${ui.resTab === k ? "on" : ""}" data-act="rt" data-k="${k}">${l}</button>`).join("")}
      </div>

      <div class="panel" style="padding:4px 8px">
        <div class="scroll">
          <table class="tbl stack">
            <thead>
              <tr>
                <th>Booking</th>
                <th>Guest</th>
                <th>Room</th>
                <th>Stay</th>
                <th>Source</th>
                <th class="num">Total</th>
                <th class="num">Balance</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${list
                .map((b) => {
                  const g = gst(b.guest);
                  const f = fol(b);
                  const r = rm(b.room);
                  return `<tr class="rl" data-act="bk" data-id="${b.id}">
                    <td data-l="Booking" class="nw">${esc(b.id)}${b.groupName ? `<div class="mute" style="font-size:12px">${esc(b.groupName)}</div>` : ""}</td>
                    <td data-l="Guest">${esc(g.name)}</td>
                    <td data-l="Room" class="nw">${esc(b.room)} <span class="mute">${r && TY[r.type] ? TY[r.type].name.split(" ")[0] : ""}</span></td>
                    <td data-l="Stay" class="nw">${fd(b.ci)} to ${fd(b.co)} <span class="mute">${f.n}n</span></td>
                    <td data-l="Source">${esc(b.source)}</td>
                    <td data-l="Total" class="num">${inr(f.tot)}</td>
                    <td data-l="Balance" class="num" ${f.bal > 0 ? 'style="color:var(--warn)"' : ""}>${inr(f.bal)}</td>
                    <td data-l="Status">${stPill(b)}</td>
                  </tr>`;
                })
                .join("")}
            </tbody>
          </table>
          ${list.length ? "" : '<p class="empty">No bookings match. Try another tab or clear the search.</p>'}
        </div>
      </div>`;
  }

  function vGuests() {
    const q = ui.q.trim().toLowerCase();
    const list = S.guests
      .filter((g) => !q || [g.name, g.phone, g.email, g.city, g.country].join(" ").toLowerCase().includes(q))
      .map((g) => [g, gStats(g)])
      .sort((a, b) => b[1].spend - a[1].spend);

    return `
      <div class="head">
        <div>
          <h1>Guests</h1>
          <p class="sub">${list.length} guest profiles, highest lifetime spend first. Profiles are created automatically from reservations.</p>
        </div>
      </div>

      <div class="panel" style="padding:4px 8px">
        <div class="scroll">
          <table class="tbl stack">
            <thead>
              <tr>
                <th>Guest</th>
                <th>Phone</th>
                <th>From</th>
                <th class="num">Stays</th>
                <th class="num">Nights</th>
                <th class="num">Spend</th>
                <th>Last stay</th>
              </tr>
            </thead>
            <tbody>
              ${list
                .map(
                  ([g, s]) => `<tr class="rl" data-act="g" data-id="${g.id}">
                    <td data-l="Guest">${esc(g.name)}${g.vip ? ' <span class="pill">VIP</span>' : ""}</td>
                    <td data-l="Phone" class="nw">${esc(g.phone || "–")}</td>
                    <td data-l="From">${esc([g.city, g.country].filter(Boolean).join(", ") || "–")}</td>
                    <td data-l="Stays" class="num">${s.stays}</td>
                    <td data-l="Nights" class="num">${s.nights}</td>
                    <td data-l="Spend" class="num">${inr(s.spend)}</td>
                    <td data-l="Last stay" class="nw">${s.last ? fd(s.last) : "–"}</td>
                  </tr>`
                )
                .join("")}
            </tbody>
          </table>
          ${list.length ? "" : '<p class="empty">No guests match your search.</p>'}
        </div>
      </div>`;
  }

  function shiftCashMetrics() {
    const opening = Number(S.cashDrawer?.openingFloat || 0);
    const todayPays = S.bookings.flatMap((b) => b.payments.filter((p) => p.at === TODAY));
    const cashIn = todayPays
      .filter((p) => p.method === "Cash" && Number(p.amt) > 0)
      .reduce((a, p) => a + Number(p.amt), 0);
    const cashOut = todayPays
      .filter((p) => p.method === "Cash" && Number(p.amt) < 0)
      .reduce((a, p) => a + Math.abs(Number(p.amt)), 0);
    const expected = opening + cashIn - cashOut;
    return { opening, cashIn, cashOut, expected, todayPays };
  }

  function vReports() {
    const TY = getTY();
    const st = add(TODAY, -29);
    const days = Array.from({ length: 30 }, (_, i) => add(st, i));
    const dd = days.map(day);
    const rev = dd.reduce((a, x) => a + x.rev, 0);
    const sold = dd.reduce((a, x) => a + x.sold, 0);
    const av = dd.reduce((a, x) => a + x.av, 0);

    const win = S.bookings.filter((b) => b.ci >= st && b.ci <= TODAY);
    const lw = win.filter(live);

    const byT = Object.keys(TY).map((k) => {
      let r = 0;
      let n = 0;
      days.forEach((d) =>
        S.bookings.forEach((b) => {
          const room = rm(b.room);
          if (live(b) && b.ci <= d && d < b.co && room && room.type === k) {
            r += b.rate;
            n++;
          }
        })
      );
      return [k, r, n];
    });
    const maxT = Math.max(...byT.map((x) => x[1]), 1);

    const src = {};
    lw.forEach((b) => {
      src[b.source] = (src[b.source] || 0) + 1;
    });
    const srcL = Object.entries(src).sort((a, b) => b[1] - a[1]);

    const cm = shiftCashMetrics();
    const byM = {};
    cm.todayPays.forEach((p) => {
      byM[p.method] = (byM[p.method] || 0) + Number(p.amt || 0);
    });

    const g2 = S.guests.filter((g) => gStats(g).stays > 1).length;
    const g1 = S.guests.filter((g) => gStats(g).stays > 0).length;
    const t = day(TODAY);
    const mx = Math.max(...dd.map((x) => x.occ), 0.01);

    const todayAudit = S.nightAudits.find((a) => a.date === TODAY);
    const unarrivedToday = S.bookings.filter((b) => b.status === "reserved" && b.ci <= TODAY).length;
    const overdueToday = S.bookings.filter((b) => b.status === "in" && b.co <= TODAY).length;

    return `
      <div class="head">
        <div>
          <h1>${pct(av ? sold / av : 0)} average occupancy over 30 days</h1>
          <p class="sub">${fd(st)} to ${fd(TODAY)}. Room revenue ${inr(rev)} before GST, from ${sold} room nights.</p>
        </div>
        <div class="head-acts">
          <button type="button" class="btn" data-act="shiftclose">Shift close</button>
          <button type="button" class="btn pri" data-act="nightaudit">Run night audit</button>
        </div>
      </div>

      <div class="kpis">
        <div class="kpi"><span>ADR</span><b>${inr(rev / Math.max(sold, 1))}</b><em>30 days</em></div>
        <div class="kpi"><span>RevPAR</span><b>${inr(av ? rev / av : 0)}</b><em>30 days</em></div>
        <div class="kpi"><span>Avg length of stay</span><b>${(lw.reduce((a, b) => a + Math.max(1, diff(b.ci, b.co)), 0) / Math.max(lw.length, 1)).toFixed(1)} nights</b><em>${lw.length} arrivals</em></div>
        <div class="kpi"><span>Cancellation / No-show</span><b>${pct(S.bookings.length ? S.bookings.filter((b) => !live(b)).length / S.bookings.length : 0)}</b><em>All bookings</em></div>
        <div class="kpi"><span>Repeat guests</span><b>${pct(g2 / Math.max(g1, 1))}</b><em>${g2} of ${g1} guests</em></div>
      </div>

      <div class="rep">
        <section class="panel">
          <div class="board-h">
            <h2 style="margin:0">Night audit, ${fd(TODAY)}</h2>
            ${todayAudit ? `<span class="audit-ok">Closed by ${esc(todayAudit.by)} at ${esc(todayAudit.at.slice(11))}</span>` : `<span class="pill">Open</span>`}
          </div>
          <table class="fol">
            <tbody>
              <tr><td>Rooms sold</td><td class="num">${t.sold} of ${t.av}</td></tr>
              <tr><td>Room revenue tonight</td><td class="num">${inr(t.rev)}</td></tr>
              <tr><td>Guests in house</td><td class="num">${t.pax}</td></tr>
              <tr><td>Unarrived reservations due</td><td class="num" ${unarrivedToday ? 'style="color:var(--warn)"' : ""}>${unarrivedToday}</td></tr>
              <tr><td>Departures still pending</td><td class="num" ${overdueToday ? 'style="color:var(--warn)"' : ""}>${overdueToday}</td></tr>
              ${Object.entries(byM)
                .map(([m, a]) => `<tr><td>Net ${esc(m)}</td><td class="num">${inr(a)}</td></tr>`)
                .join("") || '<tr><td>Payments recorded today</td><td class="num">₹0</td></tr>'}
              <tr class="t"><td>Net collected today</td><td class="num">${inr(cm.todayPays.reduce((a, p) => a + Number(p.amt || 0), 0))}</td></tr>
            </tbody>
          </table>
          <div class="acts" style="border:0;padding-top:14px">
            <button type="button" class="btn pri sm" data-act="nightaudit">${todayAudit ? "Review night audit" : "Run night audit"}</button>
          </div>
        </section>

        <section class="panel">
          <h2>Cash drawer &amp; shift close</h2>
          <table class="fol">
            <tbody>
              <tr><td>Opening cash float</td><td class="num">${inr(cm.opening)}</td></tr>
              <tr><td>Cash deposits &amp; payments in</td><td class="num">${inr(cm.cashIn)}</td></tr>
              <tr><td>Cash refunds paid out</td><td class="num">${inr(-cm.cashOut)}</td></tr>
              <tr class="t"><td>Expected cash in drawer</td><td class="num">${inr(cm.expected)}</td></tr>
            </tbody>
          </table>
          ${
            S.shiftCloses.length
              ? `<p class="note" style="margin:10px 0 0">Last handover: ${esc(S.shiftCloses[0].at)} by ${esc(S.shiftCloses[0].by)} (Counted ${inr(S.shiftCloses[0].counted)}, variance ${inr(S.shiftCloses[0].variance)}).</p>`
              : ""
          }
          <div class="acts" style="border:0;padding-top:14px">
            <button type="button" class="btn acc sm" data-act="shiftclose">Close shift &amp; reconcile</button>
          </div>
        </section>

        <section class="panel wide">
          <h2>Nightly occupancy</h2>
          <div class="oc">${dd.map((x, i) => `<i class="${i === 29 ? "td" : ""}" style="height:${(x.occ / mx) * 100}%" title="${fd(days[i])}: ${pct(x.occ)}"></i>`).join("")}</div>
          <div class="oc-x">${days.map((d, i) => `<span>${i % 5 === 0 || i === 29 ? fd(d) : ""}</span>`).join("")}</div>
          <p class="note" style="margin:10px 0 0">Tallest bar ${pct(mx)}. Blue bar is tonight.</p>
        </section>

        <section class="panel">
          <h2>Room revenue by room type</h2>
          ${byT
            .map(
              ([k, r, n]) =>
                `<div class="hbar" style="grid-template-columns:minmax(0,9em) minmax(0,1fr) auto"><span>${esc(TY[k].name)}</span><div class="tr"><i style="width:${(r / maxT) * 100}%"></i></div><span class="num">${inr(r)} <span class="mute">${n}n</span></span></div>`
            )
            .join("")}
        </section>

        <section class="panel">
          <h2>Booking source mix</h2>
          ${
            srcL.length
              ? srcL
                  .map(
                    ([s, n]) =>
                      `<div class="hbar"><span>${esc(s)}</span><div class="tr"><i style="width:${(n / lw.length) * 100}%"></i></div><span class="num">${pct(n / lw.length)}</span></div>`
                  )
                  .join("")
              : '<p class="mute">No bookings in this window.</p>'
          }
        </section>

        <section class="panel wide">
          <div class="board-h">
            <h2 style="margin:0">Audit log &amp; data tools</h2>
            <div class="head-acts">
              <button type="button" class="btn sm" data-act="csv">Export CSV</button>
              <button type="button" class="btn sm" data-act="copy">Copy JSON</button>
              ${hasOwnerAccess() ? '<button type="button" class="btn sm danger" data-act="reset">Reset sample data</button>' : ""}
            </div>
          </div>
          ${
            S.auditLog.length
              ? S.auditLog
                  .slice(0, 8)
                  .map(
                    (l) => `<div class="li"><div><b>${esc(l.action)}</b><span>${esc(l.staff)} (${esc(l.role)})</span></div><span class="mute nw">${esc(l.at)}</span></div>`
                  )
                  .join("")
              : '<p class="mute">Staff actions and approvals will appear here.</p>'
          }
        </section>
      </div>`;
  }

  /* =========================================================
     8. SETTINGS VIEW
     ========================================================= */
  function vSettings() {
    if (!canAccessSettings()) {
      return `<div class="panel"><h2>Owner / Manager access required</h2><p class="mute">Switch to an Owner / Manager account to edit hotel settings.</p></div>`;
    }
    const cfg = S.settings;
    const TY = getTY();
    const idTypes = getIdTypes();

    return `
      <div class="head">
        <div>
          <h1>Settings</h1>
          <p class="sub">Configure property branding, GST slabs, check-in/out schedule, ID types, room inventory, and staff roles.</p>
        </div>
      </div>

      <div class="set-grid">
        <form class="panel" data-form="set-hotel">
          <h2>Property, GSTIN &amp; Logo</h2>
          <div class="fgrid">
            <label>Software / Property name<input id="sh-name" required value="${esc(cfg.hotelName)}"></label>
            <label>Subtitle (optional)<input id="sh-sub" value="${esc(cfg.subtitle || "")}" placeholder="Optional tagline"></label>
            <label class="full">Address<input id="sh-addr" value="${esc(cfg.address || "")}"></label>
            <label>Phone<input id="sh-phone" value="${esc(cfg.phone || "")}"></label>
            <label>Email<input id="sh-email" type="email" value="${esc(cfg.email || "")}"></label>
            <label>GSTIN<input id="sh-gstin" value="${esc(cfg.gstin || "")}" placeholder="29AABCH4821K1Z5"></label>
            <label>Replace logo<input id="sh-logo" type="file" accept="image/*"><span class="file-meta" id="sh-logometa">${cfg.logo ? "Custom logo active" : "K Hotels brand logo active"}</span></label>
            <div class="full settings-logo-preview">
              ${logoHtml("lockup")}
              <div>
                <b style="display:block;font-size:13px">${esc(cfg.hotelName)}</b>
                <span class="mute" style="font-size:12px">${cfg.logo ? "Custom uploaded logo" : "K monogram on sidebar & tab · Full lockup on sign-in & invoices"}</span>
              </div>
            </div>
          </div>
          <div class="acts" style="border:0;padding-top:14px">
            <button type="submit" class="btn pri sm">Save property details</button>
            ${cfg.logo ? '<button type="button" class="btn ghost sm" data-act="resetlogo">Use default K Hotels logo</button>' : ""}
          </div>
        </form>

        <form class="panel" data-form="set-ops">
          <h2>Taxes, Check-in/out Times &amp; Approvals</h2>
          <div class="fgrid">
            <label>Standard check-in<input id="so-ci" type="time" value="${esc(cfg.checkInTime || "14:00")}"></label>
            <label>Standard check-out<input id="so-co" type="time" value="${esc(cfg.checkOutTime || "11:00")}"></label>
            <label>Early check-in fee (₹)<input id="so-eci" type="number" min="0" step="50" value="${Number(cfg.earlyCheckInFee ?? 2000)}"></label>
            <label>Late check-out fee (₹)<input id="so-lco" type="number" min="0" step="50" value="${Number(cfg.lateCheckOutFee ?? 2000)}"></label>
            <label>0% GST up to tariff (₹)<input id="so-zmax" type="number" min="0" step="100" value="${Number(cfg.tax.zeroMax ?? 1000)}"></label>
            <label>5% slab up to tariff (₹)<input id="so-mmax" type="number" min="0" step="100" value="${Number(cfg.tax.midMax ?? 7500)}"></label>
            <label>Mid-slab GST (%)<input id="so-mpct" type="number" min="0" max="50" step="0.5" value="${Number(cfg.tax.midPct ?? 5)}"></label>
            <label>High-slab GST (%)<input id="so-hpct" type="number" min="0" max="50" step="0.5" value="${Number(cfg.tax.highPct ?? 18)}"></label>
            <label>Services / extras GST (%)<input id="so-epct" type="number" min="0" max="50" step="0.5" value="${Number(cfg.tax.extraPct ?? 18)}"></label>
            <label>Front desk discount limit (%)<input id="so-disc" type="number" min="0" max="100" step="1" value="${Number(cfg.discountApprovalPct ?? 0)}"></label>
          </div>
          <p class="note" style="margin:8px 0 0">Discounts above ${Number(cfg.discountApprovalPct ?? 0)}% require a Manager PIN when applied by Front Desk.</p>
          <div class="acts" style="border:0;padding-top:14px">
            <button type="submit" class="btn pri sm">Save taxes &amp; rules</button>
          </div>
        </form>

        <section class="panel">
          <h2>Accepted ID Types</h2>
          <p class="note" style="margin-top:0">Shown in New Reservation, Edit Reservation, and Check-in modals.</p>
          <div class="tag-list">
            ${idTypes
              .map(
                (t, idx) =>
                  `<span class="tag">${esc(t)}${idTypes.length > 1 ? `<button type="button" data-act="delidtype" data-idx="${idx}" aria-label="Remove ${esc(t)}">×</button>` : ""}</span>`
              )
              .join("")}
          </div>
          <form class="inline-add" data-form="add-idtype">
            <input id="new-idtype" placeholder="Add ID type (e.g. Employee ID)" required>
            <button type="submit" class="btn sm">Add</button>
          </form>
        </section>

        <section class="panel wide">
          <h2>Staff Logins &amp; Roles</h2>
          <p class="note" style="margin-top:0">PINs are masked for privacy. Deactivating a staff member blocks sign-in while preserving their past shifts and audit history.</p>
          <div class="scroll">
            <table class="tbl">
              <thead><tr><th>Name</th><th>Role</th><th>Status</th><th>PIN</th><th class="num">Actions</th></tr></thead>
              <tbody>
                ${S.staff
                  .map((st) => {
                    const isSelf = st.id === currentStaffId;
                    const active = st.active !== false;
                    const maskedPin = "•".repeat(Math.max(4, String(st.pin || "").length));
                    return `<tr style="${active ? "" : "opacity:0.65"}">
                      <td><b>${esc(st.name)}</b>${isSelf ? ' <span class="mute" style="font-size:12px">(You)</span>' : ""}</td>
                      <td>
                        <select data-act="staffrole" data-id="${st.id}" ${!active ? "disabled" : ""} style="min-height:34px;font-size:13px;min-width:150px">
                          ${Object.entries(ROLE_LABELS)
                            .map(([rk, rl]) => `<option value="${rk}" ${st.role === rk ? "selected" : ""}>${rl}</option>`)
                            .join("")}
                        </select>
                      </td>
                      <td class="nw"><span class="pill ${active ? "p-reserved" : "p-out"}">${active ? "Active" : "Inactive"}</span></td>
                      <td class="nw"><code>${maskedPin}</code></td>
                      <td class="num nw">
                        <div style="display:inline-flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">
                          <button type="button" class="btn sm" data-act="resetpin" data-id="${st.id}">Reset PIN</button>
                          ${
                            !isSelf
                              ? `<button type="button" class="btn sm" data-act="togglestaff" data-id="${st.id}">${active ? "Deactivate" : "Reactivate"}</button>`
                              : ""
                          }
                          ${
                            S.staff.length > 1 && !isSelf
                              ? `<button type="button" class="btn sm danger" data-act="delstaff" data-id="${st.id}">Remove</button>`
                              : ""
                          }
                        </div>
                      </td>
                    </tr>`;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>
          <form class="inline-add" data-form="add-staff" style="margin-top:14px;flex-wrap:wrap">
            <input id="st-name" placeholder="Staff name" required style="flex:1.4;min-width:160px">
            <select id="st-role" style="flex:1.1;min-width:150px">
              <option value="frontdesk">Front Desk</option>
              <option value="housekeeping">Housekeeping</option>
              <option value="owner">Owner / Manager</option>
            </select>
            <input id="st-pin" type="password" inputmode="numeric" minlength="4" maxlength="6" pattern="[0-9]{4,6}" placeholder="4–6 digit PIN" required autocomplete="new-password" style="width:130px;flex:none">
            <button type="submit" class="btn pri sm">Add staff</button>
          </form>
        </section>

        <section class="panel">
          <h2>Room Types &amp; Base Rates</h2>
          <div class="scroll">
            <table class="tbl">
              <thead><tr><th>Code</th><th>Room type</th><th class="num">Rate (₹)</th><th class="num">Cap</th><th></th></tr></thead>
              <tbody>
                ${Object.entries(TY)
                  .map(
                    ([k, t]) => `<tr>
                      <td><code>${esc(k)}</code></td>
                      <td><input data-act="rtname" data-k="${k}" value="${esc(t.name)}" style="min-height:34px;font-size:13px"></td>
                      <td><input data-act="rtrate" data-k="${k}" type="number" min="0" step="50" value="${t.rate}" style="min-height:34px;font-size:13px;text-align:right;width:96px"></td>
                      <td><input data-act="rtcap" data-k="${k}" type="number" min="1" max="8" value="${t.cap}" style="min-height:34px;font-size:13px;text-align:right;width:62px"></td>
                      <td class="num">${
                        Object.keys(TY).length > 1
                          ? `<button type="button" class="btn sm danger" data-act="delrt" data-k="${k}">×</button>`
                          : ""
                      }</td>
                    </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
          <form class="inline-add" data-form="add-rt" style="margin-top:12px;flex-wrap:wrap">
            <input id="rt-code" maxlength="4" placeholder="Code (e.g. FAM)" required style="width:92px;flex:none;text-transform:uppercase">
            <input id="rt-name" placeholder="Type name" required style="flex:1.4">
            <input id="rt-rate" type="number" min="0" step="50" placeholder="Rate ₹" required style="width:105px;flex:none">
            <input id="rt-cap" type="number" min="1" max="8" value="2" required style="width:68px;flex:none">
            <button type="submit" class="btn sm">Add type</button>
          </form>
        </section>

        <section class="panel">
          <h2>Rooms Inventory (${S.rooms.length})</h2>
          <form class="inline-add" data-form="add-room" style="margin-bottom:12px;flex-wrap:wrap">
            <input id="rm-no" placeholder="Room no (e.g. 407)" required style="width:120px;flex:none">
            <input id="rm-fl" type="number" min="1" max="20" value="4" required style="width:76px;flex:none" title="Floor">
            <select id="rm-ty" style="flex:1">
              ${Object.entries(TY).map(([k, t]) => `<option value="${k}">${esc(t.name)}</option>`).join("")}
            </select>
            <button type="submit" class="btn pri sm">Add room</button>
          </form>
          <div class="scroll" style="max-height:280px">
            <table class="tbl">
              <thead><tr><th>Room</th><th>Floor</th><th>Type</th><th></th></tr></thead>
              <tbody>
                ${S.rooms
                  .map(
                    (r) => `<tr>
                      <td><b>${esc(r.no)}</b></td>
                      <td>Floor ${r.floor}</td>
                      <td>
                        <select data-act="rmtype" data-no="${r.no}" style="min-height:34px;font-size:13px">
                          ${Object.entries(TY)
                            .map(([k, t]) => `<option value="${k}" ${r.type === k ? "selected" : ""}>${esc(t.name)}</option>`)
                            .join("")}
                        </select>
                      </td>
                      <td class="num"><button type="button" class="btn sm danger" data-act="delroom" data-no="${r.no}">Remove</button></td>
                    </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </section>
      </div>`;
  }

  /* =========================================================
     9. DRAWERS & MODALS
     ========================================================= */
  function open(html, kind = "drawer") {
    $("#pane").className = kind;
    $("#pane").innerHTML = html;
    $("#ov").classList.add("show");
    setTimeout(() => {
      const f = $("#pane input:not([type=hidden]), #pane select");
      if (f && kind === "modal") f.focus();
    }, 50);
  }

  function close() {
    pendingIdFile = null;
    $("#ov").classList.remove("show");
    $("#pane").innerHTML = "";
  }

  const hdr = (t, sub) =>
    `<div class="dh"><div><p class="mute" style="margin:0 0 6px;font-size:13px">${sub}</p><h1>${t}</h1></div><button type="button" class="x" data-act="close" aria-label="Close">×</button></div>`;

  function dBooking(id) {
    const b = bk(id);
    if (!b) return;
    const TY = getTY();
    const g = gst(b.guest);
    const r = rm(b.room);
    const f = fol(b);
    const groupMembers = b.groupId ? S.bookings.filter((x) => x.groupId === b.groupId) : [];

    const cleanBtn =
      r && r.hk !== "ooo"
        ? `<button type="button" class="btn" data-act="clean" data-id="${b.id}">${r.hk === "dirty" ? "Mark clean" : "Cleaning"}</button>`
        : "";

    const splitBtn = `<button type="button" class="btn" data-act="split" data-id="${b.id}">${b.splits ? "Edit split bill" : "Split bill"}</button><button type="button" class="btn" data-act="invoice" data-id="${b.id}">Print invoice</button>`;

    const acts =
      (b.status === "reserved"
        ? `${b.ci <= TODAY ? `<button type="button" class="btn acc" data-act="ci" data-id="${b.id}">Check in</button>` : ""}
           <button type="button" class="btn" data-act="edit" data-id="${b.id}">Edit reservation</button>
           <button type="button" class="btn" data-act="extend" data-id="${b.id}">Extend / shorten</button>
           <button type="button" class="btn" data-act="move" data-id="${b.id}">Move room</button>
           <button type="button" class="btn" data-act="disc" data-id="${b.id}">Add discount</button>
           <button type="button" class="btn" data-act="pay" data-id="${b.id}">Deposit / payment</button>
           ${splitBtn}
           ${f.paid > 0 ? `<button type="button" class="btn" data-act="refund" data-id="${b.id}">Refund</button>` : ""}
           <button type="button" class="btn danger" data-act="noshow" data-id="${b.id}">No-show</button>
           <button type="button" class="btn danger" data-act="cancel" data-id="${b.id}">Cancel</button>`
        : b.status === "in"
        ? `<button type="button" class="btn pri" data-act="co" data-id="${b.id}">Check out</button>
           <button type="button" class="btn" data-act="edit" data-id="${b.id}">Edit reservation</button>
           <button type="button" class="btn" data-act="extend" data-id="${b.id}">Extend / shorten</button>
           <button type="button" class="btn" data-act="move" data-id="${b.id}">Move room</button>
           <button type="button" class="btn" data-act="chg" data-id="${b.id}">Add charge</button>
           <button type="button" class="btn" data-act="disc" data-id="${b.id}">Add discount</button>
           <button type="button" class="btn" data-act="pay" data-id="${b.id}">Deposit / payment</button>
           ${splitBtn}
           ${f.paid > 0 ? `<button type="button" class="btn" data-act="refund" data-id="${b.id}">Refund</button>` : ""}`
        : `${splitBtn}${f.bal > 0 ? `<button type="button" class="btn" data-act="pay" data-id="${b.id}">Record payment</button>` : ""}${f.paid > 0 ? `<button type="button" class="btn" data-act="refund" data-id="${b.id}">Issue refund</button>` : ""}`) + cleanBtn;

    const discountsHtml = (b.discounts || [])
      .map((d, idx) => {
        const amt = d.type === "pct" ? Math.round((f.grossRoom * Number(d.val || 0)) / 100) : Math.round(Number(d.val || 0));
        return `<tr>
          <td>Discount (${d.type === "pct" ? `${d.val}%` : inr(d.val)}) · ${esc(d.reason)} <span class="mute">by ${esc(d.approvedBy)}</span>${hasOwnerAccess() ? ` <button type="button" class="btn sm ghost" style="min-height:24px;padding:0 6px;color:var(--warn)" data-act="deldisc" data-id="${b.id}" data-idx="${idx}" title="Remove discount">×</button>` : ""}</td>
          <td class="num" style="color:var(--acc)">${inr(-amt)}</td>
        </tr>`;
      })
      .join("");

    open(`
      ${hdr(esc(g.name), `Booking ${esc(b.id)}, via ${esc(b.source)}`)}
      <div style="margin:-6px 0 16px;display:flex;flex-wrap:wrap;gap:6px;align-items:center">
        ${stPill(b)}
        ${g.vip ? '<span class="pill">VIP</span>' : ""}
        ${b.groupId ? `<button type="button" class="pill p-reserved" style="cursor:pointer" data-act="grp" data-gid="${esc(b.groupId)}">Group: ${esc(b.groupName)} (${groupMembers.length} rooms)</button>` : ""}
      </div>

      <div class="sec">
        <h3>Stay</h3>
        <div class="kv">
          <div><span>Room</span>${r ? `${r.no}, ${esc(TY[r.type]?.name || r.type)} · ${HK[r.hk]}` : esc(b.room)}</div>
          <div><span>Guests</span>${b.adults} adult${b.adults > 1 ? "s" : ""}${b.children ? `, ${b.children} child` : ""}</div>
          <div><span>Check-in</span>${wd(b.ci)} ${fd(b.ci)}${b.inAt ? " at " + esc(b.inAt.slice(11)) : ` (std ${S.settings.checkInTime})`}</div>
          <div><span>Check-out</span>${wd(b.co)} ${fd(b.co)}${b.outAt ? " at " + esc(b.outAt.slice(11)) : ` (std ${S.settings.checkOutTime})`}</div>
          <div><span>Nightly rate</span>${inr(b.rate)}</div>
          <div><span>Booked on</span>${fd(b.created)}</div>
        </div>
        ${b.note ? `<p class="note">${esc(b.note)}</p>` : ""}
        ${b.cancelReason ? `<p class="note" style="color:var(--warn)">${b.status === "noshow" ? "No-show" : "Cancellation"} note: ${esc(b.cancelReason)}</p>` : ""}
      </div>

      <div class="sec">
        <h3>Guest</h3>
        <div class="kv">
          <div><span>Phone</span>${esc(g.phone || "–")}</div>
          <div><span>Email</span><span style="color:var(--ink);overflow-wrap:anywhere">${esc(g.email || "–")}</span></div>
          <div><span>ID</span>${esc([b.idProofType || g.idType, g.idNo].filter(Boolean).join(" ") || "Not captured")}</div>
          <div><span>From</span>${esc([g.city, g.country].filter(Boolean).join(", ") || "–")}</div>
          ${(b.idDoc || g.idDoc) ? `<div style="grid-column:1/-1"><span>Uploaded ID</span>${esc((b.idDoc || g.idDoc).name)}${(b.idDoc || g.idDoc).dataUrl ? ` <button type="button" class="btn sm" style="margin-left:8px" data-act="viewid" data-id="${b.id}">View ID</button>` : ""}</div>` : ""}
        </div>
        <p style="margin:10px 0 0"><button type="button" class="btn sm" data-act="g" data-id="${g.id}">Open guest profile</button></p>
      </div>

      <div class="sec">
        <h3>Folio <span class="mute" style="font-weight:400;font-size:12px">· GSTIN ${esc(S.settings.gstin || "–")}</span></h3>
        <table class="fol">
          <tbody>
            ${
              b.status === "cancelled" || b.status === "noshow"
                ? `<tr><td>${b.status === "noshow" ? "No-show" : "Cancellation"} retention charge</td><td class="num">${inr(f.penaltyFee)}</td></tr>`
                : `<tr><td>Room, ${inr(b.rate)} × ${f.n} night${f.n > 1 ? "s" : ""}</td><td class="num">${inr(f.grossRoom)}</td></tr>${discountsHtml}`
            }
            ${b.extras.map((e) => `<tr><td>${esc(e.item)} <span class="mute">${fd(e.at)}</span></td><td class="num">${inr(e.amt)}</td></tr>`).join("")}
            <tr><td>GST (room ${Math.round(f.tr * 100)}%${f.ex || f.penaltyFee ? `, extras/fees ${Math.round(f.er * 100)}%` : ""})</td><td class="num">${inr(f.tax)}</td></tr>
            <tr class="t"><td>Total</td><td class="num">${inr(f.tot)}</td></tr>
            ${b.payments
              .map((p) => {
                const tag = p.kind === "deposit" ? " [Deposit]" : p.kind === "security" ? " [Security deposit]" : p.kind === "refund" ? " [Refund]" : "";
                return `<tr><td class="mute">${esc(p.method)}${tag}${p.reason ? " · " + esc(p.reason) : ""}${p.ref ? ", " + esc(p.ref) : ""}, ${fd(p.at)}</td><td class="num mute">${inr(-p.amt)}</td></tr>`;
              })
              .join("")}
            <tr class="t"><td>${f.bal < 0 ? "Credit / Refund due" : "Balance"}</td><td class="num" ${f.bal > 0 ? 'style="color:var(--warn)"' : ""}>${inr(Math.abs(f.bal))}</td></tr>
          </tbody>
        </table>
        ${
          b.splits && Array.isArray(b.splits.shares)
            ? `<div style="margin-top:12px;padding-top:10px;border-top:1px dashed var(--line)">
                <div class="mute" style="font-size:12px;margin-bottom:6px">Split folios (${b.splits.shares.length})</div>
                ${b.splits.shares
                  .map(
                    (sh) => `<div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;padding:3px 0">
                      <span><b>${esc(sh.payer)}</b>${sh.gstin ? ` <span class="mute">(${esc(sh.gstin)})</span>` : ""} · <span class="mute">${esc(sh.label)}</span></span>
                      <span class="num">${inr(sh.amount)} <span class="mute">(bal ${inr(Math.max(0, sh.amount - sh.paid))})</span></span>
                    </div>`
                  )
                  .join("")}
              </div>`
            : ""
        }
      </div>
      ${acts ? `<div class="acts">${acts}</div>` : ""}`);
  }

  function dGroup(gid) {
    const members = S.bookings.filter((b) => b.groupId === gid);
    if (!members.length) return;
    const gName = members[0].groupName || gid;
    const totAll = members.reduce((a, b) => a + fol(b).tot, 0);
    const balAll = members.reduce((a, b) => a + fol(b).bal, 0);
    const arriving = members.filter((b) => b.status === "reserved" && b.ci <= TODAY);

    open(`
      ${hdr(esc(gName), `Group ${esc(gid)} · ${members.length} rooms`)}
      <div class="kpis" style="margin-bottom:16px">
        <div class="kpi"><span>Rooms</span><b>${members.length}</b></div>
        <div class="kpi"><span>Group total</span><b>${inr(totAll)}</b></div>
        <div class="kpi"><span>Group balance</span><b>${inr(balAll)}</b></div>
      </div>
      <div class="sec">
        <h3>Group rooms</h3>
        ${members
          .map((b) => {
            const g = gst(b.guest);
            const f = fol(b);
            return `<div class="li">
              <div>
                <b data-act="bk" data-id="${b.id}">Room ${esc(b.room)} · ${esc(g.name)}</b>
                <span>${fd(b.ci)} to ${fd(b.co)} · Total ${inr(f.tot)} · Bal ${inr(f.bal)}</span>
              </div>
              ${stPill(b)}
            </div>`;
          })
          .join("")}
      </div>
      ${
        arriving.length
          ? `<div class="acts"><button type="button" class="btn acc" data-act="grpci" data-gid="${esc(gid)}">Check in all arriving (${arriving.length})</button></div>`
          : ""
      }`);
  }

  function dGuest(id) {
    const g = gst(id);
    if (!g.id) return;
    const s = gStats(g);
    open(`
      ${hdr(esc(g.name), `Guest ${esc(g.id)}${g.vip ? ", VIP" : ""}`)}
      <div class="kpis" style="margin-bottom:16px">
        <div class="kpi"><span>Stays</span><b>${s.stays}</b></div>
        <div class="kpi"><span>Nights</span><b>${s.nights}</b></div>
        <div class="kpi"><span>Spend</span><b>${inr(s.spend)}</b></div>
      </div>
      <div class="sec">
        <div class="kv">
          <div><span>Phone</span>${esc(g.phone || "–")}</div>
          <div><span>Email</span><span style="overflow-wrap:anywhere">${esc(g.email || "–")}</span></div>
          <div><span>ID</span>${esc([g.idType, g.idNo].filter(Boolean).join(" ") || "Not captured")}</div>
          <div><span>From</span>${esc([g.city, g.country].filter(Boolean).join(", ") || "–")}</div>
          ${g.idDoc ? `<div style="grid-column:1/-1"><span>Uploaded ID</span>${esc(g.idDoc.name)}${g.idDoc.dataUrl ? ` <button type="button" class="btn sm" style="margin-left:8px" data-act="viewgid" data-id="${g.id}">View ID</button>` : ""}</div>` : ""}
        </div>
      </div>
      <div class="sec">
        <h3>Stay history</h3>
        ${
          s.bs
            .sort((a, b) => b.ci.localeCompare(a.ci))
            .map((b) => `<div class="li"><div><b data-act="bk" data-id="${b.id}">${fd(b.ci)} to ${fd(b.co)}</b><span>Room ${b.room}, ${b.id}, ${inr(fol(b).tot)}</span></div>${stPill(b)}</div>`)
            .join("") || '<p class="mute">No stays yet.</p>'
        }
      </div>
      <form class="sec" data-form="gnote" data-id="${g.id}">
        <h3>Preferences and notes</h3>
        <textarea id="gn-t" placeholder="High floor, feather-free pillows, late arrival">${esc(g.notes)}</textarea>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
          <button type="submit" class="btn pri">Save notes</button>
          <label class="btn ghost" style="cursor:pointer"><input type="checkbox" id="gn-v" ${g.vip ? "checked" : ""} style="width:18px;min-height:18px;margin:0"> VIP guest</label>
        </div>
      </form>`);
  }

  function roomOpts(ci, co, type, sel, except) {
    const TY = getTY();
    const fr = co > ci ? free(ci, co, type, except) : [];
    return fr.length
      ? fr
          .map(
            (r) =>
              `<option value="${r.no}" ${r.no === sel ? "selected" : ""}>${r.no}, ${esc(TY[r.type]?.name || r.type)}, ${HK[r.hk].toLowerCase()}</option>`
          )
          .join("")
      : '<option value="">No rooms free for these dates</option>';
  }

  function nfSum() {
    const ci = $("#nf-ci").value;
    const co = $("#nf-co").value;
    const rate = +$("#nf-rate").value || 0;
    if (!(co > ci)) {
      $("#nf-sum").innerHTML = "<div>Choose a check-out after check-in.</div>";
      return;
    }
    const f = fol({ ci, co, rate, extras: [], payments: [{ amt: +$("#nf-adv").value || 0 }] });
    $("#nf-sum").innerHTML = `
      <div><span>${inr(rate)} × ${f.n} night${f.n > 1 ? "s" : ""}</span><span class="num">${inr(f.room)}</span></div>
      <div><span>GST ${Math.round(f.tr * 100)}%</span><span class="num">${inr(f.tax)}</span></div>
      <div class="tot"><span>Total</span><span class="num">${inr(f.tot)}</span></div>
      <div class="mute"><span>Balance after advance</span><span class="num">${inr(f.bal)}</span></div>`;
  }

  function mNew(room, date) {
    pendingIdFile = null;
    const TY = getTY();
    const idTypes = getIdTypes();
    const ci = date || TODAY;
    const co = add(ci, 1);
    const defaultTypeKey = Object.keys(TY)[0] || "DLX";
    const type = room && rm(room) ? rm(room).type : defaultTypeKey;

    open(
      `${hdr("New reservation", `Standard check-in ${S.settings.checkInTime} · check-out ${S.settings.checkOutTime}`)}
      <form data-form="new" id="fnew">
        <div class="fgrid">
          <label class="full">Guest name<input id="nf-name" list="gl" required autocomplete="off" placeholder="Full name as on ID"></label>
          <datalist id="gl">${S.guests.map((g) => `<option value="${esc(g.name)}">`).join("")}</datalist>
          <label>Phone<input id="nf-phone" type="tel" required placeholder="+91 98xxx xxxxx"></label>
          <label>Email<input id="nf-email" type="email" placeholder="name@email.com"></label>
          <label>ID proof<select id="nf-idtype"><option value="">Select ID proof</option>${idTypes.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join("")}</select></label>
          <label>Upload ID<input id="nf-idfile" type="file" accept="image/*,.pdf"><span class="file-meta" id="nf-idmeta">Image or PDF (optional)</span></label>
          <label class="full" id="nf-idother-wrap" style="display:none">Specify ID proof<input id="nf-idother" placeholder="Enter ID proof type"></label>
          <label>Check-in<input id="nf-ci" type="date" value="${ci}" min="${TODAY}" required></label>
          <label>Check-out<input id="nf-co" type="date" value="${co}" required></label>
          <label>Room type<select id="nf-type">${Object.entries(TY).map(([k, t]) => `<option value="${k}" ${k === type ? "selected" : ""}>${esc(t.name)}, from ${inr(t.rate)}</option>`).join("")}</select></label>
          <label>Room<select id="nf-room">${roomOpts(ci, co, type, room)}</select></label>
          <label>Adults<input id="nf-ad" type="number" min="1" max="6" value="2"></label>
          <label>Children<input id="nf-ch" type="number" min="0" max="4" value="0"></label>
          <label>Source<select id="nf-src">${[...new Set(SRC)].map((s) => `<option>${s}</option>`).join("")}</select></label>
          <label>Nightly rate (₹)<input id="nf-rate" type="number" min="0" step="50" value="${TY[type]?.rate || 6500}"></label>
          <label>Advance deposit (₹)<input id="nf-adv" type="number" min="0" step="100" value="0"></label>
          <label>Deposit method<select id="nf-meth">${METH.map((m) => `<option>${m}</option>`).join("")}</select></label>
          <label class="full">Note<input id="nf-note" placeholder="Arrival time, special requests"></label>
          <div class="full sum" id="nf-sum"></div>
        </div>
        <p class="err" id="nf-err"></p>
        <div class="acts">
          <button type="submit" class="btn pri">Create reservation</button>
          <button type="button" class="btn ghost" data-act="close">Cancel</button>
        </div>
      </form>`,
      "modal"
    );
    nfSum();
  }

  /* --- Edit Reservation Modal --- */
  function edSum(b) {
    const ci = $("#ed-ci").value;
    const co = $("#ed-co").value;
    const rate = +$("#ed-rate").value || 0;
    if (!(co > ci)) {
      $("#ed-sum").innerHTML = "<div>Choose a check-out after check-in.</div>";
      return;
    }
    const prev = fol(b);
    const next = fol({ ...b, ci, co, rate });
    const delta = next.tot - prev.tot;
    $("#ed-sum").innerHTML = `
      <div><span>${inr(rate)} × ${next.n} night${next.n > 1 ? "s" : ""}${next.discountAmt ? ` (after ${inr(next.discountAmt)} discount)` : ""}</span><span class="num">${inr(next.room)}</span></div>
      <div><span>GST</span><span class="num">${inr(next.tax)}</span></div>
      <div class="tot"><span>Updated total (was ${inr(prev.tot)})</span><span class="num">${inr(next.tot)}</span></div>
      <div class="mute"><span>Difference / Updated balance</span><span class="num">${delta >= 0 ? "+" : ""}${inr(delta)} · Bal ${inr(next.bal)}</span></div>`;
  }

  function mEditBooking(id) {
    const b = bk(id);
    if (!b) return;
    pendingIdFile = null;
    const TY = getTY();
    const idTypes = getIdTypes();
    const g = gst(b.guest);
    const curRoom = rm(b.room);
    const curType = curRoom ? curRoom.type : Object.keys(TY)[0];
    const curIdType = b.idProofType || g.idType || "";
    const isOtherId = curIdType && !idTypes.includes(curIdType);
    const allIdOpts = [...(isOtherId ? [curIdType] : []), ...idTypes];

    open(
      `${hdr("Edit reservation " + esc(b.id), `${esc(g.name)} · ${b.status === "in" ? "In house" : "Reserved"}`)}
      <form data-form="edit" data-id="${b.id}">
        <div class="fgrid">
          <label class="full">Guest name<input id="ed-name" required value="${esc(g.name)}"></label>
          <label>Phone<input id="ed-phone" type="tel" required value="${esc(g.phone)}"></label>
          <label>Email<input id="ed-email" type="email" value="${esc(g.email)}"></label>
          <label>ID proof<select id="ed-idtype"><option value="">Select ID proof</option>${allIdOpts.map((t) => `<option value="${esc(t)}" ${t === curIdType ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
          <label>Replace ID file<input id="ed-idfile" type="file" accept="image/*,.pdf"><span class="file-meta" id="ed-idmeta">${(b.idDoc || g.idDoc) ? `Current: ${esc((b.idDoc || g.idDoc).name)}` : "Image or PDF (optional)"}</span></label>
          <label class="full" id="ed-idother-wrap" style="${curIdType === "Others" ? "" : "display:none"}">Specify ID proof<input id="ed-idother" placeholder="Enter ID proof type"></label>
          <label>Check-in<input id="ed-ci" type="date" value="${b.ci}" ${b.status === "in" ? "readonly" : ""} required></label>
          <label>Check-out<input id="ed-co" type="date" value="${b.co}" min="${add(b.ci, 1)}" required></label>
          <label>Room type<select id="ed-type">${Object.entries(TY).map(([k, t]) => `<option value="${k}" ${k === curType ? "selected" : ""}>${esc(t.name)}, ${inr(t.rate)}</option>`).join("")}</select></label>
          <label>Room<select id="ed-room">${roomOpts(b.ci, b.co, curType, b.room, b.id)}</select></label>
          <label>Adults<input id="ed-ad" type="number" min="1" max="6" value="${b.adults}"></label>
          <label>Children<input id="ed-ch" type="number" min="0" max="4" value="${b.children}"></label>
          <label>Source<select id="ed-src">${[...new Set([b.source, ...SRC])].map((s) => `<option ${s === b.source ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></label>
          <label>Nightly rate (₹)<input id="ed-rate" type="number" min="0" step="50" value="${b.rate}"></label>
          <label class="full">Note<input id="ed-note" value="${esc(b.note)}" placeholder="Arrival time, special requests"></label>
          <div class="full sum" id="ed-sum"></div>
        </div>
        <p class="err" id="ed-err"></p>
        <div class="acts">
          <button type="submit" class="btn pri">Save changes</button>
          <button type="button" class="btn ghost" data-act="bk" data-id="${b.id}">Back</button>
        </div>
      </form>`,
      "modal"
    );
    edSum(b);
  }

  /* --- Group Booking Modal --- */
  function mGroupNew() {
    const TY = getTY();
    const ci = TODAY;
    const co = add(TODAY, 1);
    const defType = Object.keys(TY)[0] || "DLX";
    const avail = free(ci, co, "");
    const r1 = avail[0];
    const r2 = avail[1];

    const rowTpl = (idx, chosenRoom) => {
      const tKey = chosenRoom ? chosenRoom.type : defType;
      return `<div class="grp-row" data-grprow>
        <select class="gr-type">${Object.entries(TY).map(([k, t]) => `<option value="${k}" ${k === tKey ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select>
        <select class="gr-room">${roomOpts(ci, co, tKey, chosenRoom ? chosenRoom.no : "")}</select>
        <input class="gr-rate" type="number" min="0" step="50" value="${TY[tKey]?.rate || 6500}" aria-label="Nightly rate">
        <button type="button" class="btn sm danger" data-act="grpdelrow" aria-label="Remove room">×</button>
      </div>`;
    };

    open(
      `${hdr("New group booking", "Book multiple rooms under one group folio")}
      <form data-form="groupnew" id="fgrp">
        <div class="fgrid">
          <label>Group / Event name<input id="gn-name" required placeholder="e.g. Apex Corp Offsite"></label>
          <label>Organizer / Lead guest<input id="gn-lead" required placeholder="Contact full name"></label>
          <label>Phone<input id="gn-phone" type="tel" required placeholder="+91 98xxx xxxxx"></label>
          <label>Source<select id="gn-src">${[...new Set(SRC)].map((s) => `<option>${s}</option>`).join("")}</select></label>
          <label>Check-in<input id="gn-ci" type="date" value="${ci}" min="${TODAY}" required></label>
          <label>Check-out<input id="gn-co" type="date" value="${co}" required></label>
          <div class="full">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <span style="font-size:13px;font-weight:500;color:var(--mute)">Rooms in group</span>
              <button type="button" class="btn sm" data-act="grpaddrow">+ Add room</button>
            </div>
            <div id="grp-rows">
              ${rowTpl(0, r1)}${rowTpl(1, r2)}
            </div>
          </div>
          <label>Group advance deposit (₹)<input id="gn-adv" type="number" min="0" step="100" value="0"></label>
          <label>Deposit method<select id="gn-meth">${METH.map((m) => `<option>${m}</option>`).join("")}</select></label>
        </div>
        <p class="err" id="gn-err"></p>
        <div class="acts">
          <button type="submit" class="btn pri">Create group booking</button>
          <button type="button" class="btn ghost" data-act="close">Cancel</button>
        </div>
      </form>`,
      "modal"
    );
  }

  /* --- Check-in Modal (with Early Check-in support) --- */
  function mCheckin(id) {
    const b = bk(id);
    if (!b) return;
    const g = gst(b.guest);
    const r = rm(b.room);
    const idTypes = getIdTypes();
    const curIdType = b.idProofType || g.idType || "";
    const allIdOpts = [...(curIdType && !idTypes.includes(curIdType) ? [curIdType] : []), ...idTypes];
    const isEarly = now() < (S.settings.checkInTime || "14:00");

    open(
      `${hdr("Check in " + esc(g.name), `${esc(b.id)}, ${fd(b.ci)} to ${fd(b.co)}`)}
      <form data-form="ci" data-id="${b.id}">
        <div class="fgrid">
          <label>ID type<select id="ci-t">${allIdOpts.map((t) => `<option value="${esc(t)}" ${t === curIdType ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
          <label>ID reference<input id="ci-n" required value="${esc(g.idNo)}" placeholder="Document number or reference"></label>
          <label class="full">Room<select id="ci-r">${roomOpts(b.ci, b.co, "", b.room, b.id)}</select></label>
          <label class="full" style="flex-direction:row;align-items:center;gap:10px;color:var(--ink);cursor:pointer">
            <input type="checkbox" id="ci-early" ${isEarly ? "checked" : ""} style="width:18px;min-height:18px;margin:0">
            <span>Apply early check-in fee (std ${esc(S.settings.checkInTime || "14:00")}, now ${now()})</span>
          </label>
          <label class="full" id="ci-early-fee-wrap" style="${isEarly ? "" : "display:none"}">
            Early check-in charge (₹, +${Number(S.settings.tax.extraPct ?? 18)}% GST)
            <input id="ci-early-amt" type="number" min="0" step="50" value="${Number(S.settings.earlyCheckInFee ?? 2000)}">
          </label>
          <p class="full note" style="margin:0">${r.hk === "dirty" ? `<span style="color:var(--warn)">Room ${r.no} is still dirty.</span> Pick another room or ask housekeeping to clear it first.` : `Room ${r.no} is ${HK[r.hk].toLowerCase()}. ${g.country && g.country !== "India" ? "Foreign national: submit Form C within 24 hours." : ""}`}</p>
          <div class="full sum"><div><span>Current balance on folio</span><span class="num">${inr(fol(b).bal)}</span></div></div>
        </div>
        <p class="err" id="ci-err"></p>
        <div class="acts">
          <button type="submit" class="btn acc">Confirm check-in</button>
          <button type="button" class="btn ghost" data-act="close">Back</button>
        </div>
      </form>`,
      "modal"
    );
  }

  /* --- Room Move Modal --- */
  function mRoomMove(id) {
    const b = bk(id);
    if (!b) return;
    const TY = getTY();
    const g = gst(b.guest);
    const fromDate = b.status === "in" && TODAY > b.ci ? TODAY : b.ci;
    const candidates = free(fromDate, b.co, "", b.id).filter((r) => r.no !== b.room);

    open(
      `${hdr("Move room", `${esc(g.name)} · currently in room ${esc(b.room)}`)}
      <form data-form="move" data-id="${b.id}">
        <div class="fgrid">
          <label class="full">Destination room
            <select id="mv-room" required>
              ${
                candidates.length
                  ? candidates
                      .map(
                        (r) =>
                          `<option value="${r.no}" data-rate="${TY[r.type]?.rate || b.rate}">${r.no} — ${esc(TY[r.type]?.name || r.type)} (${HK[r.hk].toLowerCase()}, ${inr(TY[r.type]?.rate || b.rate)}/night)</option>`
                      )
                      .join("")
                  : '<option value="">No other rooms available for remaining dates</option>'
              }
            </select>
          </label>
          <label>Rate handling
            <select id="mv-ratemode">
              <option value="keep">Keep existing rate (${inr(b.rate)}/night)</option>
              <option value="new">Switch to new room type rate</option>
            </select>
          </label>
          <label>Previous room (${esc(b.room)}) status
            <select id="mv-oldhk">
              <option value="dirty" ${b.status === "in" ? "selected" : ""}>Mark Dirty (occupied)</option>
              <option value="clean" ${b.status !== "in" ? "selected" : ""}>Keep Clean</option>
            </select>
          </label>
          <label class="full">Reason for room move<input id="mv-reason" placeholder="e.g. Guest requested higher floor / AC issue"></label>
        </div>
        <p class="err" id="mv-err"></p>
        <div class="acts">
          <button type="submit" class="btn pri">Confirm room move</button>
          <button type="button" class="btn ghost" data-act="bk" data-id="${b.id}">Back</button>
        </div>
      </form>`,
      "modal"
    );
  }

  /* --- Extend / Shorten Stay Modal --- */
  function mExtendStay(id) {
    const b = bk(id);
    if (!b) return;
    const g = gst(b.guest);
    const minCo = b.status === "in" && TODAY > b.ci ? TODAY : add(b.ci, 1);

    open(
      `${hdr("Extend or shorten stay", `${esc(g.name)} · Room ${esc(b.room)}`)}
      <form data-form="extend" data-id="${b.id}">
        <div class="fgrid">
          <label>Check-in<input id="ex-ci" type="date" value="${b.ci}" ${b.status === "in" ? "readonly" : ""} required></label>
          <label>New check-out<input id="ex-co" type="date" value="${b.co}" min="${minCo}" required></label>
          <div class="full sum" id="ex-sum"></div>
        </div>
        <p class="err" id="ex-err"></p>
        <div class="acts">
          <button type="submit" class="btn pri">Update stay dates</button>
          <button type="button" class="btn ghost" data-act="bk" data-id="${b.id}">Back</button>
        </div>
      </form>`,
      "modal"
    );
    updateExtendPreview(b);
  }

  function updateExtendPreview(b) {
    const ci = $("#ex-ci").value;
    const co = $("#ex-co").value;
    if (!(co > ci)) {
      $("#ex-sum").innerHTML = "<div>Check-out must be after check-in.</div>";
      return;
    }
    const roomFree = free(ci, co, "", b.id).some((r) => r.no === b.room);
    const prev = fol(b);
    const next = fol({ ...b, ci, co });
    const delta = next.tot - prev.tot;
    $("#ex-sum").innerHTML = `
      <div><span>Nights</span><span class="num">${prev.n} → ${next.n} night${next.n > 1 ? "s" : ""}</span></div>
      <div><span>Room ${esc(b.room)} availability</span><span class="num" style="color:${roomFree ? "var(--acc)" : "var(--warn)"}">${roomFree ? "Available" : "Conflict on new dates"}</span></div>
      <div class="tot"><span>Updated total</span><span class="num">${inr(next.tot)} (${delta >= 0 ? "+" : ""}${inr(delta)})</span></div>`;
  }

  /* --- Discount Modal (Reason + Manager Approval) --- */
  function mDiscount(id) {
    const b = bk(id);
    if (!b) return;
    const f = fol(b);
    const owners = S.staff.filter((s) => s.role === "owner" && s.active !== false);
    const mgrLoggedIn = hasOwnerAccess();
    const u = currentUser();

    open(
      `${hdr("Add discount", `${esc(b.id)} · Gross room tariff ${inr(f.grossRoom)}`)}
      <form data-form="disc" data-id="${b.id}">
        <div class="fgrid">
          <label>Discount type
            <select id="dc-type">
              <option value="pct">Percentage (% of room tariff)</option>
              <option value="flat">Flat amount (₹ off tariff)</option>
            </select>
          </label>
          <label>Value<input id="dc-val" type="number" min="1" step="1" required value="10"></label>
          <label class="full">Reason (required)<input id="dc-reason" required placeholder="e.g. Corporate rate, repeat guest courtesy, service recovery"></label>
          ${
            mgrLoggedIn
              ? `<p class="full note" style="margin:0">Authorized directly by <b>${esc(u.name)}</b> (${esc(ROLE_LABELS[u.role] || u.role)}).</p>`
              : `<label>Approving manager
                  <select id="dc-mgr">
                    ${owners.map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join("")}
                  </select>
                </label>
                <label>Manager PIN (required above ${Number(S.settings.discountApprovalPct ?? 0)}%)
                  <input id="dc-pin" type="password" inputmode="numeric" maxlength="6" placeholder="Manager PIN">
                </label>`
          }
        </div>
        <p class="err" id="dc-err"></p>
        <div class="acts">
          <button type="submit" class="btn pri">Apply discount</button>
          <button type="button" class="btn ghost" data-act="bk" data-id="${b.id}">Back</button>
        </div>
      </form>`,
      "modal"
    );
  }

  /* --- Deposit / Payment Modal --- */
  function mPay(id) {
    const b = bk(id);
    if (!b) return;
    const f = fol(b);
    open(
      `${hdr("Record deposit or payment", `${esc(b.id)}, balance ${inr(f.bal)}`)}
      <form data-form="pay" data-id="${b.id}">
        <div class="fgrid">
          <label>Entry type
            <select id="p-kind">
              <option value="payment" ${b.status !== "reserved" ? "selected" : ""}>Stay payment</option>
              <option value="deposit" ${b.status === "reserved" ? "selected" : ""}>Advance deposit</option>
              <option value="security">Security deposit (refundable)</option>
            </select>
          </label>
          <label>Amount (₹)<input id="p-a" type="number" min="1" required value="${Math.max(0, f.bal) || ""}"></label>
          <label>Method<select id="p-m">${METH.map((m) => `<option>${m}</option>`).join("")}</select></label>
          <label>Reference<input id="p-r" placeholder="UPI ref, card last 4, receipt no."></label>
        </div>
        <p class="err" id="p-err"></p>
        <div class="acts">
          <button type="submit" class="btn pri">Save entry</button>
          <button type="button" class="btn ghost" data-act="bk" data-id="${b.id}">Back</button>
        </div>
      </form>`,
      "modal"
    );
  }

  /* --- Refund Modal --- */
  function mRefund(id) {
    const b = bk(id);
    if (!b) return;
    const f = fol(b);
    const suggested = f.bal < 0 ? Math.abs(f.bal) : f.securityHeld || f.paid;
    open(
      `${hdr("Issue refund", `${esc(b.id)} · Net paid ${inr(f.paid)}`)}
      <form data-form="refund" data-id="${b.id}">
        <div class="fgrid">
          <label>Refund amount (₹)<input id="rf-amt" type="number" min="1" max="${Math.max(1, f.paid)}" required value="${Math.max(0, suggested) || ""}"></label>
          <label>Refund method
            <select id="rf-meth">
              <option>UPI</option>
              <option>Card reversal</option>
              <option>Cash</option>
              <option>Bank transfer</option>
            </select>
          </label>
          <label class="full">Reason (required)<input id="rf-reason" required placeholder="e.g. Cancellation refund, security deposit return, early departure credit"></label>
          <label class="full">Reference<input id="rf-ref" placeholder="Transaction / voucher reference"></label>
        </div>
        <p class="err" id="rf-err"></p>
        <div class="acts">
          <button type="submit" class="btn pri">Record refund</button>
          <button type="button" class="btn ghost" data-act="bk" data-id="${b.id}">Back</button>
        </div>
      </form>`,
      "modal"
    );
  }

  /* --- Split Bill Modal --- */
  function mSplitBill(id) {
    const b = bk(id);
    if (!b) return;
    const g = gst(b.guest);
    const f = fol(b);
    const roomWithTax = Math.round(f.room * (1 + f.tr));
    const extrasWithTax = Math.max(0, f.tot - roomWithTax);

    if (!b.splits) {
      b.splits = {
        mode: "itemized",
        shares: [
          { label: "Folio A — Room & Tariff", payer: g.name, gstin: "", amount: roomWithTax, paid: Math.min(f.paid, roomWithTax) },
          { label: "Folio B — Incidentals & Extras", payer: g.name, gstin: "", amount: extrasWithTax, paid: Math.max(0, f.paid - roomWithTax) }
        ]
      };
    }

    const sp = b.splits;
    open(
      `${hdr("Split bill · " + esc(b.id), `Total folio ${inr(f.tot)} · Paid ${inr(f.paid)} · Balance ${inr(f.bal)}`)}
      <form data-form="split" data-id="${b.id}">
        <div class="fgrid" style="margin-bottom:14px">
          <label>Split mode
            <select id="sp-mode" data-act="spmode" data-id="${b.id}">
              <option value="itemized" ${sp.mode === "itemized" ? "selected" : ""}>Company / Room vs. Guest Extras</option>
              <option value="equal2" ${sp.mode === "equal2" ? "selected" : ""}>Equal 2-way split</option>
              <option value="equal3" ${sp.mode === "equal3" ? "selected" : ""}>Equal 3-way split</option>
            </select>
          </label>
          <div style="display:flex;align-items:flex-end">
            <span class="note">Adjust payer names, corporate GSTIN, or amounts below.</span>
          </div>
        </div>

        <div style="display:grid;gap:12px">
          ${sp.shares
            .map(
              (sh, idx) => `<div class="split-card">
                <div class="split-head">
                  <b>${esc(sh.label)}</b>
                  <span class="pill">Share ${idx + 1}</span>
                </div>
                <div class="fgrid">
                  <label>Payer / Company name<input class="sp-payer" data-idx="${idx}" value="${esc(sh.payer)}" required></label>
                  <label>Payer GSTIN (optional)<input class="sp-gstin" data-idx="${idx}" value="${esc(sh.gstin || "")}" placeholder="For corporate invoice"></label>
                  <label>Share amount (₹)<input class="sp-amt" data-idx="${idx}" type="number" min="0" step="1" value="${Math.round(sh.amount)}"></label>
                  <label>Allocated paid (₹)<input class="sp-paid" data-idx="${idx}" type="number" min="0" step="1" value="${Math.round(sh.paid)}"></label>
                </div>
              </div>`
            )
            .join("")}
        </div>
        <p class="err" id="sp-err"></p>
        <div class="acts">
          <button type="submit" class="btn pri">Save split folios</button>
          <button type="button" class="btn ghost" data-act="bk" data-id="${b.id}">Back</button>
        </div>
      </form>`,
      "modal"
    );
  }

  /* --- Cancel / No-Show with Retention Charge Modal --- */
  function mCancelOrNoShow(id, mode) {
    const b = bk(id);
    if (!b) return;
    const g = gst(b.guest);
    const f = fol(b);
    const isNoShow = mode === "noshow";
    const defaultFee = isNoShow ? b.rate : 0;

    open(
      `${hdr(isNoShow ? `Mark ${b.id} as No-Show` : `Cancel booking ${b.id}`, `${esc(g.name)} · Room ${esc(b.room)}`)}
      <form data-form="cancelns" data-id="${b.id}" data-mode="${mode}">
        <p class="note" style="margin-top:0">Room ${esc(b.room)} is released immediately. Any retention fee posted below is taxed at ${Number(S.settings.tax.extraPct ?? 18)}% GST and offset against ${inr(f.paid)} already collected.</p>
        <div class="fgrid">
          <label>Fee preset
            <select id="cn-preset">
              <option value="0" ${defaultFee === 0 ? "selected" : ""}>No fee (₹0)</option>
              <option value="${b.rate}" ${defaultFee === b.rate ? "selected" : ""}>1 night tariff (${inr(b.rate)})</option>
              <option value="${f.grossRoom}">Full stay tariff (${inr(f.grossRoom)})</option>
            </select>
          </label>
          <label>${isNoShow ? "No-show charge" : "Cancellation charge"} (₹, before GST)
            <input id="cn-fee" type="number" min="0" step="50" value="${defaultFee}">
          </label>
          <label class="full">Reason / note<input id="cn-reason" placeholder="${isNoShow ? "Guest did not arrive by night audit" : "Cancelled by guest / schedule change"}"></label>
        </div>
        <p class="err" id="cn-err"></p>
        <div class="acts">
          <button type="submit" class="btn danger">${isNoShow ? "Confirm no-show" : "Confirm cancellation"}</button>
          <button type="button" class="btn ghost" data-act="bk" data-id="${b.id}">Keep reservation</button>
        </div>
      </form>`,
      "modal"
    );
  }

  /* --- Cash Drawer / Shift Close Modal --- */
  function mShiftClose() {
    const cm = shiftCashMetrics();
    open(
      `${hdr("Cash drawer & shift close", `${TODAY} · ${esc(currentUser()?.name || "")}`)}
      <form data-form="shiftclose">
        <div class="sum" style="margin-bottom:14px">
          <div><span>Opening cash float</span><span class="num">${inr(cm.opening)}</span></div>
          <div><span>+ Cash received today</span><span class="num">${inr(cm.cashIn)}</span></div>
          <div><span>− Cash refunds paid out</span><span class="num">${inr(-cm.cashOut)}</span></div>
          <div class="tot"><span>Expected cash in drawer</span><span class="num">${inr(cm.expected)}</span></div>
        </div>
        <div class="fgrid">
          <label>Counted physical cash (₹)<input id="sc-counted" type="number" min="0" step="1" required value="${cm.expected}"></label>
          <label>Next shift opening float (₹)<input id="sc-nextfloat" type="number" min="0" step="100" required value="${cm.opening}"></label>
          <label class="full">Shift handover notes<input id="sc-note" placeholder="Any notes for incoming front desk shift"></label>
        </div>
        <p class="err" id="sc-err"></p>
        <div class="acts">
          <button type="submit" class="btn pri">Close shift &amp; log handover</button>
          <button type="button" class="btn ghost" data-act="close">Cancel</button>
        </div>
      </form>`,
      "modal"
    );
  }

  /* --- Night Audit Modal --- */
  function mNightAudit() {
    const unarrived = S.bookings.filter((b) => b.status === "reserved" && b.ci <= TODAY);
    const overdue = S.bookings.filter((b) => b.status === "in" && b.co <= TODAY);
    const t = day(TODAY);
    const cm = shiftCashMetrics();
    const existing = S.nightAudits.find((a) => a.date === TODAY);

    open(`
      ${hdr("Night audit · " + fd(TODAY), existing ? `Closed by ${esc(existing.by)} at ${esc(existing.at)}` : "Pre-close reconciliation")}
      <div class="sec" style="border-top:0;padding-top:0">
        <h3>1. Unarrived reservations due today (${unarrived.length})</h3>
        ${
          unarrived.length
            ? unarrived
                .map(
                  (b) => `<div class="chk-item">
                    <div><b>${esc(gst(b.guest).name)}</b><div class="mute" style="font-size:13px">Room ${esc(b.room)} · ${esc(b.id)}</div></div>
                    <div style="display:flex;gap:6px">
                      <button type="button" class="btn sm acc" data-act="ci" data-id="${b.id}">Check in</button>
                      <button type="button" class="btn sm danger" data-act="noshow" data-id="${b.id}">No-show</button>
                    </div>
                  </div>`
                )
                .join("")
            : '<p class="mute" style="margin:0">All expected arrivals have been processed.</p>'
        }
      </div>
      <div class="sec">
        <h3>2. Departures still in house (${overdue.length})</h3>
        ${
          overdue.length
            ? overdue
                .map(
                  (b) => `<div class="chk-item">
                    <div><b>${esc(gst(b.guest).name)}</b><div class="mute" style="font-size:13px">Room ${esc(b.room)} · Bal ${inr(fol(b).bal)}</div></div>
                    <div style="display:flex;gap:6px">
                      <button type="button" class="btn sm" data-act="extend" data-id="${b.id}">Extend</button>
                      <button type="button" class="btn sm pri" data-act="co" data-id="${b.id}">Check out</button>
                    </div>
                  </div>`
                )
                .join("")
            : '<p class="mute" style="margin:0">No overdue departures remaining.</p>'
        }
      </div>
      <div class="sec">
        <h3>3. Tonight's posted totals</h3>
        <div class="sum">
          <div><span>Occupancy (${t.sold} / ${t.av} rooms)</span><span class="num">${pct(t.occ)}</span></div>
          <div><span>ADR / RevPAR</span><span class="num">${inr(t.adr)} / ${inr(t.revpar)}</span></div>
          <div><span>Room revenue posted (before GST)</span><span class="num">${inr(t.rev)}</span></div>
          <div class="tot"><span>Net payments collected today</span><span class="num">${inr(cm.todayPays.reduce((a, p) => a + Number(p.amt || 0), 0))}</span></div>
        </div>
      </div>
      <div class="acts">
        <button type="button" class="btn pri" data-act="runnightaudit">${existing ? "Re-post & update night audit" : "Post & close night audit"}</button>
        <button type="button" class="btn ghost" data-act="close">Close</button>
      </div>`, "modal");
  }

  const effCo = (b) => (b.co > TODAY && TODAY > b.ci ? TODAY : b.co);

  function updateCoSummary(b) {
    const lateChecked = Boolean($("#co-late")?.checked);
    const lateFee = lateChecked ? Math.max(0, +($("#co-late-amt")?.value || 0)) : 0;
    const extras = lateFee > 0 ? [...b.extras, { item: "Late check-out", amt: lateFee, at: TODAY }] : b.extras;
    const f = fol({ ...b, co: effCo(b), extras });
    const sumEl = $("#co-sum");
    if (sumEl) {
      sumEl.innerHTML = `
        <div><span>Room and charges</span><span class="num">${inr(f.room + f.ex)}</span></div>
        <div><span>GST</span><span class="num">${inr(f.tax)}</span></div>
        <div><span>Paid</span><span class="num">${inr(-f.paid)}</span></div>
        <div class="tot"><span>${f.bal < 0 ? "Refund due" : "Balance to settle"}</span><span class="num">${inr(Math.abs(f.bal))}</span></div>`;
    }
    const payWrap = $("#co-pay-wrap");
    if (payWrap) {
      payWrap.style.display = f.bal !== 0 ? "" : "none";
      const lbl = $("#co-a-lbl");
      if (lbl) lbl.textContent = f.bal < 0 ? "Refund (₹)" : "Amount received (₹)";
      const inp = $("#co-a");
      if (inp) inp.value = Math.abs(f.bal);
    }
    const settledMsg = $("#co-settled-msg");
    if (settledMsg) settledMsg.style.display = f.bal === 0 ? "" : "none";
  }

  function mCheckout(id) {
    const b = bk(id);
    if (!b) return;
    const g = gst(b.guest);
    const isLate = now() > (S.settings.checkOutTime || "11:00");
    const defaultLate = Number(S.settings.lateCheckOutFee ?? 2000);
    open(
      `${hdr("Check out room " + esc(b.room), `${esc(g.name)}, ${esc(b.id)}`)}
      <form data-form="co" data-id="${b.id}">
        ${effCo(b) !== b.co ? `<p class="note">Early departure: charged for ${Math.max(1, diff(b.ci, effCo(b)))} night(s) instead of ${diff(b.ci, b.co)}.</p>` : ""}
        <div class="fgrid" style="margin-bottom:14px">
          <label class="full" style="flex-direction:row;align-items:center;gap:10px;color:var(--ink);cursor:pointer">
            <input type="checkbox" id="co-late" ${isLate ? "checked" : ""} style="width:18px;min-height:18px;margin:0">
            <span>Apply late check-out fee (std ${esc(S.settings.checkOutTime || "11:00")}, now ${now()})</span>
          </label>
          <label class="full" id="co-late-wrap" style="${isLate ? "" : "display:none"}">
            Late check-out charge (₹, +${Number(S.settings.tax.extraPct ?? 18)}% GST)
            <input id="co-late-amt" type="number" min="0" step="50" value="${defaultLate}">
          </label>
        </div>
        <div class="sum" id="co-sum" style="margin-bottom:16px"></div>
        <div class="fgrid" id="co-pay-wrap">
          <label><span id="co-a-lbl">Amount received (₹)</span><input id="co-a" type="number" value="0" min="0"></label>
          <label>Method<select id="co-m">${METH.filter((m) => m !== "OTA prepaid").map((m) => `<option>${m}</option>`).join("")}</select></label>
        </div>
        <p class="mute" id="co-settled-msg" style="display:none">Folio is settled.</p>
        <p class="err" id="co-err"></p>
        <div class="acts">
          <button type="submit" class="btn pri">Settle and check out</button>
          <button type="button" class="btn ghost" data-act="close">Back</button>
        </div>
      </form>`,
      "modal"
    );
    updateCoSummary(b);
  }

  function mChg(id) {
    const extras = getExtras();
    open(
      `${hdr("Add charge", `${esc(id)}, room-related services only`)}
      <form data-form="chg" data-id="${id}">
        <div class="fgrid">
          <label>Item<select id="c-i">${extras.map(([n, a]) => `<option value="${n}" data-a="${a}">${n}</option>`).join("")}</select></label>
          <label>Amount (₹)<input id="c-a" type="number" min="1" required value="${extras[0][1]}"></label>
        </div>
        <p class="note">GST at ${Number(S.settings.tax.extraPct ?? 18)}% is added to charges on the folio.</p>
        <div class="acts">
          <button type="submit" class="btn pri">Add to folio</button>
          <button type="button" class="btn ghost" data-act="bk" data-id="${id}">Back</button>
        </div>
      </form>`,
      "modal"
    );
  }

  function mResetPin(id) {
    if (!canAccessSettings()) return;
    const st = S.staff.find((s) => s.id === id);
    if (!st) return;
    open(
      `${hdr("Reset PIN · " + esc(st.name), `${ROLE_LABELS[st.role]} · ${st.active !== false ? "Active" : "Inactive"}`)}
      <form data-form="resetpin" data-id="${st.id}">
        <div class="fgrid">
          <label>New PIN (4–6 digits)<input id="rp-new" type="password" inputmode="numeric" minlength="4" maxlength="6" required autocomplete="new-password" placeholder="Enter new PIN"></label>
          <label>Confirm new PIN<input id="rp-conf" type="password" inputmode="numeric" minlength="4" maxlength="6" required autocomplete="new-password" placeholder="Re-enter PIN"></label>
        </div>
        <p class="err" id="rp-err"></p>
        <div class="acts">
          <button type="submit" class="btn pri">Update PIN</button>
          <button type="button" class="btn ghost" data-act="close">Cancel</button>
        </div>
      </form>`,
      "modal"
    );
  }

  function mChangeMyPin() {
    const u = currentUser();
    if (!u) return;
    open(
      `${hdr("Change your PIN", `${esc(u.name)} · ${ROLE_LABELS[u.role]}`)}
      <form data-form="mypin">
        <div class="fgrid">
          <label class="full">Current PIN<input id="mp-cur" type="password" inputmode="numeric" maxlength="6" required autocomplete="current-password" placeholder="Enter current PIN"></label>
          <label>New PIN (4–6 digits)<input id="mp-new" type="password" inputmode="numeric" minlength="4" maxlength="6" required autocomplete="new-password" placeholder="Enter new PIN"></label>
          <label>Confirm new PIN<input id="mp-conf" type="password" inputmode="numeric" minlength="4" maxlength="6" required autocomplete="new-password" placeholder="Re-enter new PIN"></label>
        </div>
        <p class="err" id="mp-err"></p>
        <div class="acts">
          <button type="submit" class="btn pri">Save new PIN</button>
          <button type="button" class="btn ghost" data-act="close">Cancel</button>
        </div>
      </form>`,
      "modal"
    );
  }

  function mConfirm(title, text, act, id, label) {
    open(
      `${hdr(esc(title), "Please confirm")}
      <p>${esc(text)}</p>
      <div class="acts">
        <button type="button" class="btn danger" data-act="${act}" data-id="${esc(id)}">${esc(label)}</button>
        <button type="button" class="btn ghost" data-act="close">Keep it</button>
      </div>`,
      "modal"
    );
  }

  function mViewId(doc, subtitle, backAct, backId) {
    if (!doc || !doc.dataUrl) {
      toast("No preview stored for this file", false);
      return;
    }
    const isPdf = doc.type === "application/pdf" || doc.name.toLowerCase().endsWith(".pdf");
    const preview = isPdf
      ? `<iframe class="id-preview-pdf" src="${doc.dataUrl}" title="${esc(doc.name)}"></iframe>`
      : `<img class="id-preview" src="${doc.dataUrl}" alt="${esc(doc.name)}">`;
    open(
      `${hdr(esc(doc.name), esc(subtitle))}
      ${preview}
      <div class="acts" style="margin-top:16px">
        <a class="btn pri" href="${doc.dataUrl}" download="${esc(doc.name)}">Download file</a>
        <button type="button" class="btn ghost" data-act="${backAct}" data-id="${esc(backId)}">Back</button>
      </div>`,
      "modal"
    );
  }

  function mInvoice(id) {
    const b = bk(id);
    if (!b) return;
    const TY = getTY();
    const g = gst(b.guest);
    const r = rm(b.room);
    const f = fol(b);
    const cfg = S.settings;

    const discRows = (b.discounts || [])
      .map((d) => {
        const amt = d.type === "pct" ? Math.round((f.grossRoom * Number(d.val || 0)) / 100) : Math.round(Number(d.val || 0));
        return `<tr><td>Discount (${d.type === "pct" ? `${d.val}%` : inr(d.val)}) — ${esc(d.reason)}</td><td class="num">${inr(-amt)}</td></tr>`;
      })
      .join("");

    open(
      `${hdr("Tax Invoice · " + esc(b.id), "Print-ready GST folio")}
      <div class="inv-sheet">
        <div class="inv-top">
          <div class="inv-brand">
            ${logoHtml("print")}
            <div>
              <b style="font:600 18px/1.15 'Inter Tight',sans-serif;display:block">${esc(cfg.hotelName)}</b>
              <div class="mute" style="font-size:13px">${esc(cfg.address || "")}</div>
              <div class="mute" style="font-size:13px">${esc([cfg.phone, cfg.email].filter(Boolean).join(" · "))}</div>
              <div style="font-size:13px;margin-top:4px"><b>GSTIN:</b> ${esc(cfg.gstin || "–")}</div>
            </div>
          </div>
          <div class="inv-meta">
            <b>TAX INVOICE</b>
            <div>Invoice #INV-${esc(b.id)}</div>
            <div>Date: ${fd(TODAY)}, ${TODAY.slice(0, 4)}</div>
            <div>Status: ${esc(b.status.toUpperCase())}</div>
          </div>
        </div>

        <div class="kv">
          <div><span>Billed to</span><b>${esc(g.name)}</b><div class="mute" style="font-size:13px">${esc([g.phone, g.email].filter(Boolean).join(" · "))}</div></div>
          <div><span>Stay details</span>Room ${esc(b.room)}${r && TY[r.type] ? ` (${esc(TY[r.type].name)})` : ""}<div class="mute" style="font-size:13px">${fd(b.ci)} to ${fd(b.co)} · ${f.n} night${f.n > 1 ? "s" : ""}</div></div>
        </div>

        <table class="fol">
          <tbody>
            ${
              b.status === "cancelled" || b.status === "noshow"
                ? `<tr><td>${b.status === "noshow" ? "No-show" : "Cancellation"} retention fee</td><td class="num">${inr(f.penaltyFee)}</td></tr>`
                : `<tr><td>Room tariff (${inr(b.rate)} × ${f.n} night${f.n > 1 ? "s" : ""})</td><td class="num">${inr(f.grossRoom)}</td></tr>${discRows}`
            }
            ${b.extras.map((e) => `<tr><td>${esc(e.item)} (${fd(e.at)})</td><td class="num">${inr(e.amt)}</td></tr>`).join("")}
            <tr><td>GST (Room ${Math.round(f.tr * 100)}%${f.ex || f.penaltyFee ? `, Services ${Math.round(f.er * 100)}%` : ""})</td><td class="num">${inr(f.tax)}</td></tr>
            <tr class="t"><td>Grand Total</td><td class="num">${inr(f.tot)}</td></tr>
            <tr><td class="mute">Total Paid (net of refunds)</td><td class="num mute">${inr(-f.paid)}</td></tr>
            <tr class="t"><td>${f.bal < 0 ? "Refund Due" : "Balance Due"}</td><td class="num">${inr(Math.abs(f.bal))}</td></tr>
          </tbody>
        </table>

        ${
          b.splits && Array.isArray(b.splits.shares)
            ? `<div style="border-top:1px solid var(--line);padding-top:12px">
                <b style="font-size:13px;display:block;margin-bottom:6px">Split Folio Breakdown</b>
                <table class="fol">
                  <tbody>
                    ${b.splits.shares
                      .map(
                        (sh) => `<tr>
                          <td>${esc(sh.label)} — <b>${esc(sh.payer)}</b>${sh.gstin ? ` (GSTIN: ${esc(sh.gstin)})` : ""}</td>
                          <td class="num">${inr(sh.amount)} <span class="mute">· Paid ${inr(sh.paid)}</span></td>
                        </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : ""
        }
        <p class="note" style="margin:0">Computer-generated folio from ${esc(cfg.hotelName)}. Check-in ${esc(cfg.checkInTime)} · Check-out ${esc(cfg.checkOutTime)}.</p>
      </div>
      <div class="acts" style="margin-top:16px">
        <button type="button" class="btn pri" data-act="printinv">Print / Save PDF</button>
        <button type="button" class="btn ghost" data-act="bk" data-id="${b.id}">Back to booking</button>
      </div>`,
      "modal"
    );
  }

  /* =========================================================
     10. HASH ROUTER & DOCUMENT-LEVEL EVENT DELEGATION
     ========================================================= */
  const V = {
    dashboard: vDashboard,
    rack: vRack,
    rooms: vRooms,
    reservations: vRes,
    guests: vGuests,
    reports: vReports,
    settings: vSettings
  };

  function render() {
    applyBranding();
    const u = currentUser();
    if (!u) {
      renderLoginGate();
      return;
    }
    renderLoginGate();

    const raw = location.hash.slice(1);
    let r = V[raw] ? raw : isHousekeeping() ? "rooms" : "dashboard";

    // Enforce role access boundaries when ENFORCE_ROLE_RESTRICTIONS is enabled
    if (isHousekeeping() && !["dashboard", "rooms"].includes(r) && !(r === "settings" && canAccessSettings())) {
      r = "rooms";
      location.hash = "rooms";
      return;
    }
    if (!hasOwnerAccess() && r === "settings" && !canAccessSettings()) {
      r = "dashboard";
      location.hash = "dashboard";
      return;
    }

    document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("on", a.dataset.r === r));
    $("#view").innerHTML = V[r]();
  }

  $("#today").textContent = pd(TODAY).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });

  window.addEventListener("hashchange", () => {
    render();
    $("#main").scrollTop = 0;
  });

  document.addEventListener("click", (e) => {
    if (e.target === $("#ov")) {
      close();
      return;
    }
    const t = e.target.closest("[data-act]");
    if (!t) return;
    const a = t.dataset.act;
    const id = t.dataset.id;

    if (a === "pickstaff") {
      selectedLoginId = id;
      renderLoginGate();
    } else if (a === "logout") {
      close();
      currentStaffId = "";
      sbAuthError = "";
      try {
        sessionStorage.removeItem(SESSION_KEY);
      } catch (err) {}
      if (USE_SUPABASE && window.KHotelsSupabase?.signOutStaff) {
        window.KHotelsAuthState = "auth-required";
        window.KHotelsSupabase.signOutStaff().catch((err) => {
          console.error("Supabase sign-out error:", err);
        });
      }
      render();
    } else if (a === "close") close();
    else if (a === "bk") dBooking(id);
    else if (a === "grp") dGroup(t.dataset.gid);
    else if (a === "g") dGuest(id);
    else if (a === "new") mNew(t.dataset.room, t.dataset.date);
    else if (a === "groupnew") mGroupNew();
    else if (a === "edit") mEditBooking(id);
    else if (a === "move") mRoomMove(id);
    else if (a === "extend") mExtendStay(id);
    else if (a === "disc") mDiscount(id);
    else if (a === "deldisc") {
      const b = bk(id);
      const idx = +t.dataset.idx;
      if (!b || !hasOwnerAccess()) return;
      mutate(() => {
        b.discounts.splice(idx, 1);
      }, `Discount removed from ${b.id}`);
      dBooking(id);
    } else if (a === "refund") mRefund(id);
    else if (a === "split") mSplitBill(id);
    else if (a === "invoice") mInvoice(id);
    else if (a === "printinv") window.print();
    else if (a === "shiftclose") mShiftClose();
    else if (a === "nightaudit") mNightAudit();
    else if (a === "runnightaudit") {
      const tStats = day(TODAY);
      const cm = shiftCashMetrics();
      const u = currentUser();
      close();
      mutate(() => {
        const rec = {
          date: TODAY,
          at: `${TODAY} ${now()}`,
          by: u ? u.name : "Manager",
          sold: tStats.sold,
          av: tStats.av,
          rev: tStats.rev,
          collected: cm.todayPays.reduce((sum, p) => sum + Number(p.amt || 0), 0)
        };
        const existingIdx = S.nightAudits.findIndex((x) => x.date === TODAY);
        if (existingIdx >= 0) S.nightAudits[existingIdx] = rec;
        else S.nightAudits.unshift(rec);
      }, `Night audit posted for ${fd(TODAY)}`);
    } else if (a === "grpci") {
      const gid = t.dataset.gid;
      const arriving = S.bookings.filter((b) => b.groupId === gid && b.status === "reserved" && b.ci <= TODAY);
      if (!arriving.length) return;
      close();
      mutate(() => {
        arriving.forEach((b) => {
          b.status = "in";
          b.inAt = `${TODAY} ${now()}`;
        });
      }, `Checked in ${arriving.length} group rooms`);
    } else if (a === "ci") mCheckin(id);
    else if (a === "co") mCheckout(id);
    else if (a === "pay") mPay(id);
    else if (a === "chg") mChg(id);
    else if (a === "cancel") mCancelOrNoShow(id, "cancelled");
    else if (a === "noshow") mCancelOrNoShow(id, "noshow");
    else if (a === "clean") {
      const b = bk(id);
      const r = b ? rm(b.room) : null;
      if (!r || r.hk === "ooo") return;
      const next = r.hk === "dirty" ? "clean" : "dirty";
      mutate(() => {
        r.hk = next;
      }, next === "dirty" ? `Room ${r.no} sent for cleaning` : `Room ${r.no} marked clean`);
      dBooking(id);
    } else if (a === "viewid") {
      const b = bk(id);
      if (!b) return;
      const g = gst(b.guest);
      mViewId(b.idDoc || g.idDoc, `${g.name} · ${b.idProofType || g.idType || "ID proof"}`, "bk", b.id);
    } else if (a === "viewgid") {
      const g = gst(id);
      if (!g.id) return;
      mViewId(g.idDoc, `${g.name} · ${g.idType || "ID proof"}`, "g", g.id);
    } else if (a === "go") location.hash = t.dataset.h;
    else if (a === "rk") {
      const n = +t.dataset.n;
      ui.rackStart = n ? add(ui.rackStart, n) : add(TODAY, -2);
      render();
    } else if (a === "rf") {
      ui.roomF = t.dataset.k;
      render();
    } else if (a === "rt") {
      ui.resTab = t.dataset.k;
      render();
    } else if (a === "slot") {
      const rc = t.getBoundingClientRect();
      const i = Math.floor(((e.clientX - rc.left) / rc.width) * 14);
      const d = add(ui.rackStart, i);
      const roomNo = t.dataset.room;
      const room = rm(roomNo);
      if (d < TODAY) {
        toast("Pick tonight or a future night", false);
        return;
      }
      if (!room || room.hk === "ooo" || S.bookings.some((b) => live(b) && b.room === roomNo && b.ci <= d && d < b.co)) {
        toast(`Room ${roomNo} is not available on ${fd(d)}`, false);
        return;
      }
      mNew(roomNo, d);
    } else if (a === "grpaddrow") {
      const TY = getTY();
      const ci = $("#gn-ci").value || TODAY;
      const co = $("#gn-co").value || add(ci, 1);
      const defType = Object.keys(TY)[0] || "DLX";
      const usedRooms = new Set([...document.querySelectorAll("#grp-rows .gr-room")].map((s) => s.value));
      const nextFree = free(ci, co, defType).find((r) => !usedRooms.has(r.no));
      const div = document.createElement("div");
      div.className = "grp-row";
      div.setAttribute("data-grprow", "");
      div.innerHTML = `
        <select class="gr-type">${Object.entries(TY).map(([k, rt]) => `<option value="${k}" ${k === defType ? "selected" : ""}>${esc(rt.name)}</option>`).join("")}</select>
        <select class="gr-room">${roomOpts(ci, co, defType, nextFree ? nextFree.no : "")}</select>
        <input class="gr-rate" type="number" min="0" step="50" value="${TY[defType]?.rate || 6500}">
        <button type="button" class="btn sm danger" data-act="grpdelrow" aria-label="Remove room">×</button>`;
      $("#grp-rows").appendChild(div);
    } else if (a === "grpdelrow") {
      const rows = document.querySelectorAll("#grp-rows [data-grprow]");
      if (rows.length > 1) t.closest("[data-grprow]").remove();
    } else if (a === "resetlogo") {
      if (!canAccessSettings()) return;
      mutate(() => {
        S.settings.logo = "";
      }, "Reset to default K Hotels logo");
    } else if (a === "delidtype") {
      if (!canAccessSettings()) return;
      const idx = +t.dataset.idx;
      mutate(() => {
        S.settings.idTypes.splice(idx, 1);
      }, "ID type removed");
    } else if (a === "resetpin") {
      mResetPin(id);
    } else if (a === "mypin") {
      mChangeMyPin();
    } else if (a === "togglestaff") {
      if (!canAccessSettings()) return;
      const st = S.staff.find((s) => s.id === id);
      if (!st || st.id === currentStaffId) return;
      const willActivate = st.active === false;
      if (!willActivate && st.role === "owner") {
        const activeOwners = S.staff.filter((s) => s.role === "owner" && s.active !== false);
        if (activeOwners.length <= 1) {
          toast("At least one active Owner / Manager is required", false);
          return;
        }
      }
      mutate(() => {
        st.active = willActivate;
      }, willActivate ? `Reactivated staff login for ${st.name}` : `Deactivated staff login for ${st.name}`);
    } else if (a === "delstaff") {
      if (!canAccessSettings()) return;
      const st = S.staff.find((s) => s.id === id);
      if (!st || st.id === currentStaffId) return;
      if (st.role === "owner" && st.active !== false) {
        const activeOwners = S.staff.filter((s) => s.role === "owner" && s.active !== false);
        if (activeOwners.length <= 1) {
          toast("At least one active Owner / Manager is required", false);
          return;
        }
      }
      mutate(() => {
        S.staff = S.staff.filter((s) => s.id !== id);
      }, `Removed staff account ${st.name}`);
    } else if (a === "delrt") {
      if (!canAccessSettings()) return;
      const k = t.dataset.k;
      if (S.rooms.some((r) => r.type === k)) {
        toast("Reassign rooms using this type before deleting it", false);
        return;
      }
      mutate(() => {
        delete S.settings.roomTypes[k];
      }, `Room type ${k} removed`);
    } else if (a === "delroom") {
      if (!canAccessSettings()) return;
      const no = t.dataset.no;
      if (S.bookings.some((b) => live(b) && b.room === no && b.co >= TODAY)) {
        toast(`Room ${no} has active or upcoming bookings`, false);
        return;
      }
      mutate(() => {
        S.rooms = S.rooms.filter((r) => r.no !== no);
      }, `Room ${no} removed`);
    } else if (a === "undo") {
      const p = hist.pop();
      if (p) {
        S = JSON.parse(p);
        save();
        render();
        close();
        toast("Undone", false);
      } else {
        toast("Nothing to undo", false);
      }
    } else if (a === "csv") {
      exportCsv();
    } else if (a === "copy") {
      navigator.clipboard.writeText(JSON.stringify(S, null, 2)).then(
        () => toast("Data copied to clipboard", false),
        () => toast("Copy was blocked by the browser", false)
      );
    } else if (a === "reset") {
      mConfirm("Reset sample data?", "All changes made in this browser are replaced with fresh sample data centered on today.", "doreset", "", "Reset data");
    } else if (a === "doreset") {
      close();
      mutate(() => {
        const keepUser = currentUser();
        S = seed();
        if (keepUser && !S.staff.some((s) => s.id === keepUser.id)) {
          S.staff.unshift(keepUser);
        }
      }, "Sample data reset");
    }
  });

  document.addEventListener("change", (e) => {
    const t = e.target;
    const TY = getTY();
    const idTypes = getIdTypes();

    if (t.dataset.act === "hk") {
      const r = rm(t.dataset.no);
      const v = t.value;
      mutate(() => {
        r.hk = v;
        if (v !== "ooo") r.note = "";
      }, `Room ${r.no} marked ${HK[v].toLowerCase()}`);
    }
    if (t.dataset.act === "staffrole" && canAccessSettings()) {
      const st = S.staff.find((s) => s.id === t.dataset.id);
      if (st) {
        if (st.role === "owner" && t.value !== "owner" && st.active !== false) {
          const activeOwners = S.staff.filter((s) => s.role === "owner" && s.active !== false);
          if (activeOwners.length <= 1) {
            t.value = "owner";
            toast("At least one active Owner / Manager is required", false);
            return;
          }
        }
        mutate(() => {
          st.role = t.value;
        }, `${st.name} updated to ${ROLE_LABELS[t.value]}`);
      }
    }
    if (t.dataset.act === "rtname" && canAccessSettings()) {
      const k = t.dataset.k;
      if (TY[k] && t.value.trim()) {
        mutate(() => {
          TY[k].name = t.value.trim();
        }, `Updated room type ${k}`);
      }
    }
    if (t.dataset.act === "rtrate" && canAccessSettings()) {
      const k = t.dataset.k;
      if (TY[k]) {
        mutate(() => {
          TY[k].rate = Math.max(0, Number(t.value) || 0);
        }, `Updated base rate for ${TY[k].name}`);
      }
    }
    if (t.dataset.act === "rtcap" && canAccessSettings()) {
      const k = t.dataset.k;
      if (TY[k]) {
        mutate(() => {
          TY[k].cap = Math.max(1, Number(t.value) || 1);
        }, `Updated capacity for ${TY[k].name}`);
      }
    }
    if (t.dataset.act === "rmtype" && canAccessSettings()) {
      const r = rm(t.dataset.no);
      if (r) {
        mutate(() => {
          r.type = t.value;
        }, `Room ${r.no} set to ${TY[t.value]?.name || t.value}`);
      }
    }
    if (t.id === "sh-logo") {
      handleIdFileInput(t.files && t.files[0], $("#sh-logometa"));
    }
    if (t.id === "c-i") {
      $("#c-a").value = t.selectedOptions[0].dataset.a;
    }
    if (t.id === "ci-early") {
      const wrap = $("#ci-early-fee-wrap");
      if (wrap) wrap.style.display = t.checked ? "" : "none";
    }
    if (t.id === "co-late") {
      const wrap = $("#co-late-wrap");
      if (wrap) wrap.style.display = t.checked ? "" : "none";
      const b = bk(t.closest("form")?.dataset.id);
      if (b) updateCoSummary(b);
    }
    if (t.id === "cn-preset") {
      $("#cn-fee").value = t.value;
    }
    if (t.id === "nf-name") {
      const g = S.guests.find((x) => x.name.toLowerCase() === t.value.trim().toLowerCase());
      if (g) {
        $("#nf-phone").value = g.phone;
        $("#nf-email").value = g.email;
        if (g.idType && idTypes.includes(g.idType)) {
          $("#nf-idtype").value = g.idType;
          $("#nf-idother-wrap").style.display = g.idType === "Others" ? "" : "none";
        }
      }
    }
    if (t.id === "nf-idtype") {
      const wrap = $("#nf-idother-wrap");
      if (wrap) wrap.style.display = t.value === "Others" ? "" : "none";
    }
    if (t.id === "nf-idfile") {
      handleIdFileInput(t.files && t.files[0], $("#nf-idmeta"));
    }
    if (t.id === "ed-idtype") {
      const wrap = $("#ed-idother-wrap");
      if (wrap) wrap.style.display = t.value === "Others" ? "" : "none";
    }
    if (t.id === "ed-idfile") {
      handleIdFileInput(t.files && t.files[0], $("#ed-idmeta"));
    }
    if (["nf-ci", "nf-co", "nf-type"].includes(t.id)) {
      if (t.id === "nf-ci" && !($("#nf-co").value > t.value)) {
        $("#nf-co").value = add(t.value, 1);
      }
      if (t.id === "nf-type") {
        $("#nf-rate").value = TY[t.value]?.rate || 6500;
      }
      $("#nf-room").innerHTML = roomOpts($("#nf-ci").value, $("#nf-co").value, $("#nf-type").value, $("#nf-room").value);
      nfSum();
    }
    if (["ed-ci", "ed-co", "ed-type"].includes(t.id)) {
      const form = t.closest("form");
      const b = bk(form?.dataset.id);
      if (!b) return;
      if (t.id === "ed-ci" && !($("#ed-co").value > t.value)) {
        $("#ed-co").value = add(t.value, 1);
      }
      if (t.id === "ed-type") {
        $("#ed-rate").value = TY[t.value]?.rate || b.rate;
      }
      $("#ed-room").innerHTML = roomOpts($("#ed-ci").value, $("#ed-co").value, $("#ed-type").value, $("#ed-room").value, b.id);
      edSum(b);
    }
    if (["ex-ci", "ex-co"].includes(t.id)) {
      const form = t.closest("form");
      const b = bk(form?.dataset.id);
      if (b) {
        if (t.id === "ex-ci" && !($("#ex-co").value > t.value)) {
          $("#ex-co").value = add(t.value, 1);
        }
        updateExtendPreview(b);
      }
    }
    if (["gn-ci", "gn-co"].includes(t.id) || t.classList.contains("gr-type")) {
      const ci = $("#gn-ci")?.value || TODAY;
      if (t.id === "gn-ci" && !($("#gn-co").value > ci)) {
        $("#gn-co").value = add(ci, 1);
      }
      const co = $("#gn-co")?.value || add(ci, 1);
      document.querySelectorAll("#grp-rows [data-grprow]").forEach((row) => {
        const tySel = row.querySelector(".gr-type");
        const rmSel = row.querySelector(".gr-room");
        const rtInp = row.querySelector(".gr-rate");
        if (t === tySel) rtInp.value = TY[tySel.value]?.rate || 6500;
        rmSel.innerHTML = roomOpts(ci, co, tySel.value, rmSel.value);
      });
    }
    if (t.dataset.act === "spmode") {
      const b = bk(t.dataset.id);
      if (!b) return;
      const g = gst(b.guest);
      const f = fol(b);
      if (t.value === "itemized") {
        const roomWithTax = Math.round(f.room * (1 + f.tr));
        const extrasWithTax = Math.max(0, f.tot - roomWithTax);
        b.splits = {
          mode: "itemized",
          shares: [
            { label: "Folio A — Room & Tariff", payer: g.name, gstin: "", amount: roomWithTax, paid: Math.min(f.paid, roomWithTax) },
            { label: "Folio B — Incidentals & Extras", payer: g.name, gstin: "", amount: extrasWithTax, paid: Math.max(0, f.paid - roomWithTax) }
          ]
        };
      } else {
        const count = t.value === "equal3" ? 3 : 2;
        const baseAmt = Math.floor(f.tot / count);
        const basePaid = Math.floor(f.paid / count);
        b.splits = {
          mode: t.value,
          shares: Array.from({ length: count }, (_, idx) => ({
            label: `Folio ${String.fromCharCode(65 + idx)} — Split ${idx + 1} of ${count}`,
            payer: idx === 0 ? g.name : `Guest ${idx + 1}`,
            gstin: "",
            amount: idx === count - 1 ? f.tot - baseAmt * (count - 1) : baseAmt,
            paid: idx === count - 1 ? f.paid - basePaid * (count - 1) : basePaid
          }))
        };
      }
      mSplitBill(b.id);
    }
  });

  document.addEventListener("input", (e) => {
    if (["nf-rate", "nf-adv"].includes(e.target.id)) nfSum();
    if (e.target.id === "ed-rate") {
      const b = bk(e.target.closest("form")?.dataset.id);
      if (b) edSum(b);
    }
    if (e.target.id === "co-late-amt") {
      const b = bk(e.target.closest("form")?.dataset.id);
      if (b) updateCoSummary(b);
    }
    if (e.target.id === "q") {
      ui.q = e.target.value;
      const r = location.hash.slice(1);
      if (r !== "reservations" && r !== "guests") {
        ui.resTab = "all";
        location.hash = "reservations";
      } else {
        render();
      }
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && $("#ov").classList.contains("show")) close();
  });

  document.addEventListener("submit", (e) => {
    const f = e.target;
    if (!f.dataset.form) return;
    e.preventDefault();

    const id = f.dataset.id;
    const vals = {};
    f.querySelectorAll("input, select, textarea").forEach((el) => {
      if (el.id) vals["#" + el.id] = el.type === "checkbox" ? el.checked : el.value.trim();
    });
    const v = (s) => vals[s] ?? "";
    const TY = getTY();

    /* --- Supabase Staff Login --- */
    if (f.dataset.form === "sb-login") {
      const email = v("#sb-email");
      const password = f.querySelector("#sb-pass")?.value || "";
      const errEl = $("#login-err");
      const btn = $("#sb-login-btn");
      sbAuthError = "";
      if (errEl) errEl.textContent = "";
      if (!window.KHotelsSupabase?.signInStaff) {
        if (errEl) errEl.textContent = "Still connecting to Supabase. Please try again in a second.";
        return;
      }
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Signing in…";
      }
      window.KHotelsSupabase.signInStaff(email, password).catch((err) => {
        if (errEl) errEl.textContent = err?.message || "Invalid email or password.";
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Sign in";
        }
      });
      return;
    }

    /* --- Local PIN Staff Login --- */
    if (f.dataset.form === "login") {
      const staff = S.staff.find((s) => s.id === selectedLoginId && s.active !== false);
      if (!staff) return;
      if (v("#login-pin") !== String(staff.pin)) {
        $("#login-err").textContent = "Incorrect PIN for " + staff.name + ".";
        return;
      }
      currentStaffId = staff.id;
      try {
        sessionStorage.setItem(SESSION_KEY, staff.id);
      } catch (err) {}
      if (ENFORCE_ROLE_RESTRICTIONS && staff.role === "housekeeping") location.hash = "rooms";
      render();
      toast(`Signed in as ${staff.name} (${ROLE_LABELS[staff.role]})`, false);
      return;
    }

    /* --- Settings Forms --- */
    if (f.dataset.form === "set-hotel" && canAccessSettings()) {
      const uploadedLogo = pendingIdFile && pendingIdFile.dataUrl ? pendingIdFile.dataUrl : S.settings.logo;
      pendingIdFile = null;
      mutate(() => {
        S.settings.hotelName = v("#sh-name") || "K Hotels";
        S.settings.subtitle = v("#sh-sub");
        S.settings.address = v("#sh-addr");
        S.settings.phone = v("#sh-phone");
        S.settings.email = v("#sh-email");
        S.settings.gstin = v("#sh-gstin").toUpperCase();
        S.settings.logo = uploadedLogo;
      }, "Hotel branding & GSTIN updated");
      return;
    }

    if (f.dataset.form === "set-ops" && canAccessSettings()) {
      mutate(() => {
        S.settings.checkInTime = v("#so-ci") || "14:00";
        S.settings.checkOutTime = v("#so-co") || "11:00";
        S.settings.earlyCheckInFee = Math.max(0, +v("#so-eci") || 0);
        S.settings.lateCheckOutFee = Math.max(0, +v("#so-lco") || 0);
        S.settings.discountApprovalPct = Math.max(0, Math.min(100, +v("#so-disc") || 0));
        S.settings.tax.zeroMax = Math.max(0, +v("#so-zmax") || 0);
        S.settings.tax.midMax = Math.max(S.settings.tax.zeroMax, +v("#so-mmax") || 0);
        S.settings.tax.midPct = Math.max(0, +v("#so-mpct") || 0);
        S.settings.tax.highPct = Math.max(0, +v("#so-hpct") || 0);
        S.settings.tax.extraPct = Math.max(0, +v("#so-epct") || 0);
      }, "Taxes, times & approval rules updated");
      return;
    }

    if (f.dataset.form === "add-idtype" && canAccessSettings()) {
      const label = v("#new-idtype");
      if (!label) return;
      if (S.settings.idTypes.some((x) => x.toLowerCase() === label.toLowerCase())) {
        toast("That ID type is already in the list", false);
        return;
      }
      mutate(() => {
        S.settings.idTypes.push(label);
      }, `Added ID type "${label}"`);
      return;
    }

    if (f.dataset.form === "add-staff" && canAccessSettings()) {
      const name = v("#st-name");
      const role = v("#st-role") || "frontdesk";
      const pin = v("#st-pin");
      if (!name) {
        toast("Enter a staff member name", false);
        return;
      }
      if (S.staff.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
        toast(`A staff login named "${name}" already exists`, false);
        return;
      }
      if (!/^[0-9]{4,6}$/.test(pin)) {
        toast("PIN must be 4 to 6 numeric digits", false);
        return;
      }
      const nextNum = S.staff.reduce((mx, s) => Math.max(mx, parseInt(String(s.id).replace(/\D/g, ""), 10) || 100), 100) + 1;
      mutate(() => {
        S.staff.push({ id: "ST" + nextNum, name, role, pin, active: true });
      }, `Added staff member ${name} (${ROLE_LABELS[role]})`);
      return;
    }

    if (f.dataset.form === "resetpin" && canAccessSettings()) {
      const st = S.staff.find((s) => s.id === id);
      if (!st) return;
      const np = v("#rp-new");
      const cp = v("#rp-conf");
      if (!/^[0-9]{4,6}$/.test(np)) {
        $("#rp-err").textContent = "PIN must be 4 to 6 numeric digits.";
        return;
      }
      if (np !== cp) {
        $("#rp-err").textContent = "PIN entries do not match.";
        return;
      }
      close();
      mutate(() => {
        st.pin = np;
      }, `Reset PIN for ${st.name}`);
      return;
    }

    if (f.dataset.form === "mypin") {
      const u = currentUser();
      if (!u) return;
      const cur = v("#mp-cur");
      const np = v("#mp-new");
      const cp = v("#mp-conf");
      if (cur !== String(u.pin)) {
        $("#mp-err").textContent = "Current PIN is incorrect.";
        return;
      }
      if (!/^[0-9]{4,6}$/.test(np)) {
        $("#mp-err").textContent = "New PIN must be 4 to 6 numeric digits.";
        return;
      }
      if (np !== cp) {
        $("#mp-err").textContent = "New PIN entries do not match.";
        return;
      }
      close();
      mutate(() => {
        u.pin = np;
      }, `${u.name} updated their own PIN`);
      return;
    }

    if (f.dataset.form === "add-rt" && canAccessSettings()) {
      const code = v("#rt-code").toUpperCase().replace(/[^A-Z0-9]/g, "");
      const name = v("#rt-name");
      const rate = Math.max(0, +v("#rt-rate") || 0);
      const cap = Math.max(1, +v("#rt-cap") || 2);
      if (!code || !name) return;
      mutate(() => {
        S.settings.roomTypes[code] = { name, rate, cap };
      }, `Added room type ${name}`);
      return;
    }

    if (f.dataset.form === "add-room" && canAccessSettings()) {
      const no = v("#rm-no");
      const floor = Math.max(1, +v("#rm-fl") || 1);
      const type = v("#rm-ty");
      if (!no) return;
      if (rm(no)) {
        toast(`Room ${no} already exists`, false);
        return;
      }
      mutate(() => {
        S.rooms.push({ no, floor, type, hk: "clean", note: "" });
        S.rooms.sort((a, b) => Number(a.floor) - Number(b.floor) || a.no.localeCompare(b.no, undefined, { numeric: true }));
      }, `Added room ${no}`);
      return;
    }

    /* --- New Reservation --- */
    if (f.dataset.form === "new") {
      const ci = v("#nf-ci");
      const co = v("#nf-co");
      const room = v("#nf-room");
      const name = v("#nf-name");

      if (!(co > ci)) {
        $("#nf-err").textContent = "Check-out must be after check-in.";
        return;
      }
      if (!room) {
        $("#nf-err").textContent = "No room is free for these dates and type. Try another type or dates.";
        return;
      }
      const ad = +v("#nf-ad") || 1;
      const ch = +v("#nf-ch") || 0;
      const cap = TY[rm(room).type]?.cap || 4;
      if (ad + ch > cap + 1) {
        $("#nf-err").textContent = `Too many guests for a ${TY[rm(room).type]?.name || "room"}.`;
        return;
      }

      const rawIdType = v("#nf-idtype");
      const idProofType = rawIdType === "Others" ? (v("#nf-idother") || "Others") : rawIdType;
      const uploadedDoc = pendingIdFile ? { ...pendingIdFile } : null;

      close();
      mutate(() => {
        let g = S.guests.find((x) => x.name.toLowerCase() === name.toLowerCase());
        if (!g) {
          g = {
            id: "G" + S.gseq++,
            name,
            phone: v("#nf-phone"),
            email: v("#nf-email"),
            city: "",
            country: "India",
            idType: idProofType || "",
            idNo: "",
            idDoc: uploadedDoc,
            vip: false,
            notes: ""
          };
          S.guests.push(g);
        } else {
          if (idProofType) g.idType = idProofType;
          if (uploadedDoc) g.idDoc = uploadedDoc;
        }
        const b = {
          id: "KH" + S.seq++,
          guest: g.id,
          room,
          ci,
          co,
          adults: ad,
          children: ch,
          source: v("#nf-src"),
          rate: +v("#nf-rate") || 0,
          status: "reserved",
          payments: [],
          extras: [],
          discounts: [],
          splits: null,
          groupId: "",
          groupName: "",
          penaltyFee: 0,
          cancelReason: "",
          note: v("#nf-note"),
          idProofType,
          idDoc: uploadedDoc,
          created: TODAY,
          inAt: "",
          outAt: ""
        };
        const adv = +v("#nf-adv") || 0;
        if (adv > 0) b.payments.push({ amt: adv, kind: "deposit", method: v("#nf-meth"), at: TODAY, ref: "Advance deposit" });
        S.bookings.push(b);
      }, `Reservation created for room ${room}`);
    }

    /* --- Edit Reservation --- */
    if (f.dataset.form === "edit") {
      const b = bk(id);
      if (!b) return;
      const ci = v("#ed-ci");
      const co = v("#ed-co");
      const room = v("#ed-room");
      const name = v("#ed-name");
      if (!(co > ci)) {
        $("#ed-err").textContent = "Check-out must be after check-in.";
        return;
      }
      if (!room) {
        $("#ed-err").textContent = "Select an available room for these dates.";
        return;
      }
      if (!free(ci, co, "", b.id).some((r) => r.no === room)) {
        $("#ed-err").textContent = `Room ${room} is not available for ${fd(ci)} to ${fd(co)}.`;
        return;
      }
      const rawEdIdType = v("#ed-idtype");
      const idProofType = rawEdIdType === "Others" ? (v("#ed-idother") || "Others") : rawEdIdType;
      const uploadedDoc = pendingIdFile ? { ...pendingIdFile } : b.idDoc;
      const prevRoomNo = b.room;

      close();
      mutate(() => {
        const g = gst(b.guest);
        if (g.id) {
          g.name = name;
          g.phone = v("#ed-phone");
          g.email = v("#ed-email");
          if (idProofType) g.idType = idProofType;
          if (uploadedDoc) g.idDoc = uploadedDoc;
        }
        if (b.status === "in" && prevRoomNo !== room) {
          const oldR = rm(prevRoomNo);
          if (oldR && oldR.hk !== "ooo") oldR.hk = "dirty";
        }
        b.ci = ci;
        b.co = co;
        b.room = room;
        b.adults = +v("#ed-ad") || 1;
        b.children = +v("#ed-ch") || 0;
        b.source = v("#ed-src");
        b.rate = +v("#ed-rate") || 0;
        b.note = v("#ed-note");
        b.idProofType = idProofType;
        b.idDoc = uploadedDoc;
      }, `Updated reservation ${b.id}`);
      dBooking(b.id);
    }

    /* --- Group Booking --- */
    if (f.dataset.form === "groupnew") {
      const groupName = v("#gn-name");
      const lead = v("#gn-lead");
      const phone = v("#gn-phone");
      const source = v("#gn-src");
      const ci = v("#gn-ci");
      const co = v("#gn-co");
      const adv = +v("#gn-adv") || 0;
      const meth = v("#gn-meth");

      if (!(co > ci)) {
        $("#gn-err").textContent = "Check-out must be after check-in.";
        return;
      }
      const rowEls = [...document.querySelectorAll("#grp-rows [data-grprow]")];
      const selections = rowEls.map((row) => ({
        room: row.querySelector(".gr-room").value,
        rate: Math.max(0, +row.querySelector(".gr-rate").value || 0)
      }));
      if (selections.some((s) => !s.room)) {
        $("#gn-err").textContent = "Every row must have an available room selected.";
        return;
      }
      const uniq = new Set(selections.map((s) => s.room));
      if (uniq.size !== selections.length) {
        $("#gn-err").textContent = "Each room in the group must be distinct.";
        return;
      }

      close();
      const gid = "GRP-" + S.grpSeq++;
      mutate(() => {
        let g = S.guests.find((x) => x.name.toLowerCase() === lead.toLowerCase());
        if (!g) {
          g = {
            id: "G" + S.gseq++,
            name: lead,
            phone,
            email: "",
            city: "",
            country: "India",
            idType: "",
            idNo: "",
            vip: false,
            notes: `Group lead: ${groupName}`
          };
          S.guests.push(g);
        }
        const perRoomAdv = selections.length ? Math.floor(adv / selections.length) : 0;
        selections.forEach((sel, idx) => {
          const shareAdv = idx === selections.length - 1 ? adv - perRoomAdv * (selections.length - 1) : perRoomAdv;
          const b = {
            id: "KH" + S.seq++,
            guest: g.id,
            room: sel.room,
            ci,
            co,
            adults: 2,
            children: 0,
            source,
            rate: sel.rate,
            status: "reserved",
            payments: shareAdv > 0 ? [{ amt: shareAdv, kind: "deposit", method: meth, at: TODAY, ref: `${gid} deposit` }] : [],
            extras: [],
            discounts: [],
            splits: null,
            groupId: gid,
            groupName,
            penaltyFee: 0,
            cancelReason: "",
            note: `Group: ${groupName}`,
            created: TODAY,
            inAt: "",
            outAt: ""
          };
          S.bookings.push(b);
        });
      }, `Group booking ${groupName} (${selections.length} rooms) created`);
    }

    /* --- Check-in (with Early Check-in fee) --- */
    if (f.dataset.form === "ci") {
      const b = bk(id);
      const room = v("#ci-r");
      if (!room) {
        $("#ci-err").textContent = "Choose a free room.";
        return;
      }
      if (!v("#ci-n")) {
        $("#ci-err").textContent = "Enter the guest ID reference.";
        return;
      }
      if (S.bookings.some((x) => x.id !== b.id && x.room === room && x.status === "in")) {
        $("#ci-err").textContent = `Room ${room} still has a guest due out. Check them out first or pick another room.`;
        return;
      }
      const addEarly = !!vals["#ci-early"];
      const earlyFee = Math.max(0, +v("#ci-early-amt") || 0);

      close();
      mutate(() => {
        const g = gst(b.guest);
        g.idType = v("#ci-t");
        g.idNo = v("#ci-n");
        b.idProofType = v("#ci-t");
        b.room = room;
        b.status = "in";
        b.inAt = `${TODAY} ${now()}`;
        if (addEarly && earlyFee > 0) {
          b.extras.push({ item: "Early check-in", amt: earlyFee, at: TODAY });
        }
      }, `${gst(b.guest).name} checked in to room ${room}${addEarly && earlyFee > 0 ? ` (+${inr(earlyFee)} early check-in)` : ""}`);
    }

    /* --- Room Move --- */
    if (f.dataset.form === "move") {
      const b = bk(id);
      const newRoomNo = v("#mv-room");
      const newRoom = rm(newRoomNo);
      if (!b || !newRoom) {
        $("#mv-err").textContent = "Select an available destination room.";
        return;
      }
      const oldRoomNo = b.room;
      const rateMode = v("#mv-ratemode");
      const oldHk = v("#mv-oldhk") || "dirty";
      const reason = v("#mv-reason");

      close();
      mutate(() => {
        const oldR = rm(oldRoomNo);
        if (oldR && oldR.hk !== "ooo") oldR.hk = oldHk;
        b.room = newRoomNo;
        if (rateMode === "new" && TY[newRoom.type]) {
          b.rate = TY[newRoom.type].rate;
        }
        if (reason) {
          b.note = [b.note, `Moved ${oldRoomNo}→${newRoomNo}: ${reason}`].filter(Boolean).join(" · ");
        }
      }, `Moved ${gst(b.guest).name} from room ${oldRoomNo} to ${newRoomNo}`);
      dBooking(b.id);
    }

    /* --- Extend / Shorten Stay --- */
    if (f.dataset.form === "extend") {
      const b = bk(id);
      if (!b) return;
      const ci = v("#ex-ci");
      const co = v("#ex-co");
      if (!(co > ci)) {
        $("#ex-err").textContent = "Check-out must be after check-in.";
        return;
      }
      if (!free(ci, co, "", b.id).some((r) => r.no === b.room)) {
        $("#ex-err").textContent = `Room ${b.room} is already booked on the extended nights. Use Move room first.`;
        return;
      }
      close();
      mutate(() => {
        b.ci = ci;
        b.co = co;
      }, `Stay updated to ${fd(ci)} – ${fd(co)} (${diff(ci, co)}n)`);
      dBooking(b.id);
    }

    /* --- Discount with Reason & Approval --- */
    if (f.dataset.form === "disc") {
      const b = bk(id);
      if (!b) return;
      const type = v("#dc-type");
      const val = +v("#dc-val") || 0;
      const reason = v("#dc-reason");
      if (!(val > 0)) {
        $("#dc-err").textContent = "Enter a discount value above zero.";
        return;
      }
      if (!reason) {
        $("#dc-err").textContent = "Please enter a discount reason.";
        return;
      }
      const fCur = fol(b);
      const effPct = type === "pct" ? val : fCur.grossRoom ? (val / fCur.grossRoom) * 100 : 100;
      let approverName = currentUser()?.name || "Manager";

      if (!hasOwnerAccess()) {
        const threshold = Number(S.settings.discountApprovalPct ?? 0);
        if (effPct > threshold) {
          const mgr = S.staff.find((s) => s.id === v("#dc-mgr") && s.role === "owner" && s.active !== false);
          if (!mgr) {
            $("#dc-err").textContent = "Select an approving Owner / Manager.";
            return;
          }
          if (v("#dc-pin") !== String(mgr.pin)) {
            $("#dc-err").textContent = `Invalid manager PIN for ${mgr.name}.`;
            return;
          }
          approverName = mgr.name;
        } else {
          approverName = `${currentUser().name} (within ${threshold}% limit)`;
        }
      }

      close();
      mutate(() => {
        (b.discounts ||= []).push({
          type,
          val,
          reason,
          approvedBy: approverName,
          at: TODAY,
          by: currentUser()?.name || ""
        });
      }, `Discount applied to ${b.id} (${reason})`);
      dBooking(b.id);
    }

    /* --- Deposit / Payment --- */
    if (f.dataset.form === "pay") {
      const amt = +v("#p-a");
      if (!(amt > 0)) {
        $("#p-err").textContent = "Enter an amount above zero.";
        return;
      }
      const kind = v("#p-kind") || "payment";
      close();
      mutate(() => {
        bk(id).payments.push({ amt, kind, method: v("#p-m"), at: TODAY, ref: v("#p-r") });
      }, `${inr(amt)} ${kind === "deposit" ? "deposit" : kind === "security" ? "security deposit" : "payment"} recorded on ${id}`);
      dBooking(id);
    }

    /* --- Refund --- */
    if (f.dataset.form === "refund") {
      const b = bk(id);
      if (!b) return;
      const amt = +v("#rf-amt");
      const reason = v("#rf-reason");
      const fCur = fol(b);
      if (!(amt > 0) || amt > fCur.paid) {
        $("#rf-err").textContent = `Refund must be between ₹1 and ${inr(fCur.paid)}.`;
        return;
      }
      if (!reason) {
        $("#rf-err").textContent = "Enter a reason for the refund.";
        return;
      }
      close();
      mutate(() => {
        b.payments.push({
          amt: -amt,
          kind: "refund",
          method: v("#rf-meth"),
          reason,
          ref: v("#rf-ref"),
          at: TODAY,
          by: currentUser()?.name || ""
        });
      }, `Refund of ${inr(amt)} recorded on ${id}`);
      dBooking(id);
    }

    /* --- Split Bill --- */
    if (f.dataset.form === "split") {
      const b = bk(id);
      if (!b) return;
      const fCur = fol(b);
      const payers = [...f.querySelectorAll(".sp-payer")];
      const gstins = [...f.querySelectorAll(".sp-gstin")];
      const amts = [...f.querySelectorAll(".sp-amt")];
      const paids = [...f.querySelectorAll(".sp-paid")];

      const shares = payers.map((el, idx) => ({
        label: b.splits?.shares[idx]?.label || `Folio ${String.fromCharCode(65 + idx)}`,
        payer: el.value.trim() || `Payer ${idx + 1}`,
        gstin: gstins[idx]?.value.trim().toUpperCase() || "",
        amount: Math.max(0, +amts[idx]?.value || 0),
        paid: Math.max(0, +paids[idx]?.value || 0)
      }));

      const sumAmt = shares.reduce((a, s) => a + s.amount, 0);
      if (Math.abs(sumAmt - fCur.tot) > 1) {
        $("#sp-err").textContent = `Split amounts (${inr(sumAmt)}) must equal folio total (${inr(fCur.tot)}).`;
        return;
      }

      close();
      mutate(() => {
        b.splits = { mode: v("#sp-mode"), shares };
      }, `Split folios saved for ${b.id}`);
      dBooking(b.id);
    }

    /* --- Cancel / No-Show with Retention Charge --- */
    if (f.dataset.form === "cancelns") {
      const b = bk(id);
      if (!b) return;
      const mode = f.dataset.mode === "noshow" ? "noshow" : "cancelled";
      const fee = Math.max(0, +v("#cn-fee") || 0);
      const reason = v("#cn-reason");
      close();
      mutate(() => {
        b.status = mode;
        b.penaltyFee = fee;
        b.cancelReason = reason;
      }, `${b.id} marked ${mode === "noshow" ? "no-show" : "cancelled"}${fee > 0 ? ` (${inr(fee)} charge)` : ""}`);
      dBooking(b.id);
    }

    /* --- Cash Drawer / Shift Close --- */
    if (f.dataset.form === "shiftclose") {
      const cm = shiftCashMetrics();
      const counted = Math.max(0, +v("#sc-counted") || 0);
      const nextFloat = Math.max(0, +v("#sc-nextfloat") || 0);
      const variance = counted - cm.expected;
      const u = currentUser();

      close();
      mutate(() => {
        S.shiftCloses.unshift({
          at: `${TODAY} ${now()}`,
          by: u ? u.name : "Staff",
          role: u ? ROLE_LABELS[u.role] : "",
          opening: cm.opening,
          cashIn: cm.cashIn,
          cashOut: cm.cashOut,
          expected: cm.expected,
          counted,
          variance,
          note: v("#sc-note")
        });
        S.cashDrawer = { date: TODAY, openingFloat: nextFloat };
      }, `Shift closed · Cash variance ${inr(variance)}`);
    }

    /* --- Check-out --- */
    if (f.dataset.form === "co") {
      const b = bk(id);
      const addLate = !!vals["#co-late"];
      const lateFee = addLate ? Math.max(0, +v("#co-late-amt") || 0) : 0;
      const effExtras = lateFee > 0 ? [...b.extras, { item: "Late check-out", amt: lateFee, at: TODAY }] : b.extras;
      const ff = fol({ ...b, co: effCo(b), extras: effExtras });
      const amt = +v("#co-a") || 0;
      if (ff.bal > 0 && amt < ff.bal) {
        $("#co-err").textContent = `Collect the full balance of ${inr(ff.bal)} before check-out.`;
        return;
      }
      close();
      mutate(() => {
        b.co = effCo(b);
        if (lateFee > 0) b.extras.push({ item: "Late check-out", amt: lateFee, at: TODAY });
        if (ff.bal > 0) b.payments.push({ amt, kind: "payment", method: v("#co-m"), at: TODAY, ref: "Settlement" });
        if (ff.bal < 0) b.payments.push({ amt: -amt, kind: "refund", method: v("#co-m"), reason: "Check-out credit refund", at: TODAY, ref: "" });
        b.status = "out";
        b.outAt = `${TODAY} ${now()}`;
        const r = rm(b.room);
        if (r && r.hk !== "ooo") r.hk = "dirty";
      }, `Room ${b.room} checked out and sent to housekeeping${lateFee > 0 ? ` (+${inr(lateFee)} late check-out)` : ""}`);
    }

    /* --- Add Charge --- */
    if (f.dataset.form === "chg") {
      const amt = +v("#c-a");
      if (!(amt > 0)) return;
      close();
      mutate(() => {
        bk(id).extras.push({ item: v("#c-i"), amt, at: TODAY });
      }, `Charge added to ${id}`);
      dBooking(id);
    }

    /* --- Guest Notes --- */
    if (f.dataset.form === "gnote") {
      const g = gst(id);
      const n = v("#gn-t");
      const vip = !!vals["#gn-v"];
      mutate(() => {
        g.notes = n;
        g.vip = vip;
      }, "Guest profile saved");
      dGuest(id);
    }
  });

  /* =========================================================
     11. SUPABASE SNAPSHOT HYDRATION (PHASE 1)
     ========================================================= */
  const STATUS_FROM_DB = {
    reserved: "reserved",
    checked_in: "in",
    checked_out: "out",
    cancelled: "cancelled",
    no_show: "noshow"
  };

  function mapSnapshotToState(snap) {
    if (!snap || !snap.hotel) return { seededRooms: false };

    S.settings.hotelName = snap.hotel.name || S.settings.hotelName;
    if (snap.hotel.gstin) S.settings.gstin = snap.hotel.gstin;
    if (snap.hotel.address) S.settings.address = snap.hotel.address;
    if (snap.hotel.phone) S.settings.phone = snap.hotel.phone;
    if (snap.hotel.email) S.settings.email = snap.hotel.email;

    if (Array.isArray(snap.staff) && snap.staff.length) {
      S.staff = snap.staff.map((st) => ({
        id: st.id,
        userId: st.user_id,
        name: st.full_name || "Staff Member",
        role: st.role || "frontdesk",
        pin: "",
        active: st.active !== false
      }));
    }

    const knownCodes = {
      "deluxe king": "DLX",
      "premier twin": "PRT",
      "junior suite": "JST",
      "signature suite": "STE"
    };

    const typeCodeById = {};
    if (Array.isArray(snap.roomTypes) && snap.roomTypes.length) {
      const nextTypes = {};
      snap.roomTypes.forEach((rt, idx) => {
        let code = String(rt.code || knownCodes[String(rt.name || "").trim().toLowerCase()] || "").toUpperCase();
        if (!code) {
          code = String(rt.name || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 3).toUpperCase() || `RT${idx + 1}`;
        }
        while (nextTypes[code]) code = `RT${idx + 1}`;
        typeCodeById[rt.id] = code;
        nextTypes[code] = {
          dbId: rt.id,
          name: rt.name || code,
          rate: rt.base_rate_paise != null ? Math.round(Number(rt.base_rate_paise) / 100) : Number(rt.rate || 0),
          cap: Number(rt.max_guests ?? rt.cap ?? 2)
        };
      });
      S.settings.roomTypes = nextTypes;
    }

    if (!Array.isArray(snap.rooms) || !snap.rooms.length) {
      return { seededRooms: false };
    }

    const roomNoById = {};
    const fallbackType = Object.keys(S.settings.roomTypes)[0] || "DLX";
    S.rooms = snap.rooms.map((r) => {
      const no = String(r.number ?? r.no ?? "");
      roomNoById[r.id] = no;
      return {
        dbId: r.id,
        no,
        floor: Number(r.floor ?? 1),
        type: typeCodeById[r.room_type_id] || r.room_type_code || r.type || fallbackType,
        hk: r.status === "maintenance" ? "ooo" : (r.hk_status ?? r.housekeeping_status ?? r.hk ?? "clean"),
        note: r.note ?? ""
      };
    });

    const chargesByBooking = {};
    (snap.charges || []).forEach((c) => {
      if (!c.booking_id) return;
      const amt = c.amount_paise != null ? Math.round(Number(c.amount_paise) / 100) : Number(c.amount ?? c.amt ?? 0);
      (chargesByBooking[c.booking_id] ||= []).push({
        dbId: c.id,
        item: c.description ?? c.item ?? c.label ?? "Charge",
        amt,
        at: String(c.posted_at || c.created_at || TODAY).slice(0, 10)
      });
    });

    const paymentsByBooking = {};
    (snap.payments || []).forEach((p) => {
      if (!p.booking_id) return;
      let amt = p.amount_paise != null ? Math.round(Number(p.amount_paise) / 100) : Number(p.amount ?? p.amt ?? 0);
      const kind = p.kind ?? p.type ?? "payment";
      if (kind === "refund" && amt > 0) amt = -amt;
      (paymentsByBooking[p.booking_id] ||= []).push({
        dbId: p.id,
        amt,
        kind,
        method: p.method || "UPI",
        reason: p.reason || "",
        ref: p.reference ?? p.ref ?? "",
        at: String(p.paid_at || p.created_at || TODAY).slice(0, 10)
      });
    });

    S.guests = (snap.guests || []).map((g) => ({
      id: g.id,
      name: g.full_name ?? g.name ?? "Unknown guest",
      phone: g.phone ?? "",
      email: g.email ?? "",
      city: g.city ?? "",
      country: g.country ?? "",
      idType: g.id_type ?? g.idType ?? "",
      idNo: g.id_no ?? g.idNo ?? "",
      vip: Boolean(g.vip),
      notes: g.notes ?? "",
      idDocPath: g.id_storage_path ?? g.id_doc_path ?? ""
    }));

    S.bookings = (snap.bookings || []).map((b) => ({
      id: b.id,
      guest: b.guest_id ?? b.guest,
      room: roomNoById[b.room_id] ?? b.room_number ?? b.room ?? "",
      ci: b.check_in ?? b.ci,
      co: b.check_out ?? b.co,
      adults: Number(b.adults ?? 1),
      children: Number(b.children ?? 0),
      source: b.source ?? "Direct",
      rate: b.rate_paise != null ? Math.round(Number(b.rate_paise) / 100) : Number(b.nightly_rate ?? b.rate ?? 0),
      status: STATUS_FROM_DB[b.status] || b.status || "reserved",
      payments: paymentsByBooking[b.id] || [],
      extras: chargesByBooking[b.id] || [],
      discounts: Array.isArray(b.discounts) ? b.discounts : [],
      splits: b.splits ?? null,
      groupId: b.group_id ?? "",
      groupName: b.group_name ?? "",
      penaltyFee: Number(b.penalty_fee ?? 0),
      cancelReason: b.cancel_reason ?? "",
      note: b.note ?? "",
      created: String(b.created_at || TODAY).slice(0, 10),
      inAt: b.checked_in_at ? String(b.checked_in_at).slice(0, 16).replace("T", " ") : "",
      outAt: b.checked_out_at ? String(b.checked_out_at).slice(0, 16).replace("T", " ") : ""
    }));

    if (Array.isArray(snap.auditLog) && snap.auditLog.length) {
      S.auditLog = snap.auditLog.map((l) => ({
        at: String(l.created_at || TODAY).slice(0, 16).replace("T", " "),
        staff: l.staff_name || "Staff",
        role: ROLE_LABELS[l.role] || l.role || "",
        action: l.action || l.summary || ""
      }));
    }

    return { seededRooms: true };
  }

  function handleSupabaseReady() {
    sbAuthError = "";
    const profile = window.KHotelsStaff;
    const { seededRooms } = window.KHotelsSnapshot
      ? mapSnapshotToState(window.KHotelsSnapshot)
      : { seededRooms: false };

    if (profile?.user_id) {
      const existing = S.staff.find((u) => u.id === profile.id || u.userId === profile.user_id);
      if (existing) {
        existing.name = profile.full_name || existing.name;
        existing.role = profile.role || existing.role;
        existing.active = profile.active !== false;
        currentStaffId = existing.id;
      } else {
        const mappedId = profile.id || profile.user_id;
        S.staff.unshift({
          id: mappedId,
          userId: profile.user_id,
          name: profile.full_name || "Staff Member",
          role: profile.role || "frontdesk",
          pin: "",
          active: profile.active !== false
        });
        currentStaffId = mappedId;
      }
      try {
        sessionStorage.setItem(SESSION_KEY, currentStaffId);
      } catch (_) {}
    }

    S.day = TODAY;
    S.settings = {
      ...DEFAULT_SETTINGS,
      ...(S.settings || {}),
      tax: { ...DEFAULT_SETTINGS.tax, ...(S.settings?.tax || {}) }
    };
    save();
    render();

    if (profile) {
      toast(
        seededRooms
          ? `Signed in as ${profile.full_name} (${ROLE_LABELS[profile.role] || profile.role})`
          : `Signed in as ${profile.full_name} · Run the room seed SQL to replace demo rooms`,
        false
      );
    }
  }

  if (USE_SUPABASE) {
    window.addEventListener("khotels:supabase-auth-required", () => {
      currentStaffId = "";
      sbAuthError = "";
      render();
    });

    window.addEventListener("khotels:supabase-ready", handleSupabaseReady);

    window.addEventListener("khotels:supabase-error", (ev) => {
      currentStaffId = "";
      sbAuthError = ev?.detail?.message || "Unable to load K Hotels data from Supabase.";
      render();
    });

    if (window.KHotelsAuthState === "ready") {
      handleSupabaseReady();
    } else if (window.KHotelsAuthState === "error") {
      sbAuthError = window.KHotelsAuthError?.message || "Unable to load K Hotels data from Supabase.";
      render();
    } else {
      render();
      setTimeout(() => {
        if (!window.KHotelsAuthState || window.KHotelsAuthState === "loading") {
          window.KHotelsAuthState = "error";
          sbAuthError = "Could not connect to Supabase. Check the browser console for supabase-store.js errors.";
          render();
        }
      }, 6000);
    }
  } else {
    save();
    render();
  }
})();
