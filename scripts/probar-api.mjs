// Prueba la API de punta a punta contra el servidor local: npm run dev en una terminal y npm run probar en otra.
// Usa correos de prueba con un número al azar y la clave de administración de .dev.vars (ADMIN_KEY).
import { readFileSync } from 'node:fs';

const BASE = process.argv[2] || 'http://127.0.0.1:8787';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Solo contra el servidor local.'); process.exit(1); }
const quien = await fetch(BASE + '/api/health').then((r) => r.json()).catch(() => ({}));
if (quien.app !== 'intermedanos-pinamar') { console.error('En ' + BASE + ' no contesta esta app. Pasá la dirección: npm run probar -- http://127.0.0.1:8790'); process.exit(1); }
const ADMIN = /ADMIN_KEY=(.+)/.exec(readFileSync('.dev.vars', 'utf8'))?.[1].trim();
const n = Date.now().toString(36), CLAVE = 'prueba-' + n;
let bien = 0; const mal = [];
const ok = (que, si, det) => { if (si) bien++; else mal.push(que + (det === undefined ? '' : ' → ' + JSON.stringify(det))); };

class Persona {
  constructor(ip) { this.cookie = ''; this.ip = ip; }
  async x(metodo, ruta, cuerpo, h = {}) {
    const r = await fetch(BASE + '/api' + ruta, { method: metodo, body: cuerpo && JSON.stringify(cuerpo), headers: { 'x-req': '1', cookie: this.cookie, 'cf-connecting-ip': this.ip, ...h } });
    const c = r.headers.get('set-cookie'); if (c) this.cookie = c.split(';')[0];
    return { s: r.status, c, ...(await r.json()) };
  }
}
const dias = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
const ana = new Persona('a'), hotel = new Persona('b'), otro = new Persona('c'), admin = new Persona('d'), nadie = new Persona('e');
const alta = (p, nombre, extra = {}) => p.x('POST', '/registro', { nombre, email: `${nombre.toLowerCase()}-${n}@ejemplo.com`, clave: CLAVE, tel: '2254 48-1234', acepta: true, ...extra });
let r;

// Cuentas
r = await alta(ana, 'Ana', { acepta: false }); ok('registro sin aceptar privacidad', r.s === 400, r);
r = await alta(ana, 'Ana', { clave: '123' }); ok('clave corta', r.s === 400, r);
r = await alta(ana, 'Ana'); ok('registro', r.s === 201 && r.yo.nombre === 'Ana' && r.yo.tel === '2254481234' && !r.yo.admin, r); ok('cookie protegida', /HttpOnly; Secure; SameSite=Lax/.test(r.c), r.c); ok('no devuelve la clave', !/hash|salt/.test(JSON.stringify(r)));
r = await alta(otro, 'Ana'); ok('correo repetido', r.s === 409, r);
r = await nadie.x('POST', '/ingresar', { email: `ana-${n}@ejemplo.com`, clave: 'incorrecta' }); ok('clave incorrecta', r.s === 401, r);
r = await nadie.x('POST', '/ingresar', { email: `nadie-${n}@ejemplo.com`, clave: 'incorrecta' }); ok('correo que no existe: mismo error', r.s === 401 && /no coinciden/.test(r.error), r);
r = await ana.x('POST', '/salir', {}); r = await ana.x('GET', '/yo'); ok('salir', r.yo === null, r);
r = await ana.x('POST', '/ingresar', { email: ` ANA-${n}@ejemplo.com `, clave: CLAVE }); ok('ingresar', r.s === 200 && r.yo.nombre === 'Ana', r);
r = await ana.x('POST', '/salir', {}, { 'x-req': '' }); ok('sin encabezado propio (CSRF)', r.s === 403, r);
r = await ana.x('POST', '/salir', {}, { origin: 'https://otro.com' }); ok('desde otro sitio', r.s === 403, r);

// Mi día
r = await ana.x('PUT', '/yo/dia', { dia: [{ id: '1', title: '<b>Playa</b>', time: '10:00', fecha: dias(3), pinId: 'p7' }, { title: '' }, { title: 'x', time: 'mal', pinId: "'); drop" }], guardados: [1, 2] }); ok('guardar el día', r.s === 200, r);
r = await ana.x('GET', '/yo'); ok('leer el día', r.yo.dia.length === 2 && r.yo.dia[0].pinId === 'p7' && r.yo.dia[1].time === '' && r.yo.dia[1].pinId === null, r.yo?.dia);
r = await nadie.x('PUT', '/yo/dia', { dia: [] }); ok('día sin cuenta', r.s === 401, r);

