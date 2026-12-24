// Worker de Intermédanos × Pinamar.
//
// Las fotos, las fuentes, app.js y app.css los sirve Cloudflare directo desde dist/ (Workers Static Assets) sin
// pasar por acá. Lo demás llega primero a este código ("run_worker_first" en wrangler.jsonc):
// - /api/...: cuentas, titulares de lugares y reservas (src/api/), con la base D1 (binding DB).
// - las páginas (la app, las de buscadores, sitemap y robots): una sola dirección para Google. http y los otros
//   dominios (intermedanos.com, los www) van con 301 a https://intermedanospinamar.com, y "/guia" sin la barra
//   final, que Cloudflare manda a "/guia/" con 307 (temporal), va con 301. workers.dev queda como está: sus
//   páginas ya tienen la canónica al dominio principal.
// - cualquier otra ruta: 404.html con estado 404 ("not_found_handling" en wrangler.jsonc), para que los buscadores
//   no tomen direcciones inventadas como copias de la portada. La app usa # para sus pantallas (/#cuenta...).
import { api } from './api/index.js';

const PRINCIPAL = 'intermedanospinamar.com';
const DOMINIOS = new Set([PRINCIPAL, 'www.' + PRINCIPAL, 'intermedanos.com', 'www.intermedanos.com']);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return api(request, env, url);
    // wrangler dev presenta los pedidos locales como http://intermedanospinamar.com (el host de la primera ruta)
    // y les suma mf-original-hostname: ahí no se redirige, o el servidor local daría vueltas
    const local = request.headers.has('mf-original-hostname');
    if (!local && DOMINIOS.has(url.hostname) && (url.hostname !== PRINCIPAL || url.protocol === 'http:')) {
      return Response.redirect('https://' + PRINCIPAL + url.pathname + url.search, 301);
    }
    const r = await env.ASSETS.fetch(request);
    if (r.status === 307 && r.headers.has('location')) {
      return new Response(null, { status: 301, headers: { location: r.headers.get('location'), 'cache-control': 'public, max-age=3600' } });
    }
    return r;
  },
};
