// Lugares: lo que cambiaron sus titulares, los nuevos, los pedidos de titularidad y su aprobación.

import { FULL_GUIA_DATA } from '../js/datos/lugares.js';
import { agregadas, armarPublicas, consultasPublicas, guardarOfertas, ofreceDe } from './ofertas.js';
import { ahora, anotar, fail, fono, instagram, json, limite, parse, txt, webUrl } from './util.js';

const RUBROS = ['parador', 'restaurante', 'cafe', 'bar', 'alojamiento', 'guarderia', 'gomeria', 'supermercado', 'estacion', 'actividad', 'cultura', 'servicio'];
const LOCALIDADES = { pinamar: 'Pinamar', ostende: 'Ostende', valeria: 'Valeria del Mar', carilo: 'Cariló' };
const fijo = (id) => FULL_GUIA_DATA.find((x) => x.id === id);

// La ficha completa de un lugar: la de la guía con los cambios del titular encima
export async function lugarDe(db, id) {
  const f = await db.prepare('SELECT * FROM lugares WHERE id = ?').bind(id).first();
  const base = fijo(id);
  if (!f && !base) return null;
  return { ...(base || {}), ...(f ? parse(f.datos, {}) : {}), id, estado: f ? f.estado : 'publicado', nuevo: !!f?.nuevo, reservas: !!f?.reservas };
}
export async function esTitular(db, usuario, lugar) {
  return !!(await db.prepare("SELECT 1 FROM titulares WHERE usuario = ? AND lugar = ? AND estado = 'aprobado'").bind(usuario, lugar).first());
}

// Para todos: lo que la página suma a su listado, con qué ofrece cada lugar y el listado de ofertas
export async function publicos(db) {
  const [l, t, lista, marcas] = await db.batch([
    db.prepare("SELECT id, datos, nuevo, reservas FROM lugares WHERE estado = 'publicado'"),
    db.prepare("SELECT DISTINCT lugar FROM titulares WHERE estado = 'aprobado'"),
    ...consultasPublicas(db),
  ]);
  const { ofertas, porLugar } = armarPublicas(lista, marcas);
  const lugares = l.results.map((x) => ({ ...parse(x.datos, {}), id: x.id, nuevo: !!x.nuevo, reservas: !!x.reservas, ofrece: porLugar[x.id] || [] }));
  // Un lugar de la guía que solo marcó ofertas
  for (const id of Object.keys(porLugar)) if (!lugares.some((x) => x.id === id) && fijo(id)) lugares.push({ id, ofrece: porLugar[id] });
  return json({ lugares, verificados: t.results.map((x) => x.lugar), ofertas });
}

function editable(b) {
  const d = { info: txt(b.info, 300), horario: txt(b.horario, 120), wa: fono(b.wa, 'WhatsApp'), tel: fono(b.tel), ig: instagram(b.ig), web: webUrl(b.web) };
  const la = Number(b.lat), lo = Number(b.lng);
  if (b.lat && b.lng) {
    if (!(la > -37.3 && la < -36.9 && lo > -57.1 && lo < -56.7)) fail('El punto del mapa quedó fuera del partido de Pinamar.');
    d.lat = Math.round(la * 1e5) / 1e5;
    d.lng = Math.round(lo * 1e5) / 1e5;
    d.approx = false;
  }
  return d;
}
const codigo = () => String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000));

function pedirTitularidad(db, u, lugar, b) {
  const cargo = txt(b.cargo, 60), tel = fono(b.telContacto, 'teléfono de contacto');
  if (cargo.length < 3) fail('Contanos qué sos del lugar: dueño, encargada, gerente…');
  if (!tel) fail('Dejanos un teléfono para validar que el lugar es tuyo.');
  return db.prepare('INSERT INTO titulares (lugar, usuario, cargo, tel, codigo, creado) VALUES (?,?,?,?,?,?)').bind(lugar, u.id, cargo, tel, codigo(), ahora());
}

export async function reclamar(db, u, b) {
  const id = txt(b.lugar, 12);
  const l = await lugarDe(db, id);
  if (!l || l.estado !== 'publicado') fail('Elegí tu lugar del listado.');
  const ya = await db.prepare('SELECT estado FROM titulares WHERE usuario = ? AND lugar = ?').bind(u.id, id).first();
  if (ya) fail(ya.estado === 'aprobado' ? 'Ya administrás este lugar.' : ya.estado === 'pendiente' ? 'Ya lo pediste: lo estamos validando.' : 'Ese pedido fue rechazado. Escribinos por WhatsApp.', 409);
  await limite(db, 'titular:' + u.id, 5, 1440);
  const q = pedirTitularidad(db, u, id, b);
  await anotar(db, 'titular:' + u.id);
  await q.run();
  return json({ ok: true }, 201);
}

