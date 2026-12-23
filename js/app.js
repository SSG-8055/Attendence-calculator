import { COLLEGES, COLLEGE_TYPES } from "./data/colleges.js";
import { BRANCH_LIST, getSubjects, KIND_LABEL } from "./data/curriculum.js";
import { load, save, makeSubject, uid, validateImport, defaultState } from "./store.js";
import { pct, fmtPct, canSkip, mustAttend, band, outlook, countScheduled, todayISO, addDays, effectiveAttended, net } from "./calc.js";
import { answer, SUGGESTIONS } from "./assistant.js";
import { playIntro } from "./intro.js";
import { openScan } from "./scan.js";
import { ACCOUNT, initAccount, scheduleSync, openAuth, accountSectionHTML, bindAccountSection, accountChipHTML } from "./account.js";

let S = load();
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const reqOf = (s) => s.required ?? S.settings.required;
const persist = () => { S.updatedAt = Date.now(); save(S); scheduleSync(); };
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

// ---------- tiny UI helpers ----------
function toast(msg, kind = "") {
  const t = document.createElement("div");
  t.className = "toast " + kind;
  t.innerHTML = msg;
  $("#toasts").appendChild(t);
  requestAnimationFrame(() => t.classList.add("in"));
  setTimeout(() => { t.classList.remove("in"); setTimeout(() => t.remove(), 300); }, 3200);
}

function ring(p, req, size = 120, stroke = 10, label = true) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const val = p == null ? 0 : Math.max(0, Math.min(100, p));
  const reqPos = (req / 100) * c;
  const b = band(p, req);
  return `<svg class="ring ${b}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-label="${fmtPct(p)}">
    <circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}"/>
    <circle class="ring-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" stroke-dasharray="${c}" stroke-dashoffset="${c - (val / 100) * c}" style="--c:${c}"/>
    <circle class="ring-req" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke + 4}" stroke-dasharray="2 ${c}" stroke-dashoffset="${-reqPos + 1}"/>
    ${label ? `<text x="50%" y="50%" class="ring-text" dominant-baseline="central" text-anchor="middle" style="font-size:${size / 5}px">${p == null ? "—" : Math.round(p * 10) / 10 + "%"}</text>` : ""}
  </svg>`;
}

const BAND_TEXT = { safe: "Comfortable", good: "Doing fine", edge: "On the edge", danger: "Below minimum", critical: "Critical", none: "No data" };

function confetti() {
  const root = $("#fx");
  const colors = ["#7c5cff", "#22d3ee", "#f472b6", "#34d399", "#fbbf24"];
  for (let i = 0; i < 90; i++) {
    const p = document.createElement("i");
    p.style.left = Math.random() * 100 + "vw";
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = Math.random() * 0.4 + "s";
    p.style.setProperty("--x", (Math.random() * 2 - 1) * 30 + "vw");
    p.style.setProperty("--r", Math.random() * 720 + "deg");
    root.appendChild(p);
    setTimeout(() => p.remove(), 2600);
  }
}

// ---------- alerts ----------
function remaining() {
  const { semEnd, holidays } = S.settings;
  if (!semEnd || !Object.values(S.timetable).some((d) => d.length)) return null;
  return countScheduled(S.timetable, addDays(todayISO(), 1), semEnd, holidays);
}

const inTT = (id) => Object.values(S.timetable).some((d) => d.includes(id));

function alerts() {
  const out = [];
  const rem = remaining();
  for (const s of S.subjects) {
    if (!s.total) continue;
    const a = effectiveAttended(s, S.settings), r = reqOf(s), p = pct(a, s.total);
    const m = mustAttend(a, s.total, r), k = canSkip(a, s.total, r);
    if (rem && inTT(s.id)) {
      const o = outlook(a, s.total, r, rem[s.id] || 0);
      if (!o.reachable) { out.push({ lvl: "critical", s, text: `<b>${esc(s.name)}</b> can't reach ${r}% this semester, even if you attend all ${o.remaining} remaining classes (best case ${fmtPct(o.maxPossible)}). Talk to your faculty advisor early.` }); continue; }
    }
    if (m > 0) out.push({ lvl: "danger", s, text: `<b>${esc(s.name)}</b> is at ${fmtPct(p)}, below ${r}%. Attend the next <b>${m === Infinity ? "all" : m}</b> in a row to recover.` });
    else if (k === 0) out.push({ lvl: "edge", s, text: `<b>${esc(s.name)}</b> is at ${fmtPct(p)}. Missing the very next class drops you below ${r}%.` });
    else if (k <= S.settings.warnBuffer) out.push({ lvl: "warn", s, text: `<b>${esc(s.name)}</b>: only <b>${k}</b> skip${k > 1 ? "s" : ""} left before you fall under ${r}%.` });
    else if (rem && inTT(s.id)) {
      const o = outlook(a, s.total, r, rem[s.id] || 0);
      if (o.skippableTillEnd <= S.settings.warnBuffer && o.remaining > 0) out.push({ lvl: "warn", s, text: `<b>${esc(s.name)}</b>: you can skip only <b>${o.skippableTillEnd}</b> of the ${o.remaining} classes left this semester.` });
    }
  }
  const order = { critical: 0, danger: 1, edge: 2, warn: 3 };
  return out.sort((x, y) => order[x.lvl] - order[y.lvl]);
}

function maybeNotify() {
  if (!S.settings.notify || !("Notification" in window) || Notification.permission !== "granted") return;
  if (S.settings.lastNotified === todayISO()) return;
  const a = alerts().filter((x) => x.lvl !== "warn");
  if (!a.length) return;
  S.settings.lastNotified = todayISO(); persist();
  const body = a.slice(0, 3).map((x) => x.text.replace(/<[^>]+>/g, "")).join("\n");
  try {
    navigator.serviceWorker?.ready.then((reg) => reg.showNotification("Bunkwise attendance alert", { body, icon: "assets/icon.svg", tag: "bunkwise-daily" }))
      .catch(() => new Notification("Bunkwise attendance alert", { body }));
  } catch { /* notifications unsupported */ }
}

// ---------- marking ----------
function mark(subjectId, status, date = todayISO()) {
  const s = S.subjects.find((x) => x.id === subjectId);
  if (!s) return;
  const before = pct(effectiveAttended(s, S.settings), s.total);
  if (status === "P") { s.attended++; s.total++; }
  if (status === "A") { s.total++; }
  if (status === "L") { s.total++; s.leave = (s.leave || 0) + 1; }
  S.log.unshift({ id: uid(), date, subjectId, status, ts: Date.now() });
  S.log = S.log.slice(0, 2000);
  persist();
  const after = pct(effectiveAttended(s, S.settings), s.total);
  const r = reqOf(s);
  const word = { P: "Present", A: "Absent", L: "Leave", C: "Cancelled" }[status];
  if (before != null && before < r && after >= r) { confetti(); toast(`🎉 ${esc(s.name)} is back above ${r}%!`, "good"); }
  else if (after != null && after < r && (before == null || before >= r)) toast(`⚠️ ${esc(s.name)} just dropped to ${fmtPct(after)}, below ${r}%.`, "bad");
  else toast(`${word} marked for ${esc(s.name)} · ${fmtPct(after)} <button class="link" data-undo>Undo</button>`);
  render();
}

function undo(logId) {
  const i = logId ? S.log.findIndex((l) => l.id === logId) : 0;
  const e = S.log[i];
  if (!e) return;
  const s = S.subjects.find((x) => x.id === e.subjectId);
  if (s) {
    if (e.status === "P") { s.attended = Math.max(0, s.attended - 1); s.total = Math.max(0, s.total - 1); }
    if (e.status === "A") s.total = Math.max(s.attended, s.total - 1);
    if (e.status === "L") { s.total = Math.max(s.attended, s.total - 1); s.leave = Math.max(0, (s.leave || 0) - 1); }
  }
  S.log.splice(i, 1);
  persist(); render(); toast("Undone");
}

