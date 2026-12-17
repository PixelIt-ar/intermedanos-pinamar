# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Qué es esto

La súper-app "Intermédanos × Pinamar" (guardería de cuatris y UTV, travesías, agenda, mapa propio de Pinamar, Ostende, Valeria y Cariló, feed de paradores y platos, itinerario "Mi día", avisos de sponsors) publicada como Cloudflare Worker con Static Assets. Es un front-end informativo, sin backend ni bindings de datos (KV/D1/R2): **la app no toma reservas**. Muestra qué hay y deriva al WhatsApp, la web, el Instagram o el teléfono propio de cada lugar, y a la ficha oficial de cada evento. No usar Bera ni inventar confirmaciones ("reserva confirmada").

URL en vivo: https://intermedanospinamar.com. También responden https://intermedanos.com, los dos con `www` y la URL del Worker (https://intermedanos-pinamar.pixelautomationar.workers.dev). Los dominios son custom domains del Worker (`routes` en `wrangler.jsonc`, zonas en la misma cuenta de Cloudflare): wrangler crea sus registros DNS al publicar.

## Comandos

```bash
npm install        # wrangler y esbuild
npm run build      # arma dist/ y corre los chequeos (wrangler lo hace solo antes de dev y deploy)
npm run agenda     # trae los eventos por venir de la agenda municipal a datos/agenda.js (correrlo seguido y publicar)
npm run dev        # wrangler dev — servidor local; vuelve a armar dist/ cuando cambia src/ o public/
npm run deploy     # wrangler deploy — publica directo en los dominios en vivo y en workers.dev (no hay entorno de staging)
```

No hay tests ni linter. `npm run build` es el chequeo: falla si un ícono no existe, si una función que llama un `onclick` no está en `window`, si un módulo usa un nombre de otro sin importarlo o si hay ids repetidos. Lo demás (mapa, pestañas, modales) hay que probarlo en el navegador con `npm run dev`, a 390 px y a 1440 px de ancho.

## Estructura

```
src/
  worker.js          Worker: /api/health y futuras rutas /api/*; cualquier otra ruta devuelve la app
  pagina/            HTML: index.html (esqueleto + <head>) y los parciales que incluye
    iconos.html        sprite SVG
    barra.html, pie.html, dock.html
    pestanas/          una por pestaña (explorar.html incluye las secciones de explorar/)
    explorar/          secciones de la portada (portada, sponsors, rubros, imperdibles, guardería...)
    modales/           un archivo por modal
  estilos/           CSS: index.css importa las secciones en el orden de la cascada
    tokens.css         variables de color y modos (goma, salvia)
    explorar/, pestanas/   misma división que pagina/
  js/                JS del cliente en módulos ES
    main.js            entrada: window, delegación de clics y primer render
    datos/             lugares, directorio, rubros, feed, agenda, mi día, créditos de fotos
    base/              utils (esc, icon, búsquedas, conteos) y ui (pestañas, modales, avisos, tema)
    modulos/           mapa, filtros, guía, contacto, agenda, feed, mi día, reservas, varios
public/img/          fotos y logo (se copian tal cual)
scripts/build.mjs    arma dist/ y chequea
scripts/agenda.mjs   genera src/js/datos/agenda.js (npm run agenda)
dist/                generado (no se commitea): index.html, app.js, app.css, img/
```

## Arquitectura

### Build y publicación

`scripts/build.mjs` reemplaza cada `<!-- incluir: ruta -->` de `src/pagina/` por ese archivo (rutas relativas a `src/pagina/`, pueden anidarse), empaqueta `src/js/main.js` en `dist/app.js` y `src/estilos/index.css` en `dist/app.css` con esbuild, y copia `public/`. `wrangler.jsonc` lo corre como build propio antes de dev y deploy. Cloudflare sirve `dist/` directo (la página en `/` es `dist/index.html`); al Worker solo llegan las rutas que no son un archivo. Los endpoints nuevos van en `src/worker.js` bajo `/api/`.

### JS del cliente

