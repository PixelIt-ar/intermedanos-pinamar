// Pedidos de reserva: la persona pide, el titular del lugar confirma o rechaza.

import { esTitular, lugarDe } from './lugares.js';
import { ahora, anotar, fail, fono, hoy, json, limite, txt } from './util.js';

const valida = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(Date.parse(f)) && new Date(f + 'T12:00:00Z').toISOString().slice(0, 10) === f;

export async function pedir(db, u, b) {
  const l = await lugarDe(db, txt(b.lugar, 12));
  if (!l || l.estado !== 'publicado' || !l.reservas) fail('Este lugar no recibe reservas desde la app. Usá su contacto directo.');
  const noches = l.cat === 'alojamiento';
  const desde = String(b.desde || ''), hasta = noches ? String(b.hasta || '') : '', hora = noches ? '' : String(b.hora || '');
  const personas = Number(b.personas), nombre = txt(b.nombre, 80), tel = fono(b.tel);
  const tope = new Date(Date.now() + 400 * 864e5).toISOString().slice(0, 10);
  if (!valida(desde) || desde < hoy() || desde > tope) fail(noches ? 'Elegí el día de llegada.' : 'Elegí el día.');
  if (noches && (!valida(hasta) || hasta <= desde || hasta > tope)) fail('Elegí el día de salida, posterior al de llegada.');
  if (!noches && !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) fail('Elegí el horario.');
  if (!Number.isInteger(personas) || personas < 1 || personas > 60) fail('Decinos cuántas personas son.');
  if (nombre.length < 2) fail('Escribí a nombre de quién va la reserva.');
  if (!tel) fail('Dejá un teléfono para que el lugar te pueda contactar.');
  await limite(db, 'reserva:' + u.id, 15, 1440);
  await anotar(db, 'reserva:' + u.id);
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const codigo = 'IP-' + [...crypto.getRandomValues(new Uint8Array(6))].map((n) => abc[n % abc.length]).join('');
  await db.prepare('INSERT INTO reservas (codigo, lugar, usuario, nombre, tel, desde, hasta, hora, personas, nota, creado, actualizado) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(codigo, l.id, u.id, nombre, tel, desde, hasta, hora, personas, txt(b.nota, 300), ahora(), ahora()).run();
  return json({ ok: true, codigo, lugar: { id: l.id, name: l.name, wa: l.wa || '' } }, 201);
}

export async function mias(db, u) {
  const r = await db.prepare('SELECT id, codigo, lugar, nombre, tel, desde, hasta, hora, personas, nota, estado, respuesta FROM reservas WHERE usuario = ? ORDER BY desde DESC, id DESC LIMIT 100').bind(u.id).all();
  const fichas = {};
  for (const x of r.results) fichas[x.lugar] ??= await lugarDe(db, x.lugar);
  return r.results.map((x) => ({ ...x, lugarNombre: fichas[x.lugar]?.name || 'Lugar dado de baja', lugarWa: fichas[x.lugar]?.wa || '' }));
}

export async function delLugar(db, u, lugar) {
  if (!(await esTitular(db, u.id, lugar))) fail('No administrás este lugar.', 403);
  const r = await db.prepare("SELECT id, codigo, nombre, tel, desde, hasta, hora, personas, nota, estado, respuesta, creado FROM reservas WHERE lugar = ? ORDER BY (estado = 'pendiente') DESC, desde DESC, id DESC LIMIT 200").bind(lugar).all();
  return json({ reservas: r.results });
}

// Titular: confirma o rechaza lo pendiente y puede cancelar lo confirmado. La persona solo cancela lo suyo.
export async function cambiar(db, u, id, b) {
  const r = await db.prepare('SELECT * FROM reservas WHERE id = ?').bind(id).first();
  const titular = r && (await esTitular(db, u.id, r.lugar)), suya = r && r.usuario === u.id;
  if (!titular && !suya) fail('No encontramos esa reserva.', 404);
  const a = String(b.estado);
  const puede = (titular && ((r.estado === 'pendiente' && ['confirmada', 'rechazada'].includes(a)) || (r.estado === 'confirmada' && a === 'cancelada')))
    || (suya && ['pendiente', 'confirmada'].includes(r.estado) && a === 'cancelada');
  if (!puede) fail('La reserva ya está ' + r.estado + '. Actualizá la página.', 409);
  // El estado anterior va en el WHERE: si cambió mientras tanto, no se pisa
  const w = await db.prepare('UPDATE reservas SET estado = ?, respuesta = ?, actualizado = ? WHERE id = ? AND estado = ?')
    .bind(a, titular ? txt(b.respuesta, 300) : r.respuesta, ahora(), id, r.estado).run();
  if (!w.meta.changes) fail('La reserva cambió recién. Actualizá la página.', 409);
  return json({ ok: true });
}
