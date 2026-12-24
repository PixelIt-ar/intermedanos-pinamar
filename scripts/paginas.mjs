// Páginas para buscadores. La app es una sola página con pestañas que arma JavaScript, así que Google no
// ve los lugares uno por uno. Acá se arman en HTML plano, sin JS, con los mismos datos de src/js/datos/:
//
//   /lugares/<nombre>/   una por lugar: datos, contacto propio, "ver en el mapa" (abre la app) y datos estructurados
//   /<rubro>/            una por rubro (paradores, restaurantes, alojamiento...), ordenada por localidad
//   /guia/               todos los rubros
//   /agenda/             los eventos de hoy en adelante (se rearma con la publicación diaria de la agenda)
//   /404.html, sitemap.xml, robots.txt e img/sprite.svg (íconos y logo para estas páginas)
//
// Su CSS (src/estilos/paginas.css, lo arma build.mjs) va en línea en el <head> de cada una.
//
// Suma lo que publicaron los titulares en la app en vivo (GET /api/lugares): datos actualizados, lugares
// nuevos y fichas verificadas. Sin red usa solo los datos del repo; SIN_FICHAS=1 lo saltea.
// Lo corre scripts/build.mjs después de armar la app.

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FULL_GUIA_DATA } from '../src/js/datos/lugares.js';
import { CATS, CAT_ORDER, LOC_LABEL, inferLocalidad } from '../src/js/datos/rubros.js';
import { AGENDA_CATS, AGENDA_EVENTS } from '../src/js/datos/agenda.js';
import { SOCIAL_GASTRO_FEED } from '../src/js/datos/feed.js';

const BASE = 'https://intermedanospinamar.com';
const LOCS = ['pinamar', 'ostende', 'valeria', 'carilo'];
const ZONA = 'Pinamar, Ostende, Valeria y Cariló';
// Con la versión según el contenido: el navegador guarda en memoria el sprite de los <use> y no lo vuelve a pedir
let SPRITE = '/img/sprite.svg', CSS = '';
const version = (s) => createHash('sha1').update(s).digest('hex').slice(0, 8);

// Ruta, títulos y tipo de schema.org de cada rubro. "nombre" reemplaza al rótulo cuando el rótulo
// del lugar no dice qué es (en súper o estaciones dice "CENTRO", "24 HORAS"...).
// Cada rubro se lista por nombre; con "ordenPropio" sigue el orden de FULL_GUIA_DATA (las guarderías, en el que pidieron).
const RUBROS = {
  parador: { ruta: 'paradores', corto: 'Paradores y balnearios', tipo: 'FoodEstablishment' },
  restaurante: { ruta: 'restaurantes', corto: 'Restaurantes', tipo: 'Restaurant' },
  cafe: { ruta: 'cafes-y-heladerias', corto: 'Cafés y heladerías', tipo: 'CafeOrCoffeeShop' },
  bar: { ruta: 'bares', corto: 'Bares y cervecerías', tipo: 'BarOrPub' },
  alojamiento: { ruta: 'alojamiento', corto: 'Alojamiento', tipo: 'LodgingBusiness', bajada: 'Hoteles, apart hotel, departamentos con servicios, hosterías, hostels y campings' },
  guarderia: { ruta: 'guarderias-de-cuatriciclos', corto: 'Guarderías de cuatris y UTV', tipo: 'AutomotiveBusiness', nombre: 'Guardería de cuatris y UTV', ordenPropio: true },
  gomeria: { ruta: 'gomerias-4x4', corto: 'Gomerías 4x4', tipo: 'AutoRepair', nombre: 'Gomería 4x4' },
  supermercado: { ruta: 'supermercados', corto: 'Supermercados', tipo: 'GroceryStore', nombre: 'Supermercado' },
  estacion: { ruta: 'estaciones-de-servicio', corto: 'Estaciones de servicio', tipo: 'GasStation', nombre: 'Estación de servicio' },
  actividad: { ruta: 'actividades', corto: 'Actividades', tipo: 'TouristAttraction', nombre: 'Actividad' },
  cultura: { ruta: 'cultura', corto: 'Cultura', tipo: 'TouristAttraction', nombre: 'Cultura' },
  servicio: { ruta: 'servicios', corto: 'Servicios e info útil', tipo: 'LocalBusiness', nombre: 'Servicio' },
};

