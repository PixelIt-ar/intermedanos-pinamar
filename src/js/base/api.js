// Llamadas a la API del Worker (/api/...). Devuelve los datos o tira un Error con el mensaje para mostrar.

export async function llamarApi(metodo, ruta, cuerpo) {
  let r, datos;
  try {
    r = await fetch('/api' + ruta, {
      method: metodo,
      headers: cuerpo ? { 'x-req': '1', 'content-type': 'application/json' } : { 'x-req': '1' },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined
    });
    datos = await r.json();
  } catch (e) {
    throw new Error('No pudimos conectarnos. Revisá tu conexión y probá de nuevo.');
  }
  if (!r.ok) {
    const err = new Error(datos.error || 'Tuvimos un problema. Probá de nuevo.');
    err.status = r.status;
    throw err;
  }
  return datos;
}

// Formularios: junta los campos por name, bloquea el botón mientras espera y muestra el error en .form-error
export async function enviarFormulario(ev, accion) {
  ev.preventDefault();
  const form = ev.target, aviso = form.querySelector('.form-error'), boton = form.querySelector('[type="submit"]');
  const campos = {};
  form.querySelectorAll('[name]').forEach(function (c) { campos[c.name] = c.type === 'checkbox' ? c.checked : c.value.trim(); });
  if (aviso) aviso.textContent = '';
  if (boton) boton.disabled = true;
  try {
    await accion(campos, form);
  } catch (e) {
    if (aviso) aviso.textContent = e.message;
  }
  if (boton) boton.disabled = false;
}
