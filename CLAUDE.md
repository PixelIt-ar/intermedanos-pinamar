# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Qué es esto

La guía de turismo "Intermédanos × Pinamar" (mapa propio de Pinamar, Ostende, Valeria y Cariló, buscador, paradores, platos y experiencias, agenda, Padok MX, itinerario "Mi día" y avisos de sponsors) publicada como Cloudflare Worker con Static Assets. La guía es informativa para todos los lugares y, además, hay cuentas con una API propia sobre D1: las personas guardan su día y piden reservas; los titulares reclaman su lugar (o agregan uno) y las responden. **Solo reciben reservas los lugares con titular aprobado que las activó**; el resto muestra qué hay y deriva al WhatsApp, la web, el Instagram o el teléfono propio de cada lugar, y a la ficha oficial de cada evento. No usar Bera ni inventar confirmaciones ("reserva confirmada").

URL en vivo: https://intermedanospinamar.com. https://intermedanos.com, los dos con `www` y cualquier `http://` redirigen con 301 a esa (lo hace `src/worker.js`); la URL del Worker (https://intermedanos-pinamar.pixelautomationar.workers.dev) responde sin redirigir. Los dominios son custom domains del Worker (`routes` en `wrangler.jsonc`, zonas en la misma cuenta de Cloudflare): wrangler crea sus registros DNS al publicar.

## Comandos

```bash
npm install        # wrangler y esbuild
npm run build      # arma dist/ y corre los chequeos (wrangler lo hace solo antes de dev y deploy)
npm run agenda     # trae los eventos por venir de la agenda municipal a datos/agenda.js (correrlo seguido y publicar)
npm run db         # crea o actualiza las tablas en la base local (npm run db:prod en la real, antes de publicar)
npm run probar     # prueba la API contra el servidor local (-- http://127.0.0.1:PUERTO); necesita .dev.vars con ADMIN_KEY
npm run dev        # wrangler dev — servidor local; vuelve a armar dist/ cuando cambia src/ o public/ (si cambia scripts/, npm run build a mano)
npm run deploy     # wrangler deploy — publica directo en los dominios en vivo y en workers.dev (no hay entorno de staging)
```

No hay tests ni linter. `npm run build` es el chequeo: falla si un ícono no existe, si una función que llama un `onclick` no está en `window`, si un módulo usa un nombre de otro sin importarlo, si hay ids repetidos o si un `href="/..."` de la app apunta a una página que no existe. Lo demás (mapa, pestañas, modales) hay que probarlo en el navegador con `npm run dev`, a 390 px y a 1440 px de ancho.

## Estructura

```
src/
  worker.js          Worker: manda /api/* a api/, redirige con 301 al dominio principal y sirve las páginas de dist/ (404.html con estado 404 si no existen)
  api/               API: index (rutas, cuentas), lugares (titulares, fichas, aprobación), ofertas (qué ofrece cada lugar), reservas, util (claves, sesiones, límites)
  pagina/            HTML: index.html (esqueleto + <head>) y los parciales que incluye
    iconos.html        sprite SVG
    barra.html, pie.html, dock.html
    pestanas/          una por pestaña (explorar.html incluye las secciones de explorar/)
    explorar/          secciones de la portada (portada, sponsors, rubros, mapa, imperdibles, feed, planes...)
    modales/           un archivo por modal
  estilos/           CSS: index.css importa las secciones en el orden de la cascada
    tokens.css         variables de color y modos (goma, salvia)
    fuentes.css        @font-face de las fuentes propias (public/fonts/) y sus reemplazos con las mismas medidas
    paginas.css        estilos de las páginas para buscadores (se empaqueta aparte y va en línea en cada una)
    explorar/, pestanas/   misma división que pagina/
  js/                JS del cliente en módulos ES
    main.js            entrada: window, delegación de clics y primer render
    datos/             lugares, directorio, rubros, ofertas (tipos, compartidos con la API), feed, agenda, mi día, créditos de fotos
    base/              utils (esc, icon, búsquedas, conteos) y ui (pestañas, modales, avisos, tema)
    modulos/           mapa, filtros, guía, buscar, contacto, agenda, feed, mi día, cuenta, duenos, pedidos, fichas, reservas, varios
migrations/          tablas de D1
public/img/          fotos y logo (se copian tal cual)
scripts/build.mjs    arma dist/ y chequea
scripts/paginas.mjs  páginas para buscadores: lugares/, un rubro por carpeta, guia/, agenda/, 404, sitemap y robots
scripts/agenda.mjs   genera src/js/datos/agenda.js (npm run agenda)
dist/                generado (no se commitea): index.html, app.js, app.css, img/ y las páginas para buscadores
```