export async function armarPaginas({ SRC, DIST, css }) {
  const lugares = await conFichas(FULL_GUIA_DATA.map((x) => ({ ...x })));
  lugares.forEach((x) => { x.localidad = LOC_LABEL[x.localidad] ? x.localidad : inferLocalidad(x.addr); });
  ponerRutas(lugares);
  const fotos = Object.fromEntries(SOCIAL_GASTRO_FEED.filter((f) => f.pinId && /^\/img\/lu-/.test(f.photo)).map((f) => [f.pinId, f.photo]));
  const hoy = hoyEnArgentina();
  const urls = [{ ruta: '/', lastmod: hoy }, { ruta: '/guia/', lastmod: hoy }, { ruta: '/agenda/', lastmod: hoy }];
  const escribir = (ruta, html) => { mkdirSync(join(DIST, ruta), { recursive: true }); writeFileSync(join(DIST, ruta, 'index.html'), html); };

  // Íconos y logo de la app como sprite externo (las páginas lo comparten y queda en caché)
  // (sin los comentarios: como archivo suelto es XML, y un "--" adentro de un comentario corta la lectura)
  const sprite = readFileSync(join(SRC, 'pagina', 'iconos.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/<svg[^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg">');
  writeFileSync(join(DIST, 'img', 'sprite.svg'), sprite);
  SPRITE = '/img/sprite.svg?v=' + version(sprite);
  CSS = css.trim();

  for (const x of lugares) {
    escribir(x.ruta, paginaLugar(x, lugares, fotos[x.id]));
    urls.push({ ruta: x.ruta });
  }
  for (const cat of CAT_ORDER) {
    const del = lugares.filter((x) => x.cat === cat);
    if (!del.length) continue;
    escribir('/' + RUBROS[cat].ruta + '/', paginaRubro(cat, del));
    urls.push({ ruta: '/' + RUBROS[cat].ruta + '/' });
  }
  escribir('/guia/', paginaGuia(lugares));
  const eventos = AGENDA_EVENTS.filter((e) => e.date >= hoy).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  escribir('/agenda/', paginaAgenda(eventos, lugares));
  writeFileSync(join(DIST, '404.html'), pagina404());

  writeFileSync(join(DIST, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map((u) => '  <url><loc>' + BASE + u.ruta + '</loc>' + (u.lastmod ? '<lastmod>' + u.lastmod + '</lastmod>' : '') + '</url>').join('\n') + '\n</urlset>\n');
  writeFileSync(join(DIST, 'robots.txt'), 'User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ' + BASE + '/sitemap.xml\n');
  return { lugares: lugares.length, eventos: eventos.length, urls: urls.length };
}

// ---------------------------------------------------------------- datos
async function conFichas(lugares) {
  if (process.env.SIN_FICHAS) return lugares;
  let r;
  try {
    r = await (await fetch(BASE + '/api/lugares', { signal: AbortSignal.timeout(6000) })).json();
  } catch (e) {
    console.warn('paginas: sin las fichas de los titulares (' + e.message + '), van solo los datos del repo');
    return lugares;
  }
  for (const x of r.lugares || []) {
    let item = lugares.find((y) => y.id === x.id);
    if (!item) {
      if (!x.nuevo || !CATS[x.cat]) continue;
      item = { badge: CATS[x.cat].one.toUpperCase() };
      lugares.push(item);
    }
    Object.assign(item, x);
  }
  for (const x of lugares) x.verificado = (r.verificados || []).includes(x.id);
  // Qué ofrece cada uno (lo cargó el lugar), con su tipo: plato, cocina, alquiler, actividad o servicio
  const ofertas = Object.fromEntries((r.ofertas || []).map((o) => [o.id, o]));
  for (const x of lugares) x.ofertas = (x.ofrece || []).map((id) => ofertas[id]).filter(Boolean);
  return lugares;
}

// /lugares/<nombre>/; si el nombre se repite (Havanna, Café Martínez...) se le suma la localidad y, si hace falta, el id
function ponerRutas(lugares) {
  const porBase = {};
  for (const x of lugares) (porBase[slug(x.name)] ||= []).push(x);
  for (const [b, grupo] of Object.entries(porBase)) {
    if (grupo.length === 1) { grupo[0].ruta = '/lugares/' + b + '/'; continue; }
    const porLoc = {};
    for (const x of grupo) (porLoc[x.localidad] ||= []).push(x);
    for (const [loc, g] of Object.entries(porLoc)) {
      for (const x of g) { x.ruta = '/lugares/' + b + '-' + loc + (g.length > 1 ? '-' + String(x.id).toLowerCase() : '') + '/'; x.homonimo = g.length > 1; }
    }
  }
  // Un nombre único puede chocar con uno desempatado ("La Reina Pinamar" y "La Reina" de Pinamar):
  // el primero en los datos conserva la ruta y los demás suman su id
  const usadas = new Set();
  for (const x of lugares) {
    if (usadas.has(x.ruta)) x.ruta = x.ruta.replace(/\/$/, '-' + String(x.id).toLowerCase() + '/');
    usadas.add(x.ruta);
  }
}

function slug(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' y ')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70).replace(/-+$/, '') || 'lugar';
}

