// Del lado del lugar: reclamar una ficha del listado o agregar una nueva, editarla y responder reservas.
// También la aprobación de pedidos (administración).

import { FULL_GUIA_DATA } from '../datos/lugares.js';
import { OFERTAS, TIPOS_OFERTA, TIPO_ORDEN, claveOferta, tiposDelRubro } from '../datos/ofertas.js';
import { enviarFormulario, llamarApi } from '../base/api.js';
import { closeModal, openModal, quickAction, switchTab } from '../base/ui.js';
import { coincide, esc, findPlace, icon, normal } from '../base/utils.js';
import { conCuenta, refrescarCuenta, sesion } from './cuenta.js';
import { cargarFichas } from './fichas.js';
import { cambiarReserva, cuandoHtml, estadoHtml, waDirecto } from './pedidos.js';

let lugarElegido = null;   // el que se está reclamando
let fichaEnEdicion = null; // id del lugar que se edita; null = lugar nuevo
let mapaDelPin = null, pinDelLugar = null;
let pedidosAdmin = [], ofertasAdmin = [];
let lugarEnAgenda = '';
// Qué ofrece el lugar de la ficha abierta: ids del listado y lo que agregó sin guardar todavía ({ tipo, nombre })
let elegidas = new Set(), nuevasOfertas = [], otrosTipos = false;

// ---------------------------------------------------------------- reclamar
export function soyDueno(id) {
  conCuenta(function () {
    switchTab('cuenta');
    elegirMiLugar(id || '');
    document.getElementById('titular-buscar').value = '';
    buscarMiLugar();
    document.querySelector('#titular-modal .form-error').textContent = '';
    openModal('titular-modal');
  }, true);
}

export function buscarMiLugar() {
  const q = document.getElementById('titular-buscar').value.trim(), box = document.getElementById('titular-lista');
  if (q.length < 2) { box.innerHTML = ''; return; }
  const lista = FULL_GUIA_DATA.filter(function (x) { return coincide(x, q); });
  box.innerHTML = lista.slice(0, 7).map(function (x) {
    return '<button type="button" class="ops" data-act="titular-elegir" data-id="' + x.id + '"><b>' + esc(x.name) + '</b><span>' + esc(x.addr) + (x.verificado ? ' · ya tiene titular' : '') + '</span></button>';
  }).join('') + (lista.length > 7 ? '<p class="small">Hay ' + lista.length + '. Sumá la calle o la localidad para achicar la lista.</p>' : '') +
    (lista.length ? '' : '<p class="small">No lo encontramos. Agregalo con el botón de abajo.</p>');
}

export function elegirMiLugar(id) {
  lugarElegido = findPlace(id) || null;
  document.getElementById('titular-paso1').classList.toggle('hidden-el', !!lugarElegido);
  document.getElementById('titular-form').classList.toggle('hidden-el', !lugarElegido);
  if (!lugarElegido) return;
  document.getElementById('titular-nombre').textContent = lugarElegido.name;
  document.getElementById('titular-dir').textContent = lugarElegido.addr;
}

export function enviarTitular(ev) {
  enviarFormulario(ev, async function (campos, form) {
    await llamarApi('POST', '/lugares/reclamar', Object.assign(campos, { lugar: lugarElegido.id }));
    form.reset();
    closeModal('titular-modal');
    await refrescarCuenta();
    quickAction('Recibimos tu pedido: vamos a validar que el lugar es tuyo');
  });
}