// ---------- streak ----------
function streak() {
  const days = new Map();
  for (const l of S.log) {
    if (l.status === "C") continue;
    const d = days.get(l.date) || { p: 0, a: 0 };
    l.status === "P" ? d.p++ : d.a++;
    days.set(l.date, d);
  }
  let n = 0;
  const sorted = [...days.keys()].sort().reverse();
  for (const d of sorted) { if (days.get(d).a === 0) n++; else break; }
  return n;
}

// ---------- intro ----------
function intro(first) {
  const n = first ? null : net(S.subjects, S.settings);
  const sample = { attended: 39, held: 48 };
  playIntro($("#intro"), {
    first,
    attended: n && n.total ? n.attended : sample.attended,
    held: n && n.total ? n.total : sample.held,
    required: S.settings.required || 75,
    onGo: () => { if (first) onboarding(); },
    onLogin: () => { onboarding(); openAuth("login"); },
  });
}

// ---------- onboarding ----------
const OB = { step: 0, type: "All", query: "", college: null, custom: "", branch: "", branchName: "", year: 1, sem: 1, picks: [], mode: "count", source: null, pool: [] };

// Official, college-specific curricula (data/curricula/<collegeId>.json), listed in index.json.
let CUR_INDEX = {};
fetch("data/curricula/index.json").then((r) => r.json()).then((j) => { CUR_INDEX = j; if (!$("#onboard").hidden) drawOnboarding(); }).catch(() => {});
const curCache = {};
async function loadCurriculum(collegeId) {
  if (!CUR_INDEX[collegeId]) return null;
  if (!curCache[collegeId]) curCache[collegeId] = fetch(`data/curricula/${collegeId}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  return curCache[collegeId];
}

function onboarding() {
  const el = $("#onboard");
  el.hidden = false;
  drawOnboarding();
}

function obStepHTML() {
  const steps = ["You", "College", "Branch", "Subjects", "Attendance"];
  const dots = steps.map((s, i) => `<div class="ob-dot ${i < OB.step ? "done" : ""} ${i === OB.step ? "on" : ""}"><span>${i + 1}</span><em>${s}</em></div>`).join("");
  let body = "";
  if (OB.step === 0) {
    body = `<h2>Hey there 👋</h2><p class="muted">What should Bunkwise call you? (optional)</p>
      <input class="input big" id="ob-name" placeholder="Your first name" value="${esc(S.profile.name)}" maxlength="30" autofocus>
      <p class="hint">We'll only ask for things you actually know: your college, branch, semester and, for each subject, how many classes have happened and how many you attended.</p>
      <p class="hint">Already have an account? <button class="link" id="ob-login">Log in</button> to get your data back.</p>`;
  }
  if (OB.step === 1) {
    const q = OB.query.toLowerCase();
    const list = COLLEGES.filter((c) => (OB.type === "All" || c.type === OB.type) && (!q || (c.name + " " + c.state).toLowerCase().includes(q)));
    body = `<h2>Which college?</h2>
      <input class="input" id="ob-q" placeholder="Search IIT Delhi, NIT Trichy, BITS, VIT…" value="${esc(OB.query)}">
      <div class="chips">${["All", ...COLLEGE_TYPES].map((t) => `<button class="chip ${OB.type === t ? "on" : ""}" data-type="${t}">${t}</button>`).join("")}</div>
      <div class="college-list">${list.slice(0, 120).map((c) => `<button class="college ${OB.college?.id === c.id ? "on" : ""}" data-col="${c.id}"><b>${esc(c.name)}</b><small>${c.type} · ${esc(c.state)}${CUR_INDEX[c.id] ? ` · <span class="official">✓ official subjects</span>` : ""}</small></button>`).join("") || `<p class="muted">No match. Type your college below.</p>`}</div>
      <label class="lbl">Not listed? Type it</label><input class="input" id="ob-custom" placeholder="Your college name" value="${esc(OB.custom)}">`;
  }
  if (OB.step === 2) {
    const off = (OB.college && CUR_INDEX[OB.college.id]) || null;
    const generic = BRANCH_LIST.filter((b) => !off || !off[b.id]);
    body = `<h2>Branch & semester</h2>
      ${off ? `<p class="lbl">✓ Official subject lists from ${esc(OB.college.name)}</p><div class="branch-grid">${Object.entries(off).map(([id, name]) => `<button class="branch official-b ${OB.branch === id ? "on" : ""}" data-br="${id}" data-bn="${esc(name)}">${esc(name)}</button>`).join("")}</div><p class="lbl">Other branches (no official list yet, typical subjects you can edit)</p>` : ""}
      <div class="branch-grid">${generic.map((b) => `<button class="branch ${OB.branch === b.id ? "on" : ""}" data-br="${b.id}" data-bn="${esc(b.name)}">${esc(b.name)}</button>`).join("")}</div>
      <div class="row gap">
        <div><label class="lbl">Year</label><div class="seg">${[1, 2, 3, 4].map((y) => `<button class="${OB.year === y ? "on" : ""}" data-year="${y}">${y}${["st", "nd", "rd", "th"][y - 1]}</button>`).join("")}</div></div>
        <div><label class="lbl">Semester</label><div class="seg">${[OB.year * 2 - 1, OB.year * 2].map((s) => `<button class="${OB.sem === s ? "on" : ""}" data-sem="${s}">Sem ${s}</button>`).join("")}</div></div>
      </div>
      <p class="hint">${OB.sem <= 2 ? "First-year subjects are mostly common to all branches." : ""}</p>`;
  }
  if (OB.step === 3) {
    body = `<h2>Your subjects this semester</h2>
      ${OB.source ? `<div class="alert ok">✓ Official course list from <b>${esc(OB.college.name)}</b> (${esc(OB.source.batch || "latest curriculum")}). <a href="${esc(OB.source.url)}" target="_blank" rel="noopener">See source</a>. If your batch follows an older scheme, edit anything that differs.</div>
        <p class="muted">Untick anything you're not taking. For elective slots, pick the course you chose.</p>` :
      `<div class="alert">⚠ <b>Not an official list.</b> We couldn't find ${OB.college && CUR_INDEX[OB.college.id] ? "this branch and semester in " + esc(OB.college.name) + "'s official curriculum" : "an official curriculum for " + esc(OB.college?.name || "this college")} yet, so these are typical B.Tech subjects. Check them against your timetable: untick what you don't have, rename to match, and add anything missing.</div>`}
      <div class="pick-list">${OB.picks.map((p, i) => `<div class="pick ${p.on ? "" : "off"}">
        <input type="checkbox" data-pick="${i}" ${p.on ? "checked" : ""} aria-label="include">
        ${p.code ? `<span class="code">${esc(p.code)}</span>` : ""}
        <input class="input slim" data-pname="${i}" value="${esc(p.name)}">
        ${p.kind === "E" && OB.pool.length ? `<select class="input slim pool" data-ppool="${i}"><option value="">Pick elective…</option>${OB.pool.map((c, j) => `<option value="${j}">${esc((c.code ? c.code + " " : "") + c.name)}</option>`).join("")}</select>` : ""}
        <select class="input slim kind" data-pkind="${i}">${Object.entries(KIND_LABEL).map(([k, v]) => `<option value="${k}" ${p.kind === k ? "selected" : ""}>${v}</option>`).join("")}</select>
      </div>`).join("")}</div>
      <div class="row gap"><input class="input" id="ob-add" placeholder="Add a subject (e.g. Professional Elective: Cloud Computing)"><button class="btn" id="ob-addbtn">Add</button></div>
      <p class="hint">Subject lists change by college and batch. Your official timetable is the final word.</p>`;
  }
  if (OB.step === 4) {
    const chosen = OB.picks.filter((p) => p.on);
    body = `<h2>What do you remember?</h2>
      <p class="muted">Only fill what you know for sure. If you're not sure, check your college portal, or start from zero and mark classes from today.</p>
      <div class="seg wide">${[["count", "Attended & held"], ["missed", "Missed & held"], ["percent", "Portal % & held"], ["zero", "Start fresh"]].map(([k, v]) => `<button class="${OB.mode === k ? "on" : ""}" data-mode="${k}">${v}</button>`).join("")}</div>
      <label class="lbl">Minimum attendance required</label>
      <div class="row gap"><input class="input slim" type="number" id="ob-req" min="1" max="100" value="${S.settings.required}"><span class="muted">%. 75% is the most common. Check your handbook if yours is different.</span></div>
      ${OB.mode === "zero" ? `<p class="hint">Every subject starts at 0/0. Mark each class as Present or Absent from the dashboard.</p>` :
      `<div class="att-table"><div class="att-head"><span>Subject</span><span>${OB.mode === "count" ? "Attended" : OB.mode === "missed" ? "Missed" : "Portal %"}</span><span>Held so far</span></div>
      ${chosen.map((p, i) => `<div class="att-row"><span>${esc(p.name)}</span><input class="input slim" type="number" min="0" data-x="${i}" value="${p.x ?? ""}" placeholder="${OB.mode === "percent" ? "e.g. 82.5" : "e.g. 18"}"><input class="input slim" type="number" min="0" data-t="${i}" value="${p.t ?? ""}" placeholder="e.g. 22"></div>`).join("")}</div>
      ${OB.mode === "percent" ? `<p class="hint">From a percentage we work out the nearest whole number of classes. We'll mark those subjects as estimated.</p>` : ""}`}`;
  }
  return `<div class="ob-card"><button class="theme-toggle ob-theme" type="button" aria-label="Toggle dark and light mode"><span class="tt-sun">☀️</span><span class="tt-moon">🌙</span></button><div class="ob-steps">${dots}</div><div class="ob-body">${body}</div>
    <div class="ob-nav"><button class="btn ghost" id="ob-back" ${OB.step === 0 ? "disabled" : ""}>Back</button><button class="btn primary" id="ob-next">${OB.step === 4 ? "Finish 🚀" : "Next"}</button></div>
    <p class="ob-err" id="ob-err"></p></div>`;
}

function drawOnboarding() {
  const el = $("#onboard");
  el.innerHTML = obStepHTML();
  const err = (m) => { $("#ob-err").textContent = m; };
  $("#ob-back").onclick = () => { OB.step--; drawOnboarding(); };
  const obl = $("#ob-login"); if (obl) obl.onclick = () => openAuth("login");
  if (OB.step === 1) {
    const q = $("#ob-q");
    q.oninput = () => { OB.query = q.value; const pos = q.selectionStart; drawOnboarding(); const n = $("#ob-q"); n.focus(); n.setSelectionRange(pos, pos); };
    $$("[data-type]").forEach((b) => (b.onclick = () => { OB.type = b.dataset.type; drawOnboarding(); }));
    $$("[data-col]").forEach((b) => (b.onclick = () => { OB.college = COLLEGES.find((c) => c.id === b.dataset.col); OB.custom = ""; drawOnboarding(); }));
    $("#ob-custom").oninput = (e) => { OB.custom = e.target.value; if (OB.custom) { OB.college = null; $$(".college.on").forEach((x) => x.classList.remove("on")); } };
  }
  if (OB.step === 2) {
    $$("[data-br]").forEach((b) => (b.onclick = () => { OB.branch = b.dataset.br; OB.branchName = b.dataset.bn; drawOnboarding(); }));
    $$("[data-year]").forEach((b) => (b.onclick = () => { OB.year = Number(b.dataset.year); OB.sem = OB.year * 2 - 1; drawOnboarding(); }));
    $$("[data-sem]").forEach((b) => (b.onclick = () => { OB.sem = Number(b.dataset.sem); drawOnboarding(); }));
  }
  if (OB.step === 3) {
    $$("[data-pick]").forEach((c) => (c.onchange = () => { OB.picks[c.dataset.pick].on = c.checked; c.closest(".pick").classList.toggle("off", !c.checked); }));
    $$("[data-pname]").forEach((c) => (c.oninput = () => { OB.picks[c.dataset.pname].name = c.value; }));
    $$("[data-pkind]").forEach((c) => (c.onchange = () => { OB.picks[c.dataset.pkind].kind = c.value; }));
    $$("[data-ppool]").forEach((c) => (c.onchange = () => { const x = OB.pool[c.value]; if (!x) return; const p = OB.picks[c.dataset.ppool]; p.name = x.name; p.code = x.code; p.kind = "T"; drawOnboarding(); }));
    const add = () => { const v = $("#ob-add").value.trim(); if (!v) return; OB.picks.push({ name: v, kind: "T", credits: 3, on: true }); drawOnboarding(); $("#ob-add").focus(); };
    $("#ob-addbtn").onclick = add;
    $("#ob-add").onkeydown = (e) => { if (e.key === "Enter") add(); };
  }
  if (OB.step === 4) {
    $$("[data-mode]").forEach((b) => (b.onclick = () => { OB.mode = b.dataset.mode; drawOnboarding(); }));
    const chosen = OB.picks.filter((p) => p.on);
    $$("[data-x]").forEach((c) => (c.oninput = () => { chosen[c.dataset.x].x = c.value; }));
    $$("[data-t]").forEach((c) => (c.oninput = () => { chosen[c.dataset.t].t = c.value; }));
    $("#ob-req").oninput = (e) => { S.settings.required = Math.min(100, Math.max(1, Number(e.target.value) || 75)); };
  }
  $("#ob-next").onclick = async () => {
    if (OB.step === 0) { S.profile.name = $("#ob-name").value.trim(); }
    if (OB.step === 1) {
      if (!OB.college && !OB.custom.trim()) return err("Pick your college or type its name.");
    }
    if (OB.step === 2) {
      if (!OB.branch) return err("Pick your branch.");
      const scheme = OB.college?.scheme || "common";
      OB.source = null; OB.pool = [];
      const cur = OB.college ? await loadCurriculum(OB.college.id) : null;
      const br = cur?.branches?.[OB.branch];
      if (br && br.sems[OB.sem]?.length) {
        OB.source = br.semSource?.[OB.sem] || br.source; OB.pool = br.pool || [];
        OB.picks = br.sems[OB.sem].map((x) => ({ name: x.name, code: x.code, kind: x.kind, credits: x.credits ?? 3, on: true }));
      } else {
        OB.picks = getSubjects(BRANCH_LIST.some((b) => b.id === OB.branch) ? OB.branch : "CSE", OB.sem, scheme).map((x) => ({ ...x, on: true }));
      }
    }
    if (OB.step === 3) {
      if (!OB.picks.some((p) => p.on && p.name.trim())) return err("Keep at least one subject.");
    }
    if (OB.step === 4) {
      const chosen = OB.picks.filter((p) => p.on && p.name.trim());
      const subs = [];
      for (const [i, p] of chosen.entries()) {
        let attended = 0, total = 0, approx = false;
        if (OB.mode !== "zero") {
          const x = p.x === "" || p.x == null ? null : Number(p.x);
          const t = p.t === "" || p.t == null ? null : Number(p.t);
          if (x == null && t == null) { /* left blank: start at 0/0 */ }
          else {
            if (t == null || !Number.isInteger(t) || t < 0) return err(`"${p.name}": enter how many classes have been held (a whole number).`);
            total = t;
            if (OB.mode === "count") { if (!Number.isInteger(x) || x < 0 || x > t) return err(`"${p.name}": attended must be a whole number between 0 and ${t}.`); attended = x; }
            if (OB.mode === "missed") { if (!Number.isInteger(x) || x < 0 || x > t) return err(`"${p.name}": missed must be a whole number between 0 and ${t}.`); attended = t - x; }
            if (OB.mode === "percent") { if (!(x >= 0 && x <= 100)) return err(`"${p.name}": percentage must be between 0 and 100.`); attended = Math.round((x / 100) * t); approx = true; }
          }
        }
        subs.push(makeSubject({ name: p.name.trim(), code: p.code || "", kind: p.kind === "E" ? "T" : p.kind, credits: p.credits ?? 3, attended, total, approx }, i));
      }
      S.subjects = subs;
      S.profile.collegeId = OB.college?.id || "custom";
      S.profile.collegeName = OB.college?.name || OB.custom.trim();
      S.profile.collegeType = OB.college?.type || "Other";
      S.profile.branchId = OB.branch;
      S.profile.branchName = OB.branchName || BRANCH_LIST.find((b) => b.id === OB.branch)?.name || "";
      S.profile.source = OB.source;
      S.profile.semester = OB.sem;
      S.onboarded = true;
      persist();
      $("#onboard").hidden = true;
      confetti();
      go("home");
      toast(`You're all set${S.profile.name ? ", " + esc(S.profile.name) : ""}! Add your timetable to unlock forecasts.`, "good");
      return;
    }
    OB.step++;
    drawOnboarding();
  };
}

// ---------- views ----------
let VIEW = "home";
function go(v) {
  const swap = () => { VIEW = v; location.hash = v; render(); window.scrollTo({ top: 0, behavior: "smooth" }); };
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(swap); else swap();
}
// soft spotlight on cards follows the pointer
document.addEventListener("pointermove", (e) => {
  const c = e.target.closest?.(".panel, .sub-card");
  if (!c) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty("--mx", `${e.clientX - r.left}px`); c.style.setProperty("--my", `${e.clientY - r.top}px`);
}, { passive: true });

function subjectCard(s) {
  const a = effectiveAttended(s, S.settings), r = reqOf(s), p = pct(a, s.total);
  const k = canSkip(a, s.total, r), m = mustAttend(a, s.total, r);
  const b = band(p, r);
  const msg = !s.total ? "No classes yet" : m > 0 ? `Attend <b>${m === Infinity ? "all" : m}</b> in a row to hit ${r}%` : k > 0 ? `Can skip <b>${k}</b> in a row` : `Don't skip the next one`;
  const meter = s.total ? Math.min(100, (k / Math.max(1, k + 5)) * 100) : 0;
  return `<article class="sub-card ${b}" style="--accent:${s.color}">
    <div class="sub-top">${ring(p, r, 74, 7)}<div class="sub-info"><h3>${esc(s.name)}</h3>
      <p class="sub-meta">${s.code ? esc(s.code) + " · " : ""}${KIND_LABEL[s.kind] || ""} · ${a}/${s.total}${s.leave && S.settings.countLeave ? ` (incl. ${s.leave} leave)` : ""}${s.approx ? ` · <span title="Worked out from a percentage">est.</span>` : ""}${s.required != null ? ` · min ${r}%` : ""}</p>
      <p class="sub-msg">${msg}</p></div></div>
    <div class="bunk-meter" title="Skip buffer"><i style="width:${m > 0 ? 0 : meter}%"></i></div>
    <div class="sub-actions">
      <button class="btn sm good" data-mark="${s.id}" data-st="P">✓ Present</button>
      <button class="btn sm bad" data-mark="${s.id}" data-st="A">✗ Absent</button>
      <button class="btn sm ghost" data-more="${s.id}" aria-label="More">⋯</button>
    </div>
  </article>`;
}

function viewHome() {
  const n = net(S.subjects, S.settings);
  const r = S.settings.required;
  const b = band(n.percent, r);
  const al = alerts();
  const k = canSkip(n.attended, n.total, r), m = mustAttend(n.attended, n.total, r);
  const dow = new Date().getDay();
  const todays = (S.timetable[dow] || []).map((id) => S.subjects.find((s) => s.id === id)).filter(Boolean);
  const todayLog = S.log.filter((l) => l.date === todayISO());
  const hr = new Date().getHours();
  const greet = hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
  const st = streak();
  const below = S.subjects.filter((s) => s.total && pct(effectiveAttended(s, S.settings), s.total) < reqOf(s)).length;
  return `
  <section class="hero ${b}">
    <div class="hero-text">
      <p class="eyebrow">${greet}${S.profile.name ? ", " + esc(S.profile.name) : ""} · ${esc(S.profile.collegeName)} · Sem ${S.profile.semester}</p>
      <h1>Net attendance</h1>
      <p class="hero-status"><span class="pill ${b}">${BAND_TEXT[b]}</span> ${n.total ? `${n.attended} of ${n.total} classes` : "Start marking classes"}</p>
      <div class="stats">
        <div class="stat"><b>${m > 0 ? (m === Infinity ? "—" : m) : k}</b><span>${m > 0 ? "to attend overall" : "can skip overall"}</span></div>
        <div class="stat"><b>${below}</b><span>subject${below === 1 ? "" : "s"} below ${r}%</span></div>
        <div class="stat"><b>${st}🔥</b><span>day streak, no absences</span></div>
      </div>
    </div>
    <div class="hero-ring">${ring(n.percent, r, 200, 14)}<small>${S.settings.netMode === "credits" ? "credit-weighted" : "all classes"} · min ${r}%</small></div>
  </section>

  ${al.length ? `<section class="panel alerts"><h2>🔔 Heads up</h2>${al.slice(0, 6).map((x) => `<div class="alert ${x.lvl}">${x.text}</div>`).join("")}${al.length > 6 ? `<p class="muted">+${al.length - 6} more in Subjects</p>` : ""}</section>` :
    n.total ? `<section class="panel alerts ok"><h2>✨ All clear</h2><div class="alert ok">Every subject has a healthy buffer right now.</div></section>` : ""}

  ${todays.length ? `<section class="panel"><div class="panel-head"><h2>📅 Today, ${DAYS[dow]}</h2><span class="muted">${todayLog.length} marked</span></div>
    <div class="today-list">${todays.map((s, i) => {
      const done = todayLog.filter((l) => l.subjectId === s.id);
      return `<div class="today-item"><span class="dot" style="background:${s.color}"></span><span class="t-name">${esc(s.name)}</span>
      ${done.length ? `<span class="pill ${done[0].status === "P" ? "safe" : done[0].status === "C" ? "none" : "danger"}">${{ P: "Present", A: "Absent", L: "Leave", C: "Cancelled" }[done[0].status]}</span>` : ""}
      <div class="t-act"><button class="btn xs good" data-mark="${s.id}" data-st="P">✓</button><button class="btn xs bad" data-mark="${s.id}" data-st="A">✗</button><button class="btn xs ghost" data-mark="${s.id}" data-st="L" title="Medical / duty leave">ML</button><button class="btn xs ghost" data-mark="${s.id}" data-st="C" title="Class cancelled">⊘</button></div></div>`;
    }).join("")}</div></section>` : S.subjects.length ? `<section class="panel nudge"><p>📅 Add your weekly timetable to get a "Today" checklist, bunk-a-day checks and end-of-semester forecasts.</p><button class="btn" data-go="timetable">Set timetable</button></section>` : ""}

  <section><div class="panel-head"><h2>Subjects</h2><button class="btn sm" data-go="subjects">Edit</button></div>
  <div class="sub-grid">${S.subjects.map(subjectCard).join("") || `<p class="muted">No subjects yet.</p>`}</div></section>`;
}

function viewSubjects() {
  return `<section class="panel"><div class="panel-head"><h2>Edit subjects</h2><div class="row gap"><button class="btn sm" id="scan-sub">📷 From timetable photo</button><button class="btn primary sm" id="add-sub">+ Add subject</button></div></div>
  <p class="muted">Fix any number here. "Leave" is approved medical or duty leave; it only counts as present if you turn that on in Settings.</p>
  <div class="edit-list">${S.subjects.map((s) => `<div class="edit-row" data-id="${s.id}">
    <input type="color" value="${s.color}" data-f="color" aria-label="colour">
    <input class="input slim grow" value="${esc(s.name)}" data-f="name" aria-label="Subject name">
    <input class="input slim w-short" value="${esc(s.short || "")}" data-f="short" placeholder="Short (DBMS)" aria-label="Short name">
    <select class="input slim" data-f="kind">${Object.entries(KIND_LABEL).map(([k, v]) => `<option value="${k}" ${s.kind === k ? "selected" : ""}>${v}</option>`).join("")}</select>
    <label class="mini">Attended<input class="input slim num" type="number" min="0" value="${s.attended}" data-f="attended"></label>
    <label class="mini">Held<input class="input slim num" type="number" min="0" value="${s.total}" data-f="total"></label>
    <label class="mini">Leave<input class="input slim num" type="number" min="0" value="${s.leave || 0}" data-f="leave"></label>
    <label class="mini">Credits<input class="input slim num" type="number" min="0" step="0.5" value="${s.credits ?? 3}" data-f="credits"></label>
    <label class="mini">Min %<input class="input slim num" type="number" min="1" max="100" value="${s.required ?? ""}" placeholder="${S.settings.required}" data-f="required"></label>
    <button class="btn xs bad" data-del="${s.id}" aria-label="Delete">🗑</button>
  </div>`).join("")}</div></section>`;
}

function viewTimetable() {
  const opts = S.subjects.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("");
  const rem = remaining();
  return `<section class="panel scan-cta"><div><h2>📷 Got a photo of your timetable?</h2><p class="muted">Snap it or upload a screenshot. We read the classes, match them to your subjects and fill the week for you. You check everything before it's saved.</p></div><button class="btn primary" id="scan-open">Scan timetable</button></section>
  <section class="panel"><h2>🗓️ Weekly timetable</h2>
    <p class="muted">Add each class slot once per week (two lectures on Monday = add it twice). This powers the Today list, "can I bunk Friday?" and the semester forecast.</p>
    <div class="tt-grid">${WEEK_ORDER.map((d) => `<div class="tt-day"><h3>${DAYS[d]}</h3>
      <div class="tt-slots">${(S.timetable[d] || []).map((id, i) => { const s = S.subjects.find((x) => x.id === id); return s ? `<span class="tt-chip" style="--accent:${s.color}">${esc(s.short || s.name)}<button data-ttdel="${d}:${i}" aria-label="remove">×</button></span>` : ""; }).join("")}</div>
      <select class="input slim" data-ttadd="${d}"><option value="">+ add class</option>${opts}</select></div>`).join("")}</div>
  </section>
  <section class="panel"><h2>📆 Semester dates & holidays</h2>
    <div class="row gap wrap">
      <label class="lbl">Last teaching day<input class="input" type="date" id="sem-end" value="${S.settings.semEnd}"></label>
    </div>
    <label class="lbl">Holidays / no-class days</label>
    <div class="row gap"><input class="input" type="date" id="hol-add"><input class="input" type="date" id="hol-to" title="Optional: end of a break"><button class="btn" id="hol-btn">Add</button></div>
    <div class="chips">${S.settings.holidays.slice().sort().map((h) => `<span class="chip on">${h}<button data-holdel="${h}" aria-label="remove">×</button></span>`).join("") || `<span class="muted">None added</span>`}</div>
    ${rem ? `<p class="hint">Classes left after today: ${S.subjects.map((s) => `${esc(s.short || s.name)} <b>${rem[s.id] || 0}</b>`).join(" · ")}</p>` : ""}
  </section>`;
}

async function startScan() {
  let official = [];
  const p = S.profile;
  if (p.collegeId && p.branchId) {
    const cur = await loadCurriculum(p.collegeId);
    const br = cur?.branches?.[p.branchId];
    if (br) official = (br.sems[String(p.semester)] || []).filter((x) => x.kind !== "E" || !/elective|slot|basket/i.test(x.name));
  }
  openScan({
    subjects: S.subjects, official,
    onApply: ({ slots, mode }) => {
      const made = new Map();
      const tt = mode === "replace" ? { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] } : S.timetable;
      let added = 0;
      for (const sl of slots) {
        let id = sl.subjectId;
        if (!id) {
          const key = (sl.create.code || sl.create.name).toLowerCase();
          const existing = S.subjects.find((x) => (x.code && x.code.toLowerCase() === key) || x.name.toLowerCase() === sl.create.name.toLowerCase());
          if (existing) id = existing.id;
          else if (made.has(key)) id = made.get(key);
          else { const ns = makeSubject(sl.create, S.subjects.length); S.subjects.push(ns); made.set(key, ns.id); id = ns.id; added++; }
        }
        (tt[sl.day] ||= []).push(id);
      }
      S.timetable = tt; persist(); render();
      toast(`Timetable saved${added ? `, with ${added} new subject${added > 1 ? "s" : ""}` : ""}. Edit anything from Subjects or here.`, "good");
    },
  });
}