## Arquitectura

### Build y publicación

`scripts/build.mjs` reemplaza cada `<!-- incluir: ruta -->` de `src/pagina/` por ese archivo (rutas relativas a `src/pagina/`, pueden anidarse), empaqueta `src/js/main.js` en `dist/app.js` y `src/estilos/index.css` en `dist/app.css` con esbuild, y copia `public/`. `wrangler.jsonc` lo corre como build propio antes de dev y deploy. También deja escritos en `dist/index.html` los conteos de la portada (`data-count` y `#hero-eventos`), que el JS actualiza al cargar: si llegaran vacíos, la portada saltaría al llenarse. Cloudflare sirve directo de `dist/` las fotos, las fuentes, `app.js` y `app.css`; todo lo demás (páginas, API, rutas que no existen) pasa primero por el Worker (`run_worker_first` en `wrangler.jsonc`), que redirige con 301 a `https://intermedanospinamar.com` (y `/guia` → `/guia/` con 301 en vez del 307 de Cloudflare) y si no sirve la página de `dist/`. En `wrangler dev` no redirige: los pedidos locales llegan como `http://intermedanospinamar.com` con el encabezado `mf-original-hostname`. Una carpeta nueva de archivos estáticos pesados va en las exclusiones de `run_worker_first`. Los endpoints nuevos van en `src/api/`.

### Buscadores (SEO)

La app es una sola página con pestañas que arma JS, así que Google no ve los lugares uno por uno. `scripts/paginas.mjs` (lo llama el build) arma HTML plano, sin JS, con los mismos datos: `/lugares/<nombre>/` (una por lugar, con contacto, datos estructurados de schema.org y "Ver en el mapa" → `/#lugar/<id>`), un rubro por carpeta (`/paradores/`, `/restaurantes/`... según `RUBROS` en ese archivo, por localidad), `/guia/`, `/agenda/` (eventos de hoy en adelante con `Event`; se rearma con la publicación diaria), `404.html`, `sitemap.xml` y `robots.txt`. Les suma lo que publicaron los titulares pidiendo `GET /api/lugares` a la app en vivo (sin red usa solo el repo; `SIN_FICHAS=1` lo saltea). Las rutas salen del nombre: si dos se llaman igual, suman localidad e id; renombrar un lugar cambia su dirección. Un rubro nuevo de `CATS` necesita su entrada en `RUBROS`. Cada rubro se lista por nombre, salvo los marcados con `ordenPropio` (las guarderías), que siguen el orden de `FULL_GUIA_DATA`. El sprite (`img/sprite.svg`, de `iconos.html` sin comentarios) va con `?v=<hash>` porque el navegador guarda el sprite de los `<use>` en memoria; el CSS (`paginas.css` minificado) va en línea en el `<head>` y se precargan `manrope.woff2` y `jost.woff2`. Cada página lleva en su JSON-LD un `WebPage` que apunta con `@id` al `WebSite` (`/#sitio`) y la `Organization` (`/#organizacion`) del `<head>` de la portada (si cambian esos `@id`, cambiarlos en los dos lados), más su `BreadcrumbList`; los eventos llevan una descripción armada solo con rubro, lugar y localidad, y `offers` con precio 0 si son gratis. Allí el naranja y el gris de texto chico son más oscuros que en la app (`#B34A0C` y `#6F6A61`) y el pie usa el salvia oscuro `#5A6B57`, para llegar al contraste 4,5:1. La portada tiene canónica a intermedanospinamar.com, Open Graph con `img/compartir.jpg`, JSON-LD del sitio (`WebSite` + `Organization` con el logo) en el `<head>` y los links a la guía en el pie. Medido con Lighthouse (celular): las páginas para buscadores dan 100 en rendimiento, accesibilidad, buenas prácticas y SEO; la portada, 100 en SEO. La app atiende `/#lugar/<id>`, `/#mapa`, `/#mapa/<rubro>`, `/#guia` y `/#agenda` (`abrirDesdeElLink` en `main.js`).

