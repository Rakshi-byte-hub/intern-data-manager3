/* =========================================================
   1. DESIGN TOKENS & BASE TYPOGRAPHY
   White ground, near-black ink, #2e47c9 ink-blue accent,
   red reserved strictly for dirty rooms and open balances.
   ========================================================= */
:root {
  color-scheme: light dark;
  --bg: light-dark(#ffffff, #0d0f12);
  --side: light-dark(#f7f7f5, #121418);
  --card: light-dark(#ffffff, #15181c);
  --soft: light-dark(#f2f2ef, #1c2025);
  --ink: light-dark(#111316, #ecebe7);
  --mute: light-dark(#686c74, #9a9fa8);
  --line: light-dark(#e6e5e1, #272b32);
  --acc: light-dark(#2e47c9, #8ea0ff);
  --accs: light-dark(#eef0fb, #1b2140);
  --onacc: light-dark(#ffffff, #0d0f12);
  --warn: light-dark(#b4232a, #ff8a8f);
}

:root[data-theme="light"] { color-scheme: light; }
:root[data-theme="dark"] { color-scheme: dark; }

* {
  box-sizing: border-box;
  min-width: 0;
}

html, body {
  height: 100%;
  margin: 0;
}

body {
  background: var(--bg);
  color: var(--ink);
  font: 15px/1.5 Inter, system-ui, -apple-system, sans-serif;
  overflow: hidden;
  -webkit-font-smoothing: antialiased;
}

h1 {
  font: 600 clamp(28px, 3.2vw, 40px)/1.05 'Inter Tight', Inter, sans-serif;
  letter-spacing: -0.02em;
  margin: 0;
  text-wrap: balance;
}

h2 {
  font: 600 17px/1.25 'Inter Tight', Inter, sans-serif;
  margin: 0 0 14px;
  letter-spacing: -0.01em;
}

.sub {
  color: var(--mute);
  margin: 8px 0 0;
  max-width: 70ch;
}

.num {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.mute { color: var(--mute); }
.nw { white-space: nowrap; }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
  }
}

/* =========================================================
   2. APP SHELL, SIDEBAR, TOP BAR & SHARED PRIMITIVES
   ========================================================= */
.app {
  display: grid;
  grid-template-columns: 236px minmax(0, 1fr);
  height: 100%;
}

.side {
  background: var(--side);
  border-right: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  padding: 22px 14px;
  gap: 18px;
  overflow: auto;
}

.brand {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 0 8px;
}

.brand svg { flex: none; }

.brand b {
  font: 600 17px/1.1 'Inter Tight', Inter, sans-serif;
  display: block;
}

.brand span {
  font-size: 13px;
  color: var(--mute);
}

nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

nav a {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 12px;
  min-height: 42px;
  border-radius: 9px;
  color: var(--mute);
  text-decoration: none;
  font-weight: 500;
}

nav a svg {
  flex: none;
  width: 18px;
  height: 18px;
  stroke: currentColor;
  fill: none;
  stroke-width: 1.6;
}

nav a:hover {
  color: var(--ink);
  background: var(--soft);
}

nav a.on {
  background: var(--ink);
  color: var(--bg);
}

nav a:focus-visible {
  outline: 2px solid var(--acc);
  outline-offset: 2px;
}

.side-foot {
  margin-top: auto;
  font-size: 13px;
  color: var(--mute);
  padding: 10px 8px 0;
  border-top: 1px solid var(--line);
  display: grid;
  gap: 4px;
}

.side-foot strong {
  color: var(--ink);
  font-weight: 500;
}

main {
  overflow: auto;
  height: 100%;
  background: var(--bg);
}

.top {
  position: sticky;
  top: 0;
  z-index: 6;
  background: color-mix(in srgb, var(--bg) 90%, transparent);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--line);
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  padding: 12px max(3vw, 16px);
}

.top .date {
  font-weight: 500;
  margin-right: auto;
}

.search {
  position: relative;
  width: min(300px, 100%);
}

.search input {
  padding-left: 38px;
  width: 100%;
}

.search svg {
  position: absolute;
  left: 12px;
  top: 13px;
  width: 18px;
  height: 18px;
  stroke: var(--mute);
  fill: none;
  stroke-width: 1.7;
  pointer-events: none;
}

.view {
  padding: 28px max(3vw, 16px) 72px;
  max-width: 1380px;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 15px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink);
  border-radius: 9px;
  font: 500 14px Inter, sans-serif;
  cursor: pointer;
  white-space: nowrap;
  text-decoration: none;
}

.btn:hover { border-color: var(--mute); }

.btn:focus-visible,
.tile:focus-visible,
.bar:focus-visible {
  outline: 2px solid var(--acc);
  outline-offset: 2px;
}

.btn.pri {
  background: var(--ink);
  color: var(--bg);
  border-color: var(--ink);
}

.btn.acc {
  background: var(--acc);
  color: var(--onacc);
  border-color: var(--acc);
}

.btn.ghost { background: transparent; }

.btn.sm {
  min-height: 34px;
  padding: 0 12px;
  font-size: 13px;
}

.btn.danger { color: var(--warn); }

.btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

input, select, textarea {
  font: 16px Inter, sans-serif;
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 9px;
  background: var(--card);
  color: var(--ink);
  width: 100%;
}

textarea {
  padding: 10px 12px;
  min-height: 80px;
  resize: vertical;
}

input:focus, select:focus, textarea:focus {
  outline: 2px solid var(--acc);
  outline-offset: -1px;
  border-color: transparent;
}

.panel {
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--card);
  padding: 20px;
}

.pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
  padding: 2px 10px;
  border-radius: 99px;
  border: 1px solid var(--line);
  white-space: nowrap;
}

.p-in {
  background: var(--ink);
  color: var(--bg);
  border-color: var(--ink);
}

.p-reserved {
  background: var(--accs);
  color: var(--acc);
  border-color: transparent;
}

.p-out { color: var(--mute); }

.p-cancelled {
  color: var(--warn);
  border-color: color-mix(in srgb, var(--warn) 35%, transparent);
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.chip {
  min-height: 36px;
  padding: 0 14px;
  border-radius: 99px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--mute);
  font: 500 14px Inter, sans-serif;
  cursor: pointer;
}

.chip.on {
  background: var(--ink);
  color: var(--bg);
  border-color: var(--ink);
}

.head {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 22px;
}

.head-acts {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}

.scroll { overflow-x: auto; }

.tbl {
  width: 100%;
  border-collapse: collapse;
}

.tbl th {
  text-align: left;
  font-weight: 500;
  color: var(--mute);
  font-size: 13px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--line);
  white-space: nowrap;
}

.tbl td {
  padding: 12px;
  border-bottom: 1px solid var(--line);
  vertical-align: middle;
}

.tbl tr.rl { cursor: pointer; }
.tbl tr.rl:hover td { background: var(--soft); }
.tbl th.num { text-align: right; }

.empty {
  padding: 40px 16px;
  text-align: center;
  color: var(--mute);
}

/* =========================================================
   3. DASHBOARD: KPIS, ROOM BOARD, ARRIVALS/DEPARTURES, CHARTS
   ========================================================= */
.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 1px;
  background: var(--line);
  border: 1px solid var(--line);
  border-radius: 14px;
  overflow: hidden;
}

.kpis.kpis-8 {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.kpi {
  background: var(--card);
  padding: 16px 18px;
}

.kpi span {
  display: block;
  color: var(--mute);
  font-size: 13px;
}

.kpi b {
  display: block;
  font: 600 clamp(22px, 2.2vw, 28px)/1.15 'Inter Tight', sans-serif;
  font-variant-numeric: tabular-nums;
  margin: 4px 0 2px;
  letter-spacing: -0.01em;
}

.kpi em {
  font-style: normal;
  font-size: 13px;
  color: var(--mute);
}

.dash {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(0, 1fr);
  gap: 20px;
  margin-top: 20px;
  align-items: start;
}

.col {
  display: grid;
  gap: 20px;
}

.board-h {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  font-size: 13px;
  color: var(--mute);
}

.legend i {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 3px;
  margin-right: 6px;
  vertical-align: -1px;
  border: 1px solid var(--line);
}

.fl { margin-top: 16px; }

.fl-l {
  font-size: 13px;
  color: var(--mute);
  margin-bottom: 6px;
}

.floor {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
}

.tile {
  position: relative;
  text-align: left;
  border: 1px solid var(--line);
  background: var(--card);
  border-radius: 11px;
  padding: 10px 11px;
  min-height: 84px;
  display: flex;
  flex-direction: column;
  gap: 1px;
  cursor: pointer;
  color: var(--ink);
  font: inherit;
  text-decoration: none;
  transition: transform 0.15s;
}

.tile:hover { transform: translateY(-2px); }

.tile .no {
  font: 600 18px/1.2 'Inter Tight', sans-serif;
  font-variant-numeric: tabular-nums;
}

.tile .ty,
.tile .gn {
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tile .ty { color: var(--mute); }

.t-occ,
.t-due {
  background: var(--ink);
  color: var(--bg);
  border-color: var(--ink);
}

.t-occ .ty,
.t-due .ty {
  color: color-mix(in srgb, var(--bg) 62%, var(--ink));
}

.t-due { box-shadow: inset 0 0 0 2px var(--acc); }

.t-arr {
  background: var(--accs);
  border-color: var(--acc);
}

.t-arr .gn {
  color: var(--acc);
  font-weight: 500;
}

.t-ooo {
  background: repeating-linear-gradient(135deg, var(--soft) 0 6px, transparent 6px 12px);
  color: var(--mute);
}

.hk {
  position: absolute;
  top: 11px;
  right: 11px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
}

.hk-clean {
  border: 1.5px solid currentColor;
  opacity: 0.7;
}

.hk-inspected {
  background: currentColor;
  opacity: 0.7;
}

.hk-dirty { background: var(--warn); }

.li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  padding: 12px 0;
  border-top: 1px solid var(--line);
}

.li:first-of-type { border-top: 0; }

.li b {
  font-weight: 500;
  cursor: pointer;
}

.li span {
  display: block;
  font-size: 13px;
  color: var(--mute);
}

.cnt {
  color: var(--mute);
  font-weight: 400;
  font-family: Inter, sans-serif;
  font-size: 14px;
  margin-left: 6px;
}

.fc {
  display: grid;
  grid-template-columns: repeat(14, minmax(0, 1fr));
  gap: 5px;
  height: 170px;
  align-items: end;
}

.fc div {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  height: 100%;
  gap: 4px;
}

.fc i {
  display: block;
  width: 100%;
  border-radius: 4px 4px 0 0;
  background: var(--ink);
  min-height: 2px;
}

.fc .wk i { background: var(--acc); }

.fc small {
  font-size: 13px;
  color: var(--mute);
  font-variant-numeric: tabular-nums;
}

.fc .v { color: var(--ink); }

.hbar {
  display: grid;
  grid-template-columns: minmax(0, 7em) minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
  padding: 6px 0;
  font-size: 14px;
}

.hbar .tr {
  height: 8px;
  background: var(--soft);
  border-radius: 4px;
  overflow: hidden;
}

.hbar .tr i {
  display: block;
  height: 100%;
  background: var(--ink);
  border-radius: 4px;
}

/* =========================================================
   4. ROOM RACK TIMELINE & ROOM STATUS CARDS
   ========================================================= */
.rk-wrap {
  border: 1px solid var(--line);
  border-radius: 14px;
  overflow: auto;
  background: var(--card);
}

.rk { min-width: 1040px; }

.rk-row {
  display: grid;
  grid-template-columns: 132px minmax(0, 1fr);
  border-bottom: 1px solid var(--line);
  min-height: 46px;
}

.rk-row:last-child { border-bottom: 0; }

.rk-l {
  position: sticky;
  left: 0;
  background: var(--card);
  z-index: 2;
  padding: 6px 12px;
  border-right: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.rk-l b { font: 600 15px 'Inter Tight', sans-serif; }

.rk-l span {
  font-size: 13px;
  color: var(--mute);
  white-space: nowrap;
}

.rk-days {
  display: grid;
  grid-template-columns: repeat(14, minmax(0, 1fr));
}

.rk-days div {
  padding: 8px 4px;
  text-align: center;
  border-left: 1px solid var(--line);
  font-size: 13px;
  color: var(--mute);
  line-height: 1.3;
}

.rk-days b {
  display: block;
  color: var(--ink);
  font: 600 16px 'Inter Tight', sans-serif;
}

.rk-days .td {
  background: var(--accs);
  color: var(--acc);
}

.rk-days .td b { color: var(--acc); }

.rk-hd {
  position: sticky;
  top: 0;
  z-index: 3;
  background: var(--card);
}

.rk-t {
  position: relative;
  background-image: linear-gradient(to right, var(--line) 1px, transparent 1px);
  background-size: calc(100% / 14) 100%;
  cursor: copy;
}

.rk-today {
  position: absolute;
  top: 0;
  bottom: 0;
  background: color-mix(in srgb, var(--acc) 7%, transparent);
  pointer-events: none;
}

.rk-fl {
  grid-column: 1 / -1;
  padding: 6px 12px;
  font-size: 13px;
  color: var(--mute);
  background: var(--soft);
}

.bar {
  position: absolute;
  top: 7px;
  bottom: 7px;
  border-radius: 7px;
  border: 0;
  padding: 0 10px;
  font: 500 13px Inter, sans-serif;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
}

.b-in { background: var(--ink); color: var(--bg); }
.b-reserved { background: var(--acc); color: var(--onacc); }
.b-out { background: var(--soft); color: var(--mute); }

.b-ooo {
  background: repeating-linear-gradient(135deg, var(--soft) 0 6px, var(--card) 6px 12px);
  color: var(--mute);
  border: 1px dashed var(--line);
  cursor: default;
}

.rk-ctl {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}

.rooms-g {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 12px;
}

.rc {
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: var(--card);
}

.rc-h {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}

.rc-h b { font: 600 22px/1 'Inter Tight', sans-serif; }

.rc .meta {
  font-size: 13px;
  color: var(--mute);
  min-height: 40px;
}

.rc .row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}

.rc select {
  min-height: 38px;
  font-size: 14px;
  width: auto;
  flex: 1;
}

/* =========================================================
   5. REPORTS & 30-DAY OCCUPANCY CHART
   ========================================================= */
.rep {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  margin-top: 20px;
}

.rep .wide { grid-column: 1 / -1; }

.oc {
  display: grid;
  grid-template-columns: repeat(30, minmax(0, 1fr));
  gap: 3px;
  height: 200px;
  align-items: end;
  border-bottom: 1px solid var(--line);
}

.oc i {
  display: block;
  background: var(--ink);
  border-radius: 3px 3px 0 0;
  min-height: 2px;
}

.oc i.td { background: var(--acc); }

.oc-x {
  display: grid;
  grid-template-columns: repeat(30, minmax(0, 1fr));
  gap: 3px;
  font-size: 13px;
  color: var(--mute);
  margin-top: 6px;
}

.oc-x span {
  white-space: nowrap;
  overflow: visible;
}

/* =========================================================
   6. DRAWERS, MODALS, FOLIO, STAFF LOGIN & TOAST
   ========================================================= */
#ov {
  position: fixed;
  inset: 0;
  background: rgba(8, 10, 14, 0.42);
  display: none;
  z-index: 30;
}

#ov.show { display: block; }

.drawer {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(540px, 100%);
  background: var(--bg);
  border-left: 1px solid var(--line);
  overflow: auto;
  padding: 24px;
  animation: sl 0.22s ease-out;
}

.modal {
  position: absolute;
  left: 50%;
  top: 5vh;
  transform: translateX(-50%);
  width: min(580px, calc(100% - 24px));
  max-height: 90vh;
  overflow: auto;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 24px;
}

@keyframes sl {
  from { transform: translateX(30px); opacity: 0; }
  to { transform: none; opacity: 1; }
}

.dh {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
  margin-bottom: 18px;
}

.dh h1 { font-size: 28px; }

.x {
  width: 40px;
  height: 40px;
  border-radius: 9px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink);
  cursor: pointer;
  font-size: 20px;
  line-height: 1;
  flex: none;
}

.sec {
  border-top: 1px solid var(--line);
  padding: 16px 0;
}

.sec h3 {
  font: 600 14px Inter, sans-serif;
  margin: 0 0 10px;
}

.kv {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 16px;
}

.kv div span {
  display: block;
  font-size: 13px;
  color: var(--mute);
}

.fol {
  width: 100%;
  border-collapse: collapse;
}

.fol td {
  padding: 7px 0;
  border-bottom: 1px solid var(--line);
}

.fol tr.t td {
  font-weight: 600;
  border-bottom: 0;
  padding-top: 10px;
}

.acts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
}

.fgrid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  align-items: start;
}

.fgrid label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--mute);
}

