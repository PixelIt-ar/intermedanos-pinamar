// Mapa: Leaflet con capa de calles oscura, pines del mismo estilo y grupos con número.
// Nada saca al usuario hacia Google Maps: todo pasa por focusPinInsideOurWeb.
// L (Leaflet y markercluster) llega como global desde los <script> del <head>.

import { CORREDOR_HABILITADO, CORREDOR_SEGURO_COORDS, FULL_GUIA_DATA } from '../datos/lugares.js';
import { CATS } from '../datos/rubros.js';
import { closeModal, openModal, quickAction, switchTab } from '../base/ui.js';
import { catOf, coincide, esc, findPlace } from '../base/utils.js';
import { contactoLink, contactosDe, contactosHtml } from './contacto.js';
import { renderCategoryChips } from './filtros.js';
import { jumpSearchFromHero } from './guia.js';
import { addPlaceToMyDay } from './mi-dia.js';
import { abrirReserva } from './pedidos.js';

export let homeMap = null;
export let mainMap = null;
let mainMarkersLayer = null;
let homeMarkersLayer = null;
let mainTileLayerSat = null;
let mainTileLayerStreet = null;
let usingSatLayer = false;
export let currentMapCat = 'ALL';
const markerByIdMain = {};
const markerByIdHome = {};

function createPinIcon(item, selected) {
  const c = catOf(item).map;
  return L.divIcon({
    className: '',
    html: '<span class="pin' + (selected ? ' sel' : '') + '" style="--c:' + c + '" title="' + esc(item.name) + '"></span>',
    iconSize: selected ? [30, 30] : [22, 22],
    iconAnchor: selected ? [15, 15] : [11, 11],
    popupAnchor: [0, -12]
  });
}

const POPUP_OPTS = { maxWidth: 260, autoPanPadding: [18, 18] };

// Acción propia de la app: solo las dos sedes de la guardería tienen una
export function popupCta(item) {
  return item.id === 'g1' || item.id === 'g2' ? { k: 3, t: 'Programar salida' } : null;
}

// Los popups de Leaflet frenan la propagación del clic: por eso llaman a popupAct con números
function buildPopupHtml(item) {
  const idx = FULL_GUIA_DATA.indexOf(item);
  const cta = popupCta(item);
  return '<div class="pop"><span class="eyebrow">' + esc(item.badge) + '</span>' +
    '<strong>' + esc(item.name) + '</strong>' +
    '<span class="addr">' + esc(item.addr) + (item.approx ? ' · aprox.' : '') + '</span>' +
    (item.info ? '<p>' + esc(item.info) + '</p>' : '') +
    '<div class="pop__btns">' + (item.reservas ? '<button class="go" onclick="popupAct(1, ' + idx + ')">Reservar</button>' : '') + contactosHtml(item, 'pop__ct') +
      (cta ? '<button class="go" onclick="popupAct(' + cta.k + ', ' + idx + ')">' + cta.t + '</button>' : '') +
      '<button onclick="popupAct(2, ' + idx + ')">+ Mi día</button>' +
    '</div></div>';
}

export function popupAct(kind, idx) {
  const item = FULL_GUIA_DATA[idx];
  if (!item) return;
  if (kind === 1) abrirReserva(item.id);
  else if (kind === 2) addPlaceToMyDay(item.name, item.addr, item.id);
  else if (kind === 3) openModal('utv-modal');
}

function makeClusterGroup() {
  if (typeof L.markerClusterGroup !== 'function') return L.layerGroup();
  return L.markerClusterGroup({
    showCoverageOnHover: false,
    maxClusterRadius: 42,
    disableClusteringAtZoom: 16,
    iconCreateFunction: function (cluster) {
      return L.divIcon({ className: '', html: '<span class="clu">' + cluster.getChildCount() + '</span>', iconSize: [36, 36] });
    }
  });
}

function darkStreetTiles() {
  return L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', { maxZoom: 20, className: 'tiles-dark' });
}

// Carteles del corredor: el markup los trae ocultos (data-corredor)
export function renderCorredor() {
  document.querySelectorAll('[data-corredor]').forEach(function (el) { el.classList.toggle('hidden-el', !CORREDOR_HABILITADO); });
}

function drawCorridor(map) {
  if (!CORREDOR_HABILITADO) return;
  L.polyline(CORREDOR_SEGURO_COORDS, { color: '#7BC48A', weight: 11, opacity: 0.18 }).addTo(map);
  L.polyline(CORREDOR_SEGURO_COORDS, { color: '#7BC48A', weight: 3.5, opacity: 1, className: 'corridor-glow' })
    .bindPopup('<div class="pop"><span class="eyebrow">Habilitado</span><strong>Corredor Seguro</strong><p>De la guardería a La Frontera Norte.</p></div>')
    .addTo(map);
}

