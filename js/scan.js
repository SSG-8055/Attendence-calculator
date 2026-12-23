// Timetable from a photo. Text recognition runs on the student's own device
// (Tesseract.js); we only read what is printed in the photo and never fill a
// slot we couldn't read. Every detected class is shown for review before saving.
import { ALIASES } from "./assistant.js";

const OCR_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js";
const DAY_RE = /^(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(day|nesday|sday|urday|rsday)?[.:,]?$/i;
const DAY_NUM = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const NOISE = /^(lunch|break|recess|free|library|lib|sports|tea|-+|—|\||\/)$/i;
const TIME = /^\(?\d{1,2}([:.]\d{2})?\s*(am|pm)?\)?$|^\d{1,2}([:.]\d{2})?\s*[-–to]+\s*\d{1,2}([:.]\d{2})?$/i;
const STOP = new Set(["of", "and", "the", "to", "in", "for", "&", "a", "an", "with", "on", "lab", "laboratory", "theory"]);
const norm = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const words = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);

// common misreads: a zero inside a word of letters ("0S" -> "OS"), a stray pipe for I
const fixOcr = (t) => t.replace(/(?<![0-9])0(?=[A-Za-z])|(?<=[A-Za-z])0(?![0-9])/g, "O").replace(/^\|$/, "I");

function acronym(name) {
  return words(name).filter((w) => !STOP.has(w) && !/^[ivx]+$/.test(w)).map((w) => w[0]).join("");
}

// ---------- pure parsing (exported for tests) ----------
export function parseTimetable(raw) {
  const ws = raw.filter((w) => w.text && w.text.trim()).map((w) => ({ ...w, text: w.text.trim(), cx: (w.x0 + w.x1) / 2, cy: (w.y0 + w.y1) / 2, h: w.y1 - w.y0 }));
  if (!ws.length) return { days: [], cells: [], reason: "No text could be read from this photo." };
  const hMed = ws.map((w) => w.h).sort((a, b) => a - b)[Math.floor(ws.length / 2)] || 12;

  const labels = [];
  for (const w of ws) {
    const m = w.text.match(DAY_RE);
    if (!m) continue;
    const d = DAY_NUM[m[1].slice(0, 3).toLowerCase()];
    if (!labels.some((l) => l.day === d)) labels.push({ day: d, w });
  }
  if (labels.length < 2) return { days: [], cells: [], reason: "We couldn't find the day names (Mon, Tue, ...) in the photo." };

  const xs = labels.map((l) => l.w.cx), ys = labels.map((l) => l.w.cy);
  const rows = Math.max(...ys) - Math.min(...ys) > Math.max(...xs) - Math.min(...xs); // days run down the left side
  const A = rows ? "cy" : "cx";
  labels.sort((a, b) => a.w[A] - b.w[A]);
  const gap = labels.length > 1 ? (labels[labels.length - 1].w[A] - labels[0].w[A]) / (labels.length - 1) : hMed * 4;
  const bands = labels.map((l, i) => ({
    day: l.day, label: l.w,
    from: i ? (labels[i - 1].w[A] + l.w[A]) / 2 : l.w[A] - gap / 2,
    to: i < labels.length - 1 ? (labels[i + 1].w[A] + l.w[A]) / 2 : l.w[A] + gap / 2,
  }));
  const labelSet = new Set(labels.map((l) => l.w));
  const edge = rows ? Math.max(...labels.map((l) => l.w.x1)) : Math.max(...labels.map((l) => l.w.y1));

  const cells = [];
  for (const b of bands) {
    const inBand = ws.filter((w) => !labelSet.has(w) && w[A] >= b.from && w[A] < b.to && (rows ? w.x0 > edge : w.y0 > edge));
    const B0 = rows ? "x0" : "y0", B1 = rows ? "x1" : "y1";
    inBand.sort((p, q) => p[B0] - q[B0]);
    const thresh = hMed * (rows ? 1.4 : 0.9);
    let cur = null;
    for (const w of inBand) {
      if (cur && w[B0] <= cur.end + thresh) { cur.items.push(w); cur.end = Math.max(cur.end, w[B1]); }
      else { cur = { items: [w], start: w[B0], end: w[B1] }; cells.push({ day: b.day, cell: cur }); }
    }
  }
  const out = [];
  for (const { day, cell } of cells) {
    const items = cell.items.slice().sort((p, q) => (Math.abs(p.cy - q.cy) > hMed * 0.6 ? p.cy - q.cy : p.x0 - q.x0));
    const kept = items.filter((w) => !TIME.test(w.text) && !/^[^A-Za-z0-9]+$/.test(w.text));
    const text = kept.map((w) => fixOcr(w.text)).join(" ").replace(/\s+/g, " ").trim();
    if (!text || text.length < 2 || NOISE.test(text) || kept.every((w) => NOISE.test(w.text))) continue;
    const conf = kept.reduce((s, w) => s + (w.conf ?? 90), 0) / kept.length;
    out.push({ day, text, conf: Math.round(conf), pos: cell.start });
  }
  out.sort((a, b) => a.day - b.day || a.pos - b.pos);
  return { days: bands.map((b) => b.day), cells: out, reason: "" };
}