function tipoDe(x) {
  const r = RUBROS[x.cat] || RUBROS.servicio;
  if (r.nombre) return r.nombre;
  const b = String(x.badge || '').split('·')[0].trim().toLowerCase();
  return b ? b[0].toUpperCase() + b.slice(1) : CATS[x.cat].one;
}

function schemaDe(x) {
  const b = String(x.badge || '').toUpperCase();
  if (x.cat === 'alojamiento') return /^HOTEL/.test(b) ? 'Hotel' : /HOSTEL/.test(b) ? 'Hostel' : /CAMPING/.test(b) ? 'Campground' : 'LodgingBusiness';
  if (x.cat === 'cafe' && /HELADER/.test(b)) return 'IceCreamShop';
  return (RUBROS[x.cat] || RUBROS.servicio).tipo;
}

function calle(x) { return String(x.addr || '').replace(/,\s*(Pinamar|Ostende|Valeria del Mar|Valeria|Cariló|Carilo)\s*$/i, ''); }
function telLindo(t) {
  t = String(t || '');
  if (t.length !== 10) return t;
  return t.startsWith('11') ? '11 ' + t.slice(2, 6) + '-' + t.slice(6) : t.slice(0, 4) + ' ' + t.slice(4, 6) + '-' + t.slice(6);
}
const webOk = (u) => /^https?:\/\/[^\s"'<>]+$/i.test(String(u || ''));
const igOk = (u) => /^[A-Za-z0-9._]{1,30}$/.test(String(u || ''));
const numOk = (n) => /^\d{10}$/.test(String(n || ''));
const horaOk = (h) => /^\d{2}:\d{2}$/.test(String(h || '')); // "A conf." no es una hora

// Contacto propio del lugar, en el mismo orden que la app
function contactos(x) {
  const c = [];
  if (numOk(x.wa)) c.push({ t: 'WhatsApp', i: 'wa', href: 'https://wa.me/549' + x.wa + '?text=' + encodeURIComponent('Hola! Vi ' + x.name + ' en intermedanospinamar.com y quería hacer una consulta.') });
  if (webOk(x.web)) c.push({ t: 'Web', i: 'external', href: x.web });
  if (igOk(x.ig)) c.push({ t: 'Instagram', i: 'ig', href: 'https://www.instagram.com/' + x.ig + '/' });
  if (numOk(x.tel)) c.push({ t: 'Llamar', i: 'phone', href: 'tel:+54' + x.tel, mismo: true });
  return c;
}

// "$30.000" -> 30000 (para los datos estructurados del evento); "info" o "free" -> nada
function precio(p) { return /^\$\s?[\d.]+$/.test(String(p || '')) ? Number(String(p).replace(/[^\d]/g, '')) : undefined; }

function hoyEnArgentina() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
}

// ---------------------------------------------------------------- páginas
// El título más completo que entre en 65 caracteres (Google corta cerca de 60). Si hay dos con el mismo
// nombre en la misma localidad (dos Havanna en Valeria), va la calle para que no se repita.
function tituloLugar(x, tipo, loc) {
  const nombre = x.name + (x.homonimo && calle(x) ? ', ' + calle(x) : '');
  const corto = (RUBROS[x.cat] || RUBROS.servicio).nombre || CATS[x.cat].one;
  const opciones = [nombre + ' · ' + tipo + ' en ' + loc + ' | Intermédanos', nombre + ' · ' + tipo + ' en ' + loc, nombre + ' · ' + corto + ' en ' + loc, nombre + ' en ' + loc];
  return opciones.find((t) => t.length <= 65) || opciones.at(-1);
}