### Cuentas, titulares y reservas

- Base D1 (`DB`), tablas en `migrations/`: `usuarios`, `sesiones` (guarda el SHA-256 del token), `lugares` (cambios a fichas y lugares nuevos `n1`, `n2`...), `titulares` (pedidos de administración con su código), `reservas`, `intentos` (límites), `ofertas` y `ofertas_lugar` (qué ofrece cada lugar).
- **Qué ofrece cada lugar** (`api/ofertas.js`, `datos/ofertas.js`): un listado por tipo (platos y productos, tipo de cocina, alquileres, actividades y clases, servicios) que arranca con lo de `migrations/0002_ofertas.sql`. En su ficha, el titular marca lo suyo y, si algo no está, lo agrega eligiendo el tipo; `claveOferta()` evita repetidos ("ostra" = "Ostras"). Lo agregado por un lugar se ve recién cuando ese lugar está publicado, y la administración lo puede borrar desde "Mi cuenta". El buscador, la Guía, la ficha del mapa y las páginas para buscadores (`servesCuisine`, `amenityFeature`) usan lo cargado. Hoy lo cargan solo los titulares: no inventar qué ofrece un lugar.
- Los `id` de `FULL_GUIA_DATA` son la clave de titulares y reservas: no renumerarlos ni reusarlos nunca.
- Contraseñas con PBKDF2 (100.000 vueltas, el tope de Workers) y cookie `HttpOnly; Secure; SameSite=Lax`. Todo pedido que escribe exige el encabezado `x-req: 1` y el mismo origen. Cada ruta verifica que la persona sea titular o dueña de la reserva: al sumar una, agregar su caso en `scripts/probar-api.mjs`.
- Aprobar un lugar es manual, desde "Mi cuenta" de quien administra: se le pide el código de 4 números al contacto **publicado** (no al que escribió quien pide). La administración se activa una vez en `/#admin` con el secreto `ADMIN_KEY`.
- No hay envío de correos: los avisos son links de WhatsApp con el mensaje escrito y el número de pendientes en la barra. Tampoco hay recuperación de contraseña.
- En el cliente: `sesion.yo` (`modulos/cuenta.js`) es la cuenta; `conCuenta(accion)` pide ingresar y después sigue. `cargarFichas()` suma a la guía lo que cargaron los titulares. Los formularios usan `enviarFormulario(ev, accion)` (`base/api.js`).
- Links para compartir: `/#tengo-un-lugar`, `/#cuenta`. La sesión es por dominio: los otros tres redirigen a intermedanospinamar.com.

### JS del cliente

- Módulos ES con `import`/`export` explícitos; las dependencias circulares entre módulos están bien mientras nadie use un import al evaluarse el módulo (todo se usa adentro de funciones).
- **El markup usa `onclick="fn('x')"`**, y los módulos no crean globales: toda función que se llame desde un `on...=""` del HTML (o desde las cadenas `onclick` de los popups del mapa) tiene que estar en el `Object.assign(window, {...})` de `src/js/main.js`. El build avisa si falta.
- Los botones que arma el código usan `data-act="..."` + `data-id="..."` y los atiende el único `document.addEventListener('click', ...)` de `main.js`. Para una acción nueva de ese tipo, sumar un caso ahí.
- Los popups de Leaflet frenan la propagación del clic, así que sus botones llaman a `popupAct(tipo, índice)` (índice en `FULL_GUIA_DATA`).
- Todo texto que venga de datos o del usuario pasa por `esc()` antes de entrar a `innerHTML`.
- Los links a Padok MX (padok.pixelit.ar) son `<a data-padok="/ruta">` sin `href`: `renderPadok()` (`modulos/padok.js`) les pone la dirección con `padokUrl(ruta)` (suma `?ref=intermedanos`) y los abre en otra pestaña. El código que arma links usa `padokUrl()` directo. Siempre pestaña nueva: Mi día y las reservas viven en memoria y se perderían.
- El buscador (`modulos/buscar.js`) es el campo de la portada y el `buscar-modal` que abren la lupa de la barra y la tecla /: mientras se escribe muestra rubros (con alias como "hotel" → Alojamiento), lo que ofrecen los lugares ("ceviche", "tabla de sandboard": lleva a la Guía con eso), lugares (primero los que empiezan con lo escrito; también encuentra por lo que ofrecen) y eventos por venir; Enter sin elegir nada lleva a la Guía con la búsqueda. Sus filas usan `data-act="sug-..."`.
- Leaflet (`L`) es global: lo cargan los `<script>` del `<head>` en `src/pagina/index.html`.

