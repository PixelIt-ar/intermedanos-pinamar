// Guía: directorio de lugares con filtros por rubro y localidad, y la búsqueda.

import { FULL_GUIA_DATA } from '../datos/lugares.js';
import { nombresOfertas } from '../datos/ofertas.js';
import { LOC_LABEL } from '../datos/rubros.js';
import { switchTab } from '../base/ui.js';
import { catOf, coincide, esc, icon, setSegActive } from '../base/utils.js';
import { contactosHtml } from './contacto.js';
import { renderCategoryChips } from './filtros.js';

export let currentGuiaCat = 'ALL';
let currentGuiaLoc = 'ALL';
const GUIA_TANDA = 60; // son casi 500 fichas: se muestran de a tandas
let guiaVisibles = GUIA_TANDA;

export function showMoreGuia() { guiaVisibles += GUIA_TANDA; renderFullGuia(true); }

export function setGuiaCategory(cat) { currentGuiaCat = cat; renderCategoryChips(); renderFullGuia(); }
export function setGuiaLoc(loc, btn) { currentGuiaLoc = loc; setSegActive(btn); renderFullGuia(); }

export function openGuiaWithCat(cat) {
  switchTab('guia');
  setGuiaCategory(cat);
}

// sinFoco: cuando ya se buscó desde otro lado, para que en el celular no vuelva a salir el teclado
export function jumpSearchFromHero(val, sinFoco) {
  switchTab('guia');
  const inp = document.getElementById('guia-search-input');
  if (inp) {
    inp.value = val || '';
    renderFullGuia();
    if (!sinFoco) setTimeout(function () { inp.focus(); }, 60);
  }
}

// Lo que cargó el lugar (platos, alquileres, servicios...): hasta 8 y cuántos más
function ofreceHtml(item) {
  const of = nombresOfertas(item);
  if (!of.length) return '';
  return '<ul class="place__of" aria-label="Qué ofrece">' + of.slice(0, 8).map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') +
    (of.length > 8 ? '<li>+' + (of.length - 8) + '</li>' : '') + '</ul>';
}

export function renderFullGuia(sigue) {
  const box = document.getElementById('guia-directory-list');
  if (!box) return;
  if (sigue !== true) guiaVisibles = GUIA_TANDA;
  const q = (document.getElementById('guia-search-input') || {}).value || '';
  const list = FULL_GUIA_DATA.filter(function (item) {
    const okC = currentGuiaCat === 'ALL' || item.cat === currentGuiaCat;
    const okL = currentGuiaLoc === 'ALL' || item.localidad === currentGuiaLoc;
    return okC && okL && coincide(item, q.trim());
  });
  const total = document.getElementById('guia-total');
  if (total) total.textContent = list.length + (list.length === 1 ? ' lugar' : ' lugares');
  const mas = document.getElementById('guia-more');
  if (mas) mas.classList.toggle('hidden-el', list.length <= guiaVisibles);
  box.innerHTML = list.slice(0, guiaVisibles).map(function (item) {
    const c = catOf(item);
    const contacto = (item.reservas ? '<button class="ct" data-act="reservar" data-id="' + esc(item.id) + '">' + icon('cal') + 'Reservar</button>' : '') + contactosHtml(item, 'ct');
    return '<article class="place">' +
      '<div class="place__top"><span class="cat"><i style="background:' + c.color + '"></i>' + esc(item.badge) + '</span><em>' + (LOC_LABEL[item.localidad] || '') + '</em></div>' +
      '<h3 class="place__name">' + esc(item.name) + '</h3>' +
      '<p class="place__addr">' + esc(item.addr) + '</p>' +
      (item.info ? '<p class="place__txt">' + esc(item.info) + '</p>' : '') +
      (item.horario ? '<p class="place__txt">' + esc(item.horario) + '</p>' : '') +
      ofreceHtml(item) +
      (item.verificado ? '<p class="place__approx verif">Ficha verificada por el lugar</p>' : '') +
      (item.approx ? '<p class="place__approx">Ubicación aproximada</p>' : '') +
      (contacto ? '<div class="cts">' + contacto + '</div>' : '') +
      '<div class="place__btns">' + (item.lat ? '<button class="link" data-act="pin" data-id="' + item.id + '">ver en el mapa ' + icon('arrow') + '</button>' : '') +
        '<button class="link" data-act="place-day" data-id="' + item.id + '">+ mi día</button>' +
        (item.verificado ? '' : '<button class="link suave" data-act="soy-dueno" data-id="' + esc(item.id) + '">¿es tuyo?</button>') + '</div>' +
    '</article>';
  }).join('') || '<p class="ag-empty">No encontramos lugares con ese filtro.</p>';
}