// ---------------------------------------------------------------- ficha: nueva o edición
export function abrirFicha(id) {
  const form = document.getElementById('lugar-form'), l = id ? sesion.yo.lugares.find(function (x) { return x.id === id; }) : null;
  fichaEnEdicion = l ? l.id : null;
  form.reset();
  form.querySelector('.form-error').textContent = '';
  document.getElementById('lugar-titulo').textContent = l ? l.name : 'Agregá tu lugar';
  document.querySelectorAll('[data-solo-nuevo]').forEach(function (el) { el.classList.toggle('hidden-el', !!l); });
  document.querySelectorAll('[data-solo-edicion]').forEach(function (el) { el.classList.toggle('hidden-el', !l); });
  document.getElementById('lugar-boton').textContent = l ? 'guardar cambios' : 'enviar para aprobar';
  if (l) {
    ['info', 'horario', 'wa', 'tel', 'ig', 'web'].forEach(function (c) { form[c].value = l[c] || ''; });
    form.reservas.checked = !!l.reservas;
  }
  elegidas = new Set(l ? l.ofrece || [] : []);
  nuevasOfertas = [];
  otrosTipos = false;
  document.getElementById('ofrece-buscar').value = '';
  pintarOfertas();
  closeModal('titular-modal');
  openModal('lugar-modal');
  mostrarMapaDelPin(l && l.lat ? [l.lat, l.lng] : null);
}

// ---------------------------------------------------------------- qué ofrece: botones por tipo y agregar lo que falta
// Sin buscar se ven los tipos del rubro (y lo marcado de los otros); buscando, lo que coincide de todos los tipos.
export function pintarOfertas() {
  const box = document.getElementById('ofrece-lista');
  if (!box) return;
  const form = document.getElementById('lugar-form');
  const l = fichaEnEdicion ? sesion.yo.lugares.find(function (x) { return x.id === fichaEnEdicion; }) : null;
  const propios = tiposDelRubro(l ? l.cat : form.cat.value);
  const q = document.getElementById('ofrece-buscar').value.trim(), nq = normal(q), palabras = nq.split(/\s+/);
  const coincideCon = function (nombre) { const n = ' ' + normal(nombre); return palabras.every(function (p) { return n.indexOf(' ' + p) > -1; }); };
  if (!OFERTAS.length && !nuevasOfertas.length) { box.innerHTML = '<p class="small">No pudimos cargar el listado. Probá de nuevo en un rato.</p>'; return; }

  const grupos = TIPO_ORDEN.slice().sort(function (a, b) { return (propios.indexOf(a) < 0) - (propios.indexOf(b) < 0); }).map(function (tipo) {
    const delRubro = propios.indexOf(tipo) > -1;
    const chips = OFERTAS.filter(function (o) {
      if (o.tipo !== tipo) return false;
      if (nq) return coincideCon(o.nombre);
      return delRubro || otrosTipos || elegidas.has(o.id);
    }).map(function (o) { return chipOferta(o.id, o.nombre, elegidas.has(o.id)); })
      .concat(nuevasOfertas.map(function (x, i) { return x.tipo === tipo && (!nq || coincideCon(x.nombre)) ? chipOferta('nueva:' + i, x.nombre, true) : ''; }));
    const html = chips.join('');
    return html ? '<p class="ofrece__h">' + TIPOS_OFERTA[tipo].label + '</p><div class="chips">' + html + '</div>' : '';
  }).join('');

  // Escribió algo que no está: se puede agregar eligiendo el tipo
  const clave = claveOferta(q);
  const existe = OFERTAS.some(function (o) { return claveOferta(o.nombre) === clave; }) || nuevasOfertas.some(function (x) { return claveOferta(x.nombre) === clave; });
  const agregar = q.length >= 3 && !existe ? '<div class="ofrece__nueva"><span>Agregar «' + esc(q) + '» en</span><select id="ofrece-tipo" aria-label="Tipo">' +
    TIPO_ORDEN.map(function (t) { return '<option value="' + t + '"' + (t === propios[0] ? ' selected' : '') + '>' + TIPOS_OFERTA[t].label + '</option>'; }).join('') +
    '</select><button type="button" class="pill sm" data-act="oferta-agregar">' + icon('plus') + 'agregar</button></div>' : '';
  const vacio = nq && !grupos ? '<p class="small">No está en el listado.</p>' : '';
  const masTipos = !nq && !otrosTipos && propios.length < TIPO_ORDEN.length ? '<button type="button" class="link" data-act="oferta-tipos">ver otros tipos ' + icon('down') + '</button>' : '';
  box.innerHTML = grupos + vacio + agregar + masTipos;
  contarOfertas();
}

