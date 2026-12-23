// Buscador: el campo de la portada y el de la lupa de la barra (buscar-modal). Mientras se escribe
// muestra rubros, lo que ofrecen los lugares (platos, alquileres, servicios), lugares y eventos;
// Enter sin elegir nada lleva a la Guía con lo escrito.

import { AGENDA_EVENTS } from '../datos/agenda.js';
import { FULL_GUIA_DATA } from '../datos/lugares.js';
import { OFERTAS, TIPOS_OFERTA, ofertaPorId } from '../datos/ofertas.js';
import { CATS, CAT_ORDER, LOC_LABEL } from '../datos/rubros.js';
import { closeModal, openModal } from '../base/ui.js';
import { catOf, coincide, countCat, esc, icon, normal } from '../base/utils.js';
import { diaIso } from './agenda.js';
import { soyDueno } from './duenos.js';
import { jumpSearchFromHero, openGuiaWithCat, setGuiaCategory } from './guia.js';
import { focusPinInsideOurWeb } from './mapa.js';

const MAX_LUGARES = 6;
const MAX_EVENTOS = 3;
const MAX_OFERTAS = 4;
// Otras palabras con las que se busca cada rubro ("hotel" lleva a Alojamiento)
const ALIAS = {
  alojamiento: 'hotel hoteles hostel hosteria apart cabanas camping dormir',
  restaurante: 'comer comida parrilla pizzeria',
  cafe: 'cafeteria helado heladeria',
  supermercado: 'supermercado almacen',
  estacion: 'nafta combustible',
  guarderia: 'cuatri cuatriciclo cuatriciclos utv',
  gomeria: 'neumaticos cubiertas'
};

let activo = null; // el campo que se está usando

// Primero los que empiezan con lo escrito, después los que lo tienen al comienzo de una palabra
// del nombre y al final los que coinciden por dirección, rubro o descripción
function puntaje(item, nq) {
  const n = normal(item.name);
  if (n.indexOf(nq) === 0) return 0;
  if ((' ' + n).indexOf(' ' + nq) > -1) return 1;
  if (n.indexOf(nq) > -1) return 2;
  return 3;
}

function lugaresPara(q) {
  const nq = normal(q);
  return FULL_GUIA_DATA
    .map(function (item, i) { return { item: item, i: i }; })
    .filter(function (x) { return coincide(x.item, q); })
    .map(function (x) { x.p = puntaje(x.item, nq); return x; })
    .sort(function (a, b) { return a.p - b.p || a.i - b.i; })
    .map(function (x) { return x.item; });
}

function rubrosPara(nq) {
  if (nq.length < 3 || nq.indexOf(' ') > -1) return [];
  return CAT_ORDER.filter(function (c) {
    const palabras = normal(CATS[c].label + ' ' + CATS[c].one + ' ' + (ALIAS[c] || '')).split(/\s+/);
    return palabras.some(function (p) { return p.indexOf(nq) === 0; });
  });
}

// Cada palabra escrita tiene que ser el comienzo de una palabra del nombre ("pizza pepp" → Pizza de pepperoni)
function ofertasPara(nq) {
  if (nq.length < 3) return [];
  const palabras = nq.split(/\s+/);
  return OFERTAS.filter(function (o) {
    const n = ' ' + normal(o.nombre);
    return palabras.every(function (p) { return n.indexOf(' ' + p) > -1; });
  });
}

function eventosPara(nq) {
  const hoy = diaIso();
  const palabras = nq.split(/\s+/);
  return AGENDA_EVENTS.filter(function (ev) {
    if (ev.date < hoy) return false;
    const hay = normal([ev.title, ev.place, LOC_LABEL[ev.loc]].join(' '));
    return palabras.every(function (p) { return hay.indexOf(p) > -1; });
  });
}

function fechaCorta(iso) {
  if (iso === diaIso()) return 'hoy';
  if (iso === diaIso(1)) return 'mañana';
  return new Date(iso + 'T12:00:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.', '');
}

function filaRubro(c) {
  const cat = CATS[c];
  return '<button type="button" class="sug__fila" role="option" data-act="sug-rubro" data-id="' + c + '">' +
    '<span class="sug__ic" style="--c:' + cat.color + '">' + icon(cat.icon) + '</span>' +
    '<span><b>' + esc(cat.label) + '</b><span>Ver todos en la guía</span></span><em>' + countCat(c) + '</em></button>';
}

