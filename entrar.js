// Entrar con un código por correo, para quien no usa Google. Todo se decide en el servidor (worker/cuentas.js):
// esta página solo pide el correo, pasa el control contra robots y recibe el código.
import { lang, setLang, firstLang, tr, watch } from './i18n.js?v=18';
const R = document.querySelector('#ent'), $ = s => R.querySelector(s), volver = '<a class="b w" href="./">Volver</a>', h = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const MAL = {
  correo: 'Revisa el correo, algo no está bien escrito.', persona: 'No pude confirmar que eres una persona. Intenta otra vez.', espera: 'Ya te enviamos un código hace poco. Espera un minuto y revisa también el correo no deseado.',
  tope: 'Hoy se enviaron muchos códigos. Intenta mañana o entra con Google.', codigo: 'Ese código no es. Revísalo e intenta otra vez.', vencio: 'Ese código ya no sirve. Pide otro.', pausa: 'La app está en pausa. Tus viajes están a salvo, intenta más tarde.',
};
let sitio, correo = '', ficha = '', cuadro = null;
const pinta = x => { R.innerHTML = x; R.querySelector('input')?.focus(); }, di = t => { $('#e').textContent = tr(t); };
const api = async (p, b) => { try { const r = await fetch(`api/entrar/${p}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); return { s: r.status, j: await r.json().catch(() => ({})) }; } catch { return { s: 0, j: {} }; } };
const conGoogle = () => pinta(`<h1>Entra con Google</h1><p>Ese correo es de Google o ya tiene un perfil con Google. Entra por ahí, no necesitas código.</p><a class="b p w" href="api/entrar/google">Entrar con Google</a><button class="b w" data-otro>Usar otro correo</button>`);
const falla = r => { if (r.j.error === 'google') return conGoogle(); di(r.s === 0 ? 'No hay internet. Intenta otra vez.' : MAL[r.s === 429 && r.j.error !== 'tope' ? 'espera' : r.j.error] || 'No se pudo. Intenta otra vez en un rato.'); };

function pedir() {
  ficha = ''; pinta(`<h1>Entrar con mi correo</h1><p>Te enviamos un código de 6 números. No hay contraseñas que recordar.</p><form id="f1" novalidate><label class="f">Tu correo<input id="c" type="email" autocomplete="email" inputmode="email" maxlength="200" required value="${h(correo)}"></label><div id="ts"></div><p class="al" id="e" role="alert"></p><button class="b p w" disabled>Enviarme el código</button>${volver}</form><p class="muted">¿Tu correo es de Gmail? Vuelve y toca Entrar con Google.</p>`);
  cuadro = window.turnstile.render('#ts', { sitekey: sitio, action: 'correo', language: lang, size: 'flexible', callback: t => { ficha = t; $('#f1 .p').disabled = false; }, 'expired-callback': () => { ficha = ''; $('#f1 .p').disabled = true; }, 'error-callback': () => { di('El control contra robots no cargó. Revisa tu internet y abre la página otra vez.'); return true; } });
}
function escribir() {
  pinta(`<h1>Escribe el código</h1><p>Lo enviamos a <b data-raw>${h(correo)}</b>. Sirve por 10 minutos. Si no llega, mira en correo no deseado.</p><form id="f2" novalidate><label class="f">Código de 6 números<input id="k" class="cod" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="6" required></label><p class="al" id="e" role="alert"></p><button class="b p w">Entrar</button><button type="button" class="b w" data-otro>Pedir otro código</button>${volver}</form>`);
}
async function mandar(e) {
  e.preventDefault(); const b = e.target.querySelector('.p'); if (b.disabled) return; b.disabled = true; di('');
  if (e.target.id === 'f1') {
    correo = $('#c').value.trim(); const r = await api('correo', { correo, persona: ficha, idioma: lang }); if (r.s === 200) return escribir(); falla(r); if (!$('#f1')) return; ficha = ''; return window.turnstile.reset(cuadro); // cada control sirve una vez
  }
  const r = await api('codigo', { codigo: $('#k').value.trim() }); if (r.s === 200) return location.replace(r.j.ir === '#cuenta' ? './#cuenta' : './#cuenta-nueva'); falla(r); if ($('#f2')) { b.disabled = false; $('#k').select(); }
}
R.addEventListener('submit', mandar);
R.addEventListener('click', e => { if (e.target.closest('[data-otro]')) pedir(); });
R.addEventListener('input', e => { if (e.target.id !== 'k') return; e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); if (e.target.value.length === 6) $('#f2').requestSubmit(); });

try { await setLang(firstLang()); } catch { /* sigue en español */ }
watch(); document.title = tr('Entrar con mi correo');
try { sitio = (await (await fetch('api/estado', { cache: 'no-store' })).json()).correo; } catch {}
if (!sitio) location.replace('./'); // todavía no está activado
else {
  const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.onload = pedir;
  s.onerror = () => pinta(`<h1>Entrar con mi correo</h1><p>El control contra robots no cargó. Revisa tu internet y abre la página otra vez.</p>${volver}`); document.head.append(s);
}
