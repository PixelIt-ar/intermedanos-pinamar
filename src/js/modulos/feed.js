// Feed de paradores, platos y experiencias (en Explorar y en la pestaña Gastro).

import { SOCIAL_GASTRO_FEED } from '../datos/feed.js';
import { closeModal, quickAction } from '../base/ui.js';
import { esc, findFeed, findPlace, icon, setSegActive } from '../base/utils.js';
import { contactoLink, contactosDe } from './contacto.js';
import { focusPinInsideOurWeb } from './mapa.js';
import { guardarMiDia } from './mi-dia.js';
import { padokUrl } from './padok.js';
import { bookTravesia } from './reservas.js';

function feedCard(item) {
  // Las novedades de Padok llevan a padok.pixelit.ar en otra pestaña y no tienen pin ni "+ mi día"
  const padok = item.action === 'padok';
  // 'contacto' lleva al WhatsApp, la web, el Instagram o el teléfono del lugar, lo que tenga
  const c = item.action === 'contacto' ? contactosDe(findPlace(item.pinId))[0] : null;
  const cta = c ? contactoLink(c, 'fd__ct') : item.action === 'contacto' ? '' : padok
    ? '<a href="' + esc(padokUrl(item.padokRuta)) + '" target="_blank" rel="noopener">' + esc(item.cta) + icon('external') + '</a>'
    : '<button data-act="feed-book" data-id="' + item.id + '">' + esc(item.cta) + '</button>';
  const cierre = padok
    ? '<span class="fd__src">padok.pixelit.ar</span>'
    : (item.pinId ? '<button data-act="pin" data-id="' + item.pinId + '" aria-label="Ver en el mapa">' + icon('pin') + 'mapa</button>' : '') +
      '<button data-act="feed-day" data-id="' + item.id + '">+ mi día</button>';
  return '<article class="fd">' +
    '<div class="fd__ph"><img src="' + esc(item.photo) + '" alt="" loading="lazy" style="object-position:' + (item.pos || '50% 50%') + '">' +
      '<span class="tag">' + esc(item.tag) + '</span>' +
      '<button class="fd__heart' + (item.saved ? ' on' : '') + '" data-act="feed-save" data-id="' + item.id + '" aria-label="Guardar">' + icon('heart') + '</button></div>' +
    '<div class="fd__row"><b>' + esc(item.author) + '</b>' + cta + '</div>' +
    '<p class="fd__sub">' + esc(item.dishTitle) + '</p>' +
    '<div class="fd__meta">' +
      cierre +
    '</div></article>';
}

function renderSocialCardsInto(containerId, filter) {
  const f = filter || 'ALL';
  const box = document.getElementById(containerId);
  if (!box) return;
  const list = SOCIAL_GASTRO_FEED.filter(function (x) {
    if (f === 'ALL') return true;
    if (f === 'SAVED') return x.saved;
    return x.cat === f;
  });
  box.innerHTML = list.map(feedCard).join('') || '<p class="ag-empty">Todavía no guardaste nada. Tocá el corazón de una tarjeta.</p>';
}

export function rerenderFeeds() {
  renderSocialCardsInto('discover-social-grid', window.__discoverFilter || 'ALL');
  renderSocialCardsInto('full-gastro-grid', window.__gastroFilter || 'ALL');
}

export function toggleCardSaved(id) {
  const item = findFeed(id);
  if (!item) return;
  item.saved = !item.saved;
  rerenderFeeds();
  guardarMiDia();
  quickAction(item.saved ? 'Guardado en tus favoritos' : 'Quitado de tus guardados');
}

export function bookFeedItem(item) {
  if (item.action === 'trav') bookTravesia(item.author);
  else focusPinInsideOurWeb(item.pinId, true);
}

export function createNewUserGastroPost() {
  const place = (document.getElementById('post-place-input').value || 'Pinamar').trim();
  const dish = (document.getElementById('post-dish-input').value || 'Atardecer frente al mar').trim();
  SOCIAL_GASTRO_FEED.unshift({
    id: Date.now(), cat: 'PARADOR', tag: 'RECIÉN SUBIDO', author: place, photo: '/img/st-sunset2.webp', pos: '50% 55%',
    dishTitle: dish, saved: true, action: 'contacto'
  });
  document.getElementById('post-place-input').value = '';
  document.getElementById('post-dish-input').value = '';
  closeModal('post-modal');
  window.__discoverFilter = 'ALL';
  window.__gastroFilter = 'ALL';
  rerenderFeeds();
  quickAction('Tu publicación ya está en el feed');
}

export function filterSocialCards(filter, btn) {
  window.__discoverFilter = filter;
  setSegActive(btn);
  renderSocialCardsInto('discover-social-grid', filter);
}

export function filterGastroPage(filter, btn) {
  window.__gastroFilter = filter;
  setSegActive(btn);
  renderSocialCardsInto('full-gastro-grid', filter);
}