// Titulares
await alta(hotel, 'Hotel'); await alta(otro, 'Otro'); await alta(admin, 'Admin');
const L = process.argv[3] || 'a5', R = 'r1';
r = await hotel.x('POST', '/lugares/reclamar', { lugar: 'zz9', cargo: 'Dueña', telContacto: '2254481234' }); ok('lugar que no existe', r.s === 400, r);
r = await hotel.x('POST', '/lugares/reclamar', { lugar: L, cargo: 'Dueña', telContacto: '' }); ok('reclamar sin teléfono', r.s === 400, r);
r = await hotel.x('POST', '/lugares/reclamar', { lugar: L, cargo: 'Dueña', telContacto: '011 15 5555-4444' }); ok('reclamar', r.s === 201, r);
r = await hotel.x('POST', '/lugares/reclamar', { lugar: L, cargo: 'Dueña', telContacto: '2254481234' }); ok('reclamar dos veces', r.s === 409, r);
r = await hotel.x('PUT', '/lugares/' + L, { info: 'hola', reservas: true }); ok('editar sin aprobación', r.s === 403, r);
r = await hotel.x('GET', `/lugares/${L}/reservas`); ok('ver reservas sin aprobación', r.s === 403, r);
r = await hotel.x('GET', '/yo'); ok('mi lugar pendiente, con código', r.yo.lugares[0].titular === 'pendiente' && /^\d{4}$/.test(r.yo.lugares[0].codigo), r.yo?.lugares);

// Administración
r = await admin.x('GET', '/admin/pedidos'); ok('admin sin permiso', r.s === 404, r);
r = await admin.x('POST', '/admin/activar', { clave: 'cualquiera' }); ok('clave de admin incorrecta', r.s === 403, r);
r = await admin.x('POST', '/admin/activar', { clave: ADMIN }); ok('activar admin', r.s === 200, r);
r = await admin.x('GET', '/admin/pedidos'); let p = r.pedidos?.find((x) => x.lugar.id === L && x.email.includes(n)); ok('ve el pedido y el contacto oficial', p && p.oficial?.name && p.tel === '1155554444', r);
r = await hotel.x('POST', '/admin/pedidos/' + p.id, { aprobar: true }); ok('el dueño no se aprueba solo', r.s === 404, r);
r = await ana.x('POST', '/reservas', { lugar: L, desde: dias(5), hasta: dias(7), personas: 2, nombre: 'Ana', tel: '2254481234' }); ok('reservar en un lugar que no recibe', r.s === 400, r);
r = await admin.x('POST', '/admin/pedidos/' + p.id, { aprobar: true }); ok('aprobar', r.s === 200, r);
r = await admin.x('POST', '/admin/pedidos/' + p.id, { aprobar: false }); ok('resolver dos veces', r.s === 404, r);
r = await hotel.x('PUT', '/lugares/' + L, { web: 'javascript:alert(1)' }); ok('web peligrosa', r.s === 400 || !/^javascript/.test(r.web || ''), r);
r = await hotel.x('PUT', '/lugares/' + L, { lat: -34.6, lng: -58.4 }); ok('pin fuera de Pinamar', r.s === 400, r);
r = await hotel.x('PUT', '/lugares/' + L, { info: 'Frente al mar', wa: '+54 9 2254 48-1234', ig: 'https://www.instagram.com/mi.hotel/?hl=es', web: 'mihotel.com.ar', lat: -37.11, lng: -56.86, reservas: true }); ok('editar mi lugar', r.s === 200, r);
r = await otro.x('PUT', '/lugares/' + L, { info: 'hackeado' }); ok('editar un lugar ajeno', r.s === 403, r);
r = await nadie.x('GET', '/lugares'); let f = r.lugares.find((x) => x.id === L); ok('la ficha pública cambió', f && f.info === 'Frente al mar' && f.wa === '2254481234' && f.ig === 'mi.hotel' && f.web === 'https://mihotel.com.ar/' && f.reservas && r.verificados.includes(L), f); ok('lo público no trae datos de personas', !/@ejemplo|"tel":"1155554444"|codigo/.test(JSON.stringify(r)));