function paginaLugar(x, lugares, foto) {
  const r = RUBROS[x.cat] || RUBROS.servicio, loc = LOC_LABEL[x.localidad], tipo = tipoDe(x);
  const url = BASE + x.ruta, c = contactos(x);
  const canales = c.map((k) => k.t === 'Llamar' ? 'teléfono' : k.t).join(', ');
  const ofertas = x.ofertas || [], deTipo = (t) => ofertas.filter((o) => o.tipo === t).map((o) => o.nombre);
  const destacadas = ['plato', 'alquiler', 'actividad'].flatMap(deTipo).slice(0, 5); // "Ofrece ceviche, kayak..." (la cocina y los servicios no se leen bien ahí)
  const descripcion = recortar(x.name + ': ' + tipo.toLowerCase() + ' en ' + loc + '. ' + (x.info ? x.info + ' ' : '') +
    (destacadas.length ? 'Ofrece ' + destacadas.map((s) => s.toLowerCase()).join(', ') + '. ' : '') + (x.addr ? x.addr + '. ' : '') +
    (canales ? 'Contacto directo: ' + canales + '.' : ''), 158);
  const acciones = c.map((k, i) => '<a class="' + (i ? 'pg-pill' : 'pg-btn') + '" href="' + esc(k.href) + '"' + (k.mismo ? '' : ' target="_blank" rel="noopener"') + '>' + ic(k.i) + esc(k.t) + '</a>');
  if (x.lat != null) acciones.push('<a class="pg-pill" href="/#lugar/' + esc(x.id) + '">' + ic('pin') + 'Ver en el mapa</a>');
  if (x.reservas) acciones.push('<a class="pg-pill" href="/#lugar/' + esc(x.id) + '">' + ic('cal') + 'Pedir reserva</a>');

  const datos = [];
  if (x.addr) datos.push(['Dirección', esc(x.addr) + (x.approx ? ' <small>(ubicación aproximada)</small>' : '') + (x.lat == null ? ' <small>(sin pin en el mapa)</small>' : '')]);
  if (x.horario) datos.push(['Horario', esc(x.horario)]);
  if (ofertas.length) datos.push(['Ofrece', esc(ofertas.map((o) => o.nombre).join(', '))]);
  if (numOk(x.wa)) datos.push(['WhatsApp', esc(telLindo(x.wa))]);
  if (numOk(x.tel)) datos.push(['Teléfono', '<a href="tel:+54' + esc(x.tel) + '">' + esc(telLindo(x.tel)) + '</a>']);
  if (igOk(x.ig)) datos.push(['Instagram', '<a href="https://www.instagram.com/' + esc(x.ig) + '/" target="_blank" rel="noopener">@' + esc(x.ig) + '</a>']);
  if (webOk(x.web)) datos.push(['Web', '<a href="' + esc(x.web) + '" target="_blank" rel="noopener">' + esc(x.web.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')) + '</a>']);
  datos.push(['Rubro', '<a href="/' + r.ruta + '/">' + esc(r.corto) + '</a> · ' + esc(loc)]);

  const vecinos = lugares.filter((y) => y !== x && y.cat === x.cat && y.localidad === x.localidad).slice(0, 8);
  const migas = [['Inicio', '/'], ['Guía', '/guia/'], [r.corto, '/' + r.ruta + '/'], [x.name, x.ruta]];

  const cuerpo =
    migasHtml(migas) +
    '<div class="pg-cabeza"><p class="pg-eyebrow">' + esc(tipo) + ' · ' + esc(loc) + '</p><h1 class="pg-h1">' + esc(x.name) + '</h1>' +
      (x.verificado ? '<p class="pg-verif">' + ic('flag') + 'Ficha verificada por el lugar</p>' : '') +
      (x.info ? '<p class="pg-lead">' + esc(x.info) + '</p>' : '') + '</div>' +
    '<div class="pg-ficha' + (foto ? ' pg-ficha--foto' : '') + '">' +
      (foto ? '<figure class="pg-foto" style="margin:0"><img src="' + esc(foto) + '" alt="' + esc(x.name + ', ' + loc) + '" width="960" height="720"><figcaption>Foto: ' + (igOk(x.ig) ? 'Instagram de @' + esc(x.ig) : 'web de ' + esc(x.name)) + '</figcaption></figure>' : '') +
      '<div><dl class="pg-datos">' + datos.map(([k, v]) => '<dt>' + k + '</dt><dd>' + v + '</dd>').join('') + '</dl>' +
      '<div class="pg-acciones">' + acciones.join('') + '</div>' +
      '<p class="pg-nota">' + (x.verificado ? 'Los datos los actualiza el propio lugar.' : 'Datos publicados por el lugar o por Turismo de Pinamar. ¿Es tu lugar? <a href="/#tengo-un-lugar">Reclamá la ficha</a> para actualizarla y recibir reservas.') + '</p></div>' +
    '</div>' +
    (vecinos.length ? '<section class="pg-seccion"><h2 class="pg-h2">Más ' + esc(r.corto.toLowerCase()) + ' en ' + esc(loc) + '</h2>' + listaHtml(vecinos) +
      '<a class="pg-mas" href="/' + r.ruta + '/#' + x.localidad + '">Ver todos →</a></section>' : '');

  const negocio = {
    '@type': schemaDe(x), '@id': url + '#lugar', name: x.name, url,
    description: x.info || undefined,
    image: foto ? BASE + foto : undefined,
    address: { '@type': 'PostalAddress', streetAddress: calle(x) || undefined, addressLocality: loc, addressRegion: 'Buenos Aires', addressCountry: 'AR' },
    geo: x.lat != null ? { '@type': 'GeoCoordinates', latitude: x.lat, longitude: x.lng } : undefined,
    telephone: numOk(x.tel) ? '+54' + x.tel : numOk(x.wa) ? '+549' + x.wa : undefined,
    sameAs: [webOk(x.web) ? x.web : null, igOk(x.ig) ? 'https://www.instagram.com/' + x.ig + '/' : null].filter(Boolean),
  };
  if (!negocio.sameAs.length) delete negocio.sameAs;
  // Lo que cargó el lugar: tipo de cocina (gastronomía) y servicios (alojamiento)
  if (deTipo('cocina').length && ['restaurante', 'cafe', 'bar', 'parador'].includes(x.cat)) negocio.servesCuisine = deTipo('cocina');
  if (deTipo('servicio').length && x.cat === 'alojamiento') negocio.amenityFeature = deTipo('servicio').map((name) => ({ '@type': 'LocationFeatureSpecification', name, value: true }));
  return pagina({
    ruta: x.ruta, titulo: tituloLugar(x, tipo, loc), descripcion, cuerpo,
    imagen: foto ? BASE + foto : null, ld: [negocio, migasLd(migas)],
  });
}

function paginaRubro(cat, del) {
  const r = RUBROS[cat], ruta = '/' + r.ruta + '/', n = del.length;
  const titulo = r.corto + ' en ' + ZONA;
  const migas = [['Inicio', '/'], ['Guía', '/guia/'], [r.corto, ruta]];
  const secciones = LOCS.map((loc) => {
    const g = del.filter((x) => x.localidad === loc);
    if (!r.ordenPropio) g.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    if (!g.length) return '';
    return '<section class="pg-seccion" id="' + loc + '"><h2 class="pg-h2">' + esc(r.corto) + ' en ' + LOC_LABEL[loc] + ' (' + g.length + ')</h2>' + listaHtml(g) + '</section>';
  }).join('');
  const cuerpo = migasHtml(migas) +
    '<div class="pg-cabeza"><p class="pg-eyebrow">Guía de Pinamar · ' + n + ' lugares</p><h1 class="pg-h1">' + esc(titulo) + '</h1>' +
      '<p class="pg-lead">' + (r.bajada ? esc(r.bajada) + '. ' : '') + 'Los ' + n + ' de la costa con su dirección y su contacto propio: WhatsApp, Instagram, web o teléfono. ' +
      'Tocá uno para ver su ficha o <a href="/#mapa/' + cat + '">miralos en el mapa</a>.</p></div>' + secciones;
  return pagina({
    ruta, titulo: r.corto + ' en ' + ZONA + ' | Intermédanos',
    descripcion: recortar(r.corto + ' en ' + ZONA + ': los ' + n + ' de la costa con dirección, mapa y contacto directo por WhatsApp, Instagram, web o teléfono.', 158),
    cuerpo, ld: [migasLd(migas), { '@type': 'ItemList', name: titulo, numberOfItems: n, itemListElement: del.map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: BASE + x.ruta, name: x.name })) }],
  });
}

