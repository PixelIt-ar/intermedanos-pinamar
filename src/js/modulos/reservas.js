// Aviso por WhatsApp del cierre (simulado: el número no se guarda).

import { quickAction } from '../base/ui.js';

export function subscribeWhatsapp() {
  const inp = document.getElementById('wa-sub-input');
  if (!inp || !inp.value.trim()) { quickAction('Escribí tu número de WhatsApp'); return; }
  inp.value = '';
  quickAction('¡Listo! Te avisamos por WhatsApp (demo: el número no se guarda)');
}
