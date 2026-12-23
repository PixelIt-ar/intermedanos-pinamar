// Qué ofrece cada lugar: el listado (tabla ofertas) y lo que marcó cada titular (ofertas_lugar).
// Los tipos y la clave para no repetir están en src/js/datos/ofertas.js, compartidos con la página.

import { TIPOS_OFERTA, claveOferta } from '../js/datos/ofertas.js';
import { ahora, anotar, fail, json, limite, txt } from './util.js';

const MAX_POR_LUGAR = 40;
const MAX_NUEVAS = 8;
// Lo que se ve: lo de los lugares publicados (los de la guía no tienen fila en lugares) y no lo de un lugar nuevo sin aprobar
const VISIBLES = "SELECT ol.lugar, ol.oferta FROM ofertas_lugar ol LEFT JOIN lugares l ON l.id = ol.lugar WHERE l.id IS NULL OR l.estado = 'publicado'";

function nombreOferta(v) {
  const s = txt(v, 40);
  if (s.length < 3) fail('Escribí lo que ofrecés con al menos 3 letras.');
  if (!/^[\p{L}\p{N} .,'&()/+-]+$/u.test(s) || /https?:|www\./i.test(s)) fail('Usá solo letras y números en «' + s + '».');
  return s[0].toUpperCase() + s.slice(1);
}

// Para el pedido que guarda la ficha: lo que marcó (ofrece: ids del listado) y lo que agregó (nuevas: { tipo, nombre }).
// Devuelve las consultas para sumar al mismo batch, o [] si el pedido no trae la sección.
export async function guardarOfertas(db, u, lugar, b) {
  if (!Array.isArray(b.ofrece) && !Array.isArray(b.nuevas)) return [];
  const ids = [...new Set((Array.isArray(b.ofrece) ? b.ofrece : []).map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  const crudas = Array.isArray(b.nuevas) ? b.nuevas : [];
  if (crudas.length > MAX_NUEVAS) fail('Podés agregar hasta ' + MAX_NUEVAS + ' cosas nuevas por vez.');
  const nuevas = crudas.map((x) => {
    const tipo = String(x?.tipo);
    if (!Object.hasOwn(TIPOS_OFERTA, tipo)) fail('Elegí el tipo de lo que agregás.');
    const nombre = nombreOferta(x?.nombre);
    return { tipo, nombre, clave: claveOferta(nombre) };
  });
  if (ids.length + nuevas.length > MAX_POR_LUGAR) fail('Marcá hasta ' + MAX_POR_LUGAR + ': las que más te identifican.');
  if (nuevas.length) {
    await limite(db, 'oferta:' + u.id, 20, 1440);
    await anotar(db, 'oferta:' + u.id);
  }
  const t = ahora();
  return [
    db.prepare('DELETE FROM ofertas_lugar WHERE lugar = ?').bind(lugar),
    // Si ya existe con otro nombre ("ostra" y "Ostras") se usa la que estaba
    ...nuevas.map((x) => db.prepare('INSERT INTO ofertas (tipo, nombre, clave, usuario, creado) VALUES (?,?,?,?,?) ON CONFLICT(clave) DO NOTHING').bind(x.tipo, x.nombre, x.clave, u.id, t)),
    ...ids.map((id) => db.prepare('INSERT OR IGNORE INTO ofertas_lugar (lugar, oferta) SELECT ?, id FROM ofertas WHERE id = ?').bind(lugar, id)),
    ...nuevas.map((x) => db.prepare('INSERT OR IGNORE INTO ofertas_lugar (lugar, oferta) SELECT ?, id FROM ofertas WHERE clave = ?').bind(lugar, x.clave)),
  ];
}

// Para GET /api/lugares: el listado (el inicial y lo que usa algún lugar publicado, con cuántos lo ofrecen)
// y qué ofrece cada lugar
export function consultasPublicas(db) {
  return [
    db.prepare('SELECT o.id, o.tipo, o.nombre, COUNT(v.lugar) n FROM ofertas o LEFT JOIN (' + VISIBLES + ') v ON v.oferta = o.id GROUP BY o.id HAVING o.inicial = 1 OR n > 0'),
    db.prepare(VISIBLES),
  ];
}
export function armarPublicas(lista, marcas) {
  const ofertas = lista.results.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const porLugar = {};
  for (const m of marcas.results) (porLugar[m.lugar] ||= []).push(m.oferta);
  return { ofertas, porLugar };
}

export async function ofreceDe(db, lugar) {
  const r = await db.prepare('SELECT oferta FROM ofertas_lugar WHERE lugar = ?').bind(lugar).all();
  return r.results.map((x) => x.oferta);
}

// ---------------------------------------------------------------- administración
export async function agregadas(db) {
  const r = await db.prepare('SELECT o.id, o.tipo, o.nombre, o.creado, u.nombre quien, (SELECT COUNT(*) FROM ofertas_lugar WHERE oferta = o.id) n FROM ofertas o LEFT JOIN usuarios u ON u.id = o.usuario WHERE o.inicial = 0 ORDER BY o.creado DESC LIMIT 80').all();
  return r.results;
}
export async function borrarOferta(db, id) {
  const r = await db.batch([
    db.prepare('DELETE FROM ofertas_lugar WHERE oferta = ?').bind(id),
    db.prepare('DELETE FROM ofertas WHERE id = ?').bind(id),
  ]);
  if (!r[1].meta.changes) fail('Eso ya no está en el listado.', 404);
  return json({ ok: true });
}