- Módulos ES con `import`/`export` explícitos; las dependencias circulares entre módulos están bien mientras nadie use un import al evaluarse el módulo (todo se usa adentro de funciones).
- **El markup usa `onclick="fn('x')"`**, y los módulos no crean globales: toda función que se llame desde un `on...=""` del HTML (o desde las cadenas `onclick` de los popups del mapa) tiene que estar en el `Object.assign(window, {...})` de `src/js/main.js`. El build avisa si falta.
- Los botones que arma el código usan `data-act="..."` + `data-id="..."` y los atiende el único `document.addEventListener('click', ...)` de `main.js`. Para una acción nueva de ese tipo, sumar un caso ahí.
- Los popups de Leaflet frenan la propagación del clic, así que sus botones llaman a `popupAct(tipo, índice)` (índice en `FULL_GUIA_DATA`).
- Todo texto que venga de datos o del usuario pasa por `esc()` antes de entrar a `innerHTML`.
- Los links a Padok MX (padok.pixelit.ar) son `<a data-padok="/ruta">` sin `href`: `renderPadok()` (`modulos/padok.js`) les pone la dirección con `padokUrl(ruta)` (suma `?ref=intermedanos`) y los abre en otra pestaña. El código que arma links usa `padokUrl()` directo. Siempre pestaña nueva: Mi día y las reservas viven en memoria y se perderían.
- Leaflet (`L`) es global: lo cargan los `<script>` del `<head>` en `src/pagina/index.html`.

### Modelo de datos del cliente (`src/js/datos/`)

Todo el estado es JS en memoria y se pierde al recargar. Login, SOS, alertas, publicidad y suscripción por WhatsApp están simulados: mutan un array o el DOM y muestran un aviso con `quickAction(msg)`. Los turnos de travesías y "Programar salida" abren el WhatsApp de la guardería con el pedido escrito (`escribirALaGuarderia()` en `modulos/contacto.js`). Un poco de estado compartido vive en `window.__*` (pin elegido, filtros del feed), inicializado en `main.js`.