function viewPlanner() {
  const rem = remaining();
  return `<section class="panel"><h2>🧪 Bunk simulator</h2>
    <p class="muted">Try "what if" plans before you commit. Nothing here changes your real numbers.</p>
    <div class="sim-list">${S.subjects.map((s) => `<div class="sim-row" data-id="${s.id}"><span class="dot" style="background:${s.color}"></span><span class="grow">${esc(s.name)}</span>
      <label class="mini">Skip<input class="input slim num" type="number" min="0" value="0" data-sim="skip"></label>
      <label class="mini">Attend<input class="input slim num" type="number" min="0" value="0" data-sim="att"></label>
      <span class="sim-out" data-out></span></div>`).join("")}</div>
    <div class="sim-net" id="sim-net"></div>
  </section>
  <section class="panel"><h2>✈️ Trip / leave planner</h2>
    <p class="muted">Going home, a fest, a hackathon or sick days? Pick the dates and we'll count the classes you'd miss from your timetable.</p>
    <div class="row gap wrap"><label class="lbl">From<input class="input" type="date" id="trip-from" value="${addDays(todayISO(), 1)}"></label><label class="lbl">To<input class="input" type="date" id="trip-to" value="${addDays(todayISO(), 3)}"></label><button class="btn primary" id="trip-go">Check</button></div>
    <div id="trip-out"></div>
  </section>
  <section class="panel"><h2>🎯 End-of-semester forecast</h2>
    ${rem ? `<div class="fc-list">${S.subjects.map((s) => {
      if (!inTT(s.id)) return `<div class="fc-row edge"><span class="grow"><b>${esc(s.name)}</b><small>not in your timetable</small></span><span class="muted">Add its weekly slots to see a forecast</span></div>`;
      const a = effectiveAttended(s, S.settings), r = reqOf(s), o = outlook(a, s.total, r, rem[s.id] || 0);
      return `<div class="fc-row ${!o.reachable ? "critical" : o.skippableTillEnd <= S.settings.warnBuffer ? "edge" : "safe"}"><span class="grow"><b>${esc(s.name)}</b><small>${o.remaining} left · now ${fmtPct(pct(a, s.total))}</small></span>
      <span>${!o.reachable ? `Can't reach ${r}% (best ${fmtPct(o.maxPossible)})` : `Skip up to <b>${o.skippableTillEnd}</b> · attend ≥ <b>${o.needToAttend}</b>`}</span>
      <span class="muted">best ${fmtPct(o.maxPossible)} · worst ${fmtPct(o.ifSkipAll)}</span></div>`;
    }).join("")}</div><p class="hint">Based on your timetable until ${S.settings.semEnd}, minus the holidays you added. Extra classes or cancellations will change this.</p>`
      : `<p class="muted">Add your timetable and last teaching day under <a href="#timetable" data-go="timetable">Timetable</a> to see how many classes you can still skip this semester.</p>`}
  </section>`;
}

function viewBuddy() {
  return `<section class="panel chat">
    <div class="chat-head"><div class="bot-av">🤖</div><div><h2>Buddy</h2><p class="muted">Answers only from your own numbers. If it can't compute something, it says so.</p></div></div>
    <div class="chat-log" id="chat-log">${(S.chat.length ? S.chat : [{ who: "bot", text: `Hi${S.profile.name ? " " + esc(S.profile.name) : ""}! Ask me anything about your attendance, like "can I skip 2 DBMS classes?" or "can I bunk Friday?". I never guess: every answer is calculated from what you entered.` }])
      .map((m) => `<div class="msg ${m.who}">${md(m.text)}</div>`).join("")}</div>
    <div class="chips sugg">${SUGGESTIONS.map((q) => `<button class="chip" data-ask="${esc(q)}">${esc(q)}</button>`).join("")}</div>
    <form class="chat-in" id="chat-form"><input class="input" id="chat-q" placeholder="Ask about your attendance…" autocomplete="off"><button class="btn primary">Send</button></form>
    ${S.chat.length ? `<button class="link" id="chat-clear">Clear chat</button>` : ""}
  </section>`;
}

function md(t) {
  return esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
}

function viewHistory() {
  const byDate = {};
  for (const l of S.log) (byDate[l.date] ||= []).push(l);
  const dates = Object.keys(byDate).sort().reverse().slice(0, 60);
  const counts = { P: 0, A: 0, L: 0, C: 0 };
  S.log.forEach((l) => counts[l.status]++);
  // heatmap of last 12 weeks
  const cells = [];
  for (let i = 83; i >= 0; i--) {
    const d = addDays(todayISO(), -i);
    const ls = byDate[d] || [];
    const p = ls.filter((l) => l.status === "P").length, a = ls.filter((l) => l.status === "A" || l.status === "L").length;
    const lvl = !ls.length ? "e" : a === 0 ? "g" : p === 0 ? "b" : "m";
    cells.push(`<i class="hm ${lvl}" title="${d}: ${p} present, ${a} absent"></i>`);
  }
  return `<section class="panel"><h2>📈 Your record</h2>
    <div class="stats row4"><div class="stat"><b>${counts.P}</b><span>present marked</span></div><div class="stat"><b>${counts.A}</b><span>absent marked</span></div><div class="stat"><b>${counts.L}</b><span>leave</span></div><div class="stat"><b>${counts.C}</b><span>cancelled</span></div></div>
    <h3 class="sub-h">Last 12 weeks</h3><div class="heatmap">${cells.join("")}</div>
    <p class="hint"><i class="hm g"></i> all present <i class="hm m"></i> mixed <i class="hm b"></i> all absent <i class="hm e"></i> nothing marked</p>
  </section>
  <section class="panel"><h2>🧾 History</h2>${dates.length ? dates.map((d) => `<div class="hist-day"><h3>${d}</h3>${byDate[d].map((l) => {
      const s = S.subjects.find((x) => x.id === l.subjectId);
      return `<div class="hist-row"><span class="dot" style="background:${s?.color || "#888"}"></span><span class="grow">${esc(s?.name || "Deleted subject")}</span><span class="pill ${l.status === "P" ? "safe" : l.status === "C" ? "none" : "danger"}">${{ P: "Present", A: "Absent", L: "Leave", C: "Cancelled" }[l.status]}</span><button class="link" data-undoid="${l.id}">Undo</button></div>`;
    }).join("")}</div>`).join("") : `<p class="muted">Nothing marked yet. Use Present / Absent on the dashboard after each class.</p>`}</section>`;
}

function viewSettings() {
  const st = S.settings;
  return `${accountSectionHTML()}<section class="panel"><h2>⚙️ Settings</h2>
    <div class="set-row"><div><b>Minimum attendance</b><p class="muted">Default for every subject. Override per subject under Subjects.</p></div><input class="input slim num" type="number" min="1" max="100" id="set-req" value="${st.required}"></div>
    <div class="set-row"><div><b>Count medical / duty leave as present</b><p class="muted">Only turn on if your institute counts approved leave towards attendance.</p></div><label class="switch"><input type="checkbox" id="set-leave" ${st.countLeave ? "checked" : ""}><span></span></label></div>
    <div class="set-row"><div><b>Net attendance method</b><p class="muted">All classes counted equally, or average of subject % weighted by credits.</p></div><div class="seg"><button data-net="classes" class="${st.netMode === "classes" ? "on" : ""}">Classes</button><button data-net="credits" class="${st.netMode === "credits" ? "on" : ""}">Credits</button></div></div>
    <div class="set-row"><div><b>Warn me when skips left ≤</b></div><input class="input slim num" type="number" min="0" max="10" id="set-buf" value="${st.warnBuffer}"></div>
    <div class="set-row"><div><b>Daily alert notification</b><p class="muted">Once a day, when a subject is below or on the edge. Works while the app is installed or open.</p></div><label class="switch"><input type="checkbox" id="set-notify" ${st.notify ? "checked" : ""}><span></span></label></div>
    <div class="set-row"><div><b>Theme</b></div><div class="seg"><button data-theme="dark" class="${st.theme === "dark" ? "on" : ""}">Dark</button><button data-theme="light" class="${st.theme === "light" ? "on" : ""}">Light</button></div></div>
    <div class="set-row"><div><b>Show intro on every launch</b></div><label class="switch"><input type="checkbox" id="set-intro" ${st.introEveryLaunch ? "checked" : ""}><span></span></label></div>
  </section>
  <section class="panel"><h2>🎓 Profile</h2>
    <p>${esc(S.profile.collegeName)} · ${esc(S.profile.branchName)} · Semester ${S.profile.semester}</p>
    <button class="btn" id="new-sem">Start a new semester</button>
  </section>
  <section class="panel"><h2>💾 Backup & share</h2>
    <div class="row gap wrap"><button class="btn" id="exp-json">Export backup</button><label class="btn">Import backup<input type="file" id="imp-json" accept="application/json" hidden></label><button class="btn" id="exp-csv">Export CSV</button><button class="btn primary" id="share-card">Share attendance card</button></div>
    <p class="hint">Everything is stored only in this browser. Export a backup before clearing browser data or switching phones.</p>
  </section>
  <section class="panel danger-zone"><h2>Reset</h2><button class="btn bad" id="reset-all">Erase all data</button></section>
  <p class="foot muted">Bunkwise is a calculator, not an official record. Your college portal and academic office have the final say.</p>`;
}

const VIEWS = { home: viewHome, subjects: viewSubjects, timetable: viewTimetable, planner: viewPlanner, buddy: viewBuddy, history: viewHistory, settings: viewSettings };

function renderChip() {
  const slot = $("#acct-slot");
  if (!slot) return;
  slot.innerHTML = accountChipHTML();
  $$("[data-auth]", slot).forEach((b) => (b.onclick = () => openAuth(b.dataset.auth)));
  $$("[data-go]", slot).forEach((b) => (b.onclick = () => go(b.dataset.go)));
}

function applyTheme() {
  document.documentElement.dataset.theme = S.settings.theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = S.settings.theme === "light" ? "#f5f6ff" : "#0b0a1a";
  $$(".theme-toggle").forEach((b) => { b.setAttribute("aria-pressed", S.settings.theme === "light"); b.title = S.settings.theme === "light" ? "Switch to dark mode" : "Switch to light mode"; });
}
function toggleTheme() {
  const swap = () => { S.settings.theme = S.settings.theme === "light" ? "dark" : "light"; persist(); applyTheme(); if (VIEW === "settings" && S.onboarded) render(); };
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(swap); else swap();
}
document.addEventListener("click", (e) => { if (e.target.closest(".theme-toggle")) toggleTheme(); });

function render() {
  applyTheme();
  renderChip();
  if (!S.onboarded) return;
  if (!VIEWS[VIEW]) VIEW = "home";
  $("#app").innerHTML = VIEWS[VIEW]();
  $$(".nav button").forEach((b) => b.classList.toggle("on", b.dataset.go === VIEW));
  bind();
}

// ---------- event binding ----------
function bind() {
  $$("[data-go]").forEach((b) => (b.onclick = (e) => { e.preventDefault(); go(b.dataset.go); }));
  $$("[data-mark]").forEach((b) => (b.onclick = () => mark(b.dataset.mark, b.dataset.st)));
  $$("[data-more]").forEach((b) => (b.onclick = () => moreMenu(b.dataset.more)));

  if (VIEW === "subjects") {
    $$(".edit-row").forEach((row) => {
      const s = S.subjects.find((x) => x.id === row.dataset.id);
      $$("[data-f]", row).forEach((inp) => (inp.onchange = () => {
        const f = inp.dataset.f;
        let v = inp.value;
        if (["attended", "total", "leave"].includes(f)) {
          v = Math.max(0, Math.floor(Number(v) || 0));
        }
        if (f === "credits") v = Math.max(0, Number(v) || 0);
        if (f === "required") v = v === "" ? null : Math.min(100, Math.max(1, Number(v)));
        if (f === "name" && !v.trim()) { inp.value = s.name; return; }
        const next = { ...s, [f]: v };
        if (next.attended > next.total) { toast("Attended can't be more than held.", "bad"); inp.value = s[f]; return; }
        Object.assign(s, { [f]: v });
        if (f === "attended" || f === "total") s.approx = false;
        persist(); toast("Saved");
      }));
    });
    $$("[data-del]").forEach((b) => (b.onclick = () => {
      const s = S.subjects.find((x) => x.id === b.dataset.del);
      if (!confirm(`Delete ${s.name}? This removes its numbers and timetable slots.`)) return;
      S.subjects = S.subjects.filter((x) => x.id !== s.id);
      for (const d in S.timetable) S.timetable[d] = S.timetable[d].filter((id) => id !== s.id);
      persist(); render();
    }));
    $("#scan-sub").onclick = startScan;
    $("#add-sub").onclick = () => { S.subjects.push(makeSubject({ name: "New subject" }, S.subjects.length)); persist(); render(); $$(".edit-row input[data-f=name]").pop().select(); };
  }

  if (VIEW === "timetable") {
    $("#scan-open").onclick = startScan;
    $$("[data-ttadd]").forEach((sel) => (sel.onchange = () => { if (!sel.value) return; S.timetable[sel.dataset.ttadd].push(sel.value); persist(); render(); }));
    $$("[data-ttdel]").forEach((b) => (b.onclick = () => { const [d, i] = b.dataset.ttdel.split(":"); S.timetable[d].splice(Number(i), 1); persist(); render(); }));
    $("#sem-end").onchange = (e) => { S.settings.semEnd = e.target.value; persist(); render(); };
    $("#hol-btn").onclick = () => {
      const a = $("#hol-add").value, b = $("#hol-to").value || a;
      if (!a) return toast("Pick a date first.", "bad");
      if (b < a) return toast("End date is before start date.", "bad");
      let d = a, guard = 0;
      while (d <= b && guard++ < 120) { if (!S.settings.holidays.includes(d)) S.settings.holidays.push(d); d = addDays(d, 1); }
      persist(); render();
    };
    $$("[data-holdel]").forEach((b) => (b.onclick = () => { S.settings.holidays = S.settings.holidays.filter((h) => h !== b.dataset.holdel); persist(); render(); }));
  }

  if (VIEW === "planner") {
    const update = () => {
      const sims = [];
      $$(".sim-row").forEach((row) => {
        const s = S.subjects.find((x) => x.id === row.dataset.id);
        const skip = Math.max(0, Math.floor(Number($("[data-sim=skip]", row).value) || 0));
        const att = Math.max(0, Math.floor(Number($("[data-sim=att]", row).value) || 0));
        const a = effectiveAttended(s, S.settings) + att, t = s.total + skip + att, r = reqOf(s);
        const p = pct(a, t);
        sims.push({ ...s, attended: s.attended + att, total: t });
        const out = $("[data-out]", row);
        if (!skip && !att) { out.innerHTML = `<span class="muted">${fmtPct(pct(effectiveAttended(s, S.settings), s.total))}</span>`; out.className = "sim-out"; return; }
        out.innerHTML = `${fmtPct(pct(effectiveAttended(s, S.settings), s.total))} → <b>${fmtPct(p)}</b>`;
        out.className = "sim-out " + (p >= r ? "ok" : "no");
      });
      const n2 = net(sims, S.settings);
      $("#sim-net").innerHTML = `Net after plan: <b>${fmtPct(n2.percent)}</b>`;
    };
    $$("[data-sim]").forEach((i) => (i.oninput = update));
    update();
    $("#trip-go").onclick = () => {
      const f = $("#trip-from").value, t = $("#trip-to").value;
      const out = $("#trip-out");
      if (!Object.values(S.timetable).some((d) => d.length)) { out.innerHTML = `<p class="alert warn">Add your timetable first, so we know which classes fall on those days.</p>`; return; }
      if (!f || !t || t < f) { out.innerHTML = `<p class="alert warn">Pick a valid date range.</p>`; return; }
      const counts = countScheduled(S.timetable, f, t, S.settings.holidays);
      const ids = Object.keys(counts);
      if (!ids.length) { out.innerHTML = `<p class="alert ok">No classes in that range. Enjoy! 🎉</p>`; return; }
      let bad = 0;
      const rows = ids.map((id) => {
        const s = S.subjects.find((x) => x.id === id); if (!s) return "";
        const a = effectiveAttended(s, S.settings), r = reqOf(s), after = pct(a, s.total + counts[id]);
        if (after < r) bad++;
        return `<div class="fc-row ${after < r ? "critical" : "safe"}"><span class="grow"><b>${esc(s.name)}</b><small>misses ${counts[id]}</small></span><span>${fmtPct(pct(a, s.total))} → <b>${fmtPct(after)}</b></span></div>`;
      }).join("");
      const sims = S.subjects.map((s) => ({ ...s, total: s.total + (counts[s.id] || 0) }));
      out.innerHTML = `<div class="alert ${bad ? "danger" : "ok"}">${bad ? `⚠️ This trip pushes <b>${bad}</b> subject${bad > 1 ? "s" : ""} below the minimum.` : "✅ Safe. Every subject stays at or above the minimum."} Net becomes <b>${fmtPct(net(sims, S.settings).percent)}</b>.</div><div class="fc-list">${rows}</div>`;
    };
  }

  if (VIEW === "buddy") {
    const log = $("#chat-log");
    log.scrollTop = log.scrollHeight;
    const ask = (q) => {
      if (!q.trim()) return;
      S.chat.push({ who: "me", text: q });
      S.chat.push({ who: "bot", text: answer(q, S) });
      S.chat = S.chat.slice(-60);
      persist(); render();
      $("#chat-q").focus();
    };
    $("#chat-form").onsubmit = (e) => { e.preventDefault(); ask($("#chat-q").value); };
    $$("[data-ask]").forEach((b) => (b.onclick = () => ask(b.dataset.ask)));
    const cc = $("#chat-clear"); if (cc) cc.onclick = () => { S.chat = []; persist(); render(); };
  }

  if (VIEW === "history") {
    $$("[data-undoid]").forEach((b) => (b.onclick = () => undo(b.dataset.undoid)));
  }

  if (VIEW === "settings") {
    bindAccountSection($("#app"), { onLogout: (wipe) => { if (wipe) { localStorage.clear(); sessionStorage.clear(); location.reload(); } else render(); } });
    $("#set-req").onchange = (e) => { S.settings.required = Math.min(100, Math.max(1, Number(e.target.value) || 75)); persist(); toast("Saved"); };
    $("#set-leave").onchange = (e) => { S.settings.countLeave = e.target.checked; persist(); toast("Saved"); };
    $("#set-buf").onchange = (e) => { S.settings.warnBuffer = Math.max(0, Math.floor(Number(e.target.value) || 0)); persist(); toast("Saved"); };
    $("#set-intro").onchange = (e) => { S.settings.introEveryLaunch = e.target.checked; persist(); };
    $$("[data-net]").forEach((b) => (b.onclick = () => { S.settings.netMode = b.dataset.net; persist(); render(); }));
    $$("[data-theme]").forEach((b) => (b.onclick = () => { S.settings.theme = b.dataset.theme; persist(); render(); }));
    $("#set-notify").onchange = async (e) => {
      if (e.target.checked) {
        if (!("Notification" in window)) { toast("This browser doesn't support notifications.", "bad"); e.target.checked = false; return; }
        const perm = await Notification.requestPermission();
        if (perm !== "granted") { toast("Notifications were blocked in the browser.", "bad"); e.target.checked = false; return; }
      }
      S.settings.notify = e.target.checked; S.settings.lastNotified = ""; persist(); maybeNotify();
    };
    $("#exp-json").onclick = () => download(`bunkwise-backup-${todayISO()}.json`, JSON.stringify(S, null, 2), "application/json");
    $("#exp-csv").onclick = () => {
      const rows = [["Subject", "Type", "Credits", "Attended", "Held", "Leave", "Percent", "Minimum", "Can skip", "Must attend"]];
      for (const s of S.subjects) { const a = effectiveAttended(s, S.settings), r = reqOf(s); rows.push([s.name, KIND_LABEL[s.kind], s.credits, s.attended, s.total, s.leave || 0, pct(a, s.total)?.toFixed(2) ?? "", r, canSkip(a, s.total, r), mustAttend(a, s.total, r)]); }
      const n = net(S.subjects, S.settings); rows.push(["NET", "", "", n.attended, n.total, "", n.percent?.toFixed(2) ?? "", S.settings.required, "", ""]);
      download(`bunkwise-${todayISO()}.csv`, rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n"), "text/csv");
    };
    $("#imp-json").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const obj = validateImport(JSON.parse(await f.text()));
        const d = defaultState();
        S = { ...d, ...obj, settings: { ...d.settings, ...obj.settings }, profile: { ...d.profile, ...obj.profile }, onboarded: true };
        persist(); render(); toast("Backup restored", "good");
      } catch (err) { toast(esc(err.message || "Couldn't read that file."), "bad"); }
    };
    $("#share-card").onclick = shareCard;
    $("#new-sem").onclick = () => {
      if (!confirm("Start a new semester? Export a backup first if you want to keep this one. Your current subjects, timetable and history will be cleared.")) return;
      const keep = { name: S.profile.name, theme: S.settings.theme, required: S.settings.required };
      const col = COLLEGES.find((c) => c.id === S.profile.collegeId);
      const customName = col ? "" : S.profile.collegeName;
      S = defaultState(); S.profile.name = keep.name; S.settings.theme = keep.theme; S.settings.required = keep.required;
      Object.assign(OB, { step: 2, college: col || null, custom: customName, branch: "", picks: [], mode: "count" });
      persist(); onboarding();
    };
    $("#reset-all").onclick = () => { if (confirm("Erase everything? This can't be undone.")) { localStorage.clear(); location.reload(); } };
  }
}