### Modelo de datos del cliente (`src/js/datos/`)

Mi día y los guardados se conservan en el navegador o, con cuenta, en el servidor (`modulos/mi-dia.js`); el resto es JS en memoria. Las alertas del mapa y la suscripción por WhatsApp están simulados: mutan un array o el DOM y muestran un aviso con `quickAction(msg)`. "Publicitá acá" abre el WhatsApp de contacto con el pedido escrito (`escribirAIntermedanos()` en `modulos/contacto.js`; hoy es el 11 3681-9232, que también figura en los créditos de fotos, en privacidad y en el pie de las páginas para buscadores). Un poco de estado compartido vive en `window.__*` (pin elegido, filtros del feed), inicializado en `main.js`.

- `FULL_GUIA_DATA` (`lugares.js` + `directorio.js`) — todos los lugares (hoy 492). El orden del arreglo es el de la Guía y la lista del mapa: primero `DIRECTORIO` (turismo) y después el resto de `lugares.js`, con las guarderías en el orden que pidió la guardería. Única fuente de verdad para los dos mapas, la lista del mapa, la leyenda y la Guía. El `id` es una letra de rubro más un número (`g` guardería, `p` parador, `r` restaurante, `k` café o heladería, `b` bar, `m` gomería, `s` súper, `e` estación, `a` alojamiento, `x` actividad, `c` cultura, `i` servicios e info útil). `cat` es la clave de rubro de `CATS` (`rubros.js`: nombre, ícono y colores). `localidad` se deduce de `addr` con `inferLocalidad()`. `approx: true` marca lugares ubicados solo por la calle: la Guía y el mapa lo avisan. Sin `lat`/`lng` el lugar no tiene pin: sale solo en la Guía y `focusPinInsideOurWeb` abre su ficha.
- `directorio.js` — paradores, gastronomía y alojamiento, de las listas de Turismo de Pinamar (pinamar.tur.ar, noviembre de 2026). Contacto en `wa` y `tel` (10 dígitos, sin 0 ni 15), `ig` (usuario) y `web`; `contactosDe(item)` (`modulos/contacto.js`) los ordena y arma los links. Solo datos publicados por el lugar o por Turismo: no inventar teléfonos ni descripciones. Ojo con Georef para ubicar alturas en Pinamar: numera mal muchas calles (las esquinas sí sirven); contrastar con OpenStreetMap.
- **Los conteos se calculan desde los datos.** Los elementos con `data-count="ALL"` o `data-count="<cat>"` los llena `renderCounts()`; los chips del mapa y de la Guía y la leyenda los arman `renderCategoryChips()` y `renderLegend()`. Agregar un lugar no obliga a tocar textos.
- `MY_TRIP_ITEMS` (Mi día), `SOCIAL_GASTRO_FEED` (feed) y `AGENDA_EVENTS` (agenda) apuntan a los lugares con `pinId`; en la agenda, sin `pinId` = el lugar no está en nuestro mapa. El markup también tiene ids fijos (p. ej. `focusPinInsideOurWeb('g1', true)`), así que renombrar o quitar un id requiere buscar en `src/pagina/` y `src/js/`.
- El feed usa otras categorías, en mayúsculas (`PARADOR` / `GASTRO` / `OFFROAD`, más el filtro `SAVED`), sin relación con `cat`. Cada tarjeta tiene `action` (`contacto`, `pin` o `padok`) para su botón; las `padok` llevan `padokRuta` en vez de `pinId` y no muestran mapa ni "+ mi día". No inventar "me gusta", comentarios ni reseñas: son locales reales.
- `padok.js` tiene los datos de Padok MX que se muestran acá (Enduro del Verano 2027 con su cuenta regresiva, podio 2026), copiados a mano del repo de Padok (`src/data/fixtures.ts`), porque sus `/datos/*.json` hoy responden 403. Si cambian allá, actualizarlos acá.
- `AGENDA_EVENTS` (`agenda.js`) es un archivo generado por `npm run agenda`: parte de la agenda municipal (sitemap y datos schema.org/Event de cada ficha) y le suma TuEntrada, Venti y Eventbrite, cruzando por fecha, lugar y título para no duplicar. Si una fuente falla conserva lo anterior. `.github/workflows/agenda.yml` lo corre todos los días, commitea si hubo cambios y publica (necesita el secreto `CLOUDFLARE_API_TOKEN` en GitHub). Passline y Plateanet bloquean a los programas: no intentar saltearlo. No editar el archivo a mano. `date` es `aaaa-mm-dd` y la página muestra solo de hoy en adelante; `url` es la ficha del evento; `tickets` y `seller`, dónde se compra.
- `PHOTO_CREDITS` lista autor y licencia de las fotos de referencia (Wikimedia Commons); se muestran en el modal "créditos de fotos" del pie. Si se cambia una foto, actualizar su crédito.
- Después de mutar datos hay que llamar al render correspondiente: `renderTimelines()`, `rerenderFeeds()`, `renderFullGuia()`, `renderAgenda()`, `populateMapMarkers(cat)`, `renderCounts()`.