function chipOferta(id, nombre, si) {
  return '<button type="button" class="chip' + (si ? ' is-active' : '') + '" aria-pressed="' + si + '" data-act="oferta" data-id="' + id + '">' + esc(nombre) + '</button>';
}

function contarOfertas() {
  const n = elegidas.size + nuevasOfertas.length, el = document.getElementById('ofrece-cuenta');
  if (el) el.textContent = n ? n + (n === 1 ? ' marcada' : ' marcadas') : '';
}

export function alternarOferta(boton) {
  const id = boton.getAttribute('data-id');
  if (id.indexOf('nueva:') === 0) { nuevasOfertas.splice(Number(id.slice(6)), 1); pintarOfertas(); return; }
  const n = Number(id), si = !elegidas.has(n);
  if (si) elegidas.add(n); else elegidas.delete(n);
  boton.classList.toggle('is-active', si);
  boton.setAttribute('aria-pressed', String(si));
  contarOfertas();
}

export function agregarOferta() {
  const campo = document.getElementById('ofrece-buscar'), tipo = document.getElementById('ofrece-tipo');
  const nombre = campo.value.trim().replace(/\s+/g, ' ').slice(0, 40);
  if (nombre.length < 3 || !tipo) return;
  nuevasOfertas.push({ tipo: tipo.value, nombre: nombre[0].toUpperCase() + nombre.slice(1) });
  campo.value = '';
  pintarOfertas();
  campo.focus();
}

export function verOtrosTipos() { otrosTipos = true; pintarOfertas(); }

// Enter en el campo no manda la ficha: marca lo que coincide justo o agrega lo escrito
export function teclaOferta(e) {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const campo = e.target, clave = claveOferta(campo.value);
  const o = OFERTAS.find(function (x) { return claveOferta(x.nombre) === clave; });
  if (o) {
    elegidas.add(o.id);
    campo.value = '';
    pintarOfertas();
  } else if (document.getElementById('ofrece-tipo')) agregarOferta();
}

// Mapa chico para marcar el lugar: se toca o se arrastra el pin. Sin tocarlo, no se manda ubicación.
function mostrarMapaDelPin(donde) {
  const form = document.getElementById('lugar-form');
  form.lat.value = form.lng.value = '';
  if (typeof L === 'undefined') return;
  if (!mapaDelPin) {
    mapaDelPin = L.map('lugar-mapa', { attributionControl: false });
    L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', { maxZoom: 20 }).addTo(mapaDelPin);
    mapaDelPin.on('click', function (e) { marcarPin(e.latlng, true); });
  }
  if (pinDelLugar) { pinDelLugar.remove(); pinDelLugar = null; }
  mapaDelPin.setView(donde || [-37.1132, -56.8632], donde ? 17 : 13);
  if (donde) marcarPin({ lat: donde[0], lng: donde[1] }, false);
  setTimeout(function () { mapaDelPin.invalidateSize(); }, 120);
}
function marcarPin(punto, cambio) {
  const form = document.getElementById('lugar-form');
  if (!pinDelLugar) {
    pinDelLugar = L.marker(punto, { draggable: true, icon: L.divIcon({ className: '', html: '<span class="pin sel"></span>', iconSize: [30, 30], iconAnchor: [15, 15] }) }).addTo(mapaDelPin);
    pinDelLugar.on('dragend', function () { marcarPin(pinDelLugar.getLatLng(), true); });
  }
  pinDelLugar.setLatLng(punto);
  if (cambio) { form.lat.value = punto.lat.toFixed(5); form.lng.value = punto.lng.toFixed(5); }
}

