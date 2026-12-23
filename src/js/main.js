// Punto de entrada: deja en window lo que llama el markup, atiende los clics de los botones
// armados por código (data-act + data-id) y hace el primer render.

import { AGENDA_EVENTS } from './datos/agenda.js';
import { FULL_GUIA_DATA } from './datos/lugares.js';
import { CATS } from './datos/rubros.js';
import { closeModal, openModal, quickAction, scrollImperdibles, switchTab, toggleSolisTheme, updateTopState } from './base/ui.js';
import { findFeed, findPlace, renderCounts } from './base/utils.js';
import { abrirBuscador, clicFueraDelBuscador, elegirSugerencia, enviarBuscador, sugerir, teclaBuscador } from './modulos/buscar.js';
import { addEventToMyDay, renderAgenda, renderAgendaPreview, setAgendaCat, setAgendaDay, setAgendaLoc } from './modulos/agenda.js';
import { borrarMiCuenta, cambiarIngreso, cargarCuenta, conCuenta, enviarIngreso, ingresoSuelto, irACuenta, refrescarCuenta, salirDeLaCuenta } from './modulos/cuenta.js';
import { abrirAdmin, abrirAgendaDelLugar, abrirFicha, activarAdmin, agregarOferta, alternarOferta, borrarOfertaAdmin, buscarMiLugar, elegirMiLugar, enviarFicha, enviarTitular, pintarOfertas, resolverPedido, responderPedido, soyDueno, teclaOferta, verOtrosTipos } from './modulos/duenos.js';
import { bookFeedItem, createNewUserGastroPost, filterGastroPage, filterSocialCards, rerenderFeeds, toggleCardSaved } from './modulos/feed.js';
import { cargarFichas } from './modulos/fichas.js';
import { renderCategoryChips, renderLegend } from './modulos/filtros.js';
import { jumpSearchFromHero, openGuiaWithCat, renderFullGuia, setGuiaCategory, setGuiaLoc, showMoreGuia } from './modulos/guia.js';
import { filterMapMarkers, focusPinInsideOurWeb, initInAppMaps, openMapWithCategory, popupAct, postWazeAlert, renderCorredor, renderMapSideList, toggleGoogleMapTileLayer, updateSelectedMapCard } from './modulos/mapa.js';
import { agregarPropio, addPlaceToMyDay, cambiarDelDia, cargarMiDia, quitarDelDia } from './modulos/mi-dia.js';
import { renderPadok } from './modulos/padok.js';
import { abrirReserva, cancelarReserva, enviarReserva } from './modulos/pedidos.js';
import { subscribeWhatsapp } from './modulos/reservas.js';
import { executeHarkVoicePlan, pedirPublicidad, renderCredits } from './modulos/varios.js';

// Estado compartido entre módulos
// El mapa abre con un parador elegido (Kota Beach)
window.__selectedMapPin = findPlace('p1') || FULL_GUIA_DATA[0];

// Funciones que llaman los onclick="..." del markup y los botones de los popups del mapa.
// Los módulos no crean variables globales: todo lo que el HTML llama tiene que estar en esta lista.
Object.assign(window, {
  abrirBuscador, enviarBuscador, sugerir, teclaBuscador,
  abrirFicha, activarAdmin, agregarPropio, borrarMiCuenta, buscarMiLugar, cambiarIngreso, elegirMiLugar,
  enviarFicha, enviarIngreso, enviarReserva, enviarTitular, irACuenta, pintarOfertas, salirDeLaCuenta, soyDueno, teclaOferta,
  addPlaceToMyDay, closeModal, createNewUserGastroPost, executeHarkVoicePlan,
  filterGastroPage, filterSocialCards, focusPinInsideOurWeb, jumpSearchFromHero,
  openGuiaWithCat, openMapWithCategory, openModal, pedirPublicidad, popupAct,
  postWazeAlert, quickAction, renderFullGuia, renderMapSideList, scrollImperdibles, setAgendaCat,
  setAgendaDay, setAgendaLoc, setGuiaLoc, showMoreGuia, subscribeWhatsapp,
  switchTab, toggleGoogleMapTileLayer, toggleSolisTheme
});

