# INTERMÉDANOS × PINAMAR — Guía de turismo con mapa propio

**Ecosistema PIXEL.IT** (`Pixel Pagos / Wallet` · `Sauch` · `Padok MX` · `iSell Apple` · `Cerebro Hark`).

* **URL Live:** https://intermedanospinamar.com (también https://intermedanos.com y los dos con `www`)
* **Cloudflare Worker:** https://intermedanos-pinamar.pixelautomationar.workers.dev

## Módulos
1. **Mapa propio sin salir de la web:** capa de calles oscura o satélite y todos los lugares de la guía agrupados con número. Los conteos se calculan desde los datos. Buscador en la portada y en la lupa de la barra (tecla /), con lugares, rubros y eventos mientras se escribe.
2. **Guía:** casi 500 lugares de Pinamar, Ostende, Valeria del Mar y Cariló (balnearios, gastronomía, alojamiento, actividades y servicios), cada uno con su WhatsApp, web, Instagram o teléfono.
3. **Paradores, platos y experiencias:** guardados, contacto directo con cada lugar y armado de **Mi día**.
4. **Agenda:** los eventos por venir de la agenda municipal y las ticketeras (TuEntrada, Venti, Eventbrite), con filtros por fecha, localidad y categoría, y link para comprar o a la ficha oficial. Se actualiza sola todos los días (`.github/workflows/agenda.yml`) o a mano con `npm run agenda`.
5. **Padok MX & Frontera Live:** stream, clínicas de arena y la promo de [Padok MX](https://padok.pixelit.ar): franja del Enduro del Verano 2027 en la portada, podio de pilotos y accesos a la app.
6. **Guardería Intermédanos (Corvina 2047):** guardería, alquileres, lavados, service, traslados y ventas de cuatris y UTV (lunes a lunes, 9:30 a 20:30). Salida en la puerta con presión de arena (12/14/18 PSI), la Jornada completa guiada (fuera del verano; no hay travesías nocturnas ni por senderos) y baliza SOS en el mapa.
7. **Espacios comerciales:** fila de sponsors con logo, billboard con foto y tarjeta destacada en el feed.

8. **Cuentas y reservas:** las personas guardan su día y piden reservas; los dueños reclaman su lugar del listado (o agregan uno), editan su ficha y responden los pedidos. Cada titular se valida a mano antes de darle acceso.

## Código

```
src/api/       API del Worker: cuentas, titulares y reservas (base D1, tablas en migrations/)
src/pagina/    HTML en parciales: barra, una por pestaña, secciones de la portada, modales
src/estilos/   CSS por sección (index.css define el orden)
src/js/        módulos: datos/, base/ y modulos/ (mapa, agenda, guía, feed, reservas...)
src/worker.js  API (/api/health)
public/img/    fotos y logo
```

`scripts/build.mjs` junta todo en `dist/` y chequea que no falten íconos, funciones ni imports. Las fotos `st-*` son de referencia (Wikimedia Commons, con sus créditos en la app) hasta tener fotos propias; las `lu-*` son de cada lugar (su Instagram o su web).

Para los buscadores, `scripts/paginas.mjs` arma además páginas en HTML plano: una por lugar (`/lugares/<nombre>/`), una por rubro (`/paradores/`, `/restaurantes/`...), la guía (`/guia/`) y la agenda (`/agenda/`), con datos estructurados de schema.org, `sitemap.xml` y `robots.txt`.

## Desarrollo y despliegue
```bash
npm install
npm run dev      # servidor local en http://localhost:8787
npm run deploy   # arma dist/ y publica
```
