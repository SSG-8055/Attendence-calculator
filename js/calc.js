// Pure attendance maths. Every number the app or the assistant shows comes from here.

export const pct = (a, t) => (t > 0 ? (a / t) * 100 : null);

export const fmtPct = (p, d = 1) => (p == null ? "—" : `${(Math.round(p * 10 ** d) / 10 ** d).toFixed(d)}%`);

/** Attended count used for the percentage, optionally counting approved leave as present. */
export function effectiveAttended(s, settings) {
  const leave = settings.countLeave ? (s.leave || 0) : 0;
  return Math.min(s.attended + leave, s.total);
}

/** Classes you can skip in a row right now and still stay at or above `req`%. */
export function canSkip(a, t, req) {
  const r = req / 100;
  if (t === 0 || r <= 0) return 0;
  return Math.max(0, Math.floor(a / r - t + 1e-9));
}

/** Classes you must attend in a row to reach `req`%. Infinity if req is 100 and you missed any. */
export function mustAttend(a, t, req) {
  const r = req / 100;
  if (t === 0 || a / t >= r - 1e-12) return 0;
  if (r >= 1) return Infinity;
  return Math.ceil((r * t - a) / (1 - r) - 1e-9);
}

/** Status band for a percentage against the requirement. */
export function band(p, req) {
  if (p == null) return "none";
  if (p >= req + 10) return "safe";
  if (p >= req + 3) return "good";
  if (p >= req) return "edge";
  if (p >= req - 10) return "danger";
  return "critical";
}

/**
 * End-of-semester outlook for one subject, given how many classes are still left.
 * remaining: classes still scheduled before the semester ends (null if unknown).
 */
export function outlook(a, t, req, remaining) {
  if (remaining == null) return null;
  const r = req / 100;
  const T = t + remaining;
  const maxPct = pct(a + remaining, T);
  // You may skip s of the remaining: a + remaining - s >= r*T
  const skippable = Math.floor(a + remaining - r * T + 1e-9);
  return {
    remaining,
    finalTotal: T,
    maxPossible: maxPct,
    ifAttendAll: maxPct,
    ifSkipAll: pct(a, T),
    skippableTillEnd: Math.max(-1, Math.min(remaining, skippable)),
    reachable: skippable >= 0,
    needToAttend: Math.max(0, Math.min(remaining, Math.ceil(r * T - a - 1e-9))),
  };
}

/** Count weekly-timetable occurrences of each subject between two dates (inclusive), skipping holidays. */
export function countScheduled(timetable, fromISO, toISO, holidays = []) {
  const counts = {};
  if (!fromISO || !toISO) return counts;
  const hol = new Set(holidays);
  const d = new Date(fromISO + "T00:00:00");
  const end = new Date(toISO + "T00:00:00");
  let guard = 0;
  while (d <= end && guard++ < 800) {
    const iso = toISO_(d);
    if (!hol.has(iso)) {
      for (const slot of timetable[d.getDay()] || []) counts[slot] = (counts[slot] || 0) + 1;
    }
    d.setDate(d.getDate() + 1);
  }
  return counts;
}

export function toISO_(d) {
  const z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export const todayISO = () => toISO_(new Date());

export function addDays(iso, n) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return toISO_(d);
}

/** Net (overall) attendance across subjects. weighting: "classes" or "credits". */
export function net(subjects, settings) {
  let A = 0, Tt = 0, wSum = 0, wPct = 0;
  for (const s of subjects) {
    if (!s.total) continue;
    const a = effectiveAttended(s, settings);
    A += a; Tt += s.total;
    const w = s.credits || 1;
    wSum += w; wPct += w * (a / s.total) * 100;
  }
  if (settings.netMode === "credits") return { attended: A, total: Tt, percent: wSum ? wPct / wSum : null };
  return { attended: A, total: Tt, percent: pct(A, Tt) };
}
