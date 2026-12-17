-- Cuentas, titulares de lugares y reservas (Cloudflare D1). Aplicar con: npm run db (local) o npm run db:prod.
-- Los lugares de la guía se nombran por su id de src/js/datos (p7, r1...): esos ids no se renumeran nunca.
CREATE TABLE usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  tel TEXT NOT NULL DEFAULT '',
  admin INTEGER NOT NULL DEFAULT 0,
  salt TEXT NOT NULL,
  hash TEXT NOT NULL,
  dia TEXT NOT NULL DEFAULT '[]',
  guardados TEXT NOT NULL DEFAULT '[]',
  creado TEXT NOT NULL
);
-- token: SHA-256 del token de sesión; el real solo está en la cookie
CREATE TABLE sesiones (
  token TEXT PRIMARY KEY,
  usuario INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  vence INTEGER NOT NULL
);
CREATE INDEX sesiones_usuario ON sesiones(usuario);
-- Límite de intentos por clave (ingreso:mail, registro:ip...)
CREATE TABLE intentos (k TEXT NOT NULL, t INTEGER NOT NULL);
CREATE INDEX intentos_k ON intentos(k, t);
-- Un lugar aparece acá si es nuevo (id n1, n2...) o si su titular cambió algo de la ficha publicada.
-- reservas = 1: recibe reservas desde la app
CREATE TABLE lugares (
  id TEXT PRIMARY KEY,
  nuevo INTEGER NOT NULL DEFAULT 0,
  estado TEXT NOT NULL CHECK (estado IN ('pendiente','publicado','rechazado')),
  datos TEXT NOT NULL DEFAULT '{}',
  reservas INTEGER NOT NULL DEFAULT 0,
  actualizado TEXT NOT NULL
);
-- codigo: lo tiene que repetir desde el contacto oficial del lugar, para validar que es suyo
CREATE TABLE titulares (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lugar TEXT NOT NULL,
  usuario INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  cargo TEXT NOT NULL,
  tel TEXT NOT NULL,
  codigo TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','aprobado','rechazado')),
  creado TEXT NOT NULL,
  resuelto TEXT,
  UNIQUE (lugar, usuario)
);
CREATE INDEX titulares_estado ON titulares(estado);
CREATE INDEX titulares_usuario ON titulares(usuario);
-- desde y hasta: aaaa-mm-dd; hasta se usa solo en alojamiento, hora en el resto
CREATE TABLE reservas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT NOT NULL UNIQUE,
  lugar TEXT NOT NULL,
  usuario INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  nombre TEXT NOT NULL,
  tel TEXT NOT NULL,
  desde TEXT NOT NULL,
  hasta TEXT NOT NULL DEFAULT '',
  hora TEXT NOT NULL DEFAULT '',
  personas INTEGER NOT NULL,
  nota TEXT NOT NULL DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','confirmada','rechazada','cancelada')),
  respuesta TEXT NOT NULL DEFAULT '',
  creado TEXT NOT NULL,
  actualizado TEXT NOT NULL
);
CREATE INDEX reservas_lugar ON reservas(lugar, desde);
CREATE INDEX reservas_usuario ON reservas(usuario, creado);
