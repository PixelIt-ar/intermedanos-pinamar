// Mi día: itinerario con lugares, eventos, reservas y planes propios, ordenado por fecha y hora.
// Sin cuenta se guarda en el navegador; con cuenta, en el servidor (y se ve desde cualquier dispositivo).

import { SOCIAL_GASTRO_FEED } from '../datos/feed.js';
import { MY_TRIP_ITEMS } from '../datos/mi-dia.js';
import { llamarApi } from '../base/api.js';
import { quickAction } from '../base/ui.js';
import { esc, icon } from '../base/utils.js';
import { diaLargo } from './agenda.js';
import { sesion } from './cuenta.js';

const CLAVE_LOCAL = 'intermedanos-dia';
let guardadoPendiente = 0;

function guardadosDelFeed() { return SOCIAL_GASTRO_FEED.filter(function (x) { return x.saved; }).map(function (x) { return String(x.id); }); }

function leerLocal() {
  try { return JSON.parse(localStorage.getItem(CLAVE_LOCAL)) || {}; } catch (e) { return {}; }
}

// Se llama después de cada cambio. Con cuenta espera un momento, para juntar varios cambios en un envío.
export function guardarMiDia() {
  const datos = { dia: MY_TRIP_ITEMS, guardados: guardadosDelFeed() };
  if (!sesion.yo) {
    try { localStorage.setItem(CLAVE_LOCAL, JSON.stringify(datos)); } catch (e) { /* navegación privada: queda en memoria */ }
    return;
  }
  clearTimeout(guardadoPendiente);
  guardadoPendiente = setTimeout(function () {
    llamarApi('PUT', '/yo/dia', datos).catch(function (e) { quickAction('No se guardó tu día: ' + e.message); });
  }, 500);
}

// Al abrir la página y al ingresar: junta lo del navegador con lo de la cuenta, sin repetir
export function cargarMiDia() {
  const local = leerLocal(), cuenta = sesion.yo || {};
  const dia = (cuenta.dia || []).concat(local.dia || []);
  const marcados = (cuenta.guardados || []).concat(local.guardados || []);
  MY_TRIP_ITEMS.splice(0, MY_TRIP_ITEMS.length);
  dia.forEach(function (x) { if (x && x.title && !MY_TRIP_ITEMS.some(function (y) { return y.id === x.id; })) MY_TRIP_ITEMS.push(x); });
  SOCIAL_GASTRO_FEED.forEach(function (x) { x.saved = marcados.indexOf(String(x.id)) > -1; });
  if (sesion.yo && (local.dia || local.guardados)) {
    try { localStorage.removeItem(CLAVE_LOCAL); } catch (e) { /* nada que borrar */ }
    guardarMiDia();
  }
  renderTimelines();
}

// Las paradas que son reservas muestran cómo está el pedido
export function sincronizarReservas(lista) {
  const dicho = { pendiente: 'a confirmar por el lugar', confirmada: 'confirmada', rechazada: 'el lugar no tiene disponibilidad', cancelada: 'cancelada' };
  let cambio = false;
  lista.forEach(function (r) {
    const item = MY_TRIP_ITEMS.find(function (x) { return x.sub.indexOf(r.codigo) > -1; }), sub = 'Reserva ' + r.codigo + ' · ' + dicho[r.estado];
    if (item && item.sub !== sub) { item.sub = sub; cambio = true; }
  });
  if (cambio) { renderTimelines(); guardarMiDia(); }
}

// Al salir de la cuenta: la pantalla vuelve a cero, lo guardado queda en el servidor
export function vaciarMiDia() {
  clearTimeout(guardadoPendiente);
  MY_TRIP_ITEMS.splice(0, MY_TRIP_ITEMS.length);
  SOCIAL_GASTRO_FEED.forEach(function (x) { x.saved = false; });
  renderTimelines();
}

function filaDelDia(item) {
  return '<div class="dia-row">' +
    '<input type="time" value="' + esc(item.time) + '" data-dia="' + esc(item.id) + '" data-campo="time" aria-label="Hora de ' + esc(item.title) + '">' +
    '<div class="dia-txt"><b>' + esc(item.title) + '</b><span>' + esc(item.sub) + '</span></div>' +
    '<span class="dia-acts"><input type="date" value="' + esc(item.fecha) + '" data-dia="' + esc(item.id) + '" data-campo="fecha" aria-label="Día de ' + esc(item.title) + '">' +
      (item.pinId ? '<button class="icobtn" data-act="pin" data-id="' + esc(item.pinId) + '" aria-label="Ver en el mapa">' + icon('pin') + '</button>' : '') +
      '<button class="icobtn" data-act="dia-quitar" data-id="' + esc(item.id) + '" aria-label="Quitar de Mi día">' + icon('x') + '</button></span></div>';
}

export function renderTimelines() {
  const countEl = document.getElementById('nav-midia-count');
  if (countEl) countEl.textContent = MY_TRIP_ITEMS.length ? String(MY_TRIP_ITEMS.length) : '';
  const fullBox = document.getElementById('full-timeline-list');
  if (!fullBox) return;
  const orden = MY_TRIP_ITEMS.slice().sort(function (a, b) { return ((a.fecha || '9') + (a.time || '99')).localeCompare((b.fecha || '9') + (b.time || '99')); });
  const dias = orden.map(function (x) { return x.fecha || ''; }).filter(function (d, i, l) { return l.indexOf(d) === i; });
  fullBox.innerHTML = dias.map(function (d) {
    return '<h2 class="dia-h">' + (d ? esc(diaLargo(d)) : 'Sin día todavía') + '</h2>' + orden.filter(function (x) { return (x.fecha || '') === d; }).map(filaDelDia).join('');
  }).join('') || '<p class="ag-empty">Todavía no sumaste nada. Tocá "+ mi día" en un lugar o un evento, o agregá algo tuyo acá abajo.</p>';
}

export function addPlaceToMyDay(title, sub, pinId, time, cuandoDia) {
  const hora = (/\d{2}:\d{2}/.exec(time || '') || [''])[0];
  MY_TRIP_ITEMS.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), fecha: cuandoDia || '', time: hora, title: title, sub: sub || '', pinId: pinId || null });
  renderTimelines();
  guardarMiDia();
  quickAction('"' + title + '" se sumó a Mi día');
}

export function quitarDelDia(id) {
  const i = MY_TRIP_ITEMS.findIndex(function (x) { return x.id === id; });
  if (i < 0) return;
  MY_TRIP_ITEMS.splice(i, 1);
  renderTimelines();
  guardarMiDia();
}

export function cambiarDelDia(id, campo, valor) {
  const item = MY_TRIP_ITEMS.find(function (x) { return x.id === id; });
  if (!item || (campo !== 'time' && campo !== 'fecha')) return;
  item[campo] = valor;
  renderTimelines();
  guardarMiDia();
}

export function agregarPropio(ev) {
  ev.preventDefault();
  const f = ev.target;
  if (!f.titulo.value.trim()) return;
  addPlaceToMyDay(f.titulo.value.trim(), 'Plan propio', null, f.hora.value, f.dia.value);
  f.reset();
}