export function initInAppMaps() {
  if (typeof L === 'undefined') return;
  const homeEl = document.getElementById('home-leaflet-map');
  if (homeEl && !homeMap) {
    homeMap = L.map(homeEl, { zoomControl: false, attributionControl: false, scrollWheelZoom: false }).setView([-37.1, -56.86], 12);
    darkStreetTiles().addTo(homeMap);
    drawCorridor(homeMap);
    homeMarkersLayer = makeClusterGroup().addTo(homeMap);
  }
  const mainEl = document.getElementById('main-leaflet-map');
  if (mainEl && !mainMap) {
    mainMap = L.map(mainEl, { attributionControl: false }).setView([-37.1, -56.86], 13);
    mainTileLayerStreet = darkStreetTiles().addTo(mainMap);
    mainTileLayerSat = L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', { maxZoom: 20 });
    drawCorridor(mainMap);
    mainMarkersLayer = makeClusterGroup().addTo(mainMap);
  }
  populateMapMarkers(currentMapCat);
}

function addAll(layer, markers) {
  if (layer.addLayers) layer.addLayers(markers);
  else markers.forEach(function (m) { layer.addLayer(m); });
}

export function refrescarMapa(cat) { populateMapMarkers(cat); }

function populateMapMarkers(catFilter) {
  currentMapCat = catFilter || 'ALL';
  renderMapSideList();
  if (!mainMarkersLayer || !homeMarkersLayer) return;
  mainMarkersLayer.clearLayers();
  homeMarkersLayer.clearLayers();
  const sel = window.__selectedMapPin;
  const enMain = [], enHome = []; // juntos: con cientos de pines, agregarlos de a uno es lento
  FULL_GUIA_DATA.filter(function (item) { return item.lat && (currentMapCat === 'ALL' || item.cat === currentMapCat); }).forEach(function (item) {
    const m1 = L.marker([item.lat, item.lng], { icon: createPinIcon(item, sel === item) }).bindPopup(buildPopupHtml(item), POPUP_OPTS);
    m1.on('click', function () { updateSelectedMapCard(item); });
    enMain.push(m1);
    markerByIdMain[item.id] = m1;
    const m2 = L.marker([item.lat, item.lng], { icon: createPinIcon(item, sel === item) }).bindPopup(buildPopupHtml(item), POPUP_OPTS);
    m2.on('click', function () { updateSelectedMapCard(item); });
    enHome.push(m2);
    markerByIdHome[item.id] = m2;
  });
  addAll(mainMarkersLayer, enMain);
  addAll(homeMarkersLayer, enHome);
}

export function renderMapSideList() {
  const box = document.getElementById('map-side-list');
  if (!box) return;
  const q = (document.getElementById('map-search-input') || {}).value || '';
  const sel = window.__selectedMapPin;
  const list = FULL_GUIA_DATA.filter(function (item) {
    const okCat = currentMapCat === 'ALL' || item.cat === currentMapCat;
    return item.lat && okCat && coincide(item, q.trim());
  });
  box.innerHTML = list.map(function (item) {
    return '<button class="map-li' + (sel === item ? ' is-sel' : '') + '" data-act="pin-soft" data-id="' + item.id + '">' +
      '<i style="background:' + catOf(item).map + '"></i>' +
      '<div><b>' + esc(item.name) + '</b><span>' + esc(item.addr) + '</span></div>' +
      '<em>' + esc(catOf(item).one) + '</em></button>';
  }).join('') || '<p class="ag-empty">No hay lugares con ese filtro.</p>';
}

export function updateSelectedMapCard(item) {
  const prev = window.__selectedMapPin;
  window.__selectedMapPin = item;
  const set = function (id, txt) { const el = document.getElementById(id); if (el) el.textContent = txt || ''; };
  set('map-selected-badge', item.badge);
  set('map-selected-title', item.name);
  set('map-selected-addr', item.addr + (item.approx ? ' · ubicación aproximada' : ''));
  set('map-selected-sub', item.info);
  const ct = document.getElementById('map-selected-contacto');
  if (ct) {
    const cta = popupCta(item), cs = contactosDe(item);
    ct.innerHTML = (item.reservas ? '<button class="btn" data-act="reservar" data-id="' + esc(item.id) + '">reservar</button>' : '') + (cta ? '<button class="btn" data-act="place-cta" data-id="' + item.id + '">' + cta.t.toLowerCase() + '</button>' : '') +
      cs.map(function (c, i) { return contactoLink(c, i || cta || item.reservas ? 'pill' : 'btn'); }).join('') +
      '<button class="pill" data-act="place-day" data-id="' + item.id + '">+ mi día</button>';
  }
  [[markerByIdMain, prev, false], [markerByIdHome, prev, false], [markerByIdMain, item, true], [markerByIdHome, item, true]].forEach(function (x) {
    const p = x[1];
    if (p && x[0][p.id] && (x[2] || p !== item)) x[0][p.id].setIcon(createPinIcon(p, x[2]));
  });
  renderMapSideList();
}