function near(a, b) {
  if (Math.abs(a.length - b.length) > 1 || a === b) return false;
  let i = 0, j = 0, e = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++e > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return e + (a.length - i) + (b.length - j) <= 1;
}

// Match a cell's text to a subject. Returns { ref, score } or null. Never guesses below the threshold.
export function matchCell(text, candidates) {
  const tNorm = norm(text), tWords = words(text);
  const expanded = new Set(tWords);
  for (const w of tWords) if (ALIASES[w]) ALIASES[w].trim().split(" ").forEach((x) => x.length > 2 && expanded.add(x));
  const isLab = /\blab|practical|\bpr\b|\(p\)/i.test(text);
  let best = null;
  for (const c of candidates) {
    let score = 0;
    const code = norm(c.code);
    if (code.length >= 4 && tNorm.includes(code)) score = 1;
    else if (code.length >= 5 && tWords.some((w) => near(norm(w), code))) score = 0.65; // one character misread
    else {
      const ac = acronym(c.name);
      if (ac.length >= 2 && tWords.some((w) => w === ac || (ALIASES[w] && words(c.name).some((x) => ALIASES[w].includes(x))))) score = 0.8;
      const cw = words(c.name).filter((w) => !STOP.has(w));
      if (cw.length) {
        const hit = cw.filter((w) => expanded.has(w) || [...expanded].some((e) => e.length > 3 && w.startsWith(e))).length / cw.length;
        score = Math.max(score, hit >= 0.5 ? 0.5 + hit * 0.4 : 0);
      }
    }
    if (!score) continue;
    const labC = c.kind === "L" || /lab|practical|workshop/i.test(c.name);
    score += isLab === labC ? 0.05 : -0.2;
    if (!best || score > best.score) best = { ref: c, score };
  }
  return best && best.score >= 0.6 ? best : null;
}

// ---------- OCR ----------
// Timetables are tables, and their ruling lines stop the text reader from finding
// the words inside cells. Turn the image black-and-white and wipe long straight lines.
function cleanGrid(g, W, H) {
  const im = g.getImageData(0, 0, W, H), d = im.data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += d[i];
  const mean = sum / (d.length / 4);
  const dark = new Uint8Array(W * H);
  const invert = mean < 110; // dark-mode screenshot: light text on dark background
  for (let i = 0, p = 0; i < d.length; i += 4, p++) dark[p] = invert ? d[i] > mean + 40 : d[i] < mean * 0.72;
  const kill = new Uint8Array(W * H);
  const minH = Math.max(60, W * 0.05), minV = Math.max(60, H * 0.07);
  for (let y = 0; y < H; y++) { let run = 0; for (let x = 0; x <= W; x++) { if (x < W && dark[y * W + x]) run++; else { if (run >= minH) for (let k = x - run; k < x; k++) kill[y * W + k] = 1; run = 0; } } }
  for (let x = 0; x < W; x++) { let run = 0; for (let y = 0; y <= H; y++) { if (y < H && dark[y * W + x]) run++; else { if (run >= minV) for (let k = y - run; k < y; k++) kill[k * W + x] = 1; run = 0; } } }
  for (let p = 0, i = 0; p < W * H; p++, i += 4) { const v = dark[p] && !kill[p] ? 0 : 255; d[i] = d[i + 1] = d[i + 2] = v; }
  g.putImageData(im, 0, 0);
}