function paginaGuia(lugares) {
  const migas = [['Inicio', '/'], ['Guía', '/guia/']];
  const rubros = CAT_ORDER.filter((c) => lugares.some((x) => x.cat === c)).map((c) =>
    '<li><a href="/' + RUBROS[c].ruta + '/"><b>' + esc(RUBROS[c].corto) + '</b><span>' + lugares.filter((x) => x.cat === c).length + ' lugares</span></a></li>').join('');
  const porLoc = LOCS.map((l) => LOC_LABEL[l] + ' (' + lugares.filter((x) => x.localidad === l).length + ')').join(', ');
  const cuerpo = migasHtml(migas) +
    '<div class="pg-cabeza"><p class="pg-eyebrow">' + lugares.length + ' lugares · ' + porLoc + '</p><h1 class="pg-h1">Guía de ' + ZONA + '</h1>' +
      '<p class="pg-lead">Dónde comer, dormir, guardar el cuatri y salir en la costa de Pinamar. Cada lugar con su contacto propio, sin intermediarios. ' +
      'Mirá también <a href="/agenda/">la agenda de eventos</a> o <a href="/#mapa">el mapa</a>.</p></div>' +
    '<ul class="pg-rubros">' + rubros + '</ul>';
  return pagina({
    ruta: '/guia/', titulo: 'Guía de ' + ZONA + ' | Intermédanos',
    descripcion: recortar('Guía de ' + ZONA + ': ' + lugares.length + ' paradores, restaurantes, cafés, bares, alojamiento, guarderías de cuatris y servicios, cada uno con su contacto directo.', 158),
    cuerpo, ld: [migasLd(migas)],
  });
}

