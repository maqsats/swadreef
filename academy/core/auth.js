/*
 * Who is who: sign-in, sessions, invitations and passwords.
 *
 * There is no open registration. A teacher adds a person and gives her a personal link; the link opens once,
 * and she chooses a password. The same kind of link replaces a forgotten password.
 *
 * Only hashes of session and invitation tokens are stored. Guessing is slowed down in three ways: per account from
 * one address, per address, and per account overall.
 */
import { DAY, Fail, login as loginOf, MINUTE, newToken, phone as phoneOf, sha256, text } from './lib.js';

const SESSION = 60 * DAY;
const INVITE = 14 * DAY;
const RESET = 3 * DAY;
const WINDOW = 15 * MINUTE;
const LIMITS = { pair: 8, ip: 60, account: 40 };
const COMMON = ['12345678', '123456789', '1234567890', '87654321', '11111111', '00000000', 'password', 'qwertyui', 'qwerty123', 'йцукенгш'];

/* ───── slowing down guesses ───── */
const attemptKeys = (login, ip) => ({ pair: `pair:${login}:${ip}`, ip: `ip:${ip}`, account: `account:${login}` });

const checkAttempts = (ctx, keys) => {
  for (const [kind, key] of Object.entries(keys)) {
    const row = ctx.db.get('SELECT count, until FROM attempts WHERE key = ?', key);
    if (row && row.until > ctx.now && row.count >= LIMITS[kind])
      throw new Fail(429, 'too_many', { minutes: Math.ceil((row.until - ctx.now) / MINUTE) });
  }
};
const countAttempt = (ctx, keys) => {
  for (const key of Object.values(keys))
    ctx.db.run(
      `INSERT INTO attempts (key, count, until) VALUES (?1, 1, ?2)
       ON CONFLICT (key) DO UPDATE SET count = CASE WHEN until > ?3 THEN count + 1 ELSE 1 END,
                                       until = CASE WHEN until > ?3 THEN until ELSE ?2 END`,
      key,
      ctx.now + WINDOW,
      ctx.now,
    );
};

/* ───── sessions ───── */
export const startSession = async (ctx, userId) => {
  const token = newToken();
  ctx.db.run(
    'INSERT INTO sessions (id, user_id, created_at, seen_at, expires_at) VALUES (?, ?, ?, ?, ?)',
    await sha256(token),
    userId,
    ctx.now,
    ctx.now,
    ctx.now + SESSION,
  );
  ctx.setSession(token, SESSION);
};

/** The signed-in person behind a cookie, or null. */
export const holderOf = async (ctx, token) => {
  if (!token) return null;
  const id = await sha256(token);
  const row = ctx.db.get(
    `SELECT u.*, s.seen_at FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id = ? AND s.expires_at > ? AND u.archived_at IS NULL`,
    id,
    ctx.now,
  );
  return row ? { ...row, session: id } : null;
};

/** The same for a request of hers: using the academy keeps the session alive. */
export const userOf = async (ctx, token) => {
  const row = await holderOf(ctx, token);
  if (!row) return null;
  if (ctx.now - row.seen_at > DAY) {
    ctx.db.run('UPDATE sessions SET seen_at = ?, expires_at = ? WHERE id = ?', ctx.now, ctx.now + SESSION, row.session);
    ctx.setSession(token, SESSION);
  }
  return row;
};

/* ───── passwords ───── */
const newPassword = (v, login) => {
  if (typeof v !== 'string' || v.length < 8) throw new Fail(400, 'password_short', { field: 'password' });
  if (v.length > 200) throw new Fail(400, 'invalid', { field: 'password' });
  if (COMMON.includes(v.toLowerCase()) || v === login || /^(.)\1+$/.test(v)) throw new Fail(400, 'password_weak', { field: 'password' });
  return v;
};

/* ───── invitations ───── */

/** A fresh personal link for someone. The previous one stops working. Returns the token that goes into the link. */
export const createInvite = async (ctx, user) => {
  const token = newToken();
  ctx.db.run(
    `INSERT INTO invites (id, user_id, expires_at) VALUES (?1, ?2, ?3)
     ON CONFLICT (user_id) DO UPDATE SET id = ?1, expires_at = ?3`,
    await sha256(token),
    user.id,
    ctx.now + (user.password ? RESET : INVITE),
  );
  return token;
};

const inviteOf = async (ctx, token) => {
  if (typeof token !== 'string' || token.length > 100) throw new Fail(404, 'invite_gone');
  const row = ctx.db.get(
    `SELECT u.* FROM invites i JOIN users u ON u.id = i.user_id
     WHERE i.id = ? AND i.expires_at > ? AND u.archived_at IS NULL`,
    await sha256(token.trim()),
    ctx.now,
  );
  if (!row) throw new Fail(404, 'invite_gone');
  return row;
};

