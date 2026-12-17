// Worker de Intermédanos × Pinamar.
//
// La página, app.js, app.css y las fotos los sirve Cloudflare directo desde dist/ (Workers Static
// Assets) sin pasar por acá. A este código llegan solo las rutas que no son un archivo:
// - /api/...: cuentas, titulares de lugares y reservas (src/api/), con la base D1 (binding DB).
// - cualquier otra ruta: devuelve la app.
import { api } from './api/index.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return api(request, env, url);
    return env.ASSETS.fetch(new URL('/', url));
  },
};