let ocrMod = null;
async function recognize(file, onProgress) {
  if (!ocrMod) ocrMod = (await import(OCR_URL)).default;
  const img = await createImageBitmap(file);
  const scale = Math.min(3, Math.max(1, 2200 / Math.max(img.width, img.height)));
  const cv = document.createElement("canvas");
  cv.width = Math.round(img.width * scale); cv.height = Math.round(img.height * scale);
  const g = cv.getContext("2d");
  g.filter = "grayscale(1) contrast(1.35)";
  g.drawImage(img, 0, 0, cv.width, cv.height);
  cleanGrid(g, cv.width, cv.height);
  const worker = await ocrMod.createWorker("eng", 1, { logger: (m) => m.status === "recognizing text" && onProgress(m.progress) });
  try {
    // sparse-text mode finds words scattered across a grid instead of expecting paragraphs
    await worker.setParameters({ tessedit_pageseg_mode: "11", preserve_interword_spaces: "1" });
    const { data } = await worker.recognize(cv, {}, { blocks: true });
    const list = [];
    if (!data.blocks?.length && data.words?.length) for (const w of data.words) list.push({ text: w.text, conf: w.confidence, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 });
    for (const b of data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) for (const w of l.words || [])
      list.push({ text: w.text, conf: w.confidence, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 });
    return list;
  } finally { await worker.terminate(); }
}

