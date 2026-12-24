// Contacto propio de cada lugar: WhatsApp, web, Instagram o teléfono, según lo que tenga.
// La app informa y deriva: no toma reservas. Todo se abre en otra pestaña, porque Mi día vive en memoria.

import { esc, icon } from '../base/utils.js';

// WhatsApp de contacto de la app (publicidad, fotos y privacidad): 11 3681-9232. Si cambia, cambiarlo acá,
// en modales/credits.html, modales/privacidad.html y el pie de scripts/paginas.mjs.
const WA_CONTACTO = '1136819232';

function waUrl(numero, mensaje) { return 'https://wa.me/549' + numero + '?text=' + encodeURIComponent(mensaje); }

// Del más directo al menos directo: el primero es el que usan el feed y el botón principal del mapa
export function contactosDe(item) {
  const c = [];
  if (!item) return c;
  if (item.wa) c.push({ t: 'WhatsApp', i: icon('wa'), href: waUrl(item.wa, 'Hola! Vi ' + item.name + ' en intermedanospinamar.com y quería hacer una consulta.') });
  if (item.web) c.push({ t: 'Web', i: icon('external'), href: item.web });
  if (item.ig) c.push({ t: 'Instagram', i: icon('ig'), href: 'https://www.instagram.com/' + item.ig + '/' });
  if (item.tel) c.push({ t: 'Llamar', i: icon('phone'), href: 'tel:+54' + item.tel, mismo: true });
  return c;
}

export function contactoLink(c, clase, mensaje) {
  return '<a class="' + clase + '" href="' + esc(c.href) + '"' + (c.mismo ? '' : ' target="_blank" rel="noopener"') + '>' + c.i + esc(mensaje || c.t) + '</a>';
}

export function contactosHtml(item, clase) {
  return contactosDe(item).map(function (c) { return contactoLink(c, clase); }).join('');
}

// Escribir a la app: abre el chat con el mensaje escrito y la persona lo manda
export function escribirAIntermedanos(mensaje) {
  window.open(waUrl(WA_CONTACTO, mensaje), '_blank', 'noopener');
}
