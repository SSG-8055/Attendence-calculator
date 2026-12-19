// Optional account: sign up / log in, and sync the student's data to the server.
// The app works fully without it. When the API isn't deployed, the account UI says so.

const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const ACCOUNT = { user: null, available: null, syncing: false, lastSync: null, error: "" };

let hooks = { getState: () => null, setState: () => {}, onChange: () => {}, toast: () => {} };
let syncTimer = null;

async function api(path, { method = "GET", body } = {}) {
  let res;
  try {
    res = await fetch("/api/" + path, {
      method, credentials: "same-origin",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw Object.assign(new Error("You're offline. Try again when you're connected."), { status: 0 });
  }
  let data = {};
  const isJson = (res.headers.get("content-type") || "").includes("application/json");
  if (isJson) data = await res.json().catch(() => ({}));
  if (!isJson && (res.status === 404 || res.status === 405)) throw Object.assign(new Error("Accounts aren't available on this copy of the app."), { status: 404, unavailable: true });
  if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong."), { status: res.status, unavailable: res.status === 503 });
  return data;
}

export async function initAccount(h) {
  hooks = { ...hooks, ...h };
  try {
    const r = await api("me");
    ACCOUNT.user = r.user; ACCOUNT.available = true;
    await pull();
  } catch (e) {
    ACCOUNT.available = !e.unavailable && e.status !== 0 ? true : e.status === 0 ? null : false;
    ACCOUNT.user = null;
  }
  hooks.onChange();
}

/** Bring server data down if it's newer than this device's. */
async function pull() {
  const r = await api("data");
  const local = hooks.getState();
  if (!r.data) { if (local?.onboarded) await push(); return; }
  const localTime = local?.updatedAt || 0;
  if (!local?.onboarded || r.updatedAt > localTime) {
    hooks.setState({ ...r.data, updatedAt: r.updatedAt });
    hooks.toast(`☁️ Synced your data${ACCOUNT.user ? ", " + esc(ACCOUNT.user.name.split(" ")[0]) : ""}.`, "good");
  } else if (localTime > r.updatedAt) {
    await push();
  }
  ACCOUNT.lastSync = Date.now();
}

async function push() {
  const data = hooks.getState();
  if (!ACCOUNT.user || !data) return;
  ACCOUNT.syncing = true; hooks.onChange();
  try {
    const r = await api("data", { method: "PUT", body: { data: { ...data, chat: [] } } });
    ACCOUNT.lastSync = r.updatedAt; ACCOUNT.error = "";
  } catch (e) {
    ACCOUNT.error = e.message;
    if (e.status === 401) { ACCOUNT.user = null; hooks.toast("Your session expired. Log in again to keep syncing.", "bad"); }
  } finally {
    ACCOUNT.syncing = false; hooks.onChange();
  }
}

export function scheduleSync() {
  if (!ACCOUNT.user) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(push, 1500);
}

export const syncNow = () => push();

// ---------- auth dialog ----------
export function openAuth(mode = "signup") {
  const el = document.getElementById("auth");
  el.hidden = false;
  draw(mode);
  el.onclick = (e) => { if (e.target === el) close(); };
}

function close() { document.getElementById("auth").hidden = true; }

function draw(mode, err = "") {
  const el = document.getElementById("auth");
  const unavailable = ACCOUNT.available === false;
  el.innerHTML = `<div class="auth-card" role="dialog" aria-modal="true" aria-label="${mode === "signup" ? "Create account" : "Log in"}">
    <button class="auth-x" id="auth-x" aria-label="Close">×</button>
    <div class="auth-logo"><img src="assets/icon.svg" alt="" width="44" height="44"></div>
    <h2>${mode === "signup" ? "Save your attendance to your account" : "Welcome back"}</h2>
    <p class="muted">${mode === "signup" ? "Create a free account to keep your data safe and use it on any device." : "Log in to get your subjects and attendance back."}</p>
    <div class="seg wide auth-tabs"><button data-mode="signup" class="${mode === "signup" ? "on" : ""}">Sign up</button><button data-mode="login" class="${mode === "login" ? "on" : ""}">Log in</button></div>
    ${unavailable ? `<div class="alert edge">Accounts aren't switched on for this copy of Bunkwise yet. Your data is still saved on this device.</div>` : ""}
    <form id="auth-form" novalidate>
      ${mode === "signup" ? `<label class="lbl">Name<input class="input" name="name" autocomplete="name" maxlength="60" placeholder="Your name" required></label>` : ""}
      <label class="lbl">Username<input class="input" name="username" autocomplete="username" maxlength="24" placeholder="e.g. aarav_21" autocapitalize="off" spellcheck="false" required></label>
      ${mode === "signup" ? `<p class="hint">3–24 characters: letters, numbers, _ or .</p>` : ""}
      <label class="lbl">Password<span class="pw"><input class="input" name="password" type="password" autocomplete="${mode === "signup" ? "new-password" : "current-password"}" maxlength="128" placeholder="${mode === "signup" ? "At least 8 characters, with a number" : "Your password"}" required><button type="button" class="pw-eye" aria-label="Show password">👁</button></span></label>
      ${mode === "signup" ? `<div class="pw-meter"><i></i></div>
      <label class="lbl">Confirm password<input class="input" name="confirm" type="password" autocomplete="new-password" maxlength="128" placeholder="Type it again" required></label>` : ""}
      <p class="ob-err" id="auth-err">${esc(err)}</p>
      <button class="btn primary big wide-btn" id="auth-go" ${unavailable ? "disabled" : ""}>${mode === "signup" ? "Create account" : "Log in"}</button>
    </form>
    <p class="hint center">${mode === "signup" ? `Already have an account? <button class="link" data-mode="login">Log in</button>` : `New here? <button class="link" data-mode="signup">Create an account</button>`}</p>
    <p class="hint center">Passwords are stored as secure hashes, so nobody can read them.</p>
  </div>`;
  el.querySelector("#auth-x").onclick = close;
  el.querySelectorAll("[data-mode]").forEach((b) => (b.onclick = (e) => { e.preventDefault(); draw(b.dataset.mode); }));
  const f = el.querySelector("#auth-form");
  el.querySelector(".pw-eye").onclick = () => {
    const shown = f.password.type === "text";
    f.password.type = shown ? "password" : "text";
    if (f.confirm) f.confirm.type = f.password.type;
  };
  if (mode === "signup") {
    const local = hooks.getState();
    if (local?.profile?.name) f.name.value = local.profile.name;
    f.password.oninput = () => {
      const p = f.password.value;
      const score = (p.length >= 8) + (p.length >= 12) + (/[0-9]/.test(p) && /[a-zA-Z]/.test(p)) + /[^a-zA-Z0-9]/.test(p);
      const bar = el.querySelector(".pw-meter i");
      bar.style.width = (score / 4) * 100 + "%";
      bar.dataset.s = score;
    };
  }
  (f.name || f.username).focus();
  f.onsubmit = async (e) => {
    e.preventDefault();
    const showErr = (m) => { el.querySelector("#auth-err").textContent = m; };
    const v = Object.fromEntries(new FormData(f));
    if (mode === "signup") {
      if (!v.name.trim()) return showErr("Please enter your name.");
      if (!/^[a-zA-Z0-9_.]{3,24}$/.test(v.username.trim())) return showErr("Username must be 3–24 characters: letters, numbers, _ or .");
      if (v.password.length < 8 || !/[a-zA-Z]/.test(v.password) || !/[0-9]/.test(v.password)) return showErr("Password needs 8+ characters with at least one letter and one number.");
      if (v.password !== v.confirm) return showErr("Passwords don't match.");
    } else if (!v.username.trim() || !v.password) return showErr("Enter your username and password.");
    const btn = el.querySelector("#auth-go");
    btn.disabled = true; btn.textContent = mode === "signup" ? "Creating…" : "Logging in…";
    try {
      const local = hooks.getState();
      const r = mode === "signup"
        ? await api("signup", { method: "POST", body: { name: v.name.trim(), username: v.username.trim(), password: v.password, confirm: v.confirm, data: local?.onboarded ? { ...local, chat: [] } : undefined } })
        : await api("login", { method: "POST", body: { username: v.username.trim(), password: v.password } });
      ACCOUNT.user = r.user; ACCOUNT.available = true;
      close();
      if (mode === "login") await pull();
      else ACCOUNT.lastSync = Date.now();
      hooks.toast(mode === "signup" ? `🎉 Account created. Welcome, ${esc(r.user.name.split(" ")[0])}!` : `👋 Welcome back, ${esc(r.user.name.split(" ")[0])}!`, "good");
      hooks.onChange(true);
    } catch (err) {
      if (err.unavailable) ACCOUNT.available = false;
      btn.disabled = false; btn.textContent = mode === "signup" ? "Create account" : "Log in";
      showErr(err.message);
    }
  };
}

/** Small form dialog. fields: [{name, label, type, value, autocomplete}]. Resolves to values or null. */
function askForm(title, fields, submitLabel, danger = false) {
  return new Promise((resolve) => {
    const el = document.getElementById("auth");
    el.hidden = false;
    el.innerHTML = `<div class="auth-card" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <button class="auth-x" aria-label="Close">×</button><h2>${esc(title)}</h2>
      <form novalidate>${fields.map((f) => `<label class="lbl">${esc(f.label)}<input class="input" name="${f.name}" type="${f.type || "text"}" value="${esc(f.value || "")}" autocomplete="${f.autocomplete || "off"}" maxlength="128"></label>`).join("")}
      <p class="ob-err"></p><button class="btn ${danger ? "bad" : "primary"} big wide-btn">${esc(submitLabel)}</button></form></div>`;
    const done = (v) => { el.hidden = true; resolve(v); };
    el.querySelector(".auth-x").onclick = () => done(null);
    el.onclick = (e) => { if (e.target === el) done(null); };
    const form = el.querySelector("form");
    form.querySelector("input").focus();
    form.onsubmit = (e) => { e.preventDefault(); done(Object.fromEntries(new FormData(form))); };
  });
}

// ---------- settings section ----------
export function accountSectionHTML() {
  const u = ACCOUNT.user;
  if (!u) {
    return `<section class="panel account"><h2>🔐 Account</h2>
      <p class="muted">${ACCOUNT.available === false ? "Accounts aren't switched on for this copy of Bunkwise. Your data is saved on this device." : "Create a free account (name, username, password) to save your attendance and use it on any device."}</p>
      <div class="row gap wrap"><button class="btn primary" data-auth="signup">Create account</button><button class="btn" data-auth="login">Log in</button></div></section>`;
  }
  const when = ACCOUNT.lastSync ? new Date(ACCOUNT.lastSync).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "not yet";
  return `<section class="panel account"><h2>🔐 Account</h2>
    <div class="acct-head"><div class="avatar">${esc(u.name.trim()[0] || "?").toUpperCase()}</div><div><b>${esc(u.name)}</b><p class="muted">@${esc(u.username)}</p></div></div>
    <p class="muted">${ACCOUNT.syncing ? "☁️ Syncing…" : ACCOUNT.error ? `⚠️ ${esc(ACCOUNT.error)}` : `☁️ Synced · last ${when}`}</p>
    <div class="row gap wrap"><button class="btn" id="acct-sync">Sync now</button><button class="btn" id="acct-name">Change name</button><button class="btn" id="acct-pw">Change password</button><button class="btn" id="acct-out">Log out</button><button class="btn bad" id="acct-del">Delete account</button></div>
  </section>`;
}

export function bindAccountSection(root, { onLogout }) {
  root.querySelectorAll("[data-auth]").forEach((b) => (b.onclick = () => openAuth(b.dataset.auth)));
  const q = (id) => root.querySelector("#" + id);
  if (!q("acct-sync")) return;
  q("acct-sync").onclick = () => push();
  q("acct-name").onclick = async () => {
    const v = await askForm("Change name", [{ name: "name", label: "Name", value: ACCOUNT.user.name, autocomplete: "name" }], "Save");
    if (!v || !v.name.trim()) return;
    try { ACCOUNT.user = (await api("me", { method: "PATCH", body: { name: v.name.trim() } })).user; hooks.toast("Name updated", "good"); hooks.onChange(); }
    catch (e) { hooks.toast(esc(e.message), "bad"); }
  };
  q("acct-pw").onclick = async () => {
    const v = await askForm("Change password", [
      { name: "cur", label: "Current password", type: "password", autocomplete: "current-password" },
      { name: "next", label: "New password (8+ characters, a letter and a number)", type: "password", autocomplete: "new-password" },
      { name: "again", label: "Confirm new password", type: "password", autocomplete: "new-password" },
    ], "Change password");
    if (!v) return;
    if (v.next !== v.again) return hooks.toast("New passwords don't match.", "bad");
    try { await api("me", { method: "PATCH", body: { currentPassword: v.cur, newPassword: v.next } }); hooks.toast("Password changed. Other devices were logged out.", "good"); }
    catch (e) { hooks.toast(esc(e.message), "bad"); }
  };
  q("acct-out").onclick = async () => {
    await push();
    await api("logout", { method: "POST" }).catch(() => {});
    ACCOUNT.user = null;
    const wipe = confirm("Logged out. Also remove your attendance data from this device? (Choose Cancel to keep it here.)");
    onLogout(wipe);
  };
  q("acct-del").onclick = async () => {
    const v = await askForm("Delete account?", [{ name: "pw", label: "This permanently deletes your account and the copy saved online. Enter your password to confirm.", type: "password", autocomplete: "current-password" }], "Delete my account", true);
    if (!v || !v.pw) return;
    try { await api("me", { method: "DELETE", body: { password: v.pw } }); ACCOUNT.user = null; hooks.toast("Account deleted. Your data is still on this device.", "good"); hooks.onChange(); }
    catch (e) { hooks.toast(esc(e.message), "bad"); }
  };
}

export function accountChipHTML() {
  const u = ACCOUNT.user;
  if (u) return `<button class="acct-chip" data-go="settings" title="@${esc(u.username)}"><span class="avatar sm">${esc(u.name.trim()[0] || "?").toUpperCase()}</span><span class="acct-name">${esc(u.name.split(" ")[0])}</span></button>`;
  if (ACCOUNT.available === false) return "";
  return `<button class="acct-chip" data-auth="login">Log in</button>`;
}
