import { handler, readJson, send, db, verifyPassword, createSession, httpError, DUMMY_HASH, checkRateLimit, recordFailure, clearFailures } from "./_lib.js";

export default handler(["POST"], async (req, res) => {
  const body = await readJson(req);
  const username = String(body.username ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!username || !password) throw httpError(400, "Enter your username and password.");

  const key = "u:" + username;
  await checkRateLimit(key);
  const c = await db();
  const r = await c.execute({ sql: "SELECT id, username, name, password_hash FROM users WHERE username = ?", args: [username] });
  const user = r.rows[0];
  const ok = await verifyPassword(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) {
    await recordFailure(key);
    throw httpError(401, "Wrong username or password.");
  }
  await clearFailures(key);
  await createSession(res, req, user.id);
  send(res, 200, { user: { username: user.username, name: user.name } });
});