function filaLugar(item) {
  const cat = catOf(item);
  return '<button type="button" class="sug__fila" role="option" data-act="sug-lugar" data-id="' + esc(item.id) + '">' +
    '<span class="sug__ic" style="--c:' + cat.color + '">' + icon(cat.icon) + '</span>' +
    '<span><b>' + esc(item.name) + '</b><span>' + esc(item.badge || cat.one) + ' · ' + esc(LOC_LABEL[item.localidad] || '') + '</span></span>' +
    (item.lat ? '<em>' + icon('pin') + '</em>' : '') + '</button>';
}

function filaOferta(o) {
  const t = TIPOS_OFERTA[o.tipo] || TIPOS_OFERTA.servicio;
  return '<button type="button" class="sug__fila" role="option" data-act="sug-oferta" data-id="' + o.id + '">' +
    '<span class="sug__ic" style="--c:' + t.color + '">' + icon(t.icon) + '</span>' +
    '<span><b>' + esc(o.nombre) + '</b><span>' + (o.n === 1 ? 'Lo ofrece 1 lugar' : 'Lo ofrecen ' + o.n + ' lugares') + '</span></span><em>' + o.n + '</em></button>';
}

function filaEvento(ev) {
  return '<a class="sug__fila" role="option" href="' + esc(ev.url) + '" target="_blank" rel="noopener" data-act="sug-cerrar">' +
    '<span class="sug__ic sug__fecha">' + esc(fechaCorta(ev.date)) + '</span>' +
    '<span><b>' + esc(ev.title) + '</b><span>' + esc(ev.place) + (ev.time && /\d/.test(ev.time) ? ' · ' + esc(ev.time) : '') + '</span></span>' +
    '<em>' + icon('external') + '</em></a>';
}

function seccion(titulo, filas) { return '<p class="sug__h">' + titulo + '</p>' + filas; }

function sugerenciasHtml(q) {
  const nq = normal(q);
  if (!nq) return seccion('Rubros', CAT_ORDER.slice(0, 7).map(filaRubro).join(''));
  const rubros = rubrosPara(nq);
  const ofertas = ofertasPara(nq);
  const conLugares = ofertas.filter(function (o) { return o.n > 0; }).sort(function (a, b) { return b.n - a.n; });
  const lugares = lugaresPara(q);
  const eventos = eventosPara(nq);
  let h = '';
  if (rubros.length) h += seccion('Rubros', rubros.map(filaRubro).join(''));
  if (conLugares.length) h += seccion('Qué ofrecen', conLugares.slice(0, MAX_OFERTAS).map(filaOferta).join(''));
  if (lugares.length) h += seccion('Lugares', lugares.slice(0, MAX_LUGARES).map(filaLugar).join(''));
  if (eventos.length) h += seccion('Agenda', eventos.slice(0, MAX_EVENTOS).map(filaEvento).join(''));
  // Algo del listado que todavía nadie cargó (los lugares lo suman desde su ficha)
  const sinCargar = !conLugares.length && !lugares.length && ofertas[0];
  if (sinCargar) h += '<p class="sug__vacio">Todavía ningún lugar cargó «' + esc(sinCargar.nombre) + '». Si tu lugar lo ofrece, <button type="button" class="link" data-act="sug-dueno">sumalo a tu ficha</button>.</p>';
  if (!h) h = '<p class="sug__vacio">No encontramos «' + esc(q) + '». Probá con otra palabra o con el nombre del lugar.</p>';
  if (lugares.length > MAX_LUGARES) h += '<button type="button" class="sug__todo" role="option" data-act="sug-guia">Ver los ' + lugares.length + ' lugares en la guía ' + icon('arrow') + '</button>';
  return h;
}

function cajaDe(input) { return document.getElementById(input.getAttribute('aria-controls')); }

function mostrar(input, abierto) {
  const caja = cajaDe(input);
  if (!caja) return;
  caja.classList.toggle('hidden-el', !abierto);
  input.setAttribute('aria-expanded', abierto ? 'true' : 'false');
}

