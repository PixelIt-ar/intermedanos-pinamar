// Respuestas, validación, claves, sesiones y límite de intentos de la API.

export class Resp extends Error { constructor(r) { super('respuesta'); this.r = r; } }
export const json = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
export const fail = (error, s = 400) => { throw new Resp(json({ error }, s)); };

export const ahora = () => new Date().toISOString();
export const hoy = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' });
export const txt = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
export const parse = (s, def) => { try { return JSON.parse(s); } catch { return def; } };

// Teléfono argentino en 10 dígitos, como en la guía: saca +54, 9, 0 y 15. '' si está vacío.
export function fono(v, campo = 'teléfono') {
  let d = String(v ?? '').replace(/\D/g, '');
  if (!d) return '';
  if (d.length > 10 && d.startsWith('54')) d = d.slice(2);
  if (d.length > 10 && d.startsWith('9')) d = d.slice(1);
  d = d.replace(/^0+/, '');
  if (d.length === 12) {
    for (const n of [2, 3, 4]) if (d.slice(n, n + 2) === '15') { d = d.slice(0, n) + d.slice(n + 2); break; }
  }
  if (d.length !== 10) fail('Revisá el ' + campo + ': escribilo con código de área, por ejemplo 2254 48 1234.');
  return d;
}
export function webUrl(v) {
  let s = txt(v, 200);
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  let u;
  try { u = new URL(s); } catch { fail('Revisá la dirección web.'); }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) fail('Revisá la dirección web.');
  return u.href;
}
export function instagram(v) {
  const s = txt(v, 120).replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
  if (s && !/^[\w.]{1,30}$/.test(s)) fail('Revisá el usuario de Instagram.');
  return s;
}

// ---------------------------------------------------------------- claves y sesiones
const ITER = 100000; // el máximo que permite Workers
const DIAS = 30;
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b)));
const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const bytes = (s) => new TextEncoder().encode(s);
async function derivar(clave, salt) {
  const k = await crypto.subtle.importKey('raw', bytes(clave), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, k, 256));
}
export async function hashClave(clave) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { salt: b64(salt), hash: await derivar(clave, salt) };
}
// Compara los SHA-256 para no filtrar por tiempo en qué letra difieren
export async function iguales(a, b) {
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest('SHA-256', bytes(String(s)))));
  return crypto.subtle.timingSafeEqual(x, y);
}
// Sin usuario se calcula igual: así la demora no delata qué correos tienen cuenta
export async function claveOk(clave, u) {
  const h = await derivar(clave, u ? deB64(u.salt) : new Uint8Array(16));
  return (await iguales(h, u ? u.hash : '')) && !!u;
}
const sha = async (s) => b64(await crypto.subtle.digest('SHA-256', bytes(s)));
const galleta = (v, seg) => `sid=${v}; Path=/; Max-Age=${seg}; HttpOnly; Secure; SameSite=Lax`;
const sid = (req) => /(?:^|;\s*)sid=([^;]+)/.exec(req.headers.get('cookie') || '')?.[1] || '';

export async function abrirSesion(db, usuario) {
  const token = b64(crypto.getRandomValues(new Uint8Array(32))).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' })[c]);
  await db.batch([
    db.prepare('DELETE FROM sesiones WHERE vence < ?').bind(Date.now()),
    db.prepare('INSERT INTO sesiones (token, usuario, vence) VALUES (?,?,?)').bind(await sha(token), usuario, Date.now() + DIAS * 864e5),
  ]);
  return { 'set-cookie': galleta(token, DIAS * 86400) };
}
export async function cerrarSesion(req, db) {
  const t = sid(req);
  if (t) await db.prepare('DELETE FROM sesiones WHERE token = ?').bind(await sha(t)).run();
  return { 'set-cookie': galleta('', 0) };
}
export async function usuarioDe(req, db) {
  const t = sid(req);
  if (!t) return null;
  return db.prepare('SELECT u.* FROM sesiones s JOIN usuarios u ON u.id = s.usuario WHERE s.token = ? AND s.vence > ?').bind(await sha(t), Date.now()).first();
}

// ---------------------------------------------------------------- límite de intentos
export async function limite(db, k, max, minutos) {
  const desde = Date.now() - minutos * 6e4;
  const r = await db.prepare('SELECT COUNT(*) n FROM intentos WHERE k = ? AND t > ?').bind(k, desde).first();
  if (r.n >= max) fail('Demasiados intentos. Esperá un rato y probá de nuevo.', 429);
}
export async function anotar(db, k) {
  await db.batch([
    db.prepare('INSERT INTO intentos (k, t) VALUES (?,?)').bind(k, Date.now()),
    db.prepare('DELETE FROM intentos WHERE t < ?').bind(Date.now() - 864e5),
  ]);
}