// Qué ofrece
const de = (lista, nombre) => lista.find((o) => o.nombre === nombre);
const PILETA = de(r.ofertas, 'Pileta')?.id, OSTRAS = de(r.ofertas, 'Ostras')?.id, COCHERA = 'Cochera techada ' + n;
ok('listado inicial de ofertas', PILETA && OSTRAS && r.ofertas.length >= 80, r.ofertas?.length);
r = await hotel.x('PUT', '/lugares/' + L, { ofrece: [PILETA], nuevas: [{ tipo: 'inventado', nombre: 'Algo' }] }); ok('oferta de un tipo inventado', r.s === 400, r);
r = await hotel.x('PUT', '/lugares/' + L, { ofrece: [], nuevas: [{ tipo: 'plato', nombre: 'ab' }] }); ok('oferta muy corta', r.s === 400, r);
r = await hotel.x('PUT', '/lugares/' + L, { ofrece: [], nuevas: [{ tipo: 'plato', nombre: 'www.spam.com' }] }); ok('oferta con un link', r.s === 400, r);
r = await hotel.x('PUT', '/lugares/' + L, { ofrece: Array.from({ length: 41 }, (_, i) => i + 1) }); ok('demasiadas ofertas', r.s === 400, r);
r = await otro.x('PUT', '/lugares/' + L, { ofrece: [PILETA] }); ok('ofertas en un lugar ajeno', r.s === 403, r);
r = await hotel.x('PUT', '/lugares/' + L, { info: 'Frente al mar', reservas: true, ofrece: [PILETA, PILETA, 'x'], nuevas: [{ tipo: 'servicio', nombre: COCHERA }, { tipo: 'plato', nombre: 'ostra' }] }); ok('marcar y agregar ofertas', r.s === 200, r);
r = await nadie.x('GET', '/lugares'); f = r.lugares.find((x) => x.id === L); let cochera = de(r.ofertas, COCHERA);
ok('la oferta nueva se ve', cochera && cochera.tipo === 'servicio' && cochera.n === 1, cochera);
ok('lo que ofrece el lugar', f.ofrece.length === 3 && f.ofrece.includes(PILETA) && f.ofrece.includes(OSTRAS) && f.ofrece.includes(cochera?.id), f.ofrece);
ok('"ostra" no se repite con "Ostras"', !de(r.ofertas, 'Ostra'));
r = await hotel.x('PUT', '/lugares/' + L, { info: 'Frente al mar', reservas: true }); r = await nadie.x('GET', '/lugares');
ok('editar sin la sección no borra las ofertas', r.lugares.find((x) => x.id === L).ofrece.length === 3);
r = await hotel.x('GET', '/yo'); ok('el dueño ve lo que marcó', r.yo.lugares[0].ofrece?.length === 3, r.yo.lugares[0].ofrece);

// Reservas
const pide = (x) => ana.x('POST', '/reservas', { lugar: L, desde: dias(5), hasta: dias(7), personas: 2, nombre: 'Ana', tel: '2254481234', ...x });
r = await nadie.x('POST', '/reservas', {}); ok('reservar sin cuenta', r.s === 401, r);
r = await pide({ desde: dias(-3) }); ok('fecha pasada', r.s === 400, r);
r = await pide({ hasta: dias(5) }); ok('salida igual a la llegada', r.s === 400, r);
r = await pide({ desde: '2027-02-31' }); ok('fecha que no existe', r.s === 400, r);
r = await pide({ personas: 2.5 }); ok('personas con coma', r.s === 400, r);
r = await pide({ nota: 'Con cochera' }); ok('pedir reserva', r.s === 201 && /^IP-[A-Z2-9]{6}$/.test(r.codigo), r);
r = await ana.x('GET', '/yo'); const id = r.yo.reservas[0].id; ok('mis reservas', r.yo.reservas[0].estado === 'pendiente' && r.yo.reservas[0].lugarNombre, r.yo.reservas);
r = await hotel.x('GET', '/yo'); ok('el dueño ve cuántas hay', r.yo.lugares[0].pendientes === 1, r.yo.lugares);
r = await hotel.x('GET', `/lugares/${L}/reservas`); ok('el dueño las lee', r.reservas?.[0].nota === 'Con cochera', r);
r = await otro.x('GET', `/lugares/${L}/reservas`); ok('otro no las lee', r.s === 403, r);
r = await otro.x('PATCH', '/reservas/' + id, { estado: 'confirmada' }); ok('otro no las confirma', r.s === 404, r);
r = await ana.x('PATCH', '/reservas/' + id, { estado: 'confirmada' }); ok('la persona no se confirma sola', r.s === 409, r);
r = await hotel.x('PATCH', '/reservas/' + id, { estado: 'confirmada', respuesta: 'Los esperamos' }); ok('confirmar', r.s === 200, r);
r = await hotel.x('PATCH', '/reservas/' + id, { estado: 'rechazada' }); ok('rechazar lo confirmado', r.s === 409, r);
r = await ana.x('GET', '/yo'); ok('la persona ve la respuesta', r.yo.reservas[0].estado === 'confirmada' && r.yo.reservas[0].respuesta === 'Los esperamos', r.yo.reservas);
r = await ana.x('PATCH', '/reservas/' + id, { estado: 'cancelada' }); ok('cancelar la propia', r.s === 200, r);