// ---------- UI ----------
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function openScan({ subjects, official = [], onApply }) {
  const el = document.getElementById("auth");
  el.hidden = false;
  const close = () => { el.hidden = true; el.innerHTML = ""; };
  el.innerHTML = `<div class="auth-card scan-card" role="dialog" aria-label="Scan timetable">
    <button class="auth-x" aria-label="Close">×</button>
    <h2>📷 Timetable from a photo</h2>
    <p class="muted">Take a clear, straight photo or screenshot where the day names (Mon, Tue, ...) are visible. It's read on your phone, and nothing is uploaded.</p>
    <label class="scan-drop"><input type="file" accept="image/*" id="scan-file" hidden><span class="scan-ico">⬆️</span><b>Choose a photo</b><small>or drop it here</small></label>
    <div id="scan-body"></div></div>`;
  el.querySelector(".auth-x").onclick = close;
  el.onclick = (e) => { if (e.target === el) close(); };
  const body = el.querySelector("#scan-body"), drop = el.querySelector(".scan-drop");
  const run = async (file) => {
    if (!file || !file.type.startsWith("image/")) return;
    drop.hidden = true;
    const url = URL.createObjectURL(file);
    body.innerHTML = `<div class="scan-prog"><img src="${url}" alt="your timetable"><div class="scan-beam"></div></div>
      <div class="bar"><i id="scan-bar" style="width:3%"></i></div><p class="muted center" id="scan-msg">Getting the reader ready...</p>`;
    try {
      const raw = await recognize(file, (p) => { el.querySelector("#scan-bar").style.width = `${Math.round(5 + p * 95)}%`; el.querySelector("#scan-msg").textContent = `Reading your timetable... ${Math.round(p * 100)}%`; });

      review(parseTimetable(raw), url);
    } catch (err) {
      body.innerHTML = `<div class="alert">Couldn't run the reader (${esc(err.message || err)}). It needs an internet connection the first time to download.</div>`;
      drop.hidden = false;
    }
  };
  el.querySelector("#scan-file").onchange = (e) => run(e.target.files[0]);
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("on"); };
  drop.ondragleave = () => drop.classList.remove("on");
  drop.ondrop = (e) => { e.preventDefault(); run(e.dataTransfer.files[0]); };

  function review(res, url) {
    if (!res.cells.length) {
      body.innerHTML = `<div class="alert">${esc(res.reason || "We couldn't find any classes in this photo.")} We won't guess. Try a sharper, straight photo with day names and subject names visible, or add classes by hand.</div>`;
      drop.hidden = false; return;
    }
    const cands = [...subjects.map((s) => ({ ...s, mine: true })), ...official.filter((o) => !subjects.some((s) => norm(s.code) && norm(s.code) === norm(o.code)))];
    const rowsData = res.cells.map((c) => {
      const m = matchCell(c.text, cands);
      return { ...c, choice: m ? (m.ref.mine ? `s:${m.ref.id}` : `o:${cands.indexOf(m.ref)}`) : `n`, sure: !!m && m.score >= 0.75 };
    });
    const optList = (sel) => `<option value="n" ${sel === "n" ? "selected" : ""}>➕ Add as a new subject</option>
      <option value="x" ${sel === "x" ? "selected" : ""}>🚫 Ignore this</option>
      ${subjects.length ? `<optgroup label="Your subjects">${subjects.map((s) => `<option value="s:${s.id}" ${sel === `s:${s.id}` ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</optgroup>` : ""}
      ${cands.some((c) => !c.mine) ? `<optgroup label="From your official curriculum">${cands.map((c, i) => (c.mine ? "" : `<option value="o:${i}" ${sel === `o:${i}` ? "selected" : ""}>${esc(c.code ? c.code + " · " : "")}${esc(c.name)}</option>`)).join("")}</optgroup>` : ""}`;
    const draw = () => {
      const byDay = res.days.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
      body.innerHTML = `<div class="alert ok">Read <b>${rowsData.length}</b> classes across <b>${res.days.length}</b> days. Check each one below. Rows marked <b>check</b> weren't a confident match.</div>
        <div class="scan-days">${byDay.map((d) => `<div class="scan-day"><h3>${DAY_NAMES[d]}</h3>
          ${rowsData.map((r, i) => (r.day !== d ? "" : `<div class="scan-row ${r.choice === "x" ? "off" : ""}">
            <span class="scan-read" title="Text read from the photo">“${esc(r.text)}”${!r.sure || r.conf < 60 ? ` <em class="pill edge">check</em>` : ""}</span>
            <select class="input slim" data-row="${i}">${optList(r.choice)}</select></div>`)).join("")}
          <button class="btn xs ghost" data-addrow="${d}">+ Add a class on ${DAY_NAMES[d].slice(0, 3)}</button></div>`).join("")}</div>
        <div class="seg wide"><button class="on" data-mode="replace">Replace my timetable</button><button data-mode="merge">Add to it</button></div>
        <div class="row gap"><button class="btn ghost grow" id="scan-again">Try another photo</button><button class="btn primary grow" id="scan-apply">Save timetable</button></div>
        <p class="hint">After saving you can still add, rename or remove subjects and classes anytime.</p>`;
      body.querySelectorAll("[data-row]").forEach((s) => (s.onchange = () => { rowsData[s.dataset.row].choice = s.value; rowsData[s.dataset.row].sure = true; draw(); }));
      body.querySelectorAll("[data-addrow]").forEach((b) => (b.onclick = () => { rowsData.push({ day: Number(b.dataset.addrow), text: "added by you", conf: 100, choice: subjects[0] ? `s:${subjects[0].id}` : "n", sure: true }); draw(); }));
      let mode = "replace";
      body.querySelectorAll("[data-mode]").forEach((b) => (b.onclick = () => { mode = b.dataset.mode; body.querySelectorAll("[data-mode]").forEach((x) => x.classList.toggle("on", x === b)); }));
      body.querySelector("#scan-again").onclick = () => { body.innerHTML = ""; drop.hidden = false; };
      body.querySelector("#scan-apply").onclick = () => {
        const slots = rowsData.filter((r) => r.choice !== "x").map((r) => {
          if (r.choice.startsWith("s:")) return { day: r.day, subjectId: r.choice.slice(2) };
          if (r.choice.startsWith("o:")) { const o = cands[Number(r.choice.slice(2))]; return { day: r.day, create: { name: o.name, code: o.code || "", kind: o.kind || "T", credits: o.credits ?? 3 } }; }
          return { day: r.day, create: { name: r.text === "added by you" ? "New subject" : r.text, code: "", kind: /lab|practical/i.test(r.text) ? "L" : "T", credits: 3 } };
        });
        onApply({ slots, mode });
        close();
      };
    };
    draw();
    URL.revokeObjectURL(url);
  }
}
