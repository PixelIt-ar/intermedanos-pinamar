// Turnos de travesías, salidas y aviso por WhatsApp. Nada se reserva acá: los pedidos a la guardería
// abren su WhatsApp con el mensaje escrito.

import { closeModal, quickAction } from '../base/ui.js';
import { escribirALaGuarderia } from './contacto.js';

export function bookTravesia(name) {
  escribirALaGuarderia('Hola! Quiero consultar por: ' + name + '. ¿Qué días y horarios tienen?');
  quickAction('Abrimos el WhatsApp de la guardería');
}

export function pickSeg(groupId, btn, inputId, value) {
  document.querySelectorAll('#' + groupId + ' button').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
  document.getElementById(inputId).value = value;
}

export function confirmUTVOrder() {
  const val = function (id) { return document.getElementById(id).value; };
  const dia = val('utv-day-input'); // aaaa-mm-dd o vacío
  const cuando = dia ? ' el ' + dia.split('-').reverse().slice(0, 2).join('/') : '';
  closeModal('utv-modal');
  escribirALaGuarderia('Hola! Quiero programar una salida' + cuando + ', ' + val('utv-hour-select') + '. Vehículo: ' + val('utv-unit-select') + '. Presión: ' + val('utv-psi-select') + '.');
  quickAction('Abrimos el WhatsApp de la guardería con tu pedido');
}

export function subscribeWhatsapp() {
  const inp = document.getElementById('wa-sub-input');
  if (!inp || !inp.value.trim()) { quickAction('Escribí tu número de WhatsApp'); return; }
  inp.value = '';
  quickAction('¡Listo! Te avisamos por WhatsApp (demo: el número no se guarda)');
}
