// API de la app: /api/... (el resto lo sirve Cloudflare desde dist/).
// Los pedidos que escriben exigen el encabezado x-req: un formulario de otro sitio no lo puede mandar (CSRF).

import { crear, editar, misLugares, pendientes, publicos, reclamar, resolver } from './lugares.js';
import { borrarOferta } from './ofertas.js';
import { cambiar, delLugar, mias, pedir } from './reservas.js';
import { abrirSesion, ahora, anotar, cerrarSesion, claveOk, fail, fono, hashClave, hoy, iguales, json, limite, parse, Resp, txt, usuarioDe } from './util.js';

const MAX = 60000; // letras por pedido
const correo = (v) => txt(v, 120).toLowerCase();

export async function api(req, env, url) {
  try {
    return await rutas(req, env, url);
  } catch (e) {
    if (e instanceof Resp) return e.r;
    console.error(JSON.stringify({ error: e?.message, stack: e?.stack, ruta: url.pathname, metodo: req.method }));
    return json({ error: 'Tuvimos un problema. Probá de nuevo en un rato.' }, 500);
  }
}

async function cuerpo(req, url) {
  const o = req.headers.get('origin');
  if (req.headers.get('x-req') !== '1' || (o && o !== url.origin)) fail('Pedido no válido.', 403);
  if (Number(req.headers.get('content-length') || 0) > MAX) fail('El pedido es demasiado grande.', 413);
  const t = await req.text();
  if (t.length > MAX) fail('El pedido es demasiado grande.', 413);
  const b = t ? parse(t, null) : {};
  if (!b || typeof b !== 'object' || Array.isArray(b)) fail('Pedido no válido.');
  return b;
}

async function rutas(req, env, url) {
  const db = env.DB, m = req.method, p = url.pathname.slice(4);
  if (p === '/health') return json({ ok: true, app: 'intermedanos-pinamar' });
  const b = m === 'GET' || m === 'HEAD' ? null : await cuerpo(req, url);
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  const es = (ruta, metodo) => p === ruta && m === metodo;

  if (es('/lugares', 'GET')) return publicos(db);
  if (es('/registro', 'POST')) return registro(db, b, ip);
  if (es('/ingresar', 'POST')) return ingresar(db, b, ip);
  if (es('/salir', 'POST')) return json({ ok: true }, 200, await cerrarSesion(req, db));

  const u = await usuarioDe(req, db);
  if (es('/yo', 'GET')) return json({ yo: u ? await ficha(db, u) : null });
  if (!u) fail('Ingresá a tu cuenta.', 401);

  if (es('/yo', 'DELETE')) return borrarCuenta(req, db, u, b);
  if (es('/yo/dia', 'PUT')) return guardarDia(db, u, b);
  if (es('/lugares/reclamar', 'POST')) return reclamar(db, u, b);
  if (es('/lugares', 'POST')) return crear(db, u, b);
  if (es('/reservas', 'POST')) return pedir(db, u, b);
  let r;
  if (m === 'PUT' && (r = /^\/lugares\/([a-z]\d{1,6})$/.exec(p))) return editar(db, u, r[1], b);
  if (m === 'GET' && (r = /^\/lugares\/([a-z]\d{1,6})\/reservas$/.exec(p))) return delLugar(db, u, r[1]);
  if (m === 'PATCH' && (r = /^\/reservas\/(\d{1,10})$/.exec(p))) return cambiar(db, u, Number(r[1]), b);
  if (es('/admin/activar', 'POST')) return activarAdmin(db, env, u, b, ip);
  if (u.admin && es('/admin/pedidos', 'GET')) return pendientes(db);
  if (u.admin && m === 'POST' && (r = /^\/admin\/pedidos\/(\d{1,10})$/.exec(p))) return resolver(db, Number(r[1]), b);
  if (u.admin && m === 'DELETE' && (r = /^\/admin\/ofertas\/(\d{1,10})$/.exec(p))) return borrarOferta(db, Number(r[1]));
  return fail('No existe.', 404);
}

async function ficha(db, u) {
  return {
    nombre: u.nombre, email: u.email, tel: u.tel, admin: !!u.admin, dia: parse(u.dia, []), guardados: parse(u.guardados, []),
    reservas: await mias(db, u), lugares: await misLugares(db, u),
  };
}

