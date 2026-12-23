// "Buddy" — the Bunkwise attendance assistant.
//
// It runs fully on the device and answers instantly. It does not use a
// language model, so it cannot make things up: every answer is computed from
// the numbers the student entered, and anything it can't compute from those
// numbers gets an honest "I don't know" instead of a guess.

import { pct, fmtPct, canSkip, mustAttend, outlook, countScheduled, todayISO, addDays, effectiveAttended, net } from "./calc.js";

const STOP = new Set(["and", "of", "for", "the", "to", "in", "&", "i", "ii", "iii", "iv", "v", "vi", "lab", "a", "an", "with", "engineering", "introduction"]);
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const WD_SHORT = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const NUMWORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, a: 1, an: 1 };

const reqOf = (s, st) => s.required ?? st.settings.required;
const norm = (x) => x.toLowerCase().replace(/[^a-z0-9%&\s]/g, " ").replace(/\s+/g, " ").trim();

function initials(name) {
  const words = norm(name).split(" ").filter((w) => w && !STOP.has(w) && !/^\d+$/.test(w));
  return words.map((w) => w[0]).join("");
}

// Common short forms students use, mapped to words that appear in subject names.
export const ALIASES = {
  dbms: "database", db: "database", os: "operating", cn: "networks", dsa: "data structures", ds: "data structures", daa: "algorithms", ada: "algorithms",
  coa: "organization", toc: "computation", flat: "automata", oop: "object", oops: "object", se: "software", ai: "artificial", ml: "machine learning",
  dl: "deep learning", nlp: "natural language", cv: "vision", cd: "compiler", dld: "digital logic", de: "digital electronics", dsp: "digital signal", vlsi: "vlsi",
  emt: "electromagnetic", emft: "electromagnetic", emw: "electromagnetic", ss: "signals", eg: "graphics", ed: "drawing", evs: "environmental", bee: "basic electrical",
  bxe: "basic electronics", beee: "basic electrical", maths: "mathematics", math: "mathematics", m1: "mathematics i ", m2: "mathematics ii", m3: "mathematics iii",
  phy: "physics", chem: "chemistry", mech: "mechanics", thermo: "thermodynamics", fm: "fluid mechanics", som: "strength of materials", tom: "theory of machines",
  dom: "dynamics of machinery", hmt: "heat", ht: "heat transfer", mt: "mass transfer", cre: "reaction", pps: "programming", cp: "programming",
  pnc: "probability", ps: "probability", stats: "statistics", la: "linear algebra", dm: "discrete", iot: "internet of things", cc: "cloud", ns: "security", ins: "security",
  rcc: "reinforced concrete", gte: "geotechnical", sa: "structural analysis", pe: "power electronics", psa: "power systems", em: "electrical machines", cs: "control systems",
  mpmc: "microprocessors", mp: "microprocessors", ic: "integrated circuits", ac: "analog communication", dc: "digital communication", ecom: "communication", wt: "web",
};

/** Find the subject the question is about, or null. Returns {subject, score}. */
export function matchSubject(q, subjects) {
  const nq = " " + norm(q) + " ";
  const qWords = new Set(nq.trim().split(" "));
  const aliasWords = new Set();
  for (const w of [...qWords]) if (ALIASES[w]) for (const x of ALIASES[w].trim().split(" ")) if (x.length > 2) { qWords.add(x); aliasWords.add(x); }
  let best = null;
  for (const s of subjects) {
    const n = norm(s.name);
    let score = 0;
    if (nq.includes(" " + n + " ")) score += 100;
    const ini = initials(s.name);
    if (ini.length >= 2 && qWords.has(ini)) score += 60;
    if (s.short && qWords.has(norm(s.short))) score += 80;
    const words = n.split(" ").filter((w) => w.length > 2 && !STOP.has(w));
    let hit = 0;
    for (const w of words) if (qWords.has(w) || [...qWords].some((qw) => qw.length > 3 && (w.startsWith(qw) || qw.startsWith(w)))) hit++;
    if (words.length) score += (hit / words.length) * 50 + hit * 5;
    if (words.some((w) => aliasWords.has(w))) score += 30;
    const isLab = s.kind === "L";
    const askLab = /\blab\b|practical/.test(nq);
    if (score > 0) score += askLab === isLab ? 8 : isLab ? -20 : -5;
    if (!best || score > best.score) best = { subject: s, score };
  }
  return best && best.score >= 25 ? best : null;
}

