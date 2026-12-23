// Qué ofrece cada lugar (platos, tipo de cocina, alquileres, actividades y servicios). El listado vive en la base
// (tablas ofertas y ofertas_lugar): arranca con lo de migrations/0002 y lo amplían los titulares al editar su ficha.
// Lo usan la API (validar y deduplicar) y la página (la ficha del dueño, el buscador y la Guía).

export const TIPOS_OFERTA = {
  plato: { label: 'Platos y productos', icon: 'plate', color: '#E07A5F' },
  cocina: { label: 'Tipo de cocina', icon: 'cup', color: '#C2410C' },
  alquiler: { label: 'Alquileres', icon: 'wave', color: '#2F7E8C' },
  actividad: { label: 'Actividades y clases', icon: 'sun', color: '#B7791F' },
  servicio: { label: 'Servicios', icon: 'info', color: '#5B7A53' },
};
export const TIPO_ORDEN = ['plato', 'cocina', 'alquiler', 'actividad', 'servicio'];

// Qué tipos ve cada rubro en su ficha (el resto, en "otros tipos")
const POR_RUBRO = {
  restaurante: ['plato', 'cocina', 'servicio'],
  cafe: ['plato', 'cocina', 'servicio'],
  bar: ['plato', 'cocina', 'servicio'],
  parador: ['plato', 'cocina', 'alquiler', 'actividad', 'servicio'],
  alojamiento: ['servicio', 'actividad', 'alquiler'],
  actividad: ['actividad', 'alquiler', 'servicio'],
  guarderia: ['alquiler', 'actividad', 'servicio'],
};
export function tiposDelRubro(cat) { return POR_RUBRO[cat] || TIPO_ORDEN; }

// Clave para no repetir: sin mayúsculas, tildes ni signos, y sin la "s" final de cada palabra ("Ostras" = "ostra")
export function claveOferta(nombre) {
  return String(nombre || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim().split(' ')
    .map(function (p) { return p.length > 3 && p.slice(-1) === 's' ? p.slice(0, -1) : p; }).join(' ');
}

// El listado que mandó la API ({ id, tipo, nombre, n }); lo llena cargarFichas()
export const OFERTAS = [];
export function ofertaPorId(id) { return OFERTAS.find(function (o) { return o.id === id; }); }
export function nombresOfertas(item) {
  return (item.ofrece || []).map(ofertaPorId).filter(Boolean).map(function (o) { return o.nombre; });
}
