// Agenda: eventos de hoy en adelante, con filtros por fecha, localidad y categoría, y la vista corta
// de Explorar. Cada evento lleva a la ticketera que lo vende o, si no hay, a su ficha oficial.

import { AGENDA_CATS, AGENDA_EVENTS } from '../datos/agenda.js';
import { esc, icon, setSegActive } from '../base/utils.js';
import { addPlaceToMyDay } from './mi-dia.js';

let agendaDay = 'ALL';
let agendaLoc = 'ALL';
let agendaCat = 'ALL';

// Fechas como texto aaaa-mm-dd: se comparan y ordenan solas, sin líos de zona horaria
function diaIso(suma) { const d = new Date(); d.setDate(d.getDate() + (suma || 0)); return d.toLocaleDateString('sv-SE'); }
function diaLargo(iso) {
  const p = iso.split('-').map(Number), d = new Date(p[0], p[1] - 1, p[2]);
  return d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
}
function proximos() { const hoy = diaIso(); return AGENDA_EVENTS.filter(function (ev) { return ev.date >= hoy; }); }

// 'ALL', 'HOY', 'FINDE' (viernes a domingo de esta semana) o 'MES' (30 días)
function enRango(ev) {
  if (agendaDay === 'HOY') return ev.date === diaIso();
  if (agendaDay === 'MES') return ev.date <= diaIso(30);
  if (agendaDay === 'FINDE') {
    const alDomingo = (7 - new Date().getDay()) % 7;
    return ev.date >= diaIso(alDomingo - 2) && ev.date <= diaIso(alDomingo);
  }
  return true;
}

function priceBadge(ev) {
  if (ev.agotado) return '<span class="badge sobre">AGOTADO</span>';
  if (ev.price === 'free') return '<span class="badge free">GRATIS</span>';
  if (ev.price === 'info') return '';
  return '<span class="badge pay">' + esc(ev.price) + '</span>';
}

function eventRow(ev) {
  const i = AGENDA_EVENTS.indexOf(ev);
  return '<div class="evr"><time>' + esc(ev.time) + '</time>' +
    '<div><b>' + esc(ev.title) + '</b><span class="l"><i>' + esc(AGENDA_CATS[ev.cat] || '') + '</i>' + esc(ev.place) + (ev.seller ? ' · ' + esc(ev.seller) : '') + '</span></div>' +
    priceBadge(ev) +
    '<span class="acts">' +
      (ev.pinId ? '<button class="icobtn" data-act="pin" data-id="' + ev.pinId + '" aria-label="Ver en el mapa">' + icon('pin') + '</button>' : '') +
      '<button class="pill" data-act="ev-day" data-id="' + i + '">+ mi día</button>' +
      // Con ticketera, "entradas" va directo a la compra; si no, a la ficha del evento
      (ev.tickets && !ev.agotado
        ? '<a class="pill ev-buy" href="' + esc(ev.tickets) + '" target="_blank" rel="noopener" title="Se compra en ' + esc(ev.seller) + '">' + icon('ticket') + 'entradas</a>'
        : '<a class="pill" href="' + esc(ev.url) + '" target="_blank" rel="noopener">' + (ev.price === 'free' ? 'info' : 'info y entradas') + icon('external') + '</a>') +
    '</span></div>';
}

export function renderAgenda() {
  const box = document.getElementById('agenda-list');
  if (!box) return;
  const todos = proximos();
  const list = todos.filter(function (ev) {
    const okL = agendaLoc === 'ALL' || ev.loc === agendaLoc;
    const okC = agendaCat === 'ALL' || (agendaCat === 'FREE' ? ev.price === 'free' : ev.cat === agendaCat);
    return enRango(ev) && okL && okC;
  });
  const dias = list.map(function (ev) { return ev.date; }).filter(function (d, i, l) { return l.indexOf(d) === i; });
  box.innerHTML = dias.map(function (d) {
    const day = list.filter(function (ev) { return ev.date === d; });
    return '<div class="ag-day"><b>' + esc(d === diaIso() ? 'Hoy, ' + diaLargo(d) : diaLargo(d)) + '</b><span>' + day.length + (day.length === 1 ? ' evento' : ' eventos') + '</span></div>' + day.map(eventRow).join('');
  }).join('') || '<p class="ag-empty">No hay eventos con esos filtros. Probá con otra fecha o localidad, o mirá la <a class="link" href="https://agenda.pinamar.gob.ar/" target="_blank" rel="noopener">agenda municipal</a>.</p>';
  const h = document.getElementById('hero-eventos');
  if (h) h.textContent = String(todos.length);
  const c = document.getElementById('agenda-count');
  if (c) c.textContent = list.length + ' de ' + todos.length + ' eventos por venir';
}

export function renderAgendaPreview() {
  const box = document.getElementById('agenda-preview');
  if (!box) return;
  const todos = proximos(), pick = todos.slice(0, 4);
  box.innerHTML = pick.map(function (ev) { return '<p class="ag-mini">' + esc(diaLargo(ev.date)) + '</p>' + eventRow(ev); })
    .filter(Boolean).join('') || '<p class="ag-empty">Todavía no hay eventos cargados.</p>';
  box.querySelectorAll('.ag-mini').forEach(function (p, i, l) { if (i && l[i - 1].textContent === p.textContent) p.hidden = true; });
  const src = document.getElementById('also-src');
  if (src) src.textContent = 'Los próximos ' + pick.length + ' de ' + todos.length;
}

export function setAgendaDay(d, btn) { agendaDay = d; setSegActive(btn); renderAgenda(); }
export function setAgendaLoc(l, btn) { agendaLoc = l; setSegActive(btn); renderAgenda(); }
export function setAgendaCat(c, btn) { agendaCat = c; setSegActive(btn); renderAgenda(); }

export function addEventToMyDay(ev) {
  const t = ev.time.indexOf(':') > -1 ? ev.time + ' hs' : 'A conf.';
  addPlaceToMyDay(ev.title, ev.place + ' · ' + diaLargo(ev.date), ev.pinId || null, t);
}
