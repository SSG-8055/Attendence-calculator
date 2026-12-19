import { handler, send, db, requireUser, clearCookie } from "./_lib.js";

export default handler(["POST"], async (req, res) => {
  try {
    const u = await requireUser(req);
    const c = await db();
    await c.execute({ sql: "DELETE FROM sessions WHERE token_hash = ?", args: [u.tokenHash] });
  } catch { /* already logged out */ }
  clearCookie(res, req);
  send(res, 200, { ok: true });
});