// Lugar nuevo
r = await otro.x('POST', '/lugares', { name: 'Parrilla Nueva', cat: 'inventado', localidad: 'pinamar', addr: 'Bunge 1', cargo: 'Dueño', telContacto: '2254481234' }); ok('rubro inventado', r.s === 400, r);
r = await otro.x('POST', '/lugares', { name: 'Parrilla Nueva', cat: 'restaurante', localidad: 'constructor', addr: 'Bunge 1234', cargo: 'Dueño', telContacto: '2254481234' }); ok('localidad inventada', r.s === 400, r);
r = await otro.x('POST', '/lugares', { name: 'Parrilla Nueva', cat: 'restaurante', localidad: 'pinamar', addr: 'Bunge 1234', cargo: 'Dueño', telContacto: '2254481234' }); ok('sin contacto', r.s === 400, r);
const SECRETO = 'Plato secreto ' + n;
r = await otro.x('POST', '/lugares', { name: 'Parrilla Nueva', cat: 'restaurante', localidad: 'pinamar', addr: 'Bunge 1234', cargo: 'Dueño', telContacto: '2254481234', wa: '2254481234', ofrece: [OSTRAS], nuevas: [{ tipo: 'plato', nombre: SECRETO }] }); ok('agregar lugar', r.s === 201 && /^n\d+$/.test(r.id), r); const N = r.id;
r = await nadie.x('GET', '/lugares'); ok('no se publica sin aprobar', !r.lugares.some((x) => x.id === N)); ok('sus ofertas nuevas tampoco', !de(r.ofertas, SECRETO));
r = await admin.x('GET', '/admin/pedidos'); p = r.pedidos.find((x) => x.lugar.id === N); ok('pedido del nuevo', p && !p.oficial, p);
await admin.x('POST', '/admin/pedidos/' + p.id, { aprobar: true }); r = await nadie.x('GET', '/lugares'); ok('aprobado se publica', r.lugares.some((x) => x.id === N && x.nuevo && x.addr === 'Bunge 1234, Pinamar' && x.ofrece.length === 2)); ok('y se ven sus ofertas', de(r.ofertas, SECRETO)?.n === 1);

// Administración de las ofertas que agregaron los lugares
r = await admin.x('GET', '/admin/pedidos'); cochera = r.ofertas?.find((o) => o.nombre === COCHERA); ok('la administración ve lo agregado', cochera && cochera.quien === 'Hotel' && cochera.n === 1 && !r.ofertas.some((o) => o.nombre === 'Pileta'), r.ofertas?.slice(0, 3));
r = await hotel.x('DELETE', '/admin/ofertas/' + cochera.id); ok('un dueño no borra del listado', r.s === 404, r);
r = await admin.x('DELETE', '/admin/ofertas/' + cochera.id); ok('borrar una oferta', r.s === 200, r);
r = await admin.x('DELETE', '/admin/ofertas/' + cochera.id); ok('borrarla dos veces', r.s === 404, r);
r = await nadie.x('GET', '/lugares'); ok('se va del listado y de la ficha', !de(r.ofertas, COCHERA) && r.lugares.find((x) => x.id === L).ofrece.length === 2);

// Borrar la cuenta y límites
await pide({}); r = await ana.x('DELETE', '/yo', { clave: 'otra' }); ok('borrar con clave incorrecta', r.s === 403, r);
r = await ana.x('DELETE', '/yo', { clave: CLAVE }); ok('borrar la cuenta', r.s === 200, r);
r = await hotel.x('GET', `/lugares/${L}/reservas`); ok('el lugar no conserva sus datos', r.reservas.every((x) => x.nombre === 'Cuenta eliminada' && !x.tel && !x.nota && x.estado === 'cancelada'), r.reservas);
await hotel.x('DELETE', '/yo', { clave: CLAVE }); r = await nadie.x('GET', '/lugares'); ok('sin titular no recibe reservas', !r.lugares.find((x) => x.id === L).reservas);
for (let i = 0; i < 8; i++) await nadie.x('POST', '/ingresar', { email: `otro-${n}@ejemplo.com`, clave: 'x' + i });
r = await nadie.x('POST', '/ingresar', { email: `otro-${n}@ejemplo.com`, clave: CLAVE }); ok('bloqueo por muchos intentos', r.s === 429, r);
r = await nadie.x('GET', '/cualquiera'); ok('ruta que no existe', r.s === 401 || r.s === 404, r);

console.log(bien + ' pruebas bien' + (mal.length ? ', ' + mal.length + ' mal:\n- ' + mal.join('\n- ') : ''));
process.exit(mal.length ? 1 : 0);