function readNumber(q) {
  const m = q.match(/(\d+)\s*(?:more\s*)?(?:class|classes|lecture|lectures|lec|lecs|period|periods|session|sessions|day|days|times)?/);
  if (m) return { n: Number(m[1]), unit: /day/.test(m[0]) ? "day" : "class" };
  const w = norm(q).split(" ");
  for (let i = 0; i < w.length; i++) if (NUMWORDS[w[i]] && /(class|lecture|day|period|session)/.test(w[i + 1] || "")) return { n: NUMWORDS[w[i]], unit: /day/.test(w[i + 1]) ? "day" : "class" };
  return null;
}

function dayTarget(q) {
  const nq = norm(q);
  if (/\btomorrow\b/.test(nq)) return { from: addDays(todayISO(), 1), to: addDays(todayISO(), 1), label: "tomorrow" };
  if (/\btoday\b/.test(nq)) return { from: todayISO(), to: todayISO(), label: "today" };
  if (/\b(this|next)\s+week\b/.test(nq)) {
    const start = /next/.test(nq) ? addDays(todayISO(), 7 - new Date().getDay() + 1) : todayISO();
    const end = /next/.test(nq) ? addDays(start, 6) : addDays(todayISO(), 6 - new Date().getDay());
    return { from: start, to: end, label: /next/.test(nq) ? "next week" : "the rest of this week" };
  }
  const nd = nq.match(/next\s+(\d+)\s+days?/);
  if (nd) return { from: addDays(todayISO(), 1), to: addDays(todayISO(), Number(nd[1])), label: `the next ${nd[1]} days` };
  for (let i = 0; i < 7; i++) {
    if (new RegExp(`\\b(${WEEKDAYS[i]}|${WD_SHORT[i]})\\b`).test(nq)) {
      let delta = (i - new Date().getDay() + 7) % 7;
      if (delta === 0) delta = 7;
      const d = addDays(todayISO(), delta);
      return { from: d, to: d, label: `${WEEKDAYS[i][0].toUpperCase() + WEEKDAYS[i].slice(1)} (${d})` };
    }
  }
  const dt = nq.match(/(\d{4}-\d{2}-\d{2})/);
  if (dt) return { from: dt[1], to: dt[1], label: dt[1] };
  return null;
}

const cls = (n) => `${n} class${n === 1 ? "" : "es"}`;

function subjectLine(s, st) {
  const a = effectiveAttended(s, st.settings);
  const p = pct(a, s.total);
  const r = reqOf(s, st);
  if (!s.total) return `**${s.name}**: no classes recorded yet.`;
  const k = canSkip(a, s.total, r);
  const m = mustAttend(a, s.total, r);
  return `**${s.name}**: ${a}/${s.total} = **${fmtPct(p)}** (need ${r}%). ` +
    (m > 0 ? (m === Infinity ? "You can't reach 100% after missing a class." : `Attend the next **${cls(m)}** in a row to get back to ${r}%.`) :
      k > 0 ? `You can skip **${cls(k)}** in a row and still stay at ${r}%.` : `You're on the edge: skipping the next class drops you below ${r}%.`);
}

function simulateSkip(s, st, n) {
  const a = effectiveAttended(s, st.settings);
  const r = reqOf(s, st);
  const after = pct(a, s.total + n);
  const ok = after >= r - 1e-9;
  return { ok, after, before: pct(a, s.total), r, a, t: s.total };
}

function remainingFor(st) {
  const { semEnd, holidays } = st.settings;
  if (!semEnd) return null;
  const has = Object.values(st.timetable).some((d) => d.length);
  if (!has) return null;
  return countScheduled(st.timetable, addDays(todayISO(), 1), semEnd, holidays);
}

const POLICY = /(rule|policy|detain|detention|debar|condon|medical|fine|xx grade|dx|\bf grade\b|grade|cgpa|cpi|spi|sgpa|marks|exam|allowed to sit|eligib|proxy|professor|hod|dean)/;