function moreMenu(id) {
  const s = S.subjects.find((x) => x.id === id);
  const a = effectiveAttended(s, S.settings), r = reqOf(s);
  const rem = remaining();
  const o = rem && inTT(s.id) ? outlook(a, s.total, r, rem[s.id] || 0) : null;
  const k = canSkip(a, s.total, r), m = mustAttend(a, s.total, r);
  const sheet = $("#sheet");
  sheet.hidden = false;
  sheet.innerHTML = `<div class="sheet-card" role="dialog" aria-label="${esc(s.name)}">
    <div class="row gap">${ring(pct(a, s.total), r, 90, 8)}<div><h2>${esc(s.name)}</h2><p class="muted">${a} attended of ${s.total} · min ${r}%</p></div></div>
    <div class="what-if">${[1, 2, 3, 5].map((n) => `<div><small>Skip ${n}</small><b class="${pct(a, s.total + n) >= r ? "ok" : "no"}">${fmtPct(pct(a, s.total + n))}</b></div>`).join("")}${[1, 3, 5].map((n) => `<div><small>Attend ${n}</small><b class="${pct(a + n, s.total + n) >= r ? "ok" : "no"}">${fmtPct(pct(a + n, s.total + n))}</b></div>`).join("")}</div>
    <p>${m > 0 ? `Attend <b>${m === Infinity ? "every class" : m}</b> in a row to reach ${r}%.` : `You can skip <b>${k}</b> in a row and stay at ${r}%.`}</p>
    ${o ? `<p>${o.remaining} classes left this semester. ${o.reachable ? `You can skip <b>${o.skippableTillEnd}</b> of them.` : `Even attending all, you end at ${fmtPct(o.maxPossible)}.`}</p>` : ""}
    <div class="row gap wrap"><button class="btn sm ghost" data-m="L">+ Medical/duty leave</button><button class="btn sm ghost" data-m="C">Class cancelled</button><button class="btn sm" data-sheetgo="subjects">Edit numbers</button><button class="btn sm primary" id="sheet-close">Close</button></div>
  </div>`;
  const close = () => { sheet.hidden = true; };
  sheet.onclick = (e) => { if (e.target === sheet) close(); };
  $("#sheet-close").onclick = close;
  $$("[data-m]", sheet).forEach((b) => (b.onclick = () => { close(); mark(id, b.dataset.m); }));
  $("[data-sheetgo]", sheet).onclick = () => { close(); go("subjects"); };
}

