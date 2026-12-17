// Actualiza src/js/datos/agenda.js con los eventos por venir en Pinamar.
// Uso: npm run agenda (y después npm run deploy). .github/workflows/agenda.yml lo corre solo todos los días.
//
// Fuentes, todas públicas y que permiten la lectura automática en su robots.txt:
// - agenda.pinamar.gob.ar: la agenda municipal. Es la base; de cada ficha lee los datos schema.org/Event.
// - TuEntrada, Venti y Eventbrite: suman el link de compra a los eventos que ya están y agregan los que faltan.
// Passline y Plateanet bloquean a los programas: no se usan.
// Eventbrite no responde a los servidores de GitHub (405): se actualiza solo al correrlo en una computadora.
// Si una fuente falla, se conservan sus eventos de la última vez.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AGENDA_EVENTS } from '../src/js/datos/agenda.js';
import { FULL_GUIA_DATA } from '../src/js/datos/lugares.js';

const SALIDA = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'js', 'datos', 'agenda.js');
const ZONA = 'America/Argentina/Buenos_Aires';
const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: ZONA }); // aaaa-mm-dd
const ES_PINAMAR = /pinamar|caril[oó]|ostende|valeria[- ]del[- ]mar/i;

// Cada lectura devuelve { date, time, title, place, dicha, price, url } (dicha = localidad según la fuente)
async function municipal() {
  const urls = enSitemap(await pedir('https://agenda.pinamar.gob.ar/sitemap.xml')).filter((u) => u.includes('/evento/'));
  return (await paginas(urls)).flatMap(({ url, html }) => schemaEvents(html).map((ev) => {
    const lugar = limpio(ev.location?.name);
    return {
      ...cuando(ev.startDate), title: tituloDe(ev.name), dicha: ev.location?.address?.addressLocality,
      // A veces la agenda pone solo la localidad: el lugar exacto está en la ficha del evento
      place: /^(pinamar|ostende|valeria del mar|cariló)?$/i.test(lugar) ? (lugar || 'Pinamar') + ' · lugar en la ficha' : lugar,
      price: ev.isAccessibleForFree ? 'free' : importe(ev.offers?.price), url,
    };
  }));
}
async function tuentrada() {
  const urls = enSitemap(await pedir('https://www.tuentrada.com/sitemap.xml')).filter((u) => ES_PINAMAR.test(u));
  return (await paginas(urls)).flatMap(({ url, html }) => {
    const titulo = tituloDe(limpio(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1].replace(/<[^>]+>/g, ' ')));
    // Las funciones van en los datos de la página: fecha, disponibilidad, sala y ciudad
    return [...html.replaceAll('\\"', '"').matchAll(/"date":"([^"]+)","dateStartUnconfirmed"[^{}[\]]*?"availability":"([^"]*)","venue":"([^"]*)","city":"([^"]*)"/g)]
      .filter((m) => ES_PINAMAR.test(m[4]))
      .map((m) => ({ ...cuando(m[1]), title: titulo, place: tituloDe(m[3].toUpperCase()), dicha: m[4], price: 'info', url, agotado: /agotad/i.test(m[2]) ? 'si' : '' }));
  });
}
async function venti() {
  const urls = enSitemap(await pedir('https://venti.com.ar/sitemap.xml')).filter((u) => u.includes('/evento/') && ES_PINAMAR.test(u));
  return (await paginas(urls, 1500)).flatMap(({ url, html }) => schemaEvents(html).map((ev) => ({
    ...cuando(ev.startDate), title: tituloDe(limpio(ev.name).replace(/\s+en pinamar.*$/i, '')), place: limpio(ev.location?.name), dicha: 'Pinamar',
    price: importe(ev.offers?.price), url,
  })));
}
async function eventbrite() {
  const html = await pedir('https://www.eventbrite.com.ar/d/argentina--pinamar/events/');
  return jsonLd(html).flatMap((j) => (j.itemListElement || []).map((x) => x.item || x))
    .filter((ev) => ES_PINAMAR.test(ev.location?.address?.addressLocality || ''))
    .map((ev) => ({ ...cuando(ev.startDate), title: tituloDe(limpio(ev.name).replace(/\s*\([^)]*\d{4}\)\s*$/, '')), place: limpio(ev.location?.name).replace(/ De La /, ' de la '), dicha: ev.location.address.addressLocality, price: 'info', url: ev.url }));
}