function paginaAgenda(eventos, lugares) {
  const migas = [['Inicio', '/'], ['Agenda', '/agenda/']];
  const porDia = {};
  for (const e of eventos) (porDia[e.date] ||= []).push(e);
  const dias = Object.entries(porDia).map(([d, es]) => '<section class="pg-dia"><h2 class="pg-h2">' + esc(fechaLarga(d)) + '</h2>' + es.map((e) => {
    const lugar = e.pinId ? lugares.find((x) => x.id === e.pinId) : null;
    const donde = lugar ? '<a href="' + lugar.ruta + '">' + esc(e.place || lugar.name) + '</a>' : esc(e.place || '');
    const links = [];
    if (webOk(e.url)) links.push('<a href="' + esc(e.url) + '" target="_blank" rel="noopener">ficha del evento</a>');
    if (webOk(e.tickets)) links.push('<a href="' + esc(e.tickets) + '" target="_blank" rel="noopener">entradas' + (e.seller ? ' en ' + esc(e.seller) : '') + '</a>');
    return '<article class="pg-evento"><time datetime="' + esc(e.date + (horaOk(e.time) ? 'T' + e.time : '')) + '">' + esc(e.time || 'todo el día') + '</time><div><h3>' + esc(e.title) +
      (e.price === 'free' ? '<span class="pg-gratis">gratis</span>' : '') + '</h3><p>' + [donde, esc(AGENDA_CATS[e.cat] || ''), esc(LOC_LABEL[e.loc] || ''), /^\$/.test(e.price || '') ? esc(e.price) : ''].filter(Boolean).join(' · ') + '</p></div>' +
      (links.length ? '<div class="pg-links">' + links.join('') + '</div>' : '') + '</article>';
  }).join('') + '</section>').join('');
  const cuerpo = migasHtml(migas) +
    '<div class="pg-cabeza"><p class="pg-eyebrow">' + eventos.length + ' eventos de hoy en adelante</p><h1 class="pg-h1">Agenda de Pinamar</h1>' +
      '<p class="pg-lead">Música, teatro, deporte y paseos en ' + ZONA + ', de la agenda municipal y las ticketeras. Se actualiza todos los días. ' +
      'Sumalos a tu día en <a href="/#agenda">la app</a>.</p></div>' +
    (dias || '<p class="pg-lead">Por ahora no hay eventos cargados. Volvé en unos días.</p>');
  const ld = eventos.map((e) => {
    const lugar = e.pinId ? lugares.find((x) => x.id === e.pinId) : null;
    const loc = LOC_LABEL[e.loc] || 'Pinamar', gratis = e.price === 'free';
    // "Pinamar · lugar en la ficha": la agenda municipal no dice dónde; va el lugar del mapa o la localidad
    const sitio = e.place && !/lugar en la ficha/i.test(e.place) ? e.place : lugar ? lugar.name : loc;
    // Entradas: gratis = precio 0 con la ficha del evento; con ticketera, su link y el precio si es un número
    const offers = gratis ? { '@type': 'Offer', url: webOk(e.url) ? e.url : undefined, price: 0, priceCurrency: 'ARS', availability: 'https://schema.org/InStock' }
      : webOk(e.tickets) ? { '@type': 'Offer', url: e.tickets, price: precio(e.price), priceCurrency: precio(e.price) ? 'ARS' : undefined, availability: e.agotado ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock' } : undefined;
    return {
      '@type': 'Event', name: e.title, startDate: e.date + (horaOk(e.time) ? 'T' + e.time + ':00-03:00' : ''),
      // Solo con los datos que hay (rubro, lugar, localidad, precio): no hay descripción propia del evento
      description: [({ musica: 'Música', cultura: 'Cultura', deporte: 'Deporte', paseo: 'Paseo' }[e.cat] || 'Evento') + ' en ' + loc +
        (sitio !== loc ? ', ' + sitio : '') + '.', gratis ? 'Entrada gratuita.' : ''].filter(Boolean).join(' '),
      eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: { '@type': 'Place', name: sitio, address: { '@type': 'PostalAddress', streetAddress: lugar ? calle(lugar) || undefined : undefined, addressLocality: loc, addressRegion: 'Buenos Aires', addressCountry: 'AR' } },
      url: webOk(e.url) ? e.url : undefined,
      isAccessibleForFree: gratis ? true : undefined,
      offers,
    };
  });
  return pagina({
    ruta: '/agenda/', titulo: 'Agenda de Pinamar: qué hacer hoy y esta semana | Intermédanos',
    descripcion: recortar('Agenda de eventos en ' + ZONA + ': música, teatro, deporte y paseos de hoy en adelante, con la ficha de cada evento y dónde sacar entradas.', 158),
    cuerpo, ld: [migasLd(migas), ...ld],
  });
}

function pagina404() {
  return pagina({
    ruta: '/404', titulo: 'No encontramos esta página | Intermédanos', descripcion: 'La página que buscás no existe o cambió de lugar.', noindex: true,
    cuerpo: '<div class="pg-cabeza"><p class="pg-eyebrow">Error 404</p><h1 class="pg-h1">No encontramos esta página</h1>' +
      '<p class="pg-lead">Puede que el lugar haya cambiado de nombre. Buscalo en <a href="/guia/">la guía</a>, mirá <a href="/agenda/">la agenda</a> o <a href="/">abrí la app</a>.</p></div>',
  });
}

// ---------------------------------------------------------------- piezas
function pagina({ ruta, titulo, descripcion, cuerpo, ld = [], imagen = null, noindex = false }) {
  const url = BASE + ruta, img = imagen || BASE + '/img/compartir.jpg';
  // La página como parte del sitio (el WebSite y la Organization con @id están en el <head> de la portada)
  if (!noindex) ld = [{ '@type': 'WebPage', '@id': url, url, name: titulo.replace(/ \| Intermédanos$/, ''), description: descripcion, inLanguage: 'es-AR',
    isPartOf: { '@id': BASE + '/#sitio' }, publisher: { '@id': BASE + '/#organizacion' }, primaryImageOfPage: imagen ? { '@type': 'ImageObject', url: imagen } : undefined,
    ...(ld[0]?.['@id']?.endsWith('#lugar') ? { mainEntity: { '@id': ld[0]['@id'] } } : {}) }, ...ld];
  const json = ld.length ? '<script type="application/ld+json">' + JSON.stringify({ '@context': 'https://schema.org', '@graph': ld }).replace(/</g, '\\u003c') + '</script>\n' : '';
  const nav = (href, t, extra) => '<a href="' + href + '"' + (extra ? ' class="pg-nav__extra"' : '') + (ruta === href ? ' aria-current="page"' : '') + '>' + t + '</a>';
  return '<!DOCTYPE html>\n<html lang="es-AR">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<title>' + esc(titulo) + '</title>\n<meta name="description" content="' + esc(descripcion) + '">\n' +
    (noindex ? '<meta name="robots" content="noindex">\n' : '<link rel="canonical" href="' + url + '">\n') +
    '<meta property="og:type" content="website">\n<meta property="og:site_name" content="Intermédanos Pinamar">\n<meta property="og:locale" content="es_AR">\n' +
    '<meta property="og:title" content="' + esc(titulo.replace(/ \| Intermédanos$/, '')) + '">\n<meta property="og:description" content="' + esc(descripcion) + '">\n' +
    '<meta property="og:url" content="' + url + '">\n<meta property="og:image" content="' + esc(img) + '">\n<meta name="twitter:card" content="summary_large_image">\n' +
    '<meta name="theme-color" content="#F8F6F1">\n<link rel="icon" href="/img/logo-icono-48.png" sizes="48x48" type="image/png">\n<link rel="icon" href="/img/logo-icono.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="/img/logo-icono-180.png">\n' +
    // Fuentes propias (src/estilos/fuentes.css): las dos que usa casi todo el texto se piden antes de leer el CSS
    '<link rel="preload" href="/fonts/manrope.woff2" as="font" type="font/woff2" crossorigin>\n<link rel="preload" href="/fonts/jost.woff2" as="font" type="font/woff2" crossorigin>\n' +
    '<style>' + CSS + '</style>\n' + json + '</head>\n<body>\n' +
    '<header class="pg-top"><div class="pg-wrap"><a class="pg-logo" href="/" aria-label="Intermédanos Pinamar, inicio"><svg class="pg-logo__olas" aria-hidden="true"><use href="' + SPRITE + '#logo-olas"/></svg><svg class="pg-logo__nombre" aria-hidden="true"><use href="' + SPRITE + '#logo-nombre"/></svg></a>' +
      '<nav class="pg-nav" aria-label="Principal">' + nav('/guia/', 'Guía') + nav('/agenda/', 'Agenda') + nav('/#mapa', 'Mapa', true) + '<a class="pg-btn" href="/">Abrir la app</a></nav></div></header>\n' +
    '<main class="pg-main"><div class="pg-wrap">' + cuerpo + '</div></main>\n' + pie() + '</body>\n</html>\n';
}

function pie() {
  const rubros = CAT_ORDER.map((c) => '<li><a href="/' + RUBROS[c].ruta + '/">' + esc(RUBROS[c].corto) + '</a></li>').join('');
  return '<footer class="pg-pie"><div class="pg-wrap">' +
    '<div><b>Intermédanos Pinamar</b><p>Pinamar · Ostende · Valeria del Mar · Cariló</p><p>WhatsApp <a href="https://wa.me/5491136819232" target="_blank" rel="noopener">11 3681-9232</a></p>' +
      '<p><a href="/#tengo-un-lugar">¿Tenés un lugar? Sumalo a la guía</a></p></div>' +
    '<div><b>Guía de Pinamar</b><ul>' + rubros + '<li><a href="/agenda/">Agenda</a></li></ul></div>' +
    '<p class="pg-firma"><a href="https://pixelstudio.ar/" target="_blank" rel="noopener">Desarrollado por Pixel Studio</a></p></div></footer>\n';
}

function listaHtml(g) {
  return '<ul class="pg-lista">' + g.map((x) => '<li><a href="' + x.ruta + '">' + esc(x.name) + '</a><em>' + esc(tipoDe(x)) + '</em><span>' + esc(x.addr || '') + '</span></li>').join('') + '</ul>';
}
function migasHtml(m) {
  return '<nav class="pg-migas" aria-label="Estás en">' + m.map(([t, h], i) => (i < m.length - 1 ? '<a href="' + h + '">' + esc(t) + '</a> ›' : '<span aria-current="page">' + esc(t) + '</span>')).join(' ') + '</nav>';
}
function migasLd(m) {
  return { '@type': 'BreadcrumbList', itemListElement: m.map(([t, h], i) => ({ '@type': 'ListItem', position: i + 1, name: t, item: BASE + h })) };
}
const ic = (n) => '<svg class="ic" aria-hidden="true"><use href="' + SPRITE + '#i-' + n + '"/></svg>';
function esc(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function recortar(s, max) {
  s = s.replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const c = s.slice(0, max - 1);
  return c.slice(0, c.lastIndexOf(' ')).replace(/[,.:;·\s]+$/, '') + '…';
}
function fechaLarga(d) {
  const t = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));
  return t[0].toUpperCase() + t.slice(1);
}