- `FULL_GUIA_DATA` (`lugares.js` + `directorio.js`) — todos los lugares (hoy 488). Única fuente de verdad para los dos mapas, la lista del mapa, la leyenda y la Guía. El `id` es una letra de rubro más un número (`g` guardería, `p` parador, `r` restaurante, `k` café o heladería, `b` bar, `m` gomería, `s` súper, `e` estación, `a` alojamiento, `x` actividad, `c` cultura, `i` servicios e info útil). `cat` es la clave de rubro de `CATS` (`rubros.js`: nombre, ícono y colores). `localidad` se deduce de `addr` con `inferLocalidad()`. `approx: true` marca lugares ubicados solo por la calle: la Guía y el mapa lo avisan. Sin `lat`/`lng` el lugar no tiene pin: sale solo en la Guía y `focusPinInsideOurWeb` abre su ficha.
- `directorio.js` — paradores, gastronomía y alojamiento, de las listas de Turismo de Pinamar (pinamar.tur.ar, noviembre de 2026). Contacto en `wa` y `tel` (10 dígitos, sin 0 ni 15), `ig` (usuario) y `web`; `contactosDe(item)` (`modulos/contacto.js`) los ordena y arma los links. Solo datos publicados por el lugar o por Turismo: no inventar teléfonos ni descripciones. Ojo con Georef para ubicar alturas en Pinamar: numera mal muchas calles (las esquinas sí sirven); contrastar con OpenStreetMap.
- **Los conteos se calculan desde los datos.** Los elementos con `data-count="ALL"` o `data-count="<cat>"` los llena `renderCounts()`; los chips del mapa y de la Guía y la leyenda los arman `renderCategoryChips()` y `renderLegend()`. Agregar un lugar no obliga a tocar textos.
- `MY_TRIP_ITEMS` (Mi día), `SOCIAL_GASTRO_FEED` (feed) y `AGENDA_EVENTS` (agenda) apuntan a los lugares con `pinId`; en la agenda, sin `pinId` = el lugar no está en nuestro mapa. El markup también tiene ids fijos (p. ej. `focusPinInsideOurWeb('g1', true)`), así que renombrar o quitar un id requiere buscar en `src/pagina/` y `src/js/`.
- El feed usa otras categorías, en mayúsculas (`PARADOR` / `GASTRO` / `OFFROAD`, más el filtro `SAVED`), sin relación con `cat`. Cada tarjeta tiene `action` (`contacto`, `trav`, `pin` o `padok`) para su botón; las `padok` llevan `padokRuta` en vez de `pinId` y no muestran mapa ni "+ mi día". No inventar "me gusta", comentarios ni reseñas: son locales reales.
- `padok.js` tiene los datos de Padok MX que se muestran acá (Enduro del Verano 2027 con su cuenta regresiva, podio 2026), copiados a mano del repo de Padok (`src/data/fixtures.ts`), porque sus `/datos/*.json` hoy responden 403. Si cambian allá, actualizarlos acá.
- `AGENDA_EVENTS` (`agenda.js`) es un archivo generado por `npm run agenda`: parte de la agenda municipal (sitemap y datos schema.org/Event de cada ficha) y le suma TuEntrada, Venti y Eventbrite, cruzando por fecha, lugar y título para no duplicar. Si una fuente falla conserva lo anterior. `.github/workflows/agenda.yml` lo corre todos los días, commitea si hubo cambios y publica (necesita el secreto `CLOUDFLARE_API_TOKEN` en GitHub). Passline y Plateanet bloquean a los programas: no intentar saltearlo. No editar el archivo a mano. `date` es `aaaa-mm-dd` y la página muestra solo de hoy en adelante; `url` es la ficha del evento; `tickets` y `seller`, dónde se compra.
- `PHOTO_CREDITS` lista autor y licencia de las fotos de referencia (Wikimedia Commons); se muestran en el modal "créditos de fotos" del pie. Si se cambia una foto, actualizar su crédito.
- Después de mutar datos hay que llamar al render correspondiente: `renderTimelines()`, `rerenderFeeds()`, `renderFullGuia()`, `renderAgenda()`, `populateMapMarkers(cat)`, `renderCounts()`.

### Mapas (`src/js/modulos/mapa.js`)

Dos instancias de Leaflet comparten los datos: `homeMap` (banda del mapa en Explorar) y `mainMap` (pestaña Mapa), con los marcadores en `markerByIdHome` / `markerByIdMain`, agrupados con Leaflet.markercluster (se separan a partir del zoom 16). Los tiles son de Google sin API key: `lyrs=m` con la clase `tiles-dark` (filtro CSS que lo vuelve oscuro) y `lyrs=y` satélite como alternativa. `CORREDOR_SEGURO_COORDS` es la línea verde del Corredor Seguro, hoy apagada con `CORREDOR_HABILITADO` (`lugares.js`) hasta confirmar la medida judicial sobre La Frontera: no volver a decir "corredor habilitado" sin eso.

- La regla central del producto es que **nada saca al usuario hacia Google Maps** (las salidas son el contacto propio de cada lugar, las fichas de la agenda municipal, Padok MX, los sponsors y el pie, siempre en otra pestaña; nunca un link de Google Maps): toda acción de "ver en el mapa" llama a `focusPinInsideOurWeb(pinId, switchToFullMapTab)`, que marca el pin elegido (terracota), vuela hasta él en el mapa visible y abre su ficha.
- Los mapas están en pestañas que arrancan ocultas, así que Leaflet necesita `invalidateSize()` cuando la pestaña se hace visible; `switchTab` y los helpers lo hacen dentro de un `setTimeout` corto.

### Pestañas, modales y temas