### Mapas (`src/js/modulos/mapa.js`)

Dos instancias de Leaflet comparten los datos: `homeMap` (banda del mapa en Explorar) y `mainMap` (pestaña Mapa), con los marcadores en `markerByIdHome` / `markerByIdMain`, agrupados con Leaflet.markercluster (se separan a partir del zoom 16). Los tiles son de Google sin API key: `lyrs=m` con la clase `tiles-dark` (filtro CSS que lo vuelve oscuro) y `lyrs=y` satélite como alternativa. `CORREDOR_SEGURO_COORDS` es la línea verde del Corredor Seguro, hoy apagada con `CORREDOR_HABILITADO` (`lugares.js`) hasta confirmar la medida judicial sobre La Frontera: no volver a decir "corredor habilitado" sin eso.

- La regla central del producto es que **nada saca al usuario hacia Google Maps** (las salidas son el contacto propio de cada lugar, las fichas de la agenda municipal, Padok MX, los sponsors y el pie, siempre en otra pestaña; nunca un link de Google Maps): toda acción de "ver en el mapa" llama a `focusPinInsideOurWeb(pinId, switchToFullMapTab)`, que marca el pin elegido (terracota), vuela hasta él en el mapa visible y abre su ficha.
- Los mapas están en pestañas que arrancan ocultas, así que Leaflet necesita `invalidateSize()` cuando la pestaña se hace visible; `switchTab` y los helpers lo hacen dentro de un `setTimeout` corto.

### Pestañas, modales y temas

