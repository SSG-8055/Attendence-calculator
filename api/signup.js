import { handler, readJson, send, db, cleanName, cleanUsername, checkPassword, hashPassword, createSession, newId, httpError } from "./_lib.js";

export default handler(["POST"], async (req, res) => {
  const body = await readJson(req);
  const name = cleanName(body.name);
  const username = cleanUsername(body.username);
  const password = checkPassword(body.password);
  if (body.confirm !== undefined && body.confirm !== password) throw httpError(400, "Passwords don't match.");

  const c = await db();
  const id = newId();
  const hash = await hashPassword(password);
  try {
    await c.execute({ sql: "INSERT INTO users (id, username, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)", args: [id, username, name, hash, Date.now()] });
  } catch (e) {
    if (/UNIQUE/i.test(String(e.message))) throw httpError(409, "That username is taken. Try another one.");
    throw e;
  }
  if (body.data && typeof body.data === "object") {
    const json = JSON.stringify(body.data);
    if (json.length <= 512 * 1024) await c.execute({ sql: "INSERT INTO user_data (user_id, data, updated_at) VALUES (?, ?, ?)", args: [id, json, Date.now()] });
  }
  await createSession(res, req, id);
  send(res, 201, { user: { username, name } });
});