.fgrid .full { grid-column: 1 / -1; }

.sum {
  background: var(--soft);
  border-radius: 12px;
  padding: 14px 16px;
  display: grid;
  gap: 4px;
  font-size: 14px;
}

.sum div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.sum .tot {
  font-weight: 600;
  font-size: 16px;
  border-top: 1px solid var(--line);
  padding-top: 8px;
  margin-top: 4px;
}

.err {
  color: var(--warn);
  font-size: 14px;
  min-height: 20px;
  margin: 10px 0 0;
}

.note {
  font-size: 13px;
  color: var(--mute);
}

.staff-quick {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 16px;
}

.staff-card {
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 10px 12px;
  background: var(--card);
  text-align: left;
  cursor: pointer;
  color: var(--ink);
  font: inherit;
}

.staff-card:hover { border-color: var(--mute); }
.staff-card b { display: block; font-size: 14px; }
.staff-card span { display: block; font-size: 12px; color: var(--mute); }

#toast {
  position: fixed;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%) translateY(20px);
  background: var(--ink);
  color: var(--bg);
  padding: 10px 10px 10px 18px;
  border-radius: 12px;
  display: flex;
  gap: 14px;
  align-items: center;
  opacity: 0;
  pointer-events: none;
  transition: 0.2s;
  z-index: 40;
  max-width: calc(100% - 24px);
}

