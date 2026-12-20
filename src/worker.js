// Worker de Intermédanos × Pinamar.
//
// La página, app.js, app.css, las fotos y las páginas para buscadores (lugares/, guia/, agenda/...) los sirve
// Cloudflare directo desde dist/ (Workers Static Assets) sin pasar por acá. A este código llegan solo las rutas
// que no son un archivo:
// - /api/...: cuentas, titulares de lugares y reservas (src/api/), con la base D1 (binding DB).
// - cualquier otra: 404.html con estado 404 ("not_found_handling" en wrangler.jsonc), para que los buscadores
//   no tomen direcciones inventadas como copias de la portada. La app usa # para sus pantallas (/#cuenta...).
import { api } from './api/index.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return api(request, env, url);
    return env.ASSETS.fetch(request);
  },
};
