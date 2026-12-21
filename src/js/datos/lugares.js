// Lugares del mapa y de la guía: la única fuente de verdad. Acá están guarderías, gomerías, súper,
// estaciones, actividades, cultura y servicios; paradores, gastronomía y alojamiento, en directorio.js.
// Los conteos de la página ("490 lugares", "49 paradores"...) se calculan de acá.
// Contacto: wa y tel sin 0 ni 15, ig es el usuario de Instagram, web la dirección completa.

import { DIRECTORIO } from './directorio.js';
import { inferLocalidad } from './rubros.js';

// Primero lo de turismo (paradores, gastronomía y alojamiento, de directorio.js) y después lo de acá:
// ese orden es el de la Guía, la lista del mapa y la ficha que muestra el mapa al abrir.
export const FULL_GUIA_DATA = DIRECTORIO.concat([
  // GUARDERÍAS, en el orden que pidió la guardería: primero Pinamar, después Valeria del Mar.
  // Los datos de g7 a g12 son los que publica
  // cada una (Instagram, web, ficha de Google Maps o Turismo), diciembre de 2026.
  { id: 'g1', cat: 'guarderia', icon: '🏁', color: '#E07A5F', approx: true, lat: -37.10442, lng: -56.87487, badge: 'GUARDERÍA · SEDE CORVINA', name: 'Guardería Intermédanos (Sede Corvina)', addr: 'De la Corvina 2047, Pinamar', info: 'Guardería, alquileres, lavados, service, traslados y ventas de cuatris y UTV. Lunes a lunes de 9:30 a 20:30.', wa: '1138499989', tel: '2254513221', ig: 'guarderiaintermedanos', web: 'https://guarderiaintermedanos.com/' },
  { id: 'g2', cat: 'guarderia', icon: '🏁', color: '#E07A5F', approx: true, lat: -37.10701, lng: -56.87822, badge: 'GUARDERÍA · SEDE CONSTITUCIÓN', name: 'Guardería Intermédanos (Sede Constitución)', addr: 'Av. Constitución 2243, Pinamar', info: 'Recepción rápida sobre avenida principal, boxes cubiertos y logística puerta a puerta.', wa: '1138499989', tel: '2254513221', ig: 'guarderiaintermedanos', web: 'https://guarderiaintermedanos.com/' },
  { id: 'g7', cat: 'guarderia', icon: '🏁', color: '#C86247', lat: -37.108839, lng: -56.86891, badge: 'GUARDERÍA · VENTA Y SERVICE', name: 'Fix Toys', addr: 'Del Cazón 1354, Pinamar', info: 'Venta, guardería y servicio integral de UTV, cuatriciclos y motos. Dealer oficial de SSV Works.', wa: '2254509419', tel: '2254509419', ig: 'fixtoyspinamar' },
  { id: 'g8', cat: 'guarderia', icon: '🏁', color: '#C86247', lat: -37.1088761, lng: -56.8691724, badge: 'GUARDERÍA', name: 'Guardería Dunas', addr: 'Del Cazón 1368, Pinamar', info: 'Guardería de UTV, cuatriciclos, motos y motos de agua, con service, mecánica, lavadero y traslados. Abierta todo el año.', wa: '2254611761', tel: '2254405440', ig: 'guarderia.dunas' },
  { id: 'g5', cat: 'guarderia', icon: '🏁', color: '#C86247', approx: true, lat: -37.10318, lng: -56.86686, badge: 'GUARDERÍA', name: 'Guardería CMC', addr: 'Júpiter 959, Pinamar', tel: '2267448218' },
  { id: 'g9', cat: 'guarderia', icon: '🏁', color: '#C86247', lat: -37.1036613, lng: -56.8753721, badge: 'GUARDERÍA · POLARIS', name: 'Blue Ink Polaris', addr: 'Del Lenguado 2034 y Av. Intermédanos, Pinamar', info: 'Concesionaria oficial Polaris: repuestos, indumentaria, taller, guardería y ventas.', wa: '2254605851', tel: '2254498188', ig: 'blueink_pinamar', web: 'https://blueink.com.ar/' },
  { id: 'g3', cat: 'guarderia', icon: '🏁', color: '#C86247', approx: true, lat: -37.10823, lng: -56.86822, badge: 'GUARDERÍA & REPUESTOS', name: 'Botto ATV', addr: 'De las Medusas 1475, Pinamar', info: 'Guarda de UTV/ATV, venta de accesorios e indumentaria off-road.' },
  { id: 'g10', cat: 'guarderia', icon: '🏁', color: '#C86247', lat: -37.1078976, lng: -56.8686581, badge: 'GUARDERÍA Y VENTA', name: 'Block Guardería', addr: 'De las Medusas 1525, Pinamar', info: 'Guardería y venta de ATV, UTV y motos. No alquilan.', horario: 'Todos los días de 9 a 20.', tel: '2254513456', ig: 'guarderiablock.pinamar' },
  { id: 'g4', cat: 'guarderia', icon: '🏁', color: '#C86247', approx: true, lat: -37.1065, lng: -56.86475, badge: 'GUARDERÍA', name: 'Guardería HPS', addr: 'Del Pejerrey 1450, Pinamar', info: 'Guarda cubierta de vehículos todo terreno y trailers.' },
  { id: 'g11', cat: 'guarderia', icon: '🏁', color: '#C86247', lat: -37.1421364, lng: -56.8942451, badge: 'ALQUILER Y GUARDERÍA', name: 'Nico Beach Racing', addr: 'Av. Espora 1498, Valeria del Mar', info: 'Alquiler de cuatriciclos, guardería, repuestos, accesorios e indumentaria.', wa: '2254424066', tel: '2254486914', ig: 'nico_beach_racing' },
  { id: 'g12', cat: 'guarderia', icon: '🏁', color: '#C86247', lat: -37.1420089, lng: -56.8951403, badge: 'TALLER Y GUARDERÍA', name: 'El Flaco', addr: 'Av. Espora 1572, Valeria del Mar', info: 'Radiadores, taller y guardería.', tel: '2255508140', ig: 'radiadoreselflaco' },
  { id: 'g6', cat: 'guarderia', icon: '🏁', color: '#C86247', approx: true, lat: -37.136, lng: -56.8855, badge: 'GUARDERÍA', name: 'Candado Náutico & Off-Road', addr: 'Juan Díaz de Solís 2436, Valeria del Mar', tel: '2254406972' },

  // 8 GOMERÍAS 4x4
  { id: 'm1', cat: 'gomeria', icon: '🛞', color: '#3B82F6', approx: true, lat: -37.10541, lng: -56.87001, badge: 'ESPECIALISTA UTV / 4x4', name: 'Neumáticos Carlitos', addr: 'Del Lenguado 1605, Pinamar', info: 'Destalonado en arena, parches y cubiertas off-road.' },
  { id: 'm2', cat: 'gomeria', icon: '🛞', color: '#3B82F6', approx: true, lat: -37.1095, lng: -56.885, badge: 'OFICIAL MICHELIN', name: 'Gomería Arenas', addr: 'Ruta Provincial 11 Km 397.5, Pinamar', info: 'Alineación, balanceo y tren delantero para camionetas y trailers.' },
  { id: 'm3', cat: 'gomeria', icon: '🛞', color: '#3B82F6', approx: true, lat: -37.10638, lng: -56.86862, badge: 'ATENCIÓN RÁPIDA', name: 'Neumáticos Domi', addr: 'Júpiter 452, Pinamar', info: 'Calibración arena/ruta y vulcanizado a pasos de Constitución.' },
  { id: 'm4', cat: 'gomeria', icon: '🛞', color: '#3B82F6', approx: true, lat: -37.10724, lng: -56.86876, badge: 'MECÁNICA & GOMERÍA', name: 'Autocentro Pinamar', addr: 'Del Cangrejo 1525, Pinamar', info: 'Alineación, frenos, suspensión y auxilio.' },
  { id: 'm5', cat: 'gomeria', icon: '🛞', color: '#3B82F6', approx: true, lat: -37.1071, lng: -56.86936, badge: 'GOMERÍA', name: 'Gomería Tieri', addr: 'Del Cangrejo 1680, Pinamar', info: 'Reparación de llantas y cubiertas de cuatriciclos.' },
  { id: 'm6', cat: 'gomeria', icon: '🛞', color: '#3B82F6', approx: true, lat: -37.113, lng: -56.864, badge: 'CÉNTRICA', name: 'Gomería Blueink', addr: 'Júpiter 127, Pinamar', info: 'Ideal para inflar neumáticos al salir de la playa.' },
  { id: 'm7', cat: 'gomeria', icon: '🛞', color: '#3B82F6', approx: true, lat: -37.10716, lng: -56.86499, badge: 'GOMERÍA', name: 'Gomería Coti', addr: 'Del Lenguado 1401, Pinamar', info: 'Servicio para camionetas 4x4 y remolques.' },
  { id: 'm8', cat: 'gomeria', icon: '🛞', color: '#3B82F6', approx: true, lat: -37.10668, lng: -56.86637, badge: 'AUXILIO', name: 'Gomería Los Melli', addr: 'Del Lenguado 1449, Pinamar', info: 'Atención rápida en temporada para vehículos de playa.' },

  // 7 SUPERMERCADOS
  { id: 's1', cat: 'supermercado', icon: '🛒', color: '#8B5CF6', approx: true, lat: -37.11025, lng: -56.86901, badge: 'CLAVE PRE-MÉDANOS', name: 'Supermercado San José', addr: 'Av. Constitución 1154, Pinamar', info: 'Paso obligado camino a Intermédanos y La Frontera para hielo, bebidas y carbón.' },
  { id: 's2', cat: 'supermercado', icon: '🛒', color: '#8B5CF6', lat: -37.10074, lng: -56.8466, badge: 'PINAMAR NORTE', name: 'Abasto Norte', addr: 'Fragata Sarmiento 379, Pinamar', info: 'El supermercado más cercano a las casas del norte y La Frontera.' },
  { id: 's3', cat: 'supermercado', icon: '🛒', color: '#8B5CF6', approx: true, lat: -37.131, lng: -56.896, badge: 'HIPERMERCADO', name: 'Hipermercado COTO', addr: 'Ruta Provincial 11 Km 404, Pinamar', info: 'Compra grande de temporada y envíos a domicilio.' },
  { id: 's4', cat: 'supermercado', icon: '🛒', color: '#8B5CF6', lat: -37.10785, lng: -56.87246, badge: 'CENTRO', name: 'Supermercado Disco', addr: 'De las Totoras y Rivadavia, Pinamar', info: 'Frescos, fiambrería y bodega.', tel: '2254483411' },
  { id: 's5', cat: 'supermercado', icon: '🛒', color: '#8B5CF6', approx: true, lat: -37.1058, lng: -56.8722, badge: 'AV. INTERMÉDANOS', name: 'Cooperativa Obrera', addr: 'Av. Intermédanos 288, Pinamar', info: 'Ubicado sobre la avenida principal con amplio estacionamiento.' },
  { id: 's6', cat: 'supermercado', icon: '🛒', color: '#8B5CF6', approx: true, lat: -37.11506, lng: -56.85925, badge: 'BUNGE', name: 'Supermercado EGA', addr: 'Av. Jorge Bunge 388, Pinamar', info: 'Autoservicio clásico en el centro.' },
  { id: 's7', cat: 'supermercado', icon: '🛒', color: '#8B5CF6', lat: -37.10796, lng: -56.8924, badge: 'RUTA 11', name: 'Maxi Carrefour', addr: 'Ruta Provincial 11, Pinamar', info: 'Compras mayoristas y minoristas.' },

  // 5 ESTACIONES DE SERVICIO 24HS
  { id: 'e1', cat: 'estacion', icon: '⛽', color: '#EF4444', lat: -37.10757, lng: -56.87672, badge: 'A METROS DE GUARDERÍA', name: 'Puma Energy Intermédanos', addr: 'Av. Intermédanos esq. Av. Constitución, Pinamar', info: '24 hs · Carga de bidones homologados, aire y tienda antes de La Frontera.' },
  { id: 'e2', cat: 'estacion', icon: '⛽', color: '#EF4444', lat: -37.10894, lng: -56.87831, badge: 'V-POWER MOTO / UTV', name: 'Shell Pinamar', addr: 'Av. Intermédanos esq. Bunge, Pinamar', info: '24 hs · Combustible V-Power Nitro+ ideal para KTM/Honda de Padok y Can-Am.' },
  { id: 'e3', cat: 'estacion', icon: '⛽', color: '#EF4444', lat: -37.10947, lng: -56.87777, badge: '24 HORAS', name: 'AXION Energy', addr: 'Av. Bunge esq. Av. Intermédanos, Pinamar', info: 'Combustible Quantium, cajero automático y café.' },
  { id: 'e4', cat: 'estacion', icon: '⛽', color: '#EF4444', lat: -37.11004, lng: -56.87039, badge: 'ACA OFICIAL', name: 'YPF Full / ACA Pinamar', addr: 'Júpiter y Av. Constitución, Pinamar', info: '24 hs · Infinia, tienda Full y auxilio ACA.' },
  { id: 'e5', cat: 'estacion', icon: '⛽', color: '#EF4444', lat: -37.10122, lng: -56.88833, badge: 'ACCESO PINAMAR', name: 'YPF Ruta 11 y Ruta 74', addr: 'Rotonda Ruta 11 y Ruta 74, Pinamar', info: '24 hs · Punto de encuentro de caravanas y trailers.' },

  // ACTIVIDADES
  { id: 'x1', cat: 'actividad', approx: true, lat: -37.1130, lng: -56.8880, badge: 'AVENTURA · VALERIA DEL MAR', name: 'Sector 400', addr: 'Ruta 11 km 398, Valeria del Mar', info: 'Paintball, canopy, bosque aéreo, mini golf y arquería. Todos los días de 14 a 19:30, con reserva previa.' },
  { id: 'x2', cat: 'actividad', approx: true, lat: -37.16768, lng: -56.89865, badge: 'AVENTURA · CARILÓ', name: 'Ecoparque Kalo', addr: 'Avellano 168, Cariló', info: 'Tirolesa, puentes aéreos y arquería en el bosque.' },
  { id: 'x4', cat: 'actividad', lat: -37.1123, lng: -56.8849, badge: 'DEPORTE · OSTENDE', name: 'Polideportivo Municipal', addr: 'Av. Intermédanos, Ostende', info: 'Torneos y escuelas deportivas municipales.' },

  // CULTURA
  { id: 'c1', cat: 'cultura', lat: -37.1095, lng: -56.8653, badge: 'CULTURA · BIBLIOTECA', name: 'Biblioteca Popular Manuel Belgrano', addr: 'De las Medusas 1230, Pinamar', info: 'Biblioteca con conciertos, charlas y obras.', tel: '2254485555', web: 'http://www.bibliotecapinamar.org/' },
  { id: 'c2', cat: 'cultura', lat: -37.1116, lng: -56.8642, badge: 'CULTURA · TEATRO', name: 'Teatro de la Torre', addr: 'Av. Constitución, Pinamar', info: 'Sala de teatro y espectáculos.' },

  // SERVICIOS E INFO ÚTIL
  { id: 'i1', cat: 'servicio', lat: -37.1100, lng: -56.8661, badge: 'SALUD · GUARDIA', name: 'Hospital Comunitario de Pinamar', addr: 'Av. Enrique Shaw, Pinamar', info: 'Guardia y atención médica. Emergencias médicas: 107.', tel: '2254483344' },
  { id: 'i2', cat: 'servicio', approx: true, lat: -37.1052, lng: -56.8821, badge: 'ATENCIÓN AL TURISTA', name: 'Centro de atención al turista Pinamar', addr: 'Av. Bunge 2552, Pinamar', info: 'Todos los días de 11 a 18 hs · (02254) 48-2242.', wa: '2254590372', tel: '2254482242', web: 'https://pinamar.tur.ar/' },
  { id: 'i3', cat: 'servicio', lat: -37.14281, lng: -56.8853, badge: 'ATENCIÓN AL TURISTA', name: 'Centro de atención al turista Valeria', addr: 'Av. Espora y Bathurst, Valeria del Mar', info: 'Todos los días de 11 a 18 hs · (02254) 49-4546.', tel: '2254494546' },
  { id: 'i4', cat: 'servicio', lat: -37.16421, lng: -56.9032, badge: 'ATENCIÓN AL TURISTA', name: 'Centro de atención al turista Cariló', addr: 'Av. Divisadero y Cerezo, Cariló', info: 'Fines de semana largos de 11 a 18 hs · (02254) 49-0231.', tel: '2254490231' }
]);

// Corredor Seguro: apagado desde diciembre de 2026, hasta confirmar cómo quedó la medida judicial que
// prohíbe circular con UTV, cuatris y 4x4 en La Frontera. En true vuelven la línea y los carteles del mapa.
export const CORREDOR_HABILITADO = false;
// Traza (Guardería Intermédanos -> Pinamar Norte -> Kota Beach -> El Límite)
export const CORREDOR_SEGURO_COORDS = [
  [-37.10442, -56.87487],
  [-37.0920, -56.8540],
  [-37.0830, -56.8380],
  [-37.0795, -56.8300],
  [-37.0740, -56.8226],
  [-37.0692, -56.8186],
  [-37.0623, -56.8146]
];
FULL_GUIA_DATA.forEach(function (p) { if (!p.localidad) p.localidad = inferLocalidad(p.addr); });
