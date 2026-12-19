// Local-only storage. Nothing leaves the student's device.
const KEY = "bunkwise:v1";

const PALETTE = ["#7c5cff", "#22d3ee", "#f472b6", "#34d399", "#fbbf24", "#60a5fa", "#fb7185", "#a3e635", "#c084fc", "#f97316", "#2dd4bf", "#e879f9"];

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function defaultState() {
  return {
    version: 1,
    onboarded: false,
    profile: { name: "", collegeId: "", collegeName: "", collegeType: "", branchId: "", branchName: "", semester: 1 },
    settings: {
      required: 75, countLeave: false, netMode: "classes", theme: "dark",
      notify: false, lastNotified: "", semStart: "", semEnd: "", holidays: [], warnBuffer: 2, introEveryLaunch: true,
    },
    subjects: [],
    timetable: { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] },
    log: [],
    chat: [],
  };
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const s = JSON.parse(raw);
    const d = defaultState();
    return { ...d, ...s, profile: { ...d.profile, ...s.profile }, settings: { ...d.settings, ...s.settings }, timetable: { ...d.timetable, ...s.timetable } };
  } catch {
    return defaultState();
  }
}

export function save(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function makeSubject({ name, code = "", kind = "T", credits = 3, attended = 0, total = 0, leave = 0, approx = false }, i = 0) {
  return { id: uid(), name, code, kind, credits, attended, total, leave, approx, required: null, color: PALETTE[i % PALETTE.length] };
}

export function validateImport(obj) {
  if (!obj || typeof obj !== "object" || !Array.isArray(obj.subjects)) throw new Error("This file is not a Bunkwise backup.");
  for (const s of obj.subjects) {
    if (typeof s.name !== "string" || !Number.isFinite(s.attended) || !Number.isFinite(s.total) || s.attended > s.total || s.attended < 0)
      throw new Error("The backup has a subject with invalid numbers.");
  }
  return obj;
}
