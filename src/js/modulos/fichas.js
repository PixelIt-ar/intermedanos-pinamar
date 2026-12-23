// Suma a la guía lo que cargaron los titulares: lugares nuevos, datos actualizados, quién recibe reservas
// y qué ofrece cada uno (con el listado de ofertas para el buscador y las fichas).

import { FULL_GUIA_DATA } from '../datos/lugares.js';
import { OFERTAS } from '../datos/ofertas.js';
import { CATS } from '../datos/rubros.js';
import { llamarApi } from '../base/api.js';
import { renderCounts } from '../base/utils.js';
import { rerenderFeeds } from './feed.js';
import { renderCategoryChips, renderLegend } from './filtros.js';
import { renderFullGuia } from './guia.js';
import { currentMapCat, refrescarMapa, updateSelectedMapCard } from './mapa.js';

export async function cargarFichas() {
  let r;
  try { r = await llamarApi('GET', '/lugares'); } catch (e) { return; } // sin API la guía funciona igual, solo informativa
  OFERTAS.length = 0;
  Array.prototype.push.apply(OFERTAS, r.ofertas || []);
  r.lugares.forEach(function (x) {
    let item = FULL_GUIA_DATA.find(function (y) { return y.id === x.id; });
    if (!item) {
      if (!x.nuevo || !CATS[x.cat]) return;
      item = { badge: CATS[x.cat].one.toUpperCase() };
      FULL_GUIA_DATA.push(item);
    }
    Object.assign(item, x);
  });
  FULL_GUIA_DATA.forEach(function (x) { x.verificado = r.verificados.indexOf(x.id) > -1; });
  if (!r.lugares.length && !r.verificados.length) return;
  renderCounts();
  renderCategoryChips();
  renderLegend();
  renderFullGuia();
  rerenderFeeds();
  refrescarMapa(currentMapCat);
  // La ficha del lugar elegido en el mapa puede haber cambiado (datos u ofertas)
  if (window.__selectedMapPin) updateSelectedMapCard(window.__selectedMapPin);
}