async function registro(db, b, ip) {
  const nombre = txt(b.nombre, 80), email = correo(b.email), tel = fono(b.tel), clave = String(b.clave || '');
  if (nombre.length < 2) fail('Escribí tu nombre.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fail('Revisá el correo.');
  if (clave.length < 8 || clave.length > 200) fail('La contraseña tiene que tener al menos 8 caracteres.');
  if (b.acepta !== true) fail('Para crear la cuenta tenés que aceptar la política de privacidad.');
  await limite(db, 'registro:' + ip, 10, 60);
  await anotar(db, 'registro:' + ip);
  if (await db.prepare('SELECT 1 FROM usuarios WHERE email = ?').bind(email).first()) fail('Ya hay una cuenta con ese correo. Ingresá con tu contraseña.', 409);
  const h = await hashClave(clave);
  const u = await db.prepare('INSERT INTO usuarios (email, nombre, tel, salt, hash, creado) VALUES (?,?,?,?,?,?) RETURNING *').bind(email, nombre, tel, h.salt, h.hash, ahora()).first();
  return json({ yo: await ficha(db, u) }, 201, await abrirSesion(db, u.id));
}

async function ingresar(db, b, ip) {
  const email = correo(b.email), clave = String(b.clave || '').slice(0, 200);
  if (!email || !clave) fail('Escribí tu correo y tu contraseña.');
  await limite(db, 'ingreso:' + email, 8, 15);
  await limite(db, 'ingreso:' + ip, 40, 15);
  const u = await db.prepare('SELECT * FROM usuarios WHERE email = ?').bind(email).first();
  if (!(await claveOk(clave, u))) {
    await anotar(db, 'ingreso:' + email);
    await anotar(db, 'ingreso:' + ip);
    fail('El correo y la contraseña no coinciden.', 401);
  }
  return json({ yo: await ficha(db, u) }, 200, await abrirSesion(db, u.id));
}

async function guardarDia(db, u, b) {
  const si = (re, v, def) => (re.test(v ?? '') ? v : def);
  const dia = (Array.isArray(b.dia) ? b.dia : []).slice(0, 80).map((x) => ({
    id: txt(x?.id, 40), fecha: si(/^\d{4}-\d{2}-\d{2}$/, x?.fecha, ''), time: si(/^\d{2}:\d{2}$/, x?.time, ''),
    title: txt(x?.title, 120), sub: txt(x?.sub, 200), pinId: si(/^[a-z]\d{1,6}$/, x?.pinId, null),
  })).filter((x) => x.title);
  const guardados = (Array.isArray(b.guardados) ? b.guardados : []).slice(0, 100).map((x) => txt(x, 20));
  await db.prepare('UPDATE usuarios SET dia = ?, guardados = ? WHERE id = ?').bind(JSON.stringify(dia), JSON.stringify(guardados), u.id).run();
  return json({ ok: true });
}

// La primera persona administradora se activa con el secreto ADMIN_KEY (npx wrangler secret put ADMIN_KEY)
async function activarAdmin(db, env, u, b, ip) {
  await limite(db, 'admin:' + ip, 5, 60);
  await anotar(db, 'admin:' + ip);
  if (!env.ADMIN_KEY || !(await iguales(b.clave || '', env.ADMIN_KEY))) fail('La clave no es correcta.', 403);
  await db.prepare('UPDATE usuarios SET admin = 1 WHERE id = ?').bind(u.id).run();
  return json({ ok: true });
}

async function borrarCuenta(req, db, u, b) {
  await limite(db, 'ingreso:' + u.email, 8, 15);
  if (!(await claveOk(String(b.clave || ''), u))) {
    await anotar(db, 'ingreso:' + u.email);
    fail('La contraseña no es correcta.', 403);
  }
  const salir = await cerrarSesion(req, db);
  await db.batch([
    // Los pedidos quedan en la agenda del lugar, sin los datos de la persona
    db.prepare("UPDATE reservas SET estado = CASE WHEN estado IN ('pendiente','confirmada') AND desde >= ? THEN 'cancelada' ELSE estado END, nombre = 'Cuenta eliminada', tel = '', nota = '', usuario = NULL WHERE usuario = ?").bind(hoy(), u.id),
    // Sin titular nadie vería los pedidos: el lugar vuelve a ser solo informativo
    db.prepare("UPDATE lugares SET reservas = 0 WHERE id IN (SELECT lugar FROM titulares WHERE usuario = ?1 AND estado = 'aprobado') AND id NOT IN (SELECT lugar FROM titulares WHERE usuario != ?1 AND estado = 'aprobado')").bind(u.id),
    db.prepare('DELETE FROM titulares WHERE usuario = ?').bind(u.id),
    db.prepare('DELETE FROM sesiones WHERE usuario = ?').bind(u.id),
    db.prepare('DELETE FROM usuarios WHERE id = ?').bind(u.id),
  ]);
  return json({ ok: true }, 200, salir);
}