- Las pestañas son `<section id="tab-<nombre>">` que `switchTab(nombre)` (`base/ui.js`) muestra u oculta con `.hidden-el`; la lista está fija en esa función (`discover`, `agenda`, `gastro`, `mapa`, `midia`, `padok`, `guia`). Una pestaña nueva necesita: su parcial en `src/pagina/pestanas/` incluido desde `index.html`, su CSS en `src/estilos/pestanas/` importado en `index.css`, una entrada en la lista de `switchTab`, un botón en `barra.html` (`data-tab`) y una entrada en `modales/menu.html`.
- El dock del celular (debajo de 1024 px) expone Inicio, Agenda, Mapa y Mi día; el resto está en el menú (ícono ☰ de la barra).
- La barra es fija y transparente sobre la portada (`body.at-hero`, lo maneja `updateTopState()` con el scroll).
- Los modales son `<div id="<nombre>-modal" class="modal hidden-el">` con un `.sheet` adentro (hoja inferior en el celular, panel centrado en escritorio), uno por archivo en `src/pagina/modales/`; se abren y cierran con `openModal(id)` / `closeModal(id)`. 
- CSS: el orden de los `@import` de `src/estilos/index.css` es el orden de la cascada; una sección nueva va en su lugar, no al final.
- El contenido va en `.wrap` (1280 px centrados). Lo que va de lado a lado (franja de Padok, billboard) queda fuera del `.wrap` y alinea su texto con un `.wrap` interno; la fila de imperdibles no usa `.wrap` y replica su margen izquierdo con padding, para llegar al borde derecho de la pantalla.
- Colores: custom properties `--solis-*` en `tokens.css`. `html[data-theme="social-dark"]` (modo noche, `toggleSolisTheme()`) y la clase `.franja-goma` (mapa, garage, hojas oscuras) los cambian al goma oscuro; `.franja-salvia` es el verde de la banda del mapa y el pie. Usar siempre las variables para que la UI funcione en los dos modos. `--solis-ladrillo` (#E66115) es el naranja de marca para rótulos y links. Los `--padok-*` (bengala #FF4F1A) y `--font-padok` (Chakra Petch) son la marca invitada: solo en lo que lleva a Padok MX.
- Íconos: sprite SVG en `src/pagina/iconos.html`; se usan con `<svg class="ic"><use href="#i-nombre"/></svg>` (o `icon('nombre')` en el JS). La interfaz no usa emojis.
- Logo (olas + INTERMÉDANOS + PINAMAR): vectorial, en los símbolos `#logo-olas` y `#logo-nombre` de `iconos.html`, con `<svg class="logo">`. Toma el color del texto y PINAMAR el de `--logo-acento`, así que sirve sobre la foto, de día y de noche. Es la marca de la app (barra e íconos de pestaña); la guardería tiene su propio logo (`ig-logo.webp`), que va en su ficha y no se reemplaza.

### Dependencias externas en runtime

Se cargan desde CDNs: Leaflet 1.9.4 y Leaflet.markercluster 1.5.3 (unpkg), Google Fonts (Jost, Manrope, JetBrains Mono, Chakra Petch) y los tiles de Google. Las fotos son locales (`public/img`): `st-*` son fotos de referencia de Wikimedia Commons hasta tener propias, `pk-*` vienen de Padok MX (también de Commons), `ig-*` son el logo y fotos del Instagram de la guardería, `logo-icono*` son los íconos de pestaña y de pantalla de inicio, `sp-*` son los logos de los sponsors de la portada (Pixel Studio, Costa Febre App, Deuce y Tucán News, de los íconos oficiales de cada proyecto), `px-studio` es el isotipo de Pixel Studio de la firma del pie (sale de los logos de marca en `pixel studio/Pixel-Studio-logos`).

## Convenciones

- Todo el texto visible está en español rioplatense con voseo ("Descubrí", "Reservá", "Tocá"), con nombres de marcas socias del ecosistema PIXEL.IT (Pixel Wallet, Sauch, Padok MX, Hark, iSell). Títulos en Jost fina y mayúsculas; datos (horarios, presión, precios) en JetBrains Mono.
- Datos reales de la guardería (de su Instagram): guardería, alquileres, lavados, service, traslados y ventas; lunes a lunes de 9:30 a 20:30; Corvina 2047; tel. 2254 513221; WhatsApp 11 3849-9989. No volver a prometer "24/7".