export function enviarFicha(ev) {
  enviarFormulario(ev, async function (campos) {
    campos.ofrece = Array.from(elegidas);
    campos.nuevas = nuevasOfertas.slice();
    if (fichaEnEdicion) await llamarApi('PUT', '/lugares/' + fichaEnEdicion, campos);
    else await llamarApi('POST', '/lugares', campos);
    closeModal('lugar-modal');
    await Promise.all([refrescarCuenta(), cargarFichas()]);
    quickAction(fichaEnEdicion ? 'Tu ficha quedó actualizada' : 'Recibimos tu lugar: se publica cuando lo validemos');
  });
}

// ---------------------------------------------------------------- mis lugares y su agenda
export function misLugaresHtml(lista) {
  return lista.map(function (l) {
    if (l.titular === 'pendiente') {
      return '<article class="rv"><div><b>' + esc(l.name) + '</b><span>' + esc(l.addr) + '</span><p>Te vamos a escribir al contacto del lugar para confirmar que es tuyo. Cuando te lo pidamos, respondé con este código.</p></div>' +
        '<div class="rv__acts"><span class="estado pendiente">En validación</span><strong class="codigo">' + esc(l.codigo) + '</strong></div></article>';
    }
    if (l.titular === 'rechazado') {
      return '<article class="rv"><div><b>' + esc(l.name) + '</b><span>' + esc(l.addr) + '</span><p>No pudimos validar que el lugar sea tuyo.</p></div><div class="rv__acts"><span class="estado rechazada">No validado</span></div></article>';
    }
    return '<article class="rv"><div><b>' + esc(l.name) + '</b><span>' + esc(l.addr) + '</span><p>' + (l.reservas ? 'Recibe reservas desde la app.' : 'Solo informativo: activá las reservas desde "editar ficha".') + '</p></div>' +
      '<div class="rv__acts">' + (l.reservas || l.pendientes ? '<button class="' + (l.pendientes ? 'btn' : 'pill sm') + '" data-act="lugar-reservas" data-id="' + esc(l.id) + '">reservas' + (l.pendientes ? ' · ' + l.pendientes + ' sin responder' : '') + '</button>' : '') +
        '<button class="pill sm" data-act="lugar-editar" data-id="' + esc(l.id) + '">editar ficha</button></div></article>';
  }).join('') || '<p class="small">Si tenés un hotel, parador, restaurante u otro lugar en Pinamar, elegilo del listado o agregalo.</p>';
}

export async function abrirAgendaDelLugar(id) {
  lugarEnAgenda = id;
  const l = sesion.yo.lugares.find(function (x) { return x.id === id; }), box = document.getElementById('agenda-lugar-lista');
  document.getElementById('agenda-lugar-titulo').textContent = l ? l.name : 'Reservas';
  box.innerHTML = '<p class="small">Cargando…</p>';
  openModal('agenda-lugar-modal');
  try {
    const r = await llamarApi('GET', '/lugares/' + id + '/reservas');
    box.innerHTML = r.reservas.map(filaDeAgenda).join('') || '<p class="small">Todavía no recibiste pedidos.</p>';
  } catch (e) { box.innerHTML = '<p class="form-error">' + esc(e.message) + '</p>'; }
}

