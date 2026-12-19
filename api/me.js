// GET: who am I. PATCH: change name or password. DELETE: delete account and all data.
import { handler, send, db, requireUser, readJson, cleanName, checkPassword, verifyPassword, hashPassword, clearCookie, httpError } from "./_lib.js";

export default handler(["GET", "PATCH", "DELETE"], async (req, res) => {
  const u = await requireUser(req);
  const c = await db();

  if (req.method === "GET") return send(res, 200, { user: { username: u.username, name: u.name } });

  const body = await readJson(req);
  const row = (await c.execute({ sql: "SELECT password_hash FROM users WHERE id = ?", args: [u.id] })).rows[0];

  if (req.method === "PATCH") {
    if (body.name !== undefined) {
      const name = cleanName(body.name);
      await c.execute({ sql: "UPDATE users SET name = ? WHERE id = ?", args: [name, u.id] });
      u.name = name;
    }
    if (body.newPassword !== undefined) {
      if (!(await verifyPassword(String(body.currentPassword ?? ""), row.password_hash))) throw httpError(401, "Current password is wrong.");
      const hash = await hashPassword(checkPassword(body.newPassword));
      await c.execute({ sql: "UPDATE users SET password_hash = ? WHERE id = ?", args: [hash, u.id] });
      await c.execute({ sql: "DELETE FROM sessions WHERE user_id = ? AND token_hash != ?", args: [u.id, u.tokenHash] });
    }
    return send(res, 200, { user: { username: u.username, name: u.name } });
  }

  // DELETE
  if (!(await verifyPassword(String(body.password ?? ""), row.password_hash))) throw httpError(401, "Password is wrong.");
  await c.batch([
    { sql: "DELETE FROM user_data WHERE user_id = ?", args: [u.id] },
    { sql: "DELETE FROM sessions WHERE user_id = ?", args: [u.id] },
    { sql: "DELETE FROM users WHERE id = ?", args: [u.id] },
  ], "write");
  clearCookie(res, req);
  send(res, 200, { ok: true });
});
