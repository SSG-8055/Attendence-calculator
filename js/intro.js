// "Roll call" intro: a semester of classes appears as a grid of dots, gets scanned
// like an attendance register, then every dot flies into a ring. Attended classes
// fill the ring, missed ones sit in the gap. The ring IS the attendance figure.
const PRESENT = ["#8b7bff", "#6aa8ff", "#22d3ee"];
const ABSENT = "#fb7185";

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const out3 = (t) => 1 - Math.pow(1 - t, 3);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

function seeded(n) { let s = n * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }

export function playIntro(el, { first, attended, held, required = 75, onGo, onLogin }) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const p = held ? attended / held : 0.8;
  const pctTxt = Math.round(p * 100);
  const r = required / 100;
  const skip = held ? Math.max(0, Math.floor(attended / r - held)) : 0;
  const need = held && p < r ? Math.ceil((r * held - attended) / (1 - r)) : 0;
  const verdict = need > 0 ? `Attend <b class="flip">${need}</b> in a row to get back to ${required}%`
    : `Bunk budget right now: <b class="flip">${skip}</b> class${skip === 1 ? "" : "es"}`;

  el.hidden = false;
  el.innerHTML = `
    <canvas class="rc-canvas" aria-hidden="true"></canvas>
    <div class="rc-hud" aria-hidden="true">
      <span class="rc-rec"></span><span>ROLL CALL</span><span class="rc-sep">/</span>
      <span class="rc-log">attended <b class="rc-a">0</b> of <b class="rc-h">0</b></span>
    </div>
    <button class="rc-skip" type="button">Skip ›</button>
    <div class="rc-center" aria-live="polite"><div class="rc-pct"><span class="rc-n">0</span><i>%</i></div><div class="rc-sub">${first ? "a typical semester" : "your semester so far"}</div></div>
    <div class="rc-copy">
      <h1 class="rc-title" aria-label="Bunkwise">${"Bunkwise".split("").map((c, i) => `<span style="--i:${i}">${c}</span>`).join("")}</h1>
      <p class="rc-verdict">${verdict}</p>
      <p class="rc-tag">Every class is a dot. Know exactly when you can skip, and when you really can't.</p>
      <div class="rc-actions">
        <button class="btn primary big rc-go">${first ? "Let's set you up" : "Open my dashboard"} →</button>
        ${first ? `<p class="rc-login">Already have an account? <button class="link" id="rc-login">Log in</button></p>` : ""}
      </div>
      <p class="rc-foot">Works without an account · subject-wise and net attendance · alerts before ${required}%</p>
    </div>`;

  const cv = el.querySelector(".rc-canvas"), ctx = cv.getContext("2d");
  const nEl = el.querySelector(".rc-n"), aEl = el.querySelector(".rc-a"), hEl = el.querySelector(".rc-h");
  let W = 0, H = 0, dpr = 1, raf = 0, done = false;
  const pointer = { x: -9999, y: -9999 };

  // 16 weeks x 6 days. Which ones were missed is spread evenly with a little noise.
  const COLS = 16, ROWS = 6, N = COLS * ROWS;
  const presentN = Math.round(N * p);
  const rnd = seeded(presentN + 7);
  const order = Array.from({ length: N }, (_, i) => ({ i, k: (i * 0.618 + rnd() * 0.5) % 1 }));
  order.sort((a, b) => a.k - b.k);
  const absentSet = new Set(order.slice(0, N - presentN).map((o) => o.i));
  const dots = Array.from({ length: N }, (_, i) => ({ col: Math.floor(i / ROWS), row: i % ROWS, present: !absentSet.has(i), jitter: rnd() }));
  // ring slots: present dots fill the arc from 12 o'clock, missed ones fill the gap
  let pi = 0, ai = 0;
  for (const d of dots) {
    d.slot = d.present ? (pi++ / Math.max(1, presentN)) * p : p + (ai++ / Math.max(1, N - presentN)) * (1 - p);
    d.color = d.present ? PRESENT[(d.col + d.row) % 3] : ABSENT;
  }

  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = el.clientWidth; H = el.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size();
  const onResize = () => size();
  window.addEventListener("resize", onResize);
  const onMove = (e) => { pointer.x = e.clientX; pointer.y = e.clientY; };
  el.addEventListener("pointermove", onMove);

  // timeline (ms)
  const T = first ? { scan: [250, 1650], fly: [1650, 2900], copy: 2700 } : { scan: [150, 950], fly: [950, 1900], copy: 1700 };
  const t0 = performance.now();
  let offset = 0;
  const elapsed = () => performance.now() - t0 + offset;
  let copyShown = false, lastCount = -1;

  function layout() {
    const mobile = W < 640;
    const gw = Math.min(W * 0.86, 720), cell = gw / COLS;
    const gh = cell * ROWS;
    const cx = W / 2, cy = mobile ? H * 0.3 : H * 0.36;
    const R = Math.min(W * (mobile ? 0.3 : 0.2), H * 0.2, 190);
    return { gx: cx - gw / 2 + cell / 2, gy: cy - gh / 2 + cell / 2, cell, cx, cy, R, dotR: Math.max(2.4, Math.min(5, cell * 0.17)) };
  }

  function frame() {
    const t = elapsed();
    const L = layout();
    ctx.clearRect(0, 0, W, H);
    const scanP = clamp((t - T.scan[0]) / (T.scan[1] - T.scan[0]));
    const flyP = clamp((t - T.fly[0]) / (T.fly[1] - T.fly[0]));
    const settle = clamp((t - T.fly[1]) / 900);
    const spin = Math.max(0, t - T.fly[1]) * 0.00004;

    // faint register grid lines while scanning
    if (flyP < 1) {
      ctx.globalAlpha = 0.12 * (1 - flyP) * clamp(scanP * 4);
      ctx.strokeStyle = "#9aa0c3"; ctx.lineWidth = 1;
      for (let c = 0; c <= COLS; c++) { const x = L.gx - L.cell / 2 + c * L.cell; ctx.beginPath(); ctx.moveTo(x, L.gy - L.cell / 2); ctx.lineTo(x, L.gy - L.cell / 2 + ROWS * L.cell); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    // scanner beam
    if (scanP > 0 && scanP < 1) {
      const sx = L.gx - L.cell / 2 + scanP * COLS * L.cell;
      const g = ctx.createLinearGradient(sx - 60, 0, sx, 0);
      g.addColorStop(0, "rgba(34,211,238,0)"); g.addColorStop(1, "rgba(34,211,238,0.35)");
      ctx.fillStyle = g; ctx.fillRect(sx - 60, L.gy - L.cell, 60, ROWS * L.cell + L.cell);
      ctx.fillStyle = "rgba(160,240,255,0.9)"; ctx.fillRect(sx - 1, L.gy - L.cell, 2, ROWS * L.cell + L.cell);
    }
    // ring track
    if (flyP > 0) {
      ctx.globalAlpha = 0.5 * flyP;
      ctx.strokeStyle = "rgba(148,163,184,0.18)"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(L.cx, L.cy, L.R, 0, Math.PI * 2); ctx.stroke();
      // the required line
      const ra = -Math.PI / 2 + r * Math.PI * 2 + spin * Math.PI * 2;
      ctx.strokeStyle = "rgba(238,240,255,0.7)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(L.cx + Math.cos(ra) * (L.R - 14), L.cy + Math.sin(ra) * (L.R - 14)); ctx.lineTo(L.cx + Math.cos(ra) * (L.R + 14), L.cy + Math.sin(ra) * (L.R + 14)); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // glowing arc behind the present dots once they land
    if (settle > 0) {
      const a0 = -Math.PI / 2 + spin * Math.PI * 2;
      const grad = ctx.createLinearGradient(L.cx - L.R, L.cy - L.R, L.cx + L.R, L.cy + L.R);
      grad.addColorStop(0, "#8b7bff"); grad.addColorStop(1, "#22d3ee");
      ctx.save(); ctx.globalAlpha = 0.55 * out3(settle); ctx.strokeStyle = grad; ctx.lineWidth = 3; ctx.lineCap = "round";
      ctx.shadowColor = "rgba(124,92,255,0.9)"; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.arc(L.cx, L.cy, L.R, a0, a0 + p * Math.PI * 2 * out3(settle)); ctx.stroke(); ctx.restore();
    }

    let seen = 0, seenP = 0;
    const breathe = settle > 0 ? Math.sin(t * 0.0016) * 1.5 * settle : 0;
    for (const d of dots) {
      const gx = L.gx + d.col * L.cell, gy = L.gy + d.row * L.cell;
      const lit = scanP * COLS > d.col + 0.2;
      const appear = clamp((t - T.scan[0] + 120 - d.col * 18 - d.row * 10) / 260);
      if (lit) { seen++; if (d.present) seenP++; }
      const ang = -Math.PI / 2 + d.slot * Math.PI * 2 + spin * Math.PI * 2;
      const rr = L.R + breathe * (d.jitter - 0.5) * 2;
      const tx = L.cx + Math.cos(ang) * rr, ty = L.cy + Math.sin(ang) * rr;
      const delay = (d.col / COLS) * 0.35 + d.jitter * 0.12;
      const f = ease(clamp((flyP - delay) / (1 - 0.47)));
      // curved flight: lift towards the centre on the way
      const mx = lerp(gx, tx, 0.5) + (L.cx - lerp(gx, tx, 0.5)) * 0.35, my = lerp(gy, ty, 0.5) - 40;
      let x = (1 - f) * (1 - f) * gx + 2 * (1 - f) * f * mx + f * f * tx;
      let y = (1 - f) * (1 - f) * gy + 2 * (1 - f) * f * my + f * f * ty;
      // gentle push away from the pointer
      const dx = x - pointer.x, dy = y - pointer.y, dd = dx * dx + dy * dy;
      if (dd < 9000) { const k = (1 - dd / 9000) * 10; const m = Math.sqrt(dd) || 1; x += (dx / m) * k; y += (dy / m) * k; }
      const rad = L.dotR * (0.6 + 0.4 * out3(appear)) * (lit ? 1 : 0.75) * (1 + (d.present ? 0.15 : -0.1) * f);
      ctx.globalAlpha = appear * (lit ? (d.present ? 1 : 0.55 + 0.45 * (1 - f)) : 0.22);
      ctx.fillStyle = lit ? d.color : "#5b6085";
      if (lit && d.present) { ctx.shadowColor = d.color; ctx.shadowBlur = 10; } else ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
    }
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;

    // HUD + counter
    if (flyP === 0) { aEl.textContent = Math.round((seenP / N) * (held || N) ); hEl.textContent = Math.round((seen / N) * (held || N)); }
    else { aEl.textContent = held ? attended : presentN; hEl.textContent = held || N; }
    const count = Math.round(pctTxt * out3(flyP));
    if (count !== lastCount) { nEl.textContent = count; lastCount = count; }
    el.classList.toggle("rc-ring", flyP > 0.55);
    if (!copyShown && t > T.copy) { copyShown = true; el.classList.add("rc-show"); }
    if (!done) raf = requestAnimationFrame(frame);
  }

  function close(after) {
    if (done) return; done = true;
    el.classList.add("rc-out");
    setTimeout(() => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKey);
      el.hidden = true; el.className = "intro"; el.innerHTML = "";
    }, 700);
    if (after) after();
  }
  const onKey = (e) => { if (e.key === "Escape") finishNow(); if (e.key === "Enter" && copyShown) close(onGo); };
  window.addEventListener("keydown", onKey);

  // jump straight to the end state (skip button, reduced motion)
  function finishNow() { offset += Math.max(0, T.fly[1] + 900 - elapsed()); if (elapsed() < T.copy) offset += T.copy - elapsed(); }
  if (reduce) offset = T.fly[1] + 2000;
  raf = requestAnimationFrame(frame);

  el.querySelector(".rc-skip").onclick = (e) => { e.stopPropagation(); if (copyShown) close(onGo); else finishNow(); };
  el.querySelector(".rc-go").onclick = (e) => { e.stopPropagation(); close(onGo); };
  const lg = el.querySelector("#rc-login");
  if (lg) lg.onclick = (e) => { e.stopPropagation(); close(onLogin); };
  if (!first) { el.onclick = () => close(onGo); setTimeout(() => close(onGo), 4600); }
}
