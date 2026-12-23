// Publicidad ("Publicitá acá"), plan por voz (Hark) y créditos de las fotos.

import { PHOTO_CREDITS } from '../datos/creditos.js';
import { closeModal } from '../base/ui.js';
import { escribirAIntermedanos } from './contacto.js';
import { esc } from '../base/utils.js';
import { addPlaceToMyDay } from './mi-dia.js';

// "Publicitá acá": abre el WhatsApp de contacto con el pedido escrito
export function pedirPublicidad() {
  escribirAIntermedanos('Hola! Quiero publicitar en Intermédanos Pinamar (intermedanospinamar.com). ¿Me pasan las opciones y los precios?');
}

export function executeHarkVoicePlan() {
  closeModal('hark-modal');
  addPlaceToMyDay('Almuerzo frente al mar', 'Pedido por voz: elegí el parador en el mapa', null, '13:30 hs');
  addPlaceToMyDay('Atardecer en Kota Beach', 'Club de playa en Pinamar Norte', 'p1', '18:30 hs');
}

export function renderCredits() {
  const box = document.getElementById('credits-list');
  if (!box) return;
  box.innerHTML = PHOTO_CREDITS.map(function (c) {
    return '<li><b>' + esc(c.what) + ' · ' + esc(c.where) + '</b><a href="' + esc(c.page) + '" target="_blank" rel="noopener">' + esc(c.artist || 'Autor en Wikimedia Commons') + '</a> · ' + esc(c.lic) + '</li>';
  }).join('');
}