const base = await leer('municipal', municipal, (e) => e.src === 'municipal', (e) => ({ ...e, seller: '', tickets: '', agotado: '' }));
const eventos = base.map((e) => ({ ...e, src: 'municipal' }));
for (const [nombre, fn] of [['TuEntrada', tuentrada], ['Venti', venti], ['Eventbrite', eventbrite]]) {
  for (const t of await leer(nombre, fn, (e) => e.seller === nombre, (e) => ({ ...e, url: e.tickets }))) {
    const igual = eventos.find((e) => mismoEvento(e, t));
    const compra = { tickets: t.url, seller: nombre, agotado: t.agotado || '' };
    if (igual) Object.assign(igual, compra, igual.price === 'info' ? { price: t.price } : {}, igual.time === 'A conf.' ? { time: t.time } : {});
    else eventos.push({ ...t, ...compra, src: nombre });
  }
}

const lista = eventos.map((e) => ({
  date: e.date, time: e.time, title: e.title, place: e.place || 'Lugar a confirmar', cat: categoria(e.title, e.place), loc: localidad(e.place, e.dicha || e.loc),
  price: e.price, pinId: pin(e.place), url: e.url, tickets: e.tickets, seller: e.seller, agotado: e.agotado, src: e.src,
})).sort((a, b) => (a.date + a.time + a.title).localeCompare(b.date + b.time + b.title));

if (lista.length < 3) {
  console.error('Solo encontré ' + lista.length + ' eventos: no toco ' + SALIDA + '. ¿Cambiaron las páginas?');
  process.exit(1);
}
const js = (o) => '{ ' + Object.entries(o).filter(([, v]) => v).map(([k, v]) => k + ": '" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'").join(', ') + ' }';
const resumen = lista.length + ' eventos · ' + lista.filter((e) => e.tickets).length + ' con link de compra · hasta el ' + lista.at(-1).date;
if (lista.map(js).join() === AGENDA_EVENTS.map(js).join()) {
  console.log('agenda sin cambios · ' + resumen);
} else {
  writeFileSync(SALIDA, `// Agenda: eventos por venir, de la agenda municipal de Pinamar y las ticketeras.
// Lo genera scripts/agenda.mjs (npm run agenda): no editarlo a mano. Última actualización: ${hoy}.
// price: 'free' (gratis), un importe o 'info' (la fuente no lo dice). Sin pinId = no está en el mapa.
// url: ficha del evento. tickets y seller: dónde se compra. src: de dónde salió.
export const AGENDA_CATS = { musica: 'Música', cultura: 'Cultura', deporte: 'Deporte', paseo: 'Paseos y más' };
export const AGENDA_EVENTS = [
${lista.map((e) => '  ' + js(e)).join(',\n')}
];
`);
  console.log('agenda lista · ' + resumen);
}

// ---------------------------------------------------------------- lectura
async function leer(nombre, fn, eraDeEsta, aLectura) {
  const antes = AGENDA_EVENTS.filter((e) => e.date >= hoy && eraDeEsta(e));
  try {
    const traer = async () => (await fn()).filter((e) => e.date >= hoy && e.title);
    let l = await traer();
    if (!l.length) { await new Promise((r) => setTimeout(r, 8000)); l = await traer(); } // a veces la página viene sin los datos
    if (!l.length && antes.length) throw new Error('no devolvió eventos');
    console.log('  ' + nombre + ': ' + l.length);
    return l;
  } catch (e) {
    console.warn('  ' + nombre + ': falló (' + e.message + '). Conservo ' + antes.length + ' de la última vez.');
    return antes.map(aLectura);
  }
}
async function pedir(url) {
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; agenda-turistica/1.0)' }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(url + ' respondió ' + r.status);
  return r.text();
}
// De a una y con pausa, para no cargar los sitios
async function paginas(urls, pausa = 300) {
  const l = [];
  for (const url of urls) {
    try { l.push({ url, html: await pedir(url) }); } catch (e) { console.warn('  salteo: ' + e.message); }
    await new Promise((r) => setTimeout(r, pausa));
  }
  if (urls.length && l.length < urls.length / 2) throw new Error('fallaron más de la mitad de las fichas');
  return l;
}
function enSitemap(xml) { return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]); }
function jsonLd(html) {
  return [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].flatMap((m) => { try { return [JSON.parse(m[1])].flat(); } catch { return []; } });
}
function schemaEvents(html) { return jsonLd(html).filter((e) => String(e['@type']).endsWith('Event') && !/Cancelled/.test(e.eventStatus || '')); }

