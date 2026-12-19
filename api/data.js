// GET: the student's saved attendance data. PUT: save it (whole document).
import { handler, send, db, requireUser, readJson, httpError, MAX_DATA_BYTES } from "./_lib.js";

export default handler(["GET", "PUT"], async (req, res) => {
  const u = await requireUser(req);
  const c = await db();

  if (req.method === "GET") {
    const r = await c.execute({ sql: "SELECT data, updated_at FROM user_data WHERE user_id = ?", args: [u.id] });
    if (!r.rows.length) return send(res, 200, { data: null, updatedAt: null });
    return send(res, 200, { data: JSON.parse(r.rows[0].data), updatedAt: Number(r.rows[0].updated_at) });
  }

  const body = await readJson(req);
  const data = body.data;
  if (!data || typeof data !== "object" || !Array.isArray(data.subjects)) throw httpError(400, "That doesn't look like Bunkwise data.");
  const json = JSON.stringify(data);
  if (json.length > MAX_DATA_BYTES) throw httpError(413, "Your data is too large to sync.");
  const now = Date.now();
  await c.execute({
    sql: `INSERT INTO user_data (user_id, data, updated_at) VALUES (?, ?, ?)
          ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
    args: [u.id, json, now],
  });
  send(res, 200, { ok: true, updatedAt: now });
});
