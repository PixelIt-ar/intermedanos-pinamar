// Reservas, del lado de quien viaja: pedir en un lugar que las recibe, ver el estado y cancelar.

import { enviarFormulario, llamarApi } from '../base/api.js';
import { closeModal, openModal, quickAction } from '../base/ui.js';
import { esc, findPlace, icon } from '../base/utils.js';
import { diaIso, diaLargo } from './agenda.js';
import { conCuenta, refrescarCuenta, sesion } from './cuenta.js';
import { addPlaceToMyDay } from './mi-dia.js';

const ESTADOS = { pendiente: 'Esperando respuesta', confirmada: 'Confirmada', rechazada: 'Sin lugar', cancelada: 'Cancelada' };
let lugarDelPedido = null;

export function estadoHtml(estado) { return '<span class="estado ' + esc(estado) + '">' + esc(ESTADOS[estado] || estado) + '</span>'; }

// "del viernes 8 de enero al domingo 10 de enero · 2 personas" o "viernes 8 de enero · 21:00 · 4 personas"
export function cuandoHtml(r) {
  return esc((r.hasta ? 'del ' + diaLargo(r.desde) + ' al ' + diaLargo(r.hasta) : diaLargo(r.desde) + ' · ' + r.hora) + ' · ' + r.personas + (r.personas === 1 ? ' persona' : ' personas'));
}

export function waDirecto(numero, mensaje) { return 'https://wa.me/549' + numero + '?text=' + encodeURIComponent(mensaje); }

export function abrirReserva(id) {
  const item = findPlace(id);
  if (!item || !item.reservas) return;
  conCuenta(function () {
    const noches = item.cat === 'alojamiento', form = document.getElementById('reserva-form');
    lugarDelPedido = item;
    form.reset();
    form.classList.remove('hidden-el');
    document.getElementById('reserva-lista').classList.add('hidden-el');
    form.querySelector('.form-error').textContent = '';
    document.getElementById('reserva-lugar').textContent = item.name;
    document.getElementById('reserva-desde-lbl').textContent = noches ? 'Llegada' : 'Día';
    document.querySelectorAll('[data-noches]').forEach(function (el) { el.classList.toggle('hidden-el', (el.getAttribute('data-noches') === 'si') !== noches); });
    form.desde.min = form.hasta.min = diaIso();
    form.nombre.value = sesion.yo.nombre;
    form.tel.value = sesion.yo.tel;
    openModal('reserva-modal');
  });
}

export function enviarReserva(ev) {
  enviarFormulario(ev, async function (campos, form) {
    const item = lugarDelPedido;
    const r = await llamarApi('POST', '/reservas', Object.assign(campos, { lugar: item.id, personas: Number(campos.personas) }));
    const pedido = { desde: campos.desde, hasta: item.cat === 'alojamiento' ? campos.hasta : '', hora: campos.hora, personas: Number(campos.personas) };
    const aviso = r.lugar.wa ? '<a class="btn block" target="_blank" rel="noopener" href="' + esc(waDirecto(r.lugar.wa, 'Hola! Pedí una reserva en ' + item.name + ' desde intermedanospinamar.com. Código ' + r.codigo + ', a nombre de ' + campos.nombre + '.')) + '">' + icon('wa') + 'avisarles por WhatsApp</a>' : '';
    form.classList.add('hidden-el');
    const listo = document.getElementById('reserva-lista');
    listo.classList.remove('hidden-el');
    listo.innerHTML = '<p><b>Tu pedido quedó enviado.</b> ' + esc(item.name) + ' lo tiene que confirmar: hasta entonces no es una reserva firme.</p>' +
      '<div class="note"><span>' + cuandoHtml(pedido) + '</span><strong>' + esc(r.codigo) + '</strong></div>' +
      '<div class="stack">' + aviso + '<button class="pill block" data-act="ir-cuenta">ver mis reservas</button></div>';
    addPlaceToMyDay('Reserva en ' + item.name, 'Reserva ' + r.codigo + ' · a confirmar por el lugar', item.id, pedido.hora, pedido.desde);
    refrescarCuenta();
  });
}

export function misReservasHtml(lista) {
  return lista.map(function (r) {
    const viva = (r.estado === 'pendiente' || r.estado === 'confirmada') && (r.hasta || r.desde) >= diaIso();
    return '<article class="rv"><div><b>' + esc(r.lugarNombre) + '</b><span>' + cuandoHtml(r) + '</span>' + (r.respuesta ? '<p>"' + esc(r.respuesta) + '"</p>' : '') + '<small>' + esc(r.codigo) + '</small></div>' +
      '<div class="rv__acts">' + estadoHtml(r.estado) +
        (viva && r.lugarWa ? '<a class="pill sm" target="_blank" rel="noopener" href="' + esc(waDirecto(r.lugarWa, 'Hola! Te escribo por mi reserva ' + r.codigo + ' en ' + r.lugarNombre + '.')) + '">' + icon('wa') + 'escribir</a>' : '') +
        (viva ? '<button class="pill sm" data-act="reserva-cancelar" data-id="' + r.id + '">cancelar</button>' : '') + '</div></article>';
  }).join('') || '<p class="small">Todavía no pediste reservas. En la guía, los lugares que las reciben tienen el botón "reservar".</p>';
}

export async function cambiarReserva(id, estado, respuesta) {
  await llamarApi('PATCH', '/reservas/' + id, { estado: estado, respuesta: respuesta || '' });
  await refrescarCuenta();
}

// Primer toque avisa, segundo toque cancela: sin ventanas de confirmación del navegador
export function cancelarReserva(boton) {
  if (!boton.dataset.seguro) { boton.dataset.seguro = '1'; boton.textContent = '¿seguro? tocá de nuevo'; return; }
  cambiarReserva(boton.getAttribute('data-id'), 'cancelada').then(function () { quickAction('Reserva cancelada'); }).catch(function (e) { quickAction(e.message); });
}

export function cerrarReserva() { closeModal('reserva-modal'); }