function isMapVisible(map) { return !!(map && map.getContainer().offsetParent); }

function flyAndOpen(map, marker, item) {
  if (!isMapVisible(map)) return;
  map.invalidateSize();
  // El globo se abre al llegar: antes el pin puede estar adentro de un grupo, sin dibujar
  if (marker) map.once('moveend', function () { setTimeout(function () { if (window.__selectedMapPin === item) marker.openPopup(); }, 260); });
  map.flyTo([item.lat, item.lng], 17, { duration: 0.7 });
}

// ENFOCA CUALQUIER PUNTO DENTRO DE NUESTRO PROPIO MAPA (SIN SALIR NUNCA DE LA WEB)
export function focusPinInsideOurWeb(pinId, switchToFullMapTab) {
  const item = findPlace(pinId) || FULL_GUIA_DATA[0];
  // Sin ubicación cargada no hay pin: se abre su ficha en la guía, con la dirección y el contacto
  if (!item.lat) { jumpSearchFromHero(item.name); return; }
  if (currentMapCat !== 'ALL' && item.cat !== currentMapCat) setMapCat('ALL');
  updateSelectedMapCard(item);
  if (switchToFullMapTab) switchTab('mapa');
  setTimeout(function () {
    flyAndOpen(mainMap, markerByIdMain[item.id], item);
    flyAndOpen(homeMap, markerByIdHome[item.id], item);
  }, 160);
  quickAction('En el mapa: ' + item.name);
}

function setMapCat(cat) {
  currentMapCat = cat;
  renderCategoryChips();
  populateMapMarkers(cat);
}

export function filterMapMarkers(cat) { setMapCat(cat); fitToCat(cat); }

function fitToCat(cat) {
  if (!mainMap) return;
  const pts = FULL_GUIA_DATA.filter(function (x) { return x.lat && (cat === 'ALL' || x.cat === cat); }).map(function (x) { return [x.lat, x.lng]; });
  if (pts.length) mainMap.fitBounds(L.latLngBounds(pts), { padding: [50, 50], maxZoom: 15 });
}

export function openMapWithCategory(cat) {
  switchTab('mapa');
  setMapCat(cat);
  setTimeout(function () { if (mainMap) { mainMap.invalidateSize(); fitToCat(cat); } }, 160);
  quickAction('Mostrando ' + (CATS[cat] ? CATS[cat].label.toLowerCase() : 'lugares') + ' en el mapa');
}

export function toggleGoogleMapTileLayer() {
  if (!mainMap) return;
  const label = document.querySelector('#toggle-tile-btn span');
  if (usingSatLayer) {
    mainMap.removeLayer(mainTileLayerSat);
    mainTileLayerStreet.addTo(mainMap);
    usingSatLayer = false;
    if (label) label.textContent = 'ver satélite';
    quickAction('Mapa de calles activado');
  } else {
    mainMap.removeLayer(mainTileLayerStreet);
    mainTileLayerSat.addTo(mainMap);
    usingSatLayer = true;
    if (label) label.textContent = 'ver calles';
    quickAction('Vista satelital activada');
  }
}

export function triggerInAppSOSBeacon() {
  closeModal('sos-modal');
  switchTab('mapa');
  setTimeout(function () {
    if (!mainMap) return;
    mainMap.invalidateSize();
    L.marker([-37.0682, -56.8241], { icon: L.divIcon({ className: '', html: '<span class="pin-sos">SOS</span>', iconSize: [40, 40], iconAnchor: [20, 20] }) })
      .addTo(mainMap)
      .bindPopup('<div class="pop"><span class="eyebrow">Baliza activa</span><strong>Tu SOS</strong><p>El auxilio de la guardería sale hacia tu punto (simulado).</p></div>')
      .openPopup();
    mainMap.flyTo([-37.0682, -56.8241], 15);
  }, 160);
  quickAction('Baliza SOS activada en el mapa');
}

export function postWazeAlert(txt, lat, lng) {
  closeModal('report-modal');
  switchTab('mapa');
  setTimeout(function () {
    if (!mainMap) return;
    mainMap.invalidateSize();
    L.marker([lat, lng], { icon: L.divIcon({ className: '', html: '<span class="pin-alert">!</span>', iconSize: [34, 34], iconAnchor: [17, 17] }) })
      .addTo(mainMap)
      .bindPopup('<div class="pop"><span class="eyebrow">Alerta reciente</span><strong>' + esc(txt) + '</strong><p>Reportada por vos recién.</p></div>')
      .openPopup();
    mainMap.flyTo([lat, lng], 15);
  }, 160);
  quickAction('Alerta agregada al mapa del médano');
}