#toast.show {
  opacity: 1;
  transform: translateX(-50%);
  pointer-events: auto;
}

#toast button {
  background: transparent;
  border: 1px solid color-mix(in srgb, var(--bg) 35%, transparent);
  color: var(--bg);
  border-radius: 8px;
  min-height: 34px;
  padding: 0 12px;
  font: 500 13px Inter, sans-serif;
  cursor: pointer;
}

/* =========================================================
   7. RESPONSIVE BREAKPOINTS
   ========================================================= */
@media (max-width: 1100px) {
  .dash { grid-template-columns: minmax(0, 1fr); }
}

@media (max-width: 900px) {
  .kpis.kpis-8 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  body { overflow: auto; }
  .app {
    grid-template-columns: 1fr;
    grid-template-rows: auto minmax(0, 1fr);
    height: auto;
    min-height: 100%;
  }
  main { overflow: visible; height: auto; }
  .side {
    flex-direction: row;
    padding: 8px 12px;
    border-right: 0;
    border-bottom: 1px solid var(--line);
    overflow-x: auto;
    position: sticky;
    top: 0;
    z-index: 7;
  }
  .brand, .side-foot { display: none; }
  nav { flex-direction: row; gap: 4px; }
  nav a { white-space: nowrap; min-height: 40px; }
  nav a svg { display: none; }
  .top { position: static; }
}

@media (max-width: 800px) {
  .rep { grid-template-columns: minmax(0, 1fr); }
  .oc-x span:nth-child(odd) { visibility: hidden; }
}

@media (max-width: 600px) {
  .floor { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .fc small:not(.v) { font-size: 13px; }
  .fc .alt { visibility: hidden; }
  .fgrid, .kv, .staff-quick { grid-template-columns: minmax(0, 1fr); }
  .drawer, .modal { padding: 18px; }
  .modal { top: 12px; }
  .tbl { font-size: 13px; }
  .tbl th, .tbl td { padding: 8px 6px; }
  .stack thead { display: none; }
  .stack tr {
    display: grid;
    padding-block: 10px;
    border-bottom: 1px solid var(--line);
  }
  .stack td {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    border: 0;
    padding: 3px 4px;
    text-align: right;
  }
  .stack td::before {
    content: attr(data-l);
    color: var(--mute);
    text-align: left;
  }
}