export const routes = [
  [
    'POST /login',
    async (ctx) => {
      const login = loginOf(ctx.body.login);
      const password = typeof ctx.body.password === 'string' ? ctx.body.password : '';
      if (!login) throw new Fail(400, 'login_format', { field: 'login' });
      if (!password) throw new Fail(400, 'invalid', { field: 'password' });
      const keys = attemptKeys(login, ctx.ip);
      checkAttempts(ctx, keys);
      const user = ctx.db.get('SELECT * FROM users WHERE login = ?', login);
      /* counted before the slow check, so many guesses sent at once cannot slip past the limit together */
      countAttempt(ctx, keys);
      /* an unknown login takes as long as a wrong password: the answer does not tell who studies here */
      const ok = await ctx.passwords.verify(password, user?.password ?? null);
      if (!ok || !user || user.archived_at) throw new Fail(401, 'wrong_login');
      ctx.db.run('DELETE FROM attempts WHERE key IN (?, ?)', keys.pair, keys.account);
      await startSession(ctx, user.id);
      return { role: user.role };
    },
    { open: true },
  ],
  [
    'POST /logout',
    (ctx) => {
      if (ctx.user) ctx.db.run('DELETE FROM sessions WHERE id = ?', ctx.user.session);
      ctx.setSession(null);
      return {};
    },
    { open: true },
  ],
  [
    'POST /invite',
    async (ctx) => {
      const user = await inviteOf(ctx, ctx.body.token);
      return {
        name: user.name,
        role: user.role,
        login: user.login ?? user.phone,
        reset: Boolean(user.password),
        /* somebody else is signed in in this browser: she is told before the link is used up */
        instead: ctx.user && ctx.user.id !== user.id ? ctx.user.name : null,
      };
    },
    { open: true },
  ],
  [
    'POST /invite/accept',
    async (ctx) => {
      const user = await inviteOf(ctx, ctx.body.token);
      const reset = Boolean(user.password);
      const name = reset ? user.name : text(ctx.body.name, 'name', { min: 1, max: 80 });
      const login = reset ? user.login : loginOf(ctx.body.login);
      if (!login) throw new Fail(400, 'login_format', { field: 'login' });
      const taken = () => ctx.db.get('SELECT 1 FROM users WHERE login = ? AND id <> ? AND archived_at IS NULL', login, user.id);
      if (taken()) throw new Fail(409, 'login_taken', { field: 'login' });
      const password = await ctx.passwords.hash(newPassword(ctx.body.password, login));
      ctx.db.tx(() => {
        /* the same link may have been used while the password was being hashed */
        const used = ctx.db.run('DELETE FROM invites WHERE user_id = ? AND expires_at > ?', user.id, ctx.now).changes === 0;
        if (used) throw new Fail(404, 'invite_gone');
        if (taken()) throw new Fail(409, 'login_taken', { field: 'login' });
        /* an account in the archive gives its phone up; brought back, it is opened with a new link */
        ctx.db.run('UPDATE users SET login = NULL, password = NULL WHERE login = ? AND archived_at IS NOT NULL', login);
        ctx.db.run(
          "UPDATE users SET name = ?1, login = ?2, password = ?3, phone = CASE WHEN phone = '' AND ?2 NOT LIKE '%@%' THEN ?2 ELSE phone END WHERE id = ?4",
          name,
          login,
          password,
          user.id,
        );
        ctx.db.run('DELETE FROM sessions WHERE user_id = ?', user.id);
        ctx.db.run('DELETE FROM attempts WHERE key = ? OR key = ?', `account:${login}`, `pair:${login}:${ctx.ip}`);
      });
      await startSession(ctx, user.id);
      return { role: user.role };
    },
    { open: true },
  ],
  [
    'POST /password',
    async (ctx) => {
      /* looked at first: a new password that is too short is not a guess at the old one */
      const next = newPassword(ctx.body.password, ctx.user.login);
      const current = typeof ctx.body.current === 'string' ? ctx.body.current : '';
      const keys = attemptKeys(ctx.user.login, ctx.ip);
      checkAttempts(ctx, keys);
      countAttempt(ctx, keys);
      if (!(await ctx.passwords.verify(current, ctx.user.password))) throw new Fail(400, 'wrong_password', { field: 'current' });
      const password = await ctx.passwords.hash(next);
      ctx.db.tx(() => {
        ctx.db.run('UPDATE users SET password = ? WHERE id = ?', password, ctx.user.id);
        ctx.db.run('DELETE FROM sessions WHERE user_id = ? AND id <> ?', ctx.user.id, ctx.user.session);
        ctx.db.run('DELETE FROM attempts WHERE key IN (?, ?)', keys.pair, keys.account);
      });
      return {};
    },
  ],
  [
    'POST /logout-others',
    (ctx) => ({ closed: ctx.db.run('DELETE FROM sessions WHERE user_id = ? AND id <> ?', ctx.user.id, ctx.user.session).changes }),
  ],
  [
    'PATCH /me',
    (ctx) => {
      const { name, phone } = ctx.body;
      if (name !== undefined) ctx.db.run('UPDATE users SET name = ? WHERE id = ?', text(name, 'name', { min: 1, max: 80 }), ctx.user.id);
      if (phone !== undefined) ctx.db.run('UPDATE users SET phone = ? WHERE id = ?', phoneOf(phone, 'phone'), ctx.user.id);
      return {};
    },
  ],
];
