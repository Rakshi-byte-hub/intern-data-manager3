(() => {
  "use strict";

  /* ---------- 1. Helpers & Formatters ---------- */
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

  /* ---------- 2. Domain Configuration ---------- */
  const TY = {
    DLX: { name: "Deluxe King", rate: 6500, cap: 2 },
    PRT: { name: "Premier Twin", rate: 8200, cap: 3 },
    JST: { name: "Junior Suite", rate: 12500, cap: 3 },
    STE: { name: "Signature Suite", rate: 18000, cap: 4 }
  };

  const SRC = [
    "Direct", "Direct", "Walk-in",
    "Booking.com", "Booking.com",
    "Expedia", "MakeMyTrip", "Agoda", "Corporate"
  ];
  const OTA = ["Booking.com", "Expedia", "MakeMyTrip", "Agoda"];
  const METH = ["UPI", "Card", "Cash", "Bank transfer", "OTA prepaid"];
  const EXTRA = [
    ["Airport transfer", 1800],
    ["Laundry", 650],
    ["Extra bed", 1500],
    ["Early check-in", 2000],
    ["Late check-out", 2000]
  ];
  const HK = {
    clean: "Clean",
    inspected: "Inspected",
    dirty: "Dirty",
    ooo: "Out of order"
  };
  const ID_TYPES = [
    "Aadhaar Card",
    "PAN Card",
    "Voter ID Card",
    "Passport",
    "Driving Licence",
    "Government-issued Photo ID",
    "College-issued Photo ID (where accepted)",
    "Others"
  ];

  /* ---------- 3. State, Seeding & Persistence ---------- */
  function fol(b) {
    const n = Math.max(1, diff(b.ci, b.co));
    const room = b.rate * n;
    const ex = b.extras.reduce((a, e) => a + e.amt, 0);
    const tr = b.rate <= 1000 ? 0 : b.rate <= 7500 ? 0.05 : 0.18;
    const tax = Math.round(room * tr + ex * 0.18);
    const tot = room + ex + tax;
    const paid = b.payments.reduce((a, p) => a + p.amt, 0);
    return { n, room, ex, tr, tax, tot, paid, bal: tot - paid };
  }

  function seed() {
    let s = 20261204;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const pick = (a) => a[Math.floor(r() * a.length)];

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
          id: "HV" + id++,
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
            const e = pick(EXTRA);
            b.extras.push({ item: e[0], amt: e[1], at: b.ci });
          }
        }
        if (b.status === "out") {
          b.outAt = `${b.co} ${pad(8 + Math.floor(r() * 4))}:${pad(Math.floor(r() * 60))}`;
        }

        const f = fol(b);
        if (OTA.includes(src) && r() < 0.5) {
          b.payments.push({ amt: f.tot, method: "OTA prepaid", at: b.created, ref: "Virtual card" });
        } else if (b.status === "out") {
          b.payments.push({ amt: f.tot, method: pick(["UPI", "Card", "Card", "Cash", "Bank transfer"]), at: b.co, ref: "" });
        } else if (b.status === "in") {
          b.payments.push({ amt: r() < 0.5 ? f.tot : Math.round(f.tot * 0.3), method: pick(["UPI", "Card", "Cash"]), at: b.ci, ref: "" });
        } else if (b.status === "reserved" && r() < 0.6) {
          b.payments.push({ amt: b.rate, method: pick(["UPI", "Card", "Bank transfer"]), at: b.created, ref: "Advance" });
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

    return { v: 2, day: TODAY, rooms, guests, bookings, seq: id, gseq: 1073 };
  }

  const KEY = "haven-frontdesk-v2";
  let S = null;
  try {
    S = JSON.parse(localStorage.getItem(KEY) || "null");
  } catch (e) {
    S = null;
  }
  if (!S || S.v !== 2 || !Array.isArray(S.rooms) || !Array.isArray(S.bookings)) {
    S = seed();
  }

  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
    } catch (e) {
      toast("Could not save changes in this browser");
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

  function handleIdFileInput(file, metaEl) {
    if (!file) {
      pendingIdFile = null;
      if (metaEl) metaEl.textContent = "Image or PDF (optional)";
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
        if (metaEl) metaEl.textContent = dataUrl ? `${file.name} (compressed for preview)` : `${file.name} (filename saved)`;
      });
    } else if (file.size <= 750 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        if (pendingIdFile !== doc) return;
        doc.dataUrl = typeof reader.result === "string" ? reader.result : "";
        if (metaEl) metaEl.textContent = `${file.name} (${fmtBytes(file.size)}) — attached`;
      };
      reader.onerror = () => {
        if (pendingIdFile !== doc) return;
        if (metaEl) metaEl.textContent = `${file.name} (filename saved)`;
      };
      reader.readAsDataURL(file);
    } else {
      if (metaEl) metaEl.textContent = `${file.name} (${fmtBytes(file.size)}) — filename saved`;
    }
  }

  /* ---------- 4. Business Rules ---------- */
  const gst = (id) => S.guests.find((g) => g.id === id) || { id: "", name: "Unknown guest", phone: "", email: "", city: "", country: "", idType: "", idNo: "", vip: false, notes: "" };
  const rm = (no) => S.rooms.find((r) => r.no === no);
  const bk = (id) => S.bookings.find((b) => b.id === id);
  const live = (b) => b.status !== "cancelled";
  const sur = (n) => n.trim().split(/\s+/).slice(-1)[0] || n;
  const sellable = () => S.rooms.filter((r) => r.hk !== "ooo").length;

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
    const t = {
      reserved: b.ci <= TODAY ? "Arriving" : "Reserved",
      in: b.co <= TODAY ? "Due out" : "In house",
      out: "Checked out",
      cancelled: "Cancelled"
    }[b.status];
    return `<span class="pill p-${b.status}">${t}</span>`;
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
    save();
    render();
    toast(msg, true);
  }

  function exportCsv() {
    if (!S.bookings.length) {
      toast("No reservations to export yet", false);
      return;
    }
    const headers = [
      "Booking ID", "Guest", "Phone", "Email", "Room", "Room Type",
      "Check-in", "Check-out", "Nights", "Source", "Nightly Rate",
      "Total (incl. GST)", "Paid", "Balance", "Status", "Note"
    ];
    const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = S.bookings.map((b) => {
      const g = gst(b.guest);
      const r = rm(b.room);
      const f = fol(b);
      return [
        b.id, g.name, g.phone, g.email, b.room, r ? TY[r.type].name : "",
        b.ci, b.co, f.n, b.source, b.rate,
        f.tot, f.paid, b.status === "cancelled" ? 0 : f.bal, b.status, b.note
      ].map(cell).join(",");
    });
    const csv = [headers.map(cell).join(","), ...rows].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `haven-reservations-${TODAY}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast("Reservations exported to CSV", false);
  }

  /* ---------- 5. Views ---------- */
  function vDashboard() {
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

    const floors = [4, 3, 2, 1]
      .map(
        (f) => `<div class="fl"><div class="fl-l">Floor ${f}</div><div class="floor">${S.rooms
          .filter((r) => r.floor === f)
          .map((r) => {
            const s = rstate(r);
            const g = s.b ? gst(s.b.guest) : null;
            const act =
              s.k === "vac"
                ? `data-act="new" data-room="${r.no}"`
                : s.k === "ooo"
                ? `data-act="go" data-h="rooms"`
                : `data-act="bk" data-id="${s.b.id}"`;
            return `<button type="button" class="tile t-${s.k}" ${act} aria-label="Room ${r.no}, ${s.label}"><span class="no">${r.no}</span><span class="ty">${TY[r.type].name}</span><span class="gn">${g ? esc(sur(g.name)) + (s.k === "due" ? ", due out" : "") : s.label}</span>${r.hk !== "ooo" ? `<i class="hk hk-${r.hk}" title="${HK[r.hk]}"></i>` : ""}</button>`;
          })
          .join("")}</div></div>`
      )
      .join("");

    const li = (b, kind) => {
      const g = gst(b.guest);
      const r = rm(b.room);
      const n = Math.max(1, diff(b.ci, b.co));
      const done = kind === "ad" || kind === "dd";
      const btn =
        kind === "a"
          ? `<button type="button" class="btn sm acc" data-act="ci" data-id="${b.id}">Check in</button>`
          : kind === "d"
          ? `<button type="button" class="btn sm pri" data-act="co" data-id="${b.id}">Check out</button>`
          : `<span class="pill p-out">${kind === "ad" ? "In " + esc(b.inAt.slice(11)) : "Out " + esc(b.outAt.slice(11))}</span>`;
      return `<div class="li"><div><b data-act="bk" data-id="${b.id}">${esc(g.name)}${g.vip ? ' <span class="pill">VIP</span>' : ""}</b><span>Room ${r.no}, ${TY[r.type].name}, ${n} night${n > 1 ? "s" : ""}${done ? "" : ", " + esc(b.source)}${kind === "d" && fol(b).bal > 0 ? ", balance " + inr(fol(b).bal) : ""}</span></div>${btn}</div>`;
    };

    const fc = Array.from({ length: 14 }, (_, i) => {
      const d = add(TODAY, i);
      const o = day(d).occ;
      const w = [5, 6].includes(pd(d).getDay());
      return `<div class="${w ? "wk" : ""}"><small class="v">${pct(o)}</small><i style="height:${Math.max(2, o * 100)}%"></i><small class="${i % 2 ? "alt" : ""}">${i === 0 ? "Today" : wd(d).slice(0, 2) + " " + pd(d).getDate()}</small></div>`;
    }).join("");

    return `
      <div class="head">
        <div>
          <h1>${pct(t.occ)} occupied tonight</h1>
          <p class="sub">${t.sold} of ${t.av} sellable rooms sold. ${arrP.length} arrival${arrP.length === 1 ? "" : "s"} still to check in and ${depP.length} departure${depP.length === 1 ? "" : "s"} still to check out.</p>
        </div>
      </div>

      <div class="kpis kpis-8">
        <div class="kpi"><span>Occupancy</span><b>${pct(t.occ)}</b><em>${dp >= 0 ? "+" : ""}${dp} pts vs last night</em></div>
        <div class="kpi"><span>ADR</span><b>${inr(t.adr)}</b><em>Average daily rate</em></div>
        <div class="kpi"><span>RevPAR</span><b>${inr(t.revpar)}</b><em>Per available room</em></div>
        <div class="kpi"><span>Room revenue tonight</span><b>${inr(t.rev)}</b><em>Before GST</em></div>
        <div class="kpi"><span>Guests in house</span><b>${inh.reduce((a, b) => a + b.adults + b.children, 0)}</b><em>${inh.length} rooms</em></div>
        <div class="kpi"><span>Open balances</span><b>${inr(open)}</b><em>In-house folios</em></div>
        <div class="kpi"><span>Today's arrivals</span><b>${arrP.length + arrD.length}</b><em>${arrD.length} in · ${arrP.length} pending</em></div>
        <div class="kpi"><span>Today's departures</span><b>${depP.length + depD.length}</b><em>${depD.length} out · ${depP.length} pending</em></div>
      </div>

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

        <div class="col">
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
                `<div class="hbar"><span>${HK[k]}</span><div class="tr"><i style="width:${(n / S.rooms.length) * 100}%;${k === "dirty" ? "background:var(--warn)" : ""}"></i></div><span class="num">${n}</span></div>`
            )
            .join("")}
          <p class="note" style="margin:12px 0 0"><a class="btn sm" href="#rooms">Open room status</a></p>
        </section>
      </div>`;
  }

  function vRack() {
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

    const rows = [1, 2, 3, 4]
      .map(
        (f) =>
          `<div class="rk-row"><div class="rk-fl">Floor ${f}</div></div>` +
          S.rooms
            .filter((r) => r.floor === f)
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

              return `<div class="rk-row"><div class="rk-l"><b>${r.no}</b><span>${TY[r.type].name}</span></div><div class="rk-t" data-act="slot" data-room="${r.no}">${ti >= 0 && ti < D ? `<div class="rk-today" style="left:${(ti / D) * 100}%;width:${100 / D}%"></div>` : ""}${bars}${ooo}</div></div>`;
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
              const act =
                s.k === "arr"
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
                    <div class="mute" style="font-size:13px;margin-top:4px">${TY[r.type].name}, floor ${r.floor}</div>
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
    return [b.id, b.room, g.name, g.phone, g.email, b.source].join(" ").toLowerCase().includes(q);
  };

  function vRes() {
    const T = [
      ["all", "All"],
      ["arr", "Arriving today"],
      ["up", "Upcoming"],
      ["in", "In house"],
      ["out", "Checked out"],
      ["cancelled", "Cancelled"]
    ];
    const filterFn = {
      all: () => true,
      arr: (b) => b.status === "reserved" && b.ci <= TODAY,
      up: (b) => b.status === "reserved",
      in: (b) => b.status === "in",
      out: (b) => b.status === "out",
      cancelled: (b) => b.status === "cancelled"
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
                    <td data-l="Booking" class="nw">${esc(b.id)}</td>
                    <td data-l="Guest">${esc(g.name)}</td>
                    <td data-l="Room" class="nw">${esc(b.room)} <span class="mute">${r ? TY[r.type].name.split(" ")[0] : ""}</span></td>
                    <td data-l="Stay" class="nw">${fd(b.ci)} to ${fd(b.co)} <span class="mute">${f.n}n</span></td>
                    <td data-l="Source">${esc(b.source)}</td>
                    <td data-l="Total" class="num">${inr(f.tot)}</td>
                    <td data-l="Balance" class="num" ${f.bal > 0 && b.status !== "cancelled" ? 'style="color:var(--warn)"' : ""}>${b.status === "cancelled" ? "–" : inr(f.bal)}</td>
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

  function vReports() {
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

    const pays = S.bookings.flatMap((b) => b.payments.filter((p) => p.at === TODAY));
    const byM = {};
    pays.forEach((p) => {
      byM[p.method] = (byM[p.method] || 0) + p.amt;
    });

    const g2 = S.guests.filter((g) => gStats(g).stays > 1).length;
    const g1 = S.guests.filter((g) => gStats(g).stays > 0).length;
    const t = day(TODAY);
    const mx = Math.max(...dd.map((x) => x.occ), 0.01);

    return `
      <div class="head">
        <div>
          <h1>${pct(av ? sold / av : 0)} average occupancy over 30 days</h1>
          <p class="sub">${fd(st)} to ${fd(TODAY)}. Room revenue ${inr(rev)} before GST, from ${sold} room nights.</p>
        </div>
      </div>

      <div class="kpis">
        <div class="kpi"><span>ADR</span><b>${inr(rev / Math.max(sold, 1))}</b><em>30 days</em></div>
        <div class="kpi"><span>RevPAR</span><b>${inr(av ? rev / av : 0)}</b><em>30 days</em></div>
        <div class="kpi"><span>Avg length of stay</span><b>${(lw.reduce((a, b) => a + Math.max(1, diff(b.ci, b.co)), 0) / Math.max(lw.length, 1)).toFixed(1)} nights</b><em>${lw.length} arrivals</em></div>
        <div class="kpi"><span>Cancellation rate</span><b>${pct(S.bookings.length ? S.bookings.filter((b) => b.status === "cancelled").length / S.bookings.length : 0)}</b><em>All bookings</em></div>
        <div class="kpi"><span>Repeat guests</span><b>${pct(g2 / Math.max(g1, 1))}</b><em>${g2} of ${g1} guests</em></div>
      </div>

      <div class="rep">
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
                `<div class="hbar" style="grid-template-columns:minmax(0,9em) minmax(0,1fr) auto"><span>${TY[k].name}</span><div class="tr"><i style="width:${(r / maxT) * 100}%"></i></div><span class="num">${inr(r)} <span class="mute">${n}n</span></span></div>`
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

        <section class="panel">
          <h2>Night audit, ${fd(TODAY)}</h2>
          <table class="fol">
            <tbody>
              <tr><td>Rooms sold</td><td class="num">${t.sold} of ${t.av}</td></tr>
              <tr><td>Room revenue tonight</td><td class="num">${inr(t.rev)}</td></tr>
              <tr><td>Guests in house</td><td class="num">${t.pax}</td></tr>
              ${Object.entries(byM)
                .map(([m, a]) => `<tr><td>Received by ${esc(m)}</td><td class="num">${inr(a)}</td></tr>`)
                .join("") || '<tr><td>Payments received today</td><td class="num">₹0</td></tr>'}
              <tr class="t"><td>Total collected today</td><td class="num">${inr(pays.reduce((a, p) => a + p.amt, 0))}</td></tr>
            </tbody>
          </table>
        </section>

        <section class="panel">
          <h2>Data</h2>
          <p class="mute" style="margin-top:0">Export reservations as CSV, copy all rooms, guests and bookings as JSON, or reset the sample data.</p>
          <div class="acts" style="border:0;padding:0">
            <button type="button" class="btn" data-act="csv">Export CSV</button>
            <button type="button" class="btn" data-act="copy">Copy data as JSON</button>
            <button type="button" class="btn danger" data-act="reset">Reset sample data</button>
          </div>
        </section>
      </div>`;
  }

  /* ---------- 6. Drawers & Modals ---------- */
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
    const g = gst(b.guest);
    const r = rm(b.room);
    const f = fol(b);

    const cleanBtn =
      r && r.hk !== "ooo"
        ? `<button type="button" class="btn" data-act="clean" data-id="${b.id}">${r.hk === "dirty" ? "Mark clean" : "Cleaning"}</button>`
        : "";

    const acts =
      (b.status === "reserved"
        ? `${b.ci <= TODAY ? `<button type="button" class="btn acc" data-act="ci" data-id="${b.id}">Check in</button>` : ""}<button type="button" class="btn" data-act="pay" data-id="${b.id}">Record payment</button><button type="button" class="btn danger" data-act="cancel" data-id="${b.id}">Cancel booking</button>`
        : b.status === "in"
        ? `<button type="button" class="btn pri" data-act="co" data-id="${b.id}">Check out</button><button type="button" class="btn" data-act="chg" data-id="${b.id}">Add charge</button><button type="button" class="btn" data-act="pay" data-id="${b.id}">Record payment</button>`
        : b.status === "out" && f.bal > 0
        ? `<button type="button" class="btn" data-act="pay" data-id="${b.id}">Record payment</button>`
        : "") + cleanBtn;

    open(`
      ${hdr(esc(g.name), `Booking ${esc(b.id)}, via ${esc(b.source)}`)}
      <div style="margin:-6px 0 16px">${stPill(b)}${g.vip ? ' <span class="pill">VIP</span>' : ""}</div>

      <div class="sec">
        <h3>Stay</h3>
        <div class="kv">
          <div><span>Room</span>${r ? `${r.no}, ${TY[r.type].name} · ${HK[r.hk]}` : esc(b.room)}</div>
          <div><span>Guests</span>${b.adults} adult${b.adults > 1 ? "s" : ""}${b.children ? `, ${b.children} child` : ""}</div>
          <div><span>Check-in</span>${wd(b.ci)} ${fd(b.ci)}${b.inAt ? " at " + esc(b.inAt.slice(11)) : ""}</div>
          <div><span>Check-out</span>${wd(b.co)} ${fd(b.co)}${b.outAt ? " at " + esc(b.outAt.slice(11)) : ""}</div>
          <div><span>Nightly rate</span>${inr(b.rate)}</div>
          <div><span>Booked on</span>${fd(b.created)}</div>
        </div>
        ${b.note ? `<p class="note">${esc(b.note)}</p>` : ""}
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
        <h3>Folio</h3>
        <table class="fol">
          <tbody>
            <tr><td>Room, ${inr(b.rate)} × ${f.n} night${f.n > 1 ? "s" : ""}</td><td class="num">${inr(f.room)}</td></tr>
            ${b.extras.map((e) => `<tr><td>${esc(e.item)} <span class="mute">${fd(e.at)}</span></td><td class="num">${inr(e.amt)}</td></tr>`).join("")}
            <tr><td>GST (room ${Math.round(f.tr * 100)}%${f.ex ? ", charges 18%" : ""})</td><td class="num">${inr(f.tax)}</td></tr>
            <tr class="t"><td>Total</td><td class="num">${inr(f.tot)}</td></tr>
            ${b.payments.map((p) => `<tr><td class="mute">${esc(p.method)}${p.ref ? ", " + esc(p.ref) : ""}, ${fd(p.at)}</td><td class="num mute">${inr(-p.amt)}</td></tr>`).join("")}
            <tr class="t"><td>Balance</td><td class="num" ${f.bal > 0 ? 'style="color:var(--warn)"' : ""}>${inr(f.bal)}</td></tr>
          </tbody>
        </table>
      </div>
      ${acts ? `<div class="acts">${acts}</div>` : ""}`);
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
    const fr = co > ci ? free(ci, co, type, except) : [];
    return fr.length
      ? fr
          .map(
            (r) =>
              `<option value="${r.no}" ${r.no === sel ? "selected" : ""}>${r.no}, ${TY[r.type].name}, ${HK[r.hk].toLowerCase()}</option>`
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
    const ci = date || TODAY;
    const co = add(ci, 1);
    const type = room && rm(room) ? rm(room).type : "DLX";

    open(
      `${hdr("New reservation", "Rooms only")}
      <form data-form="new" id="fnew">
        <div class="fgrid">
          <label class="full">Guest name<input id="nf-name" list="gl" required autocomplete="off" placeholder="Full name as on ID"></label>
          <datalist id="gl">${S.guests.map((g) => `<option value="${esc(g.name)}">`).join("")}</datalist>
          <label>Phone<input id="nf-phone" type="tel" required placeholder="+91 98xxx xxxxx"></label>
          <label>Email<input id="nf-email" type="email" placeholder="name@email.com"></label>
          <label>ID proof<select id="nf-idtype"><option value="">Select ID proof</option>${ID_TYPES.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join("")}</select></label>
          <label>Upload ID<input id="nf-idfile" type="file" accept="image/*,.pdf"><span class="file-meta" id="nf-idmeta">Image or PDF (optional)</span></label>
          <label class="full" id="nf-idother-wrap" style="display:none">Specify ID proof<input id="nf-idother" placeholder="Enter ID proof type"></label>
          <label>Check-in<input id="nf-ci" type="date" value="${ci}" min="${TODAY}" required></label>
          <label>Check-out<input id="nf-co" type="date" value="${co}" required></label>
          <label>Room type<select id="nf-type">${Object.entries(TY).map(([k, t]) => `<option value="${k}" ${k === type ? "selected" : ""}>${t.name}, from ${inr(t.rate)}</option>`).join("")}</select></label>
          <label>Room<select id="nf-room">${roomOpts(ci, co, type, room)}</select></label>
          <label>Adults<input id="nf-ad" type="number" min="1" max="4" value="2"></label>
          <label>Children<input id="nf-ch" type="number" min="0" max="3" value="0"></label>
          <label>Source<select id="nf-src">${[...new Set(SRC)].map((s) => `<option>${s}</option>`).join("")}</select></label>
          <label>Nightly rate (₹)<input id="nf-rate" type="number" min="0" step="50" value="${TY[type].rate}"></label>
          <label>Advance paid (₹)<input id="nf-adv" type="number" min="0" step="100" value="0"></label>
          <label>Method<select id="nf-meth">${METH.map((m) => `<option>${m}</option>`).join("")}</select></label>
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

  function mCheckin(id) {
    const b = bk(id);
    if (!b) return;
    const g = gst(b.guest);
    const r = rm(b.room);
    open(
      `${hdr("Check in " + esc(g.name), `${esc(b.id)}, ${fd(b.ci)} to ${fd(b.co)}`)}
      <form data-form="ci" data-id="${b.id}">
        <div class="fgrid">
          <label>ID type<select id="ci-t">${[...(g.idType && !ID_TYPES.includes(g.idType) ? [g.idType] : []), ...ID_TYPES].map((t) => `<option value="${esc(t)}" ${t === (b.idProofType || g.idType) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
          <label>ID reference<input id="ci-n" required value="${esc(g.idNo)}" placeholder="Document number or reference"></label>
          <label class="full">Room<select id="ci-r">${roomOpts(b.ci, b.co, "", b.room, b.id)}</select></label>
          <p class="full note" style="margin:0">${r.hk === "dirty" ? `<span style="color:var(--warn)">Room ${r.no} is still dirty.</span> Pick another room or ask housekeeping to clear it first.` : `Room ${r.no} is ${HK[r.hk].toLowerCase()}. ${g.country && g.country !== "India" ? "Foreign national: submit Form C within 24 hours." : ""}`}</p>
          <div class="full sum"><div><span>Balance on folio</span><span class="num">${inr(fol(b).bal)}</span></div></div>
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

  const effCo = (b) => (b.co > TODAY && TODAY > b.ci ? TODAY : b.co);

  function mCheckout(id) {
    const b = bk(id);
    if (!b) return;
    const g = gst(b.guest);
    const f = fol({ ...b, co: effCo(b) });
    open(
      `${hdr("Check out room " + esc(b.room), `${esc(g.name)}, ${esc(b.id)}`)}
      <form data-form="co" data-id="${b.id}">
        ${effCo(b) !== b.co ? `<p class="note">Early departure: charged for ${f.n} night${f.n > 1 ? "s" : ""} instead of ${diff(b.ci, b.co)}.</p>` : ""}
        <div class="sum" style="margin-bottom:16px">
          <div><span>Room and charges</span><span class="num">${inr(f.room + f.ex)}</span></div>
          <div><span>GST</span><span class="num">${inr(f.tax)}</span></div>
          <div><span>Paid</span><span class="num">${inr(-f.paid)}</span></div>
          <div class="tot"><span>${f.bal < 0 ? "Refund due" : "Balance to settle"}</span><span class="num">${inr(Math.abs(f.bal))}</span></div>
        </div>
        ${
          f.bal !== 0
            ? `<div class="fgrid">
                <label>${f.bal < 0 ? "Refund" : "Amount received"} (₹)<input id="co-a" type="number" value="${Math.abs(f.bal)}" min="0"></label>
                <label>Method<select id="co-m">${METH.filter((m) => m !== "OTA prepaid").map((m) => `<option>${m}</option>`).join("")}</select></label>
              </div>`
            : '<p class="mute">Folio is settled.</p>'
        }
        <p class="err" id="co-err"></p>
        <div class="acts">
          <button type="submit" class="btn pri">Settle and check out</button>
          <button type="button" class="btn ghost" data-act="close">Back</button>
        </div>
      </form>`,
      "modal"
    );
  }

  function mPay(id) {
    const b = bk(id);
    if (!b) return;
    const f = fol(b);
    open(
      `${hdr("Record payment", `${esc(b.id)}, balance ${inr(f.bal)}`)}
      <form data-form="pay" data-id="${b.id}">
        <div class="fgrid">
          <label>Amount (₹)<input id="p-a" type="number" min="1" required value="${Math.max(0, f.bal) || ""}"></label>
          <label>Method<select id="p-m">${METH.map((m) => `<option>${m}</option>`).join("")}</select></label>
          <label class="full">Reference<input id="p-r" placeholder="UPI ref, card last 4, receipt no."></label>
        </div>
        <p class="err" id="p-err"></p>
        <div class="acts">
          <button type="submit" class="btn pri">Save payment</button>
          <button type="button" class="btn ghost" data-act="close">Back</button>
        </div>
      </form>`,
      "modal"
    );
  }

  function mChg(id) {
    open(
      `${hdr("Add charge", `${esc(id)}, room-related services only`)}
      <form data-form="chg" data-id="${id}">
        <div class="fgrid">
          <label>Item<select id="c-i">${EXTRA.map(([n, a]) => `<option value="${n}" data-a="${a}">${n}</option>`).join("")}</select></label>
          <label>Amount (₹)<input id="c-a" type="number" min="1" required value="${EXTRA[0][1]}"></label>
        </div>
        <p class="note">GST at 18% is added to charges on the folio.</p>
        <div class="acts">
          <button type="submit" class="btn pri">Add to folio</button>
          <button type="button" class="btn ghost" data-act="close">Back</button>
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

  /* ---------- 7. Hash Router & Document-Level Event Delegation ---------- */
  const V = {
    dashboard: vDashboard,
    rack: vRack,
    rooms: vRooms,
    reservations: vRes,
    guests: vGuests,
    reports: vReports
  };

  function render() {
    const raw = location.hash.slice(1);
    const r = V[raw] ? raw : "dashboard";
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

    if (a === "close") close();
    else if (a === "bk") dBooking(id);
    else if (a === "g") dGuest(id);
    else if (a === "new") mNew(t.dataset.room, t.dataset.date);
    else if (a === "ci") mCheckin(id);
    else if (a === "co") mCheckout(id);
    else if (a === "pay") mPay(id);
    else if (a === "chg") mChg(id);
    else if (a === "clean") {
      const b = bk(id);
      const r = b ? rm(b.room) : null;
      if (!r || r.hk === "ooo") return;
      const next = r.hk === "dirty" ? "clean" : "dirty";
      mutate(() => {
        r.hk = next;
      }, next === "dirty" ? `Room ${r.no} sent for cleaning` : `Room ${r.no} marked clean`);
      dBooking(id);
    }
    else if (a === "viewid") {
      const b = bk(id);
      if (!b) return;
      const g = gst(b.guest);
      mViewId(b.idDoc || g.idDoc, `${g.name} · ${b.idProofType || g.idType || "ID proof"}`, "bk", b.id);
    } else if (a === "viewgid") {
      const g = gst(id);
      if (!g.id) return;
      mViewId(g.idDoc, `${g.name} · ${g.idType || "ID proof"}`, "g", g.id);
    } else if (a === "go") location.hash = t.dataset.h;
    else if (a === "cancel") mConfirm(`Cancel ${id}?`, "The room is released for these dates. Any advance stays on the folio for refund.", "docancel", id, "Cancel booking");
    else if (a === "docancel") {
      close();
      mutate(() => {
        bk(id).status = "cancelled";
      }, `Booking ${id} cancelled`);
    } else if (a === "rk") {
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
        S = seed();
      }, "Sample data reset");
    }
  });

  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset.act === "hk") {
      const r = rm(t.dataset.no);
      const v = t.value;
      mutate(() => {
        r.hk = v;
        if (v !== "ooo") r.note = "";
      }, `Room ${r.no} marked ${HK[v].toLowerCase()}`);
    }
    if (t.id === "c-i") {
      $("#c-a").value = t.selectedOptions[0].dataset.a;
    }
    if (t.id === "nf-name") {
      const g = S.guests.find((x) => x.name.toLowerCase() === t.value.trim().toLowerCase());
      if (g) {
        $("#nf-phone").value = g.phone;
        $("#nf-email").value = g.email;
        if (g.idType && ID_TYPES.includes(g.idType)) {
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
    if (["nf-ci", "nf-co", "nf-type"].includes(t.id)) {
      if (t.id === "nf-ci" && !($("#nf-co").value > t.value)) {
        $("#nf-co").value = add(t.value, 1);
      }
      if (t.id === "nf-type") {
        $("#nf-rate").value = TY[t.value].rate;
      }
      $("#nf-room").innerHTML = roomOpts($("#nf-ci").value, $("#nf-co").value, $("#nf-type").value, $("#nf-room").value);
      nfSum();
    }
  });

  document.addEventListener("input", (e) => {
    if (["nf-rate", "nf-adv"].includes(e.target.id)) nfSum();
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
      if (ad + ch > TY[rm(room).type].cap + 1) {
        $("#nf-err").textContent = `Too many guests for a ${TY[rm(room).type].name}.`;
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
          id: "HV" + S.seq++,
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
          note: v("#nf-note"),
          idProofType,
          idDoc: uploadedDoc,
          created: TODAY,
          inAt: "",
          outAt: ""
        };
        const adv = +v("#nf-adv") || 0;
        if (adv > 0) b.payments.push({ amt: adv, method: v("#nf-meth"), at: TODAY, ref: "Advance" });
        S.bookings.push(b);
      }, `Reservation created for room ${room}`);
    }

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
      close();
      mutate(() => {
        const g = gst(b.guest);
        g.idType = v("#ci-t");
        g.idNo = v("#ci-n");
        b.room = room;
        b.status = "in";
        b.inAt = `${TODAY} ${now()}`;
      }, `${gst(b.guest).name} checked in to room ${room}`);
    }

    if (f.dataset.form === "co") {
      const b = bk(id);
      const ff = fol({ ...b, co: effCo(b) });
      const amt = +v("#co-a") || 0;
      if (ff.bal > 0 && amt < ff.bal) {
        $("#co-err").textContent = `Collect the full balance of ${inr(ff.bal)} before check-out.`;
        return;
      }
      close();
      mutate(() => {
        b.co = effCo(b);
        if (ff.bal > 0) b.payments.push({ amt, method: v("#co-m"), at: TODAY, ref: "Settlement" });
        if (ff.bal < 0) b.payments.push({ amt: -amt, method: "Refund", at: TODAY, ref: v("#co-m") });
        b.status = "out";
        b.outAt = `${TODAY} ${now()}`;
        rm(b.room).hk = "dirty";
      }, `Room ${b.room} checked out and sent to housekeeping`);
    }

    if (f.dataset.form === "pay") {
      const amt = +v("#p-a");
      if (!(amt > 0)) {
        $("#p-err").textContent = "Enter an amount above zero.";
        return;
      }
      close();
      mutate(() => {
        bk(id).payments.push({ amt, method: v("#p-m"), at: TODAY, ref: v("#p-r") });
      }, `${inr(amt)} recorded on ${id}`);
      dBooking(id);
    }

    if (f.dataset.form === "chg") {
      const amt = +v("#c-a");
      if (!(amt > 0)) return;
      close();
      mutate(() => {
        bk(id).extras.push({ item: v("#c-i"), amt, at: TODAY });
      }, `Charge added to ${id}`);
      dBooking(id);
    }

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

  save();
  render();
})();