export function answer(question, st) {
  const q = question.trim();
  const nq = norm(q);
  const subs = st.subjects;
  if (!q) return "Ask me something about your attendance.";
  if (!subs.length) return "You haven't added any subjects yet, so I have nothing to calculate from. Add them in **Subjects** first.";

  if (/^(hi|hello|hey|yo|sup|hii+)\b/.test(nq) && nq.split(" ").length <= 3)
    return `Hey${st.profile.name ? " " + st.profile.name : ""}! I answer from the attendance numbers you've entered, nothing else. Try "can I skip 2 DBMS classes?" or "what if I bunk tomorrow?"`;

  if (/\b(help|what can you do|commands|examples)\b/.test(nq)) return HELP;

  const match = matchSubject(q, subs);
  const num = readNumber(nq);
  const days = dayTarget(q);
  const wantsSkip = /(skip|bunk|miss|leave|absent|off|drop|not attend|don t attend|dont attend|chhod|bunking|skipping)/.test(nq);
  const wantsAttend = /(attend|go to|present|recover|need|required|reach|get back|cover)/.test(nq) && !wantsSkip;

  // Policy / grade questions: we have no verified data, so say so.
  if (POLICY.test(nq) && !wantsSkip && !match) {
    return `I don't have verified information about your institute's rules, exams, grades or CPI, so I won't guess. ` +
      `Your app is set to a minimum of **${st.settings.required}%** (you can change it in Settings). Please check your academic handbook or the academic section for the exact rule.`;
  }

  // Day-based: "can I skip tomorrow / friday / next week"
  if (days && (wantsSkip || /what if|what happens/.test(nq))) {
    const hasTT = Object.values(st.timetable).some((d) => d.length);
    if (!hasTT) return `I don't know which classes you have ${days.label}, because your timetable is empty. Add it under **Timetable** and ask again.`;
    const counts = countScheduled(st.timetable, days.from, days.to, st.settings.holidays);
    const ids = Object.keys(counts);
    if (!ids.length) return `Your timetable has no classes ${days.label}${st.settings.holidays.includes(days.from) ? " (it's marked as a holiday)" : ""}. Nothing to skip.`;
    const lines = [];
    let anyBad = false;
    for (const id of ids) {
      const s = subs.find((x) => x.id === id);
      if (!s) continue;
      const sim = simulateSkip(s, st, counts[id]);
      if (!sim.ok) anyBad = true;
      lines.push(`${sim.ok ? "✅" : "⚠️"} ${s.name}: ${fmtPct(sim.before)} → **${fmtPct(sim.after)}** (${counts[id]} class${counts[id] > 1 ? "es" : ""} missed)`);
    }
    const n2 = net(subs.map((s) => ({ ...s, total: s.total + (counts[s.id] || 0) })), st.settings);
    return `If you skip ${days.label}:\n${lines.join("\n")}\nNet attendance becomes **${fmtPct(n2.percent)}**.\n` +
      (anyBad ? `**Not safe.** At least one subject drops below its minimum.` : `**Safe.** Every subject stays at or above its minimum.`);
  }

  // Subject + number: "can I skip 3 classes of OS" / "if I attend 4 more DBMS"
  if (match && num && num.unit === "class") {
    const s = match.subject;
    const r = reqOf(s, st);
    const a = effectiveAttended(s, st.settings);
    if (wantsAttend && !wantsSkip) {
      const after = pct(a + num.n, s.total + num.n);
      return `If you attend the next **${cls(num.n)}** of ${s.name}: ${fmtPct(pct(a, s.total))} → **${fmtPct(after)}** (${a + num.n}/${s.total + num.n}). ` +
        (after >= r ? `That puts you at or above ${r}%.` : `Still below ${r}%. You'd need ${cls(mustAttend(a, s.total, r))} in a row in total.`);
    }
    const sim = simulateSkip(s, st, num.n);
    return `${sim.ok ? "✅ **Yes.**" : "⚠️ **No.**"} Skipping **${cls(num.n)}** of ${s.name} takes you from ${fmtPct(sim.before)} to **${fmtPct(sim.after)}** (${sim.a}/${sim.t + num.n}). ` +
      `Your minimum is ${r}%. ` + (sim.ok ? (canSkip(sim.a, sim.t + num.n, r) > 0 ? `You'd still have room for ${cls(canSkip(sim.a, sim.t + num.n, r))} more.` : `But after that you can't miss any more.`) : `The most you can skip right now is ${cls(canSkip(sim.a, sim.t, r))}.`);
  }

  // End of semester outlook
  if (/(end of sem|end sem|endsem|semester end|till end|by the end|rest of (the )?sem|whole sem|final)/.test(nq)) {
    const rem = remainingFor(st);
    if (!rem) return `I can't work out the rest of the semester yet. I need your **semester end date** and your **weekly timetable** (both under Timetable).`;
    const list = match ? [match.subject] : subs;
    const lines = list.map((s) => {
      if (!Object.values(st.timetable).some((d) => d.includes(s.id))) return `❔ ${s.name}: not in your timetable, so I don't know how many classes are left.`;
      const a = effectiveAttended(s, st.settings);
      const r = reqOf(s, st);
      const o = outlook(a, s.total, r, rem[s.id] || 0);
      if (!o.reachable) return `⛔ ${s.name}: even attending all ${o.remaining} remaining classes ends at ${fmtPct(o.maxPossible)}, below ${r}%.`;
      return `${o.skippableTillEnd > 0 ? "✅" : "⚠️"} ${s.name}: ${o.remaining} classes left. You can skip **${o.skippableTillEnd}** of them and finish at ${r}% or more.`;
    });
    return `Until ${st.settings.semEnd} (from your timetable, minus holidays you added):\n${lines.join("\n")}`;
  }

  // Lowest / danger list
  if (/(lowest|worst|least|danger|risk|below|short|weak|which subject|which subjects|where am i|low attendance)/.test(nq)) {
    const ranked = subs.filter((s) => s.total).map((s) => ({ s, p: pct(effectiveAttended(s, st.settings), s.total), r: reqOf(s, st) })).sort((x, y) => (x.p - x.r) - (y.p - y.r));
    if (!ranked.length) return "No classes recorded yet.";
    const below = ranked.filter((x) => x.p < x.r);
    const head = below.length ? `You're below the minimum in **${below.length}** subject${below.length > 1 ? "s" : ""}:` : `You're at or above the minimum everywhere. Closest to the line:`;
    return head + "\n" + (below.length ? below : ranked.slice(0, 3)).map((x) => "• " + subjectLine(x.s, st)).join("\n");
  }

  // Overall / net
  if (!match && /(overall|net|total|aggregate|average|all subjects|combined|my attendance|attendance\??$)/.test(nq)) {
    const n = net(subs, st.settings);
    const r = st.settings.required;
    const k = canSkip(n.attended, n.total, r);
    const m = mustAttend(n.attended, n.total, r);
    return `Your net attendance is **${fmtPct(n.percent)}** (${n.attended}/${n.total} classes${st.settings.netMode === "credits" ? ", credit-weighted %" : ""}). ` +
      (m > 0 ? `You need ${cls(m)} in a row to reach ${r}% overall.` : `Overall you could skip ${cls(k)} and stay at ${r}%.`) +
      ` Remember most colleges check each subject separately, so look at the subject list too.`;
  }

  // "how many can I skip" overall
  if (!match && wantsSkip && /how many|how much|kitne|max|maximum/.test(nq)) {
    return "Here's how many you can skip in a row per subject, right now:\n" + subs.filter((s) => s.total).map((s) => {
      const a = effectiveAttended(s, st.settings);
      const r = reqOf(s, st);
      const m = mustAttend(a, s.total, r);
      const k = canSkip(a, s.total, r);
      return m > 0 ? `⚠️ ${s.name}: 0 (attend ${m === Infinity ? "all" : m} first)` : k === 0 ? `⚠️ ${s.name}: 0 (on the edge, don't miss the next one)` : `✅ ${s.name}: ${k}`;
    }).join("\n");
  }

  if (!match && wantsAttend && /how many|need/.test(nq)) {
    const below = subs.filter((s) => s.total && mustAttend(effectiveAttended(s, st.settings), s.total, reqOf(s, st)) > 0);
    if (!below.length) return "You don't need to recover anywhere. Every subject is at or above its minimum.";
    return "To get back to the minimum, attend these in a row:\n" + below.map((s) => `• ${s.name}: ${cls(mustAttend(effectiveAttended(s, st.settings), s.total, reqOf(s, st)))}`).join("\n");
  }

  if (match) {
    if (POLICY.test(nq)) return subjectLine(match.subject, st) + `\n\nI don't have verified rules for your institute, so I can only tell you the numbers.`;
    return subjectLine(match.subject, st);
  }

  if (wantsSkip && !match) {
    return `Which subject? I couldn't match one in your list. Your subjects are: ${subs.map((s) => s.name).join(", ")}.`;
  }

  return `I'm not sure what you're asking, and I'd rather not guess. I can answer questions about your own attendance numbers. ${HELP_SHORT}`;
}

const HELP_SHORT = `Try: "net attendance", "can I skip 2 OS classes", "what if I bunk tomorrow", "which subjects are below 75", "how many classes do I need to attend", or "end of sem".`;
const HELP = `I work only with the numbers you entered, so I never make things up. You can ask:\n• "What's my net attendance?"\n• "Can I skip 3 classes of DBMS?"\n• "What if I attend 4 more Maths lectures?"\n• "Can I bunk tomorrow / on Friday / next week?" (needs your timetable)\n• "Which subjects are below 75?"\n• "How many classes do I need to attend?"\n• "How many can I skip in each subject?"\n• "Can I make it by end sem?" (needs timetable + semester end date)\n\nI don't know your college's rules, exams or grades, and I'll tell you so instead of guessing.`;

export const SUGGESTIONS = ["What's my net attendance?", "Can I bunk tomorrow?", "Which subjects are below 75?", "How many can I skip in each subject?", "How many classes do I need to attend?", "Can I make it by end sem?"];