function filaDeAgenda(r) {
  const nombreLugar = document.getElementById('agenda-lugar-titulo').textContent;
  const avisoWa = { pendiente: 'Recibimos tu pedido ' + r.codigo + ' y te queríamos consultar algo.', confirmada: 'Tu reserva ' + r.codigo + ' está confirmada.', rechazada: 'No tenemos lugar para tu pedido ' + r.codigo + '.', cancelada: 'Te escribimos por la reserva ' + r.codigo + '.' }[r.estado];
  return '<article class="rv rv--lugar"><div><b>' + esc(r.nombre) + '</b><span>' + cuandoHtml(r) + '</span>' + (r.nota ? '<p>"' + esc(r.nota) + '"</p>' : '') + (r.respuesta ? '<p>Respondiste: "' + esc(r.respuesta) + '"</p>' : '') + '<small>' + esc(r.codigo) + '</small></div>' +
    '<div class="rv__acts">' + estadoHtml(r.estado) +
      (r.tel ? '<a class="pill sm" target="_blank" rel="noopener" href="' + esc(waDirecto(r.tel, 'Hola ' + r.nombre + '! Te escribimos de ' + nombreLugar + '. ' + avisoWa)) + '">' + icon('wa') + 'escribirle</a>' : '') +
      (r.estado === 'confirmada' ? '<button class="pill sm" data-act="agenda-responder" data-estado="cancelada" data-id="' + r.id + '">cancelar</button>' : '') + '</div>' +
    (r.estado === 'pendiente' ? '<div class="rv__resp"><input class="input" type="text" maxlength="300" placeholder="Mensaje para la persona (opcional)" aria-label="Mensaje para ' + esc(r.nombre) + '"><button class="btn" data-act="agenda-responder" data-estado="confirmada" data-id="' + r.id + '">confirmar</button><button class="pill" data-act="agenda-responder" data-estado="rechazada" data-id="' + r.id + '">no hay lugar</button></div>' : '') + '</article>';
}

export async function responderPedido(boton) {
  const fila = boton.closest('.rv'), campo = fila.querySelector('input'), estado = boton.getAttribute('data-estado');
  if (estado === 'cancelada' && !boton.dataset.seguro) { boton.dataset.seguro = '1'; boton.textContent = '¿seguro? tocá de nuevo'; return; }
  boton.disabled = true;
  try {
    await cambiarReserva(boton.getAttribute('data-id'), estado, campo ? campo.value : '');
    quickAction(estado === 'confirmada' ? 'Reserva confirmada. Avisale por WhatsApp' : 'Listo, quedó registrado');
  } catch (e) { quickAction(e.message); }
  abrirAgendaDelLugar(lugarEnAgenda);
}

// ---------------------------------------------------------------- administración
export async function cargarPedidosAdmin() {
  try {
    const r = await llamarApi('GET', '/admin/pedidos');
    pedidosAdmin = r.pedidos;
    ofertasAdmin = r.ofertas || [];
  } catch (e) { pedidosAdmin = []; ofertasAdmin = []; }
  const box = document.getElementById('cuenta-admin');
  if (box) box.innerHTML = adminHtml();
}

export function adminHtml() {
  return '<div class="cta-h"><h2 class="h3 sm">Pedidos para validar</h2><span class="estado pendiente">' + pedidosAdmin.length + '</span></div>' + (pedidosAdmin.map(function (p) {
    const o = p.oficial, l = p.lugar;
    const mensaje = 'Hola! Te escribimos de Intermédanos Pinamar. ' + p.nombre + ' pidió administrar la ficha de ' + l.name + ' en intermedanospinamar.com. Si es correcto, respondé con el código de 4 números que aparece en su cuenta.';
    const contacto = !o ? '<span>Lugar nuevo, sin contacto publicado: ' + esc([l.wa && 'WhatsApp ' + l.wa, l.tel && 'tel. ' + l.tel, l.ig && '@' + l.ig, l.web].filter(Boolean).join(' · ')) + '</span>'
      : '<span>Contacto publicado: ' + esc([o.wa && 'WhatsApp ' + o.wa, o.tel && 'tel. ' + o.tel, o.ig && '@' + o.ig, o.web].filter(Boolean).join(' · ') || 'ninguno') + '</span>';
    const num = (o || l).wa, insta = (o || l).ig, fijoTel = (o || l).tel;
    return '<article class="rv"><div><b>' + esc(l.name) + '</b><span>' + esc(l.addr) + '</span><p>' + esc(p.nombre) + ', ' + esc(p.cargo) + ' · ' + esc(p.email) + ' · ' + esc(p.tel) + '</p>' + contacto + (p.conTitular ? '<p class="form-error">Ojo: este lugar ya tiene titular.</p>' : '') + '</div>' +
      '<div class="rv__acts"><strong class="codigo">' + esc(p.codigo) + '</strong>' +
        (num ? '<a class="pill sm" target="_blank" rel="noopener" href="' + esc(waDirecto(num, mensaje)) + '">' + icon('wa') + 'pedir el código</a>' : insta ? '<a class="pill sm" target="_blank" rel="noopener" href="https://www.instagram.com/' + esc(insta) + '/">' + icon('ig') + 'instagram</a>' : '') +
        (fijoTel ? '<a class="pill sm" href="tel:+54' + esc(fijoTel) + '">' + icon('phone') + 'llamar</a>' : '') +
        '<button class="btn" data-act="admin-aprobar" data-id="' + p.id + '">aprobar</button><button class="pill sm" data-act="admin-rechazar" data-id="' + p.id + '">rechazar</button></div></article>';
  }).join('') || '<p class="small">No hay pedidos sin resolver.</p>') + ofertasAdminHtml();
}