// Un solo manejador para los botones que arma el código (data-act + data-id)
document.addEventListener('click', function (e) {
  clicFueraDelBuscador(e.target);
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.getAttribute('data-act');
  const id = el.getAttribute('data-id');
  if (act === 'pin') focusPinInsideOurWeb(id, true);
  else if (act === 'pin-soft') focusPinInsideOurWeb(id, false);
  else if (act === 'map-cat') filterMapMarkers(id);
  else if (act === 'mapa-rubro') openMapWithCategory(id);
  else if (act === 'guia-cat') setGuiaCategory(id);
  else if (act === 'place-day') { const p = findPlace(id); if (p) addPlaceToMyDay(p.name, p.addr, p.id); }
  else if (act === 'feed-save') toggleCardSaved(id);
  else if (act === 'feed-book') { const f = findFeed(id); if (f) bookFeedItem(f); }
  else if (act === 'feed-day') { const f = findFeed(id); if (f) addPlaceToMyDay(f.author, f.dishTitle, f.pinId); }
  else if (act === 'reservar') abrirReserva(id);
  else if (act === 'reserva-cancelar') cancelarReserva(el);
  else if (act === 'soy-dueno') soyDueno(id);
  else if (act === 'titular-elegir') elegirMiLugar(id);
  else if (act === 'lugar-editar') abrirFicha(id);
  else if (act === 'lugar-reservas') abrirAgendaDelLugar(id);
  else if (act === 'agenda-responder') responderPedido(el);
  else if (act === 'admin-aprobar') resolverPedido(id, true);
  else if (act === 'admin-rechazar') resolverPedido(id, false);
  else if (act === 'admin-oferta-borrar') borrarOfertaAdmin(el);
  else if (act === 'oferta') alternarOferta(el);
  else if (act === 'oferta-agregar') agregarOferta();
  else if (act === 'oferta-tipos') verOtrosTipos();
  else if (act === 'cuenta-crear') ingresoSuelto('crear');
  else if (act === 'cuenta-entrar') ingresoSuelto('entrar');
  else if (act === 'ir-cuenta') { closeModal('reserva-modal'); irACuenta(); }
  else if (act === 'ir-guia') openGuiaWithCat(id);
  else if (act === 'abrir') openModal(id);
  else if (act === 'dia-quitar') quitarDelDia(id);
  else if (act.indexOf('sug-') === 0) elegirSugerencia(act, id);
  else if (act === 'ev-day') { const ev = AGENDA_EVENTS[Number(id)]; if (ev) addEventToMyDay(ev); }
});

document.addEventListener('change', function (e) {
  if (e.target.dataset && e.target.dataset.dia) cambiarDelDia(e.target.dataset.dia, e.target.dataset.campo, e.target.value);
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') document.querySelectorAll('.modal:not(.hidden-el)').forEach(function (m) { closeModal(m.id); });
  // La tecla / abre el buscador, salvo que se esté escribiendo en un campo
  if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !e.target.isContentEditable && !document.querySelector('.modal:not(.hidden-el)')) { e.preventDefault(); abrirBuscador(); }
});
window.addEventListener('scroll', updateTopState, { passive: true });
window.addEventListener('load', initInAppMaps);

renderCounts();
renderCategoryChips();
renderLegend();
cargarMiDia();
rerenderFeeds();
renderFullGuia();
renderAgenda();
renderAgendaPreview();
renderCredits();
renderPadok();
renderCorredor();
updateSelectedMapCard(window.__selectedMapPin);
updateTopState();
setTimeout(initInAppMaps, 250);

// Cuentas: la sesión es por dominio, así que todo pasa en el principal
if (/^(www\.)?intermedanos\.com$|^www\.intermedanospinamar\.com$/.test(location.hostname)) {
  location.replace('https://intermedanospinamar.com' + location.pathname + location.search + location.hash);
}
cargarFichas();
// Links directos para compartir: /#cuenta, /#tengo-un-lugar y /#admin, y los de las páginas para
// buscadores (scripts/paginas.mjs): /#lugar/<id>, /#mapa, /#mapa/<rubro>, /#guia y /#agenda.
// También cuando se escriben con la página ya abierta (cambiar solo el # no la vuelve a cargar).
function abrirDesdeElLink() {
  const h = decodeURIComponent(location.hash);
  if (h === '#cuenta') irACuenta();
  if (h === '#tengo-un-lugar') soyDueno('');
  if (h === '#admin') abrirAdmin();
  if (h === '#guia' || h === '#agenda') switchTab(h.slice(1));
  // El mapa se arma unos milisegundos después de cargar (initInAppMaps)
  const lugar = /^#lugar\/(.+)$/.exec(h), rubro = /^#mapa(?:\/(\w+))?$/.exec(h);
  if (lugar && findPlace(lugar[1])) setTimeout(function () { focusPinInsideOurWeb(lugar[1], true); }, 350);
  if (rubro) setTimeout(function () { if (rubro[1] && CATS[rubro[1]]) openMapWithCategory(rubro[1]); else switchTab('mapa'); }, 350);
}
cargarCuenta().then(function () {
  abrirDesdeElLink();
  window.addEventListener('hashchange', abrirDesdeElLink);
});
document.addEventListener('visibilitychange', function () { if (!document.hidden) refrescarCuenta(); });