// ---------------------------------------------------------------- utilidades
// Fecha y hora de Argentina. Las que vienen en UTC (terminan en Z) se pasan; las demás ya son locales.
function cuando(iso) {
  let s = String(iso || '');
  if (/T.*Z$/.test(s)) s = new Date(s).toLocaleString('sv-SE', { timeZone: ZONA }).replace(' ', 'T');
  const [fecha, hora] = s.split('T');
  return { date: fecha, time: hora ? hora.slice(0, 5) : 'A conf.' };
}
function importe(p) { return Number(p) > 0 ? '$' + Number(p).toLocaleString('es-AR') : 'info'; }
function limpio(s) {
  return String(s || '').replace(/&(amp|quot|#0?39|#x27|apos|nbsp);/g, (_, e) => ({ amp: '&', quot: '"', nbsp: ' ' })[e] || "'").replace(/\s+/g, ' ').trim();
}
function plano(s) { return limpio(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

// Mismo día y: el mismo lugar con hasta media hora de diferencia, o un título parecido
function mismoEvento(a, b) {
  if (a.date !== b.date) return false;
  const min = (t) => (t.includes(':') ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) : null);
  const lugar = (p) => pin(p) || plano(p);
  if (lugar(a.place) === lugar(b.place) && min(a.time) !== null && min(b.time) !== null && Math.abs(min(a.time) - min(b.time)) <= 30) return true;
  const pal = (t) => new Set(plano(t).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !/^(del|las|los|con|una|pinamar)$/.test(w)));
  const x = pal(a.title), y = pal(b.title), comunes = [...x].filter((w) => y.has(w)).length;
  return comunes > 0 && comunes / Math.min(x.size, y.size) >= 0.6;
}

// Los títulos vienen en mayúsculas o en minúsculas, según quién los cargó
function tituloDe(s) {
  let t = limpio(s);
  if (t === t.toUpperCase()) {
    t = t.toLowerCase().split(' ').map((w, i, l) => (i && /^(de|del|la|las|los|el|y|e|en|un|una|con|al|a)$/.test(w) && !/[|:]$/.test(l[i - 1]) ? w : w.replace(/(^|[-–"“(])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()))).join(' ');
  }
  for (const n of ['Pinamar', 'Cariló', 'Ostende', 'Buenos Aires', 'Viejo Hotel', 'María Luque', 'José Luis Juri', 'Diego Golombek']) t = t.replace(new RegExp(n, 'gi'), n);
  return t;
}
function localidad(lugar, dicha) {
  const s = plano(lugar), d = plano(dicha);
  if (/carilo|templeton|neruda|divisadero/.test(s)) return 'carilo';
  if (/valeria|sul mare/.test(s)) return 'valeria';
  if (/ostende|viejo hotel|cco|uade/.test(s)) return 'ostende';
  return /carilo/.test(d) ? 'carilo' : /valeria/.test(d) ? 'valeria' : /ostende/.test(d) ? 'ostende' : 'pinamar';
}
function categoria(titulo, lugar) {
  const t = plano(titulo), l = plano(lugar);
  if (/torneo|maraton|copa |open water|newcom|\b\d+k\b|carrera/.test(t)) return 'deporte';
  if (/visita guiada|amanecer|eclipse|cenas|navidad|feria/.test(t)) return 'paseo';
  if (/templeton|refugio|\bku\b/.test(l) || /tributo|concierto|rock|fiesta|disco|banda|soda|summer|musica|k-pop|lirico/.test(t)) return 'musica';
  return 'cultura';
}
function pin(lugar) {
  const s = plano(lugar);
  const n = [[/teatro de la torre/, 'Teatro de la Torre'], [/biblioteca popular manuel belgrano/, 'Biblioteca Popular Manuel Belgrano'], [/templeton/, 'Templeton Music Bar'],
    [/refugio pinamar/, 'El Refugio del Rock'], [/balneario del viejo hotel/, 'Balneario del Viejo Hotel'], [/viejo hotel ostende/, 'Viejo Hotel Ostende'], [/neruda/, 'Neruda'],
    [/cocodrilo/, 'Cocodrilo'], [/divisadero/, 'Divisadero'], [/bruni/, 'Bruni Beach'], [/polideportivo/, 'Polideportivo Municipal'], [/sul mare/, 'Hotel Sul Mare']].find(([r]) => r.test(s));
  return n && FULL_GUIA_DATA.find((p) => p.name === n[1])?.id;
}