// Lo que sumaron los titulares al listado de "qué ofrecés": se revisa y, si no corresponde, se borra
function ofertasAdminHtml() {
  return '<div class="cta-h admin-of"><h2 class="h3 sm">Agregado por los lugares</h2><span class="estado">' + ofertasAdmin.length + '</span></div>' + (ofertasAdmin.map(function (o) {
    return '<article class="rv"><div><b>' + esc(o.nombre) + '</b><span>' + esc((TIPOS_OFERTA[o.tipo] || {}).label || o.tipo) + ' · ' + (o.n === 1 ? 'lo usa 1 lugar' : 'lo usan ' + o.n + ' lugares') + (o.quien ? ' · lo sumó ' + esc(o.quien) : '') + '</span></div>' +
      '<div class="rv__acts"><button class="pill sm" data-act="admin-oferta-borrar" data-id="' + o.id + '">borrar</button></div></article>';
  }).join('') || '<p class="small">Los lugares todavía no sumaron nada al listado.</p>');
}

export async function borrarOfertaAdmin(boton) {
  if (!boton.dataset.seguro) { boton.dataset.seguro = '1'; boton.textContent = '¿seguro? tocá de nuevo'; return; }
  boton.disabled = true;
  try { await llamarApi('DELETE', '/admin/ofertas/' + boton.getAttribute('data-id')); quickAction('Lo sacamos del listado y de las fichas'); } catch (e) { quickAction(e.message); }
  await Promise.all([cargarPedidosAdmin(), cargarFichas()]);
}

export async function resolverPedido(id, aprobar) {
  try { await llamarApi('POST', '/admin/pedidos/' + id, { aprobar: aprobar }); quickAction(aprobar ? 'Aprobado' : 'Rechazado'); } catch (e) { quickAction(e.message); }
  await Promise.all([cargarPedidosAdmin(), cargarFichas(), refrescarCuenta()]);
}

// /#admin: lleva a Mi cuenta y muestra la clave de administración (antes pide la cuenta)
export function abrirAdmin() {
  switchTab('cuenta');
  conCuenta(function () {
    switchTab('cuenta');
    refrescarCuenta();
    if (sesion.yo.admin) { quickAction('Tu cuenta ya administra'); return; }
    document.getElementById('admin-clave').classList.remove('hidden-el');
    document.getElementById('admin-clave-input').focus();
  });
}

export function activarAdmin(ev) {
  enviarFormulario(ev, async function (campos, form) {
    await llamarApi('POST', '/admin/activar', campos);
    form.reset();
    await refrescarCuenta();
    await cargarPedidosAdmin();
    document.getElementById('admin-clave').classList.add('hidden-el');
    quickAction('Ya podés validar lugares');
  });
}