- Las pestañas son `<section id="tab-<nombre>">` que `switchTab(nombre)` (`base/ui.js`) muestra u oculta con `.hidden-el`; la lista está fija en esa función (`discover`, `agenda`, `gastro`, `mapa`, `midia`, `padok`, `guia`, `cuenta`). Una pestaña nueva necesita: su parcial en `src/pagina/pestanas/` incluido desde `index.html`, su CSS en `src/estilos/pestanas/` importado en `index.css`, una entrada en la lista de `switchTab`, un botón en `barra.html` (`data-tab`) y una entrada en `modales/menu.html`.
- El dock del celular (debajo de 1024 px) expone Inicio, Agenda, Mapa y Mi día; el resto está en el menú (ícono ☰ de la barra).
- La barra es fija y transparente sobre la portada (`body.at-hero`, lo maneja `updateTopState()` con el scroll).
- Los modales son `<div id="<nombre>-modal" class="modal hidden-el">` con un `.sheet` adentro (hoja inferior en el celular, panel centrado en escritorio), uno por archivo en `src/pagina/modales/`; se abren y cierran con `openModal(id)` / `closeModal(id)`. 
- CSS: el orden de los `@import` de `src/estilos/index.css` es el orden de la cascada; una sección nueva va en su lugar, no al final.
- El contenido va en `.wrap` (1280 px centrados). Lo que va de lado a lado (franja de Padok, billboard) queda fuera del `.wrap` y alinea su texto con un `.wrap` interno; la fila de imperdibles no usa `.wrap` y replica su margen izquierdo con padding, para llegar al borde derecho de la pantalla.
- Colores: custom properties `--solis-*` en `tokens.css`. `html[data-theme="social-dark"]` (modo noche, `toggleSolisTheme()`) y la clase `.franja-goma` (mapa, hojas oscuras) los cambian al goma oscuro; `.franja-salvia` es el verde de la banda del mapa y el pie. Usar siempre las variables para que la UI funcione en los dos modos. `--solis-ladrillo` (#E66115) es el naranja de marca para rótulos y links. Los `--padok-*` (bengala #FF4F1A) y `--font-padok` (Chakra Petch) son la marca invitada: solo en lo que lleva a Padok MX.
- Íconos: sprite SVG en `src/pagina/iconos.html`; se usan con `<svg class="ic"><use href="#i-nombre"/></svg>` (o `icon('nombre')` en el JS). La interfaz no usa emojis.
- Logo (olas + INTERMÉDANOS + PINAMAR): vectorial, en los símbolos `#logo-olas` y `#logo-nombre` de `iconos.html`, con `<svg class="logo">`. Toma el color del texto y PINAMAR el de `--logo-acento`, así que sirve sobre la foto, de día y de noche. Es la marca de la app (barra e íconos de pestaña).

### Dependencias externas en runtime

Se cargan desde CDNs: Leaflet 1.9.4 y Leaflet.markercluster 1.5.3 (unpkg) y los tiles de Google. Las fuentes (Jost, Manrope, JetBrains Mono, Chakra Petch) son propias, en `public/fonts/`: el subconjunto latino en woff2 bajado de Google Fonts (las tres primeras son variables: un archivo para todos los pesos), con su licencia OFL en `public/fonts/OFL.txt`; se declaran en `src/estilos/fuentes.css` y no se piden a fonts.googleapis.com, que frenaba la primera pintura casi un segundo. Las fotos son locales (`public/img`), y `img/mini/` tiene copias de 240 px de las que se ven chiquitas (los círculos de rubros): `st-*` son fotos de referencia de Wikimedia Commons hasta tener propias, `pk-*` vienen de Padok MX (las fotos, también de Commons; `pk-logo-claro.svg` y `pk-logo-oscuro.svg` son su logo Roost, de `src/assets/logo/` de su repo con las coordenadas redondeadas a un decimal, y se usan con la clase `.pk-logo`), `lu-<id>-*` son fotos de cada lugar sacadas de su Instagram o su web (recortadas a 4:3 para el feed; cada una con su cuenta y link al posteo en `PHOTO_CREDITS`, y si un lugar pide sacarla se vuelve a una de referencia), `logo-icono*` son los íconos de pestaña y de pantalla de inicio, `sp-*` son los logos de los sponsors de la portada (Pixel Studio, Costa Febre App, Deuce y Tucán News, de los íconos oficiales de cada proyecto), `px-studio` es el isotipo de Pixel Studio de la firma del pie (sale de los logos de marca en `pixel studio/Pixel-Studio-logos`).

## Convenciones

- El foco es el turismo: la portada arranca con "Explorá Pinamar", el buscador y el mapa (el botón destacado de la barra lo abre), y sigue con los rubros, la banda del mapa, imperdibles, paradores, platos y experiencias, Padok MX y planes. La página es general: ningún lugar tiene sección, modal ni botones propios.
- Todo el texto visible está en español rioplatense con voseo ("Descubrí", "Reservá", "Tocá"), con nombres de marcas socias del ecosistema PIXEL.IT (Pixel Wallet, Sauch, Padok MX, Hark, iSell). Títulos en Jost fina y mayúsculas; datos (horarios, presión, precios) en JetBrains Mono.
- La Guardería Intermédanos es un lugar más de la guía (`g1` y `g2`, con los datos de su Instagram). Se sacaron su sección, la travesía y la Jornada completa, "programar salida", el garage de Mi día, el SOS y el pase QR: no volver a armarle nada aparte ni poner avisos de lo que no hace.
