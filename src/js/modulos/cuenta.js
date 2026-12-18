// Cuenta: crear, ingresar, salir, y la pestaña "Mi cuenta" con las reservas y los lugares de cada persona.

import { enviarFormulario, llamarApi } from '../base/api.js';
import { closeModal, openModal, quickAction, switchTab } from '../base/ui.js';
import { esc, icon } from '../base/utils.js';
import { adminHtml, cargarPedidosAdmin, misLugaresHtml } from './duenos.js';
import { cargarMiDia, sincronizarReservas, vaciarMiDia } from './mi-dia.js';
import { misReservasHtml } from './pedidos.js';
import { rerenderFeeds } from './feed.js';

// yo: null sin cuenta; con cuenta { nombre, email, tel, admin, reservas, lugares }
export const sesion = { yo: null };
let alIngresar = null; // lo que la persona quería hacer antes de que le pidiéramos la cuenta
let modoIngreso = 'crear';

export async function cargarCuenta() {
  try { sesion.yo = (await llamarApi('GET', '/yo')).yo; } catch (e) { sesion.yo = null; }
  aplicarCuenta();
}

function aplicarCuenta() {
  cargarMiDia();
  rerenderFeeds();
  renderCuenta();
  if (sesion.yo) sincronizarReservas(sesion.yo.reservas);
  if (sesion.yo && sesion.yo.admin) cargarPedidosAdmin();
}

// Vuelve a pedir reservas y lugares, por si cambiaron del otro lado
export async function refrescarCuenta() {
  if (!sesion.yo) return;
  try {
    const nuevo = (await llamarApi('GET', '/yo')).yo;
    if (!nuevo) { sesion.yo = null; vaciarMiDia(); } else { sesion.yo.reservas = nuevo.reservas; sesion.yo.lugares = nuevo.lugares; sesion.yo.admin = nuevo.admin; }
    renderCuenta();
    if (sesion.yo) sincronizarReservas(sesion.yo.reservas);
  } catch (e) { /* sin conexión: queda lo que ya se ve */ }
}

// Corre la acción si hay cuenta; si no, la pide y la corre al terminar
export function conCuenta(accion, dueno) {
  if (sesion.yo) { accion(); return; }
  alIngresar = accion;
  abrirIngreso('crear', dueno);
}

export function abrirIngreso(modo, dueno) {
  modoIngreso = modo;
  const crear = modo === 'crear';
  document.getElementById('ingreso-titulo').textContent = crear ? 'Creá tu cuenta' : 'Ingresá';
  document.getElementById('ingreso-bajada').textContent = !crear ? 'Con el correo y la contraseña que elegiste.'
    : dueno ? 'Con tu cuenta vas a administrar la ficha de tu lugar y recibir reservas.' : 'Para guardar tu día y pedir reservas en hoteles, paradores y restaurantes.';
  document.querySelectorAll('[data-solo-crear]').forEach(function (el) { el.classList.toggle('hidden-el', !crear); });
  document.getElementById('ingreso-clave').setAttribute('autocomplete', crear ? 'new-password' : 'current-password');
  document.getElementById('ingreso-boton').textContent = crear ? 'crear mi cuenta' : 'ingresar';
  document.getElementById('ingreso-cambio').textContent = crear ? 'Ya tengo cuenta' : 'Todavía no tengo cuenta';
  document.querySelector('#login-modal .form-error').textContent = '';
  openModal('login-modal');
}
// Desde los botones de la pestaña: no hay nada pendiente para después
export function ingresoSuelto(modo) { alIngresar = null; abrirIngreso(modo); }
export function cambiarIngreso() { abrirIngreso(modoIngreso === 'crear' ? 'entrar' : 'crear'); }

export function enviarIngreso(ev) {
  enviarFormulario(ev, async function (campos, form) {
    const ruta = modoIngreso === 'crear' ? '/registro' : '/ingresar';
    sesion.yo = (await llamarApi('POST', ruta, campos)).yo;
    form.reset();
    closeModal('login-modal');
    aplicarCuenta();
    quickAction('Hola, ' + sesion.yo.nombre.split(' ')[0]);
    const seguir = alIngresar;
    alIngresar = null;
    if (seguir) seguir(); else irACuenta();
  });
}