// oninput y onfocus de los dos campos
export function sugerir(input, alEntrar) {
  activo = input;
  const caja = cajaDe(input);
  if (!caja) return;
  caja.innerHTML = sugerenciasHtml(input.value.trim());
  mostrar(input, true);
  if (input.id === 'portada-buscar') ubicar(input, caja, alEntrar);
}

// Las sugerencias de la portada flotan: en el celular el campo sube hasta la barra para que no
// queden abajo del teclado; en la compu, si no entran abajo, se abren hacia arriba
function ubicar(input, caja, alEntrar) {
  const campo = input.parentElement;
  const barra = document.querySelector('.top');
  const tope = (barra ? barra.offsetHeight : 68) + 14;
  const alto = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  if (window.innerWidth < 1024) {
    if (alEntrar) {
      const y = window.scrollY + campo.getBoundingClientRect().top - tope;
      if (y > window.scrollY + 4) window.scrollTo({ top: y, behavior: 'smooth' });
    }
    caja.classList.remove('sug--arriba');
    caja.style.maxHeight = Math.max(200, Math.min(440, alto - tope - campo.offsetHeight - 24)) + 'px';
    return;
  }
  const r = campo.getBoundingClientRect();
  const abajo = alto - r.bottom - 24;
  const arriba = r.top - tope - 10;
  const darVuelta = abajo < 320 && arriba > abajo;
  caja.classList.toggle('sug--arriba', darVuelta);
  caja.style.maxHeight = Math.max(200, Math.min(460, darVuelta ? arriba : abajo)) + 'px';
}

// Flechas para moverse entre las sugerencias, Enter para elegir y Escape para cerrar
export function teclaBuscador(e) {
  const input = e.target;
  const caja = cajaDe(input);
  if (!caja) return;
  const filas = Array.prototype.slice.call(caja.querySelectorAll('.sug__fila, .sug__todo'));
  const actual = filas.findIndex(function (f) { return f.classList.contains('is-sel'); });
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (caja.classList.contains('hidden-el')) { sugerir(input); return; }
    if (!filas.length) return;
    const sig = e.key === 'ArrowDown' ? (actual + 1) % filas.length : (actual <= 0 ? filas.length - 1 : actual - 1);
    filas.forEach(function (f, i) { f.classList.toggle('is-sel', i === sig); });
    filas[sig].scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter' && actual > -1) {
    e.preventDefault();
    filas[actual].click();
  } else if (e.key === 'Escape' && input.id === 'portada-buscar') {
    mostrar(input, false);
  }
}

// Enter o el botón "buscar" sin una sugerencia elegida: la Guía con lo escrito
export function enviarBuscador(e) {
  e.preventDefault();
  const input = e.target.querySelector('input');
  activo = input;
  if (input.value.trim()) elegirSugerencia('sug-guia');
  else sugerir(input);
}

export function abrirBuscador() {
  openModal('buscar-modal');
  const input = document.getElementById('buscar-input');
  if (!input) return;
  input.value = '';
  sugerir(input);
  input.focus();
}

export function cerrarBuscador() {
  closeModal('buscar-modal');
  const p = document.getElementById('portada-buscar');
  if (p) { mostrar(p, false); p.blur(); }
}

// Clic afuera del campo de la portada: se cierran sus sugerencias
export function clicFueraDelBuscador(target) {
  const p = document.getElementById('portada-buscar');
  if (p && !target.closest('.buscador--portada')) mostrar(p, false);
}

export function elegirSugerencia(tipo, id) {
  const q = activo ? activo.value.trim() : '';
  cerrarBuscador();
  const guia = document.getElementById('guia-search-input');
  if (tipo === 'sug-lugar') focusPinInsideOurWeb(id, true);
  else if (tipo === 'sug-rubro') { if (guia) guia.value = ''; openGuiaWithCat(id); }
  else if (tipo === 'sug-guia') { setGuiaCategory('ALL'); jumpSearchFromHero(q, true); }
  else if (tipo === 'sug-oferta') { const o = ofertaPorId(Number(id)); setGuiaCategory('ALL'); jumpSearchFromHero(o ? o.nombre : q, true); }
  else if (tipo === 'sug-dueno') soyDueno('');
}
