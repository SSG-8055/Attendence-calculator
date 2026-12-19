// Shared helpers for the account API (Vercel Node functions + Turso/libSQL).
import { createClient } from "@libsql/client";
import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb);
const SESSION_DAYS = 30;
const COOKIE = "bw_session";
export const MAX_DATA_BYTES = 512 * 1024;

let client;
let schemaReady;

export function db() {
  if (!client) {
    const url = process.env.TURSO_DATABASE_URL;
    if (!url) throw httpError(503, "Accounts aren't set up on this server yet (missing TURSO_DATABASE_URL).");
    client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  }
  if (!schemaReady) {
    schemaReady = client.batch([
      `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE COLLATE NOCASE,
        name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id)`,
      `CREATE TABLE IF NOT EXISTS user_data (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        data TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS login_attempts (
        key TEXT PRIMARY KEY,
        count INTEGER NOT NULL,
        window_start INTEGER NOT NULL
      )`,
    ], "write").catch((e) => { schemaReady = null; throw e; });
  }
  return schemaReady.then(() => client);
}

export function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

export function send(res, status, body, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
  res.end(JSON.stringify(body));
}

/** Wrap a handler: method check, same-origin check for writes, JSON errors. */
export function handler(methods, fn) {
  return async (req, res) => {
    try {
      if (!methods.includes(req.method)) throw httpError(405, "Method not allowed.");
      if (req.method !== "GET") checkOrigin(req);
      await fn(req, res);
    } catch (e) {
      const status = e.status || 500;
      if (status === 500) console.error(e);
      send(res, status, { error: status === 500 ? "Something went wrong on the server. Please try again." : e.message });
    }
  };
}

function checkOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return;
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  try {
    if (new URL(origin).host !== host) throw httpError(403, "Cross-site request blocked.");
  } catch (e) {
    if (e.status) throw e;
    throw httpError(403, "Cross-site request blocked.");
  }
}

export async function readJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return safeParse(req.body);
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > MAX_DATA_BYTES + 4096) throw httpError(413, "That's too much data.");
  }
  return safeParse(raw);
}

function safeParse(s) {
  try { return s ? JSON.parse(s) : {}; } catch { throw httpError(400, "Invalid JSON."); }
}

// ---------- validation ----------
export function cleanName(v) {
  const name = String(v ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 1 || name.length > 60) throw httpError(400, "Please enter your name (up to 60 characters).");
  return name;
}

export function cleanUsername(v) {
  const u = String(v ?? "").trim().toLowerCase();
  if (!/^[a-z0-9_.]{3,24}$/.test(u)) throw httpError(400, "Username must be 3–24 characters: letters, numbers, _ or .");
  return u;
}

export function checkPassword(v) {
  const p = String(v ?? "");
  if (p.length < 8 || p.length > 128) throw httpError(400, "Password must be 8–128 characters.");
  if (!/[a-zA-Z]/.test(p) || !/[0-9]/.test(p)) throw httpError(400, "Password needs at least one letter and one number.");
  return p;
}

// ---------- passwords ----------
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password, stored) {
  const [alg, saltB64, keyB64] = String(stored).split("$");
  if (alg !== "scrypt") return false;
  const expected = Buffer.from(keyB64, "base64");
  const key = await scrypt(password, Buffer.from(saltB64, "base64"), expected.length, { N: 16384, r: 8, p: 1 });
  return timingSafeEqual(key, expected);
}

// A fixed hash so unknown usernames take as long as known ones.
export const DUMMY_HASH = "scrypt$AAAAAAAAAAAAAAAAAAAAAA==$" + Buffer.alloc(64).toString("base64");

// ---------- sessions ----------
const sha = (s) => createHash("sha256").update(s).digest("hex");

export async function createSession(res, req, userId) {
  const token = randomBytes(32).toString("base64url");
  const expires = Date.now() + SESSION_DAYS * 864e5;
  const c = await db();
  await c.execute({ sql: "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)", args: [sha(token), userId, expires] });
  await c.execute({ sql: "DELETE FROM sessions WHERE user_id = ? AND expires_at < ?", args: [userId, Date.now()] });
  res.setHeader("Set-Cookie", cookie(req, token, SESSION_DAYS * 86400));
}

export function clearCookie(res, req) {
  res.setHeader("Set-Cookie", cookie(req, "", 0));
}

function cookie(req, value, maxAge) {
  const secure = (req.headers["x-forwarded-proto"] || "").includes("https") || process.env.VERCEL ? "; Secure" : "";
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function readCookie(req) {
  const m = (req.headers.cookie || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  return m ? m[1] : null;
}

/** Returns {id, username, name} or throws 401. */
export async function requireUser(req) {
  const token = readCookie(req);
  if (!token) throw httpError(401, "Please log in.");
  const c = await db();
  const r = await c.execute({
    sql: `SELECT u.id, u.username, u.name FROM sessions s JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = ? AND s.expires_at > ?`,
    args: [sha(token), Date.now()],
  });
  if (!r.rows.length) throw httpError(401, "Your session has expired. Please log in again.");
  const u = r.rows[0];
  return { id: u.id, username: u.username, name: u.name, tokenHash: sha(token) };
}

// ---------- simple brute-force protection ----------
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

export async function checkRateLimit(key) {
  const c = await db();
  const r = await c.execute({ sql: "SELECT count, window_start FROM login_attempts WHERE key = ?", args: [key] });
  const row = r.rows[0];
  if (row && Date.now() - Number(row.window_start) < WINDOW_MS && Number(row.count) >= MAX_ATTEMPTS)
    throw httpError(429, "Too many attempts. Please wait 15 minutes and try again.");
}

export async function recordFailure(key) {
  const c = await db();
  const now = Date.now();
  await c.execute({
    sql: `INSERT INTO login_attempts (key, count, window_start) VALUES (?, 1, ?)
          ON CONFLICT(key) DO UPDATE SET
            count = CASE WHEN ? - window_start > ? THEN 1 ELSE count + 1 END,
            window_start = CASE WHEN ? - window_start > ? THEN ? ELSE window_start END`,
    args: [key, now, now, WINDOW_MS, now, WINDOW_MS, now],
  });
}

export async function clearFailures(key) {
  const c = await db();
  await c.execute({ sql: "DELETE FROM login_attempts WHERE key = ?", args: [key] });
}

export const newId = () => randomBytes(12).toString("base64url");