export function irACuenta() {
  if (!sesion.yo) alIngresar = null;
  switchTab('cuenta');
  refrescarCuenta();
}

export async function salirDeLaCuenta() {
  try { await llamarApi('POST', '/salir', {}); } catch (e) { quickAction(e.message); return; }
  sesion.yo = null;
  vaciarMiDia();
  rerenderFeeds();
  renderCuenta();
  quickAction('Saliste de tu cuenta');
}

export function borrarMiCuenta(ev) {
  enviarFormulario(ev, async function (campos, form) {
    await llamarApi('DELETE', '/yo', campos);
    form.reset();
    closeModal('borrar-modal');
    sesion.yo = null;
    vaciarMiDia();
    renderCuenta();
    quickAction('Borramos tu cuenta y tus datos');
  });
}

export function renderCuenta() {
  const etiqueta = document.getElementById('top-auth-label'), yo = sesion.yo;
  const avisos = yo ? yo.lugares.reduce(function (n, l) { return n + l.pendientes; }, 0) : 0;
  if (etiqueta) etiqueta.textContent = yo ? yo.nombre.split(' ')[0] + (avisos ? ' · ' + avisos : '') : '';
  // En /#admin, quien tiene cuenta y todavía no administra ve el campo para la clave,
  // entre por donde entre (la ventana de ingreso, los botones de la pestaña o ya con sesión)
  const clave = document.getElementById('admin-clave');
  if (clave) clave.classList.toggle('hidden-el', !(yo && !yo.admin && location.hash === '#admin'));
  const box = document.getElementById('cuenta-box');
  if (!box) return;
  document.getElementById('cuenta-titulo').textContent = yo ? 'Hola, ' + yo.nombre.split(' ')[0] : 'Tu cuenta en Intermédanos';
  document.getElementById('cuenta-salir').classList.toggle('hidden-el', !yo);
  if (!yo) {
    box.innerHTML = '<div class="cta-duo">' +
      '<article class="side-card"><p class="eyebrow">Vengo a Pinamar</p><h2 class="h3 sm">Armá tu viaje</h2><p class="small">Guardá tu día, pedí reservas en hoteles, paradores y restaurantes, y seguí la respuesta de cada lugar.</p>' +
        '<div class="place__btns"><button class="btn" data-act="cuenta-crear">crear mi cuenta</button><button class="pill" data-act="cuenta-entrar">ya tengo cuenta</button></div></article>' +
      '<article class="side-card"><p class="eyebrow">Tengo un lugar</p><h2 class="h3 sm">Administrá tu ficha</h2><p class="small">Elegí tu hotel, parador o restaurante del listado, o agregalo si no está. Actualizás tus datos y recibís reservas.</p>' +
        '<div class="place__btns"><button class="btn" data-act="soy-dueno" data-id="">' + icon('shop') + 'ingresar como dueño</button></div></article></div>';
    return;
  }
  box.innerHTML =
    (yo.admin ? '<section class="cta-sec" id="cuenta-admin">' + adminHtml() + '</section>' : '') +
    '<section class="cta-sec"><div class="cta-h"><h2 class="h3 sm">Mis reservas</h2><button class="more" data-act="ir-guia" data-id="alojamiento">buscar dónde ' + icon('arrow') + '</button></div>' + misReservasHtml(yo.reservas) + '</section>' +
    '<section class="cta-sec"><div class="cta-h"><h2 class="h3 sm">Mis lugares</h2><button class="more" data-act="soy-dueno" data-id="">' + (yo.lugares.length ? 'sumar otro' : 'tengo un lugar') + ' ' + icon('plus') + '</button></div>' + misLugaresHtml(yo.lugares) + '</section>' +
    '<p class="src cta-pie">' + esc(yo.email) + ' · <button class="link" data-act="abrir" data-id="privacidad-modal">privacidad</button> · <button class="link" data-act="abrir" data-id="borrar-modal">borrar mi cuenta</button></p>';
}
