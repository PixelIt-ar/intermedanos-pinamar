// Feed de paradores, platos y experiencias. cat: PARADOR / GASTRO / OFFROAD (+ filtro SAVED)
// action: 'contacto' (WhatsApp, web, Instagram o teléfono del lugar), 'trav' (WhatsApp de la guardería), 'pin' (mapa) o 'padok' (abre padokRuta en
// padok.pixelit.ar; esas tarjetas no tienen pin ni "+ mi día").
export const SOCIAL_GASTRO_FEED = [
  { id: 0, pinId: 'p4', cat: 'PARADOR', tag: 'PARADOR · LA FRONTERA', author: 'La Deriva', photo: '/img/lu-p4-la-deriva.webp', pos: '50% 50%', dishTitle: 'Parador sustentable en el extremo norte de La Frontera', saved: false, action: 'contacto' },
  { id: 1, pinId: 'p1', cat: 'PARADOR', tag: 'PARADOR · PINAMAR NORTE', author: 'Kota Beach', photo: '/img/lu-p1-kota.webp', pos: '50% 50%', dishTitle: 'Tiradito de pesca fresca y cocktails frente al mar', saved: false, action: 'contacto' },
  { id: 2, pinId: 'r1', cat: 'GASTRO', tag: 'COCINA ALEMANA', author: 'Tante Pinamar', photo: '/img/lu-r1-tante.webp', pos: '50% 50%', dishTitle: 'Goulash con spätzle y el histórico strudel de manzana', saved: false, action: 'contacto' },
  { id: 3, pinId: 'r3', cat: 'GASTRO', tag: 'COCINA ESPAÑOLA', author: 'Paxapoga', photo: '/img/lu-r3-paxapoga.webp', pos: '50% 50%', dishTitle: 'Paella asturiana, rabas crocantes y cazuelas de mar', saved: false, action: 'contacto' },
  { id: 4, pinId: 'g1', cat: 'OFFROAD', tag: 'TRAVESÍA · PADOK MX', author: 'Travesía nocturna', photo: '/img/ig-convoy.webp', pos: '50% 55%', dishTitle: 'Guardería Intermédanos × Padok MX, con apoyo mecánico y cena de fuegos', saved: false, cta: 'consultar', action: 'trav' },
  { id: 8, cat: 'OFFROAD', tag: 'NOVEDAD · PADOK MX', author: 'Padok MX', photo: '/img/st-cuatris.webp', pos: '60% 60%', dishTitle: 'Se abre la Cantera 2027: 14 marcas buscan pilotos de MX2 y Cuatriciclos para el Enduro del Verano', saved: false, cta: 'leer en padok', action: 'padok', padokRuta: '/novedades' },
  { id: 5, pinId: 'p6', cat: 'PARADOR', tag: 'PARADOR · AFTER', author: 'UFO Point', photo: '/img/lu-p6-ufo-point.webp', pos: '50% 50%', dishTitle: 'After beach electrónico, sushi y DJs al atardecer', saved: false, action: 'contacto' },
  { id: 6, pinId: 'p3', cat: 'PARADOR', tag: 'PARADOR · LA FRONTERA', author: 'El Más Allá', photo: '/img/st-faro.webp', pos: '50% 50%', dishTitle: 'Parada clásica de las travesías de UTV y cuatris', saved: false, cta: 'ver pin', action: 'pin' },
  { id: 7, pinId: 'r4', cat: 'GASTRO', tag: 'PARRILLA', author: 'Estilo Criollo', photo: '/img/lu-r4-estilo-criollo.webp', pos: '50% 50%', dishTitle: 'Cortes a las brasas, entraña y empanadas fritas', saved: false, action: 'contacto' }
];