export async function crear(db, u, b) {
  const name = txt(b.name, 80), addr = txt(b.addr, 120), cat = String(b.cat), loc = String(b.localidad);
  if (name.length < 2) fail('Escribí el nombre del lugar.');
  if (!RUBROS.includes(cat)) fail('Elegí el rubro.');
  if (!Object.hasOwn(LOCALIDADES, loc)) fail('Elegí la localidad.');
  if (addr.length < 4) fail('Escribí la dirección.');
  const d = { cat, name, addr: addr + ', ' + LOCALIDADES[loc], localidad: loc, ...editable(b) };
  if (!(d.wa || d.tel || d.ig || d.web)) fail('Sumá al menos un contacto: WhatsApp, teléfono, Instagram o web.');
  await limite(db, 'titular:' + u.id, 5, 1440);
  const max = await db.prepare('SELECT COALESCE(MAX(CAST(SUBSTR(id, 2) AS INTEGER)), 0) n FROM lugares WHERE nuevo = 1').first();
  const id = 'n' + (max.n + 1);
  const q = pedirTitularidad(db, u, id, b);
  const ofertas = await guardarOfertas(db, u, id, b);
  await anotar(db, 'titular:' + u.id);
  await db.batch([db.prepare("INSERT INTO lugares (id, nuevo, estado, datos, actualizado) VALUES (?, 1, 'pendiente', ?, ?)").bind(id, JSON.stringify(d), ahora()), q, ...ofertas]);
  return json({ ok: true, id }, 201);
}

export async function editar(db, u, id, b) {
  if (!(await esTitular(db, u.id, id))) fail('No administrás este lugar.', 403);
  const f = await db.prepare('SELECT datos FROM lugares WHERE id = ?').bind(id).first();
  const datos = JSON.stringify({ ...(f ? parse(f.datos, {}) : {}), ...editable(b) });
  const ofertas = await guardarOfertas(db, u, id, b);
  await db.batch([
    db.prepare("INSERT INTO lugares (id, estado, datos, reservas, actualizado) VALUES (?1, 'publicado', ?2, ?3, ?4) ON CONFLICT(id) DO UPDATE SET datos = ?2, reservas = ?3, actualizado = ?4")
      .bind(id, datos, b.reservas === true ? 1 : 0, ahora()),
    ...ofertas,
  ]);
  return json({ ok: true });
}

export async function misLugares(db, u) {
  const t = await db.prepare('SELECT lugar, estado, codigo FROM titulares WHERE usuario = ? ORDER BY creado').bind(u.id).all();
  return Promise.all(t.results.map(async (x) => {
    const p = x.estado === 'aprobado' ? await db.prepare("SELECT COUNT(*) n FROM reservas WHERE lugar = ? AND estado = 'pendiente'").bind(x.lugar).first() : { n: 0 };
    return { ...(await lugarDe(db, x.lugar)), titular: x.estado, codigo: x.estado === 'pendiente' ? x.codigo : '', pendientes: p.n, ofrece: await ofreceDe(db, x.lugar) };
  }));
}

// ---------------------------------------------------------------- aprobación (administración)
export async function pendientes(db) {
  const t = await db.prepare("SELECT t.*, u.nombre, u.email FROM titulares t JOIN usuarios u ON u.id = t.usuario WHERE t.estado = 'pendiente' ORDER BY t.creado").all();
  return json({
    pedidos: await Promise.all(t.results.map(async (x) => ({
      id: x.id, cargo: x.cargo, tel: x.tel, codigo: x.codigo, nombre: x.nombre, email: x.email, creado: x.creado,
      lugar: await lugarDe(db, x.lugar),
      oficial: fijo(x.lugar) || null, // el contacto publicado en la guía, no el que escribió quien pide
      conTitular: !!(await db.prepare("SELECT 1 FROM titulares WHERE lugar = ? AND estado = 'aprobado'").bind(x.lugar).first()),
    }))),
    ofertas: await agregadas(db), // lo que sumaron los titulares al listado, para revisarlo
  });
}
export async function resolver(db, id, b) {
  const t = await db.prepare("SELECT * FROM titulares WHERE id = ? AND estado = 'pendiente'").bind(id).first();
  if (!t) fail('Ese pedido ya se resolvió.', 404);
  const si = b.aprobar === true;
  await db.batch([
    db.prepare('UPDATE titulares SET estado = ?, resuelto = ? WHERE id = ?').bind(si ? 'aprobado' : 'rechazado', ahora(), id),
    db.prepare("UPDATE lugares SET estado = ?, actualizado = ? WHERE id = ? AND nuevo = 1 AND estado = 'pendiente'").bind(si ? 'publicado' : 'rechazado', ahora(), t.lugar),
  ]);
  return json({ ok: true });
}