function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function shareCard() {
  const W = 1080, H = 1350;
  const c = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const g = c.getContext("2d");
  const grd = g.createLinearGradient(0, 0, W, H); grd.addColorStop(0, "#120d2e"); grd.addColorStop(1, "#071b2b");
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  const n = net(S.subjects, S.settings), r = S.settings.required;
  g.fillStyle = "#fff"; g.font = "700 64px system-ui, sans-serif"; g.fillText("Bunkwise", 80, 130);
  g.fillStyle = "#a5b4fc"; g.font = "32px system-ui, sans-serif"; g.fillText(`${S.profile.collegeName} · Sem ${S.profile.semester}`.slice(0, 52), 80, 185);
  g.lineWidth = 36; g.strokeStyle = "rgba(255,255,255,.1)"; g.beginPath(); g.arc(W / 2, 450, 190, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = (n.percent ?? 0) >= r ? "#34d399" : "#fb7185"; g.lineCap = "round";
  g.beginPath(); g.arc(W / 2, 450, 190, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ((n.percent ?? 0) / 100)); g.stroke();
  g.fillStyle = "#fff"; g.font = "800 110px system-ui, sans-serif"; g.textAlign = "center"; g.fillText(fmtPct(n.percent), W / 2, 485);
  g.font = "32px system-ui, sans-serif"; g.fillStyle = "#cbd5e1"; g.fillText("net attendance", W / 2, 540);
  g.textAlign = "left";
  let y = 760;
  for (const s of S.subjects.slice(0, 10)) {
    const p = pct(effectiveAttended(s, S.settings), s.total);
    g.fillStyle = "#e2e8f0"; g.font = "30px system-ui, sans-serif"; g.fillText(s.name.slice(0, 38), 80, y);
    g.fillStyle = p == null ? "#94a3b8" : p >= reqOf(s) ? "#34d399" : "#fb7185"; g.textAlign = "right"; g.fillText(fmtPct(p), W - 80, y); g.textAlign = "left";
    y += 56;
  }
  g.fillStyle = "#64748b"; g.font = "26px system-ui, sans-serif"; g.fillText("Calculated on my device with Bunkwise", 80, H - 60);
  const blob = await new Promise((res) => c.toBlob(res, "image/png"));
  const file = new File([blob], "my-attendance.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: "My attendance" }); return; } catch { /* cancelled */ } }
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement("a"), { href: url, download: "my-attendance.png" }).click();
}

// ---------- global ----------
document.addEventListener("click", (e) => { if (e.target.matches("[data-undo]")) undo(); });
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea, select") || e.metaKey || e.ctrlKey) return;
  const map = { h: "home", s: "subjects", t: "timetable", p: "planner", b: "buddy", r: "history", g: "settings" };
  if (map[e.key] && S.onboarded) go(map[e.key]);
  if (e.key === "Escape") $("#sheet").hidden = true;
});
window.addEventListener("hashchange", () => { const v = location.hash.slice(1); if (VIEWS[v] && v !== VIEW) { VIEW = v; render(); } });

function boot() {
  document.documentElement.dataset.theme = S.settings.theme;
  $$(".nav button").forEach((b) => (b.onclick = () => go(b.dataset.go)));
  const v = location.hash.slice(1); if (VIEWS[v]) VIEW = v;
  if (!S.onboarded) intro(true);
  else { render(); if (S.settings.introEveryLaunch && !sessionStorage.getItem("bw-intro")) { sessionStorage.setItem("bw-intro", "1"); intro(false); } maybeNotify(); }
  initAccount({
    getState: () => S,
    setState: (next) => {
      const d = defaultState();
      S = { ...d, ...next, profile: { ...d.profile, ...next.profile }, settings: { ...d.settings, ...next.settings }, timetable: { ...d.timetable, ...next.timetable } };
      save(S);
      if (S.onboarded) { $("#onboard").hidden = true; $("#intro").hidden = true; }
      render();
    },
    onChange: () => { renderChip(); if (VIEW === "settings" && S.onboarded) render(); },
    toast,
  });
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
}
boot();
