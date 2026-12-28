// Perfiles: aquí viven los viajes. Se entra con Google o, quien no lo use, con un código que llega a su correo.
// No hay contraseñas propias: no hay nada que olvidar, reiniciar ni que se pueda robar.
// Solo funcionan si en Cloudflare existen estas variables (Settings, Variables and Secrets del Worker):
//   GOOGLE_ID       identificador del cliente OAuth, termina en .apps.googleusercontent.com
//   GOOGLE_SECRETO  secreto del mismo cliente (tipo Secret)
//   CLAVE           frase al azar de 32 letras o más (tipo Secret). Cifra los viajes: si se pierde, los viajes guardados no se pueden leer
// Mientras falte una, la app no muestra nada de cuentas. Para cambiar CLAVE: pasa la vieja a CLAVE_ANTES y pon la nueva en CLAVE.
// Cada viaje se vuelve a cifrar con la nueva la próxima vez que se guarda.
// El código por correo pide además: el enlace CORREO (wrangler.jsonc), CORREO_DE, TURNSTILE_SITIO y TURNSTILE (tipo Secret).
import { json, leer, mismoSitio, red } from './comun.js';

export const TERMINOS = '2026-12-27'; // versión que acepta quien crea la cuenta. Va con VIGE de legal.js
const DIA = 86400, SESION = 60 * DIA, INACTIVA = 730 * DIA, CERRADA = 90 * DIA, INVITA = 7 * DIA, MAX = { viajes: 40, bytes: 60000, cuentasDia: 500, personas: 12, invitaciones: 20, sesiones: 20, codigosDia: 100, codigosCorreo: 4, intentos: 5 }, ANO = 365 * DIA, CODIGO = 600;
const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), enc = new TextEncoder(), dec = new TextDecoder(), ahora = () => Math.floor(Date.now() / 1000);
const b64 = b => btoa(Array.from(new Uint8Array(b), x => String.fromCharCode(x)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const de64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const azar = n => b64(crypto.getRandomValues(new Uint8Array(n))), sha = async s => b64(await crypto.subtle.digest('SHA-256', enc.encode(s)));
export const hayCuentas = env => !!(env.DB && env.GOOGLE_ID && env.GOOGLE_SECRETO && env.CLAVE?.length >= 32);
export const hayCorreo = env => !!(hayCuentas(env) && env.CORREO && env.CORREO_DE && env.TURNSTILE && env.TURNSTILE_SITIO);

const TABLAS = [
  // correo: para mostrar con qué cuenta entró y responder. No se guarda nombre, foto ni nada más de Google
  `CREATE TABLE IF NOT EXISTS cuentas (id TEXT PRIMARY KEY, google TEXT UNIQUE, correo TEXT NOT NULL, creada INTEGER NOT NULL, vista INTEGER NOT NULL, terminos TEXT NOT NULL, autorizo INTEGER NOT NULL)`,
  // quien entra con código no tiene número de Google: lo identifica su correo
  `CREATE UNIQUE INDEX IF NOT EXISTS cuentas_correo ON cuentas (correo) WHERE google IS NULL`,
  // correo y código van como huellas firmadas: con una copia de esta tabla no se sabe a quién se le escribió ni qué código recibió
  `CREATE TABLE IF NOT EXISTS codigos (id TEXT PRIMARY KEY, correo TEXT NOT NULL, codigo TEXT NOT NULL, pedido INTEGER NOT NULL, intentos INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS codigos_correo ON codigos (correo, pedido)`,
  // id es la huella del token: con una copia de esta tabla nadie puede entrar
  `CREATE TABLE IF NOT EXISTS sesiones (id TEXT PRIMARY KEY, cuenta TEXT NOT NULL, desde INTEGER NOT NULL, vence INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS sesiones_cuenta ON sesiones (cuenta)`,
  `CREATE TABLE IF NOT EXISTS viajes (cuenta TEXT NOT NULL, id TEXT NOT NULL, version INTEGER NOT NULL, datos TEXT, cambio INTEGER NOT NULL, PRIMARY KEY (cuenta, id))`,
  // quién más está en un viaje. Cada persona lo ve con un número propio (alias), así no conoce el de nadie más. rol: edita o mira
  `CREATE TABLE IF NOT EXISTS miembros (cuenta TEXT NOT NULL, alias TEXT NOT NULL, dueno TEXT NOT NULL, viaje TEXT NOT NULL, rol TEXT NOT NULL, desde INTEGER NOT NULL, PRIMARY KEY (cuenta, alias))`,
  `CREATE UNIQUE INDEX IF NOT EXISTS miembros_viaje ON miembros (dueno, viaje, cuenta)`,
  // id es la huella del enlace: con una copia de esta tabla nadie se puede invitar solo
  `CREATE TABLE IF NOT EXISTS invitaciones (id TEXT PRIMARY KEY, dueno TEXT NOT NULL, viaje TEXT NOT NULL, rol TEXT NOT NULL, vence INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS invitaciones_viaje ON invitaciones (dueno, viaje)`,
];
let listas = false;
const tablas = async env => { if (listas) return; await env.DB.batch(TABLAS.map(q => env.DB.prepare(q))); listas = true; };

/* ---------- claves ---------- */
const derivar = async (clave, uso, sal, alg, usos) => crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode(sal), info: enc.encode(uso) }, await crypto.subtle.importKey('raw', enc.encode(clave), 'HKDF', false, ['deriveKey']), alg, false, usos);
const llaveFirma = env => derivar(env.CLAVE, 'firma', 'rutas', { name: 'HMAC', hash: 'SHA-256', length: 256 }, ['sign', 'verify']);
const llaveViajes = (clave, cuenta) => derivar(clave, 'viajes', cuenta, { name: 'AES-GCM', length: 256 }, ['encrypt', 'decrypt']); // una por cuenta
async function firmar(env, o) { const p = b64(enc.encode(JSON.stringify(o))); return `${p}.${b64(await crypto.subtle.sign('HMAC', await llaveFirma(env), enc.encode(p)))}`; }
async function abrir(env, s, uso) {
  try { const [p, f] = s.split('.'); if (!await crypto.subtle.verify('HMAC', await llaveFirma(env), de64(f), enc.encode(p))) return null; const o = JSON.parse(dec.decode(de64(p))); return o.uso === uso && o.vence > ahora() ? o : null; } catch { return null; }
}
async function cifrar(env, cuenta, id, texto) { const iv = crypto.getRandomValues(new Uint8Array(12)); return `${b64(iv)}.${b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(`${cuenta}/${id}`) }, await llaveViajes(env.CLAVE, cuenta), enc.encode(texto)))}`; }
async function descifrar(env, cuenta, id, s) {
  const [iv, d] = s.split('.').map(de64), con = async clave => dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(`${cuenta}/${id}`) }, await llaveViajes(clave, cuenta), d));
  try { return await con(env.CLAVE); } catch (e) { if (!env.CLAVE_ANTES) throw e; return con(env.CLAVE_ANTES); }
}
const sello = async (env, s) => b64(await crypto.subtle.sign('HMAC', await llaveFirma(env), enc.encode(s)));

/* ---------- cookies y sesión ---------- */
// __Host- obliga a que la cookie sea segura y de este sitio. HttpOnly: el código de la página no la puede leer
const cookie = (n, v, seg) => `__Host-${n}=${v}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${seg}`;
const leerCookie = (req, n) => (req.headers.get('cookie') || '').split(/;\s*/).find(x => x.startsWith(`__Host-${n}=`))?.slice(n.length + 8) || '';
const ir = (a, galletas = []) => { const r = new Response(null, { status: 302, headers: { location: a, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } }); galletas.forEach(g => r.headers.append('set-cookie', g)); return r; };
const con = (r, ...galletas) => { galletas.forEach(g => r.headers.append('set-cookie', g)); return r; };
async function abrirSesion(env, cuenta) { // como mucho 20 abiertas por persona: al pasar, se cierran las más viejas
  const t = azar(32); await env.DB.batch([env.DB.prepare('INSERT INTO sesiones (id, cuenta, desde, vence) VALUES (?, ?, ?, ?)').bind(await sha(t), cuenta, ahora(), ahora() + SESION),
    env.DB.prepare('DELETE FROM sesiones WHERE cuenta = ?1 AND vence > 0 AND id NOT IN (SELECT id FROM sesiones WHERE cuenta = ?1 AND vence > 0 ORDER BY desde DESC, rowid DESC LIMIT ?2)').bind(cuenta, MAX.sesiones)]); return cookie('sesion', t, SESION); }
async function sesion(req, env) {
  const t = leerCookie(req, 'sesion'); if (!/^[\w-]{43}$/.test(t)) return null; const id = await sha(t);
  const s = await env.DB.prepare('SELECT s.vence, s.desde, c.id, c.correo, c.creada, c.vista, c.terminos FROM sesiones s LEFT JOIN cuentas c ON c.id = s.cuenta WHERE s.id = ?').bind(id).first();
  // vence en negativo: la persona la cerró desde otro teléfono o borró su perfil. El teléfono quita entonces su copia de los viajes
  if (s && s.vence < 0) return { cerrada: true }; if (!s?.id || s.vence <= ahora() || s.desde < ahora() - ANO) return null; // al año se entra de nuevo, aunque la use a diario
  // se alarga sola mientras se use, y deja constancia del último día para saber qué cuentas están abandonadas
  const mas = s.vence < ahora() + SESION / 2, Q = []; if (mas) Q.push(env.DB.prepare('UPDATE sesiones SET vence = ? WHERE id = ?').bind(ahora() + SESION, id)); if (s.vista < ahora() - DIA) Q.push(env.DB.prepare('UPDATE cuentas SET vista = ? WHERE id = ?').bind(ahora(), s.id)); if (Q.length) await env.DB.batch(Q);
  return { ...s, sesion: id, renueva: mas ? cookie('sesion', t, SESION) : null };
}

/* ---------- entrar con Google ---------- */
// solo en un computador de desarrollo se puede cambiar Google por un servidor de prueba
const google = (env, url) => url.hostname === 'localhost' && env.GOOGLE_PRUEBA ? { auth: `${env.GOOGLE_PRUEBA}/auth`, token: `${env.GOOGLE_PRUEBA}/token` } : { auth: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token' };
async function salidaGoogle(env, url) {
  const estado = azar(24), nonce = azar(24), prueba = azar(48);
  const q = new URLSearchParams({ client_id: env.GOOGLE_ID, redirect_uri: `${url.origin}/api/entrar/google/vuelta`, response_type: 'code', scope: 'openid email', state: estado, nonce, code_challenge: await sha(prueba), code_challenge_method: 'S256', prompt: 'select_account' });
  return ir(`${google(env, url).auth}?${q}`, [cookie('entrada', await firmar(env, { uso: 'entrada', estado, nonce, prueba, vence: ahora() + 600 }), 600)]);
}
async function vueltaGoogle(req, env, url) {
  const fuera = cookie('entrada', '', 0), mal = m => ir(`/#entrar-${m}`, [fuera]), e = await abrir(env, leerCookie(req, 'entrada'), 'entrada'), code = url.searchParams.get('code');
  if (url.searchParams.get('error')) return mal('cancelado'); if (!e || !code || url.searchParams.get('state') !== e.estado) return mal('error');
  const r = await fetch(google(env, url).token, { method: 'POST', signal: AbortSignal.timeout(8000), body: new URLSearchParams({ code, client_id: env.GOOGLE_ID, client_secret: env.GOOGLE_SECRETO, redirect_uri: `${url.origin}/api/entrar/google/vuelta`, grant_type: 'authorization_code', code_verifier: e.prueba }) });
  if (!r.ok) { console.error('google', r.status); return mal('error'); }
  // el token llega directo de Google por una conexión segura; aun así se revisa que sea para esta app y para esta entrada
  let t; try { t = JSON.parse(dec.decode(de64((await r.json()).id_token.split('.')[1]))); } catch { return mal('error'); }
  if (!['https://accounts.google.com', 'accounts.google.com'].includes(t.iss) || t.aud !== env.GOOGLE_ID || !(t.exp > ahora()) || t.nonce !== e.nonce || t.email_verified !== true || !t.sub || !t.email) return mal('error');
  const correo = String(t.email).toLowerCase().slice(0, 200), c = await env.DB.prepare('SELECT id FROM cuentas WHERE google = ?').bind(String(t.sub)).first();
  if (c) { await env.DB.prepare('UPDATE cuentas SET correo = ?, vista = ? WHERE id = ?').bind(correo, ahora(), c.id).run(); return ir('/#cuenta', [fuera, await abrirSesion(env, c.id)]); }
  // ese correo ya tenía perfil con código. Se unen solo si Google es quien maneja ese correo; si no, entra con su código
  const v = await env.DB.prepare('SELECT id FROM cuentas WHERE google IS NULL AND correo = ?').bind(correo).first();
  if (v) { if (!(t.hd || GMAIL.test(correo))) return mal('codigo'); await env.DB.prepare('UPDATE cuentas SET google = ?, vista = ? WHERE id = ?').bind(String(t.sub), ahora(), v.id).run(); return ir('/#cuenta', [fuera, await abrirSesion(env, v.id)]); }
  // cuenta nueva: no se guarda nada hasta que acepte. El correo espera quince minutos en una cookie firmada de su propio teléfono
  return ir('/#cuenta-nueva', [fuera, cookie('nueva', await firmar(env, { uso: 'nueva', sub: String(t.sub), correo, vence: ahora() + 900 }), 900)]);
}
async function crear(req, env, j) {
  const n = await abrir(env, leerCookie(req, 'nueva'), 'nueva'); if (!n) return json({ error: 'vencio' }, 400); if (j.acepta !== true || j.autoriza !== true || j.terminos !== TERMINOS) return json({ error: 'acepta' }, 400);
  if ((await env.DB.prepare('SELECT count(*) n FROM cuentas WHERE creada > ?').bind(ahora() - DIA).first('n')) >= MAX.cuentasDia) return json({ error: 'espera' }, 429);
  await env.DB.prepare('INSERT INTO cuentas (id, google, correo, creada, vista, terminos, autorizo) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING').bind(azar(16), n.sub || null, n.correo, ahora(), ahora(), TERMINOS, ahora()).run();
  const c = await env.DB.prepare(`SELECT id, correo FROM cuentas WHERE ${n.sub ? 'google = ?' : 'google IS NULL AND correo = ?'}`).bind(n.sub || n.correo).first(); return con(json({ ok: true, cuenta: { id: c.id, correo: c.correo } }), cookie('nueva', '', 0), await abrirSesion(env, c.id));
}

/* ---------- entrar con un código por correo ---------- */
const GMAIL = /@(gmail|googlemail)\.com$/, CORREO = /^[^\s@<>"',;:()\\]{1,64}@[a-z0-9.-]{1,180}\.[a-z]{2,24}$/;
const CARTA = {
  es: ['es tu código para entrar', 'Escríbelo en la app. Sirve por 10 minutos y una sola vez.', 'Nadie te lo va a pedir por teléfono ni por mensaje. Si no lo pediste tú, borra este correo.'],
  en: ['is your sign-in code', 'Type it in the app. It works for 10 minutes and only once.', "No one will ask you for it by phone or message. If you didn't request it, delete this email."],
  pt: ['é seu código para entrar', 'Digite no app. Vale por 10 minutos e uma única vez.', 'Ninguém vai pedi-lo por telefone nem mensagem. Se não foi você, apague este e-mail.'],
  fr: ['est votre code de connexion', "Saisissez-le dans l'app. Il est valable 10 minutes et une seule fois.", "Personne ne vous le demandera par téléphone ni par message. Si vous n'avez rien demandé, supprimez cet e-mail."],
};
function seis() { const a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= 4294000000); return String(a[0] % 1000000).padStart(6, '0'); } // sin preferencia por ningún número
async function esPersona(req, env, url, token) { // Turnstile, el control contra robots de Cloudflare. Se revisa siempre en el servidor
  if (typeof token !== 'string' || !token || token.length > 2048) return false; const donde = url.hostname === 'localhost' && env.TURNSTILE_PRUEBA || 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
  try { const r = await (await fetch(donde, { method: 'POST', signal: AbortSignal.timeout(8000), body: new URLSearchParams({ secret: env.TURNSTILE, response: token, remoteip: req.headers.get('cf-connecting-ip') || '' }) })).json(); return r.success === true && r.hostname === url.hostname && r.action === 'correo'; } catch { return false; }
}
async function pedirCodigo(req, env, url, j) {
  const correo = typeof j.correo === 'string' ? j.correo.trim().toLowerCase() : ''; if (!CORREO.test(correo) || correo.includes('..')) return json({ error: 'correo' }, 400); if (GMAIL.test(correo)) return json({ error: 'google' }, 400); // esos entran con Google
  if (!await esPersona(req, env, url, j.persona)) return json({ error: 'persona' }, 400);
  const quien = await sello(env, `correo/${correo}`), t = ahora(), [dia, suyos] = (await env.DB.batch([env.DB.prepare('SELECT count(*) n FROM codigos WHERE pedido > ?').bind(t - DIA), env.DB.prepare('SELECT count(*) n, max(pedido) u FROM codigos WHERE correo = ? AND pedido > ?').bind(quien, t - DIA)])).map(x => x.results[0]);
  if (dia.n >= MAX.codigosDia) return json({ error: 'tope' }, 429); if (suyos.n >= MAX.codigosCorreo || suyos.u > t - 60) return json({ error: 'espera' }, 400);
  // el código queda atado a este navegador: aunque alguien lo vea o lo adivine, no sirve en otro
  const id = azar(24), codigo = seis(), [a, b, c] = own(CARTA, j.idioma) ? CARTA[j.idioma] : CARTA.es; await env.DB.prepare('INSERT INTO codigos (id, correo, codigo, pedido) VALUES (?, ?, ?, ?)').bind(await sha(id), quien, await sello(env, `codigo/${id}/${codigo}`), t).run();
  await env.CORREO.send({ from: { email: env.CORREO_DE, name: 'Ruta' }, to: correo, subject: `${codigo} ${a}`, text: `${codigo}\n\n${b}\n\n${c}` }); return con(json({ ok: true }), cookie('codigo', await firmar(env, { uso: 'codigo', id, correo, vence: t + CODIGO }), CODIGO));
}
async function usarCodigo(req, env, j) { // responde lo mismo si el código no existe, venció o ya se usó
  const e = await abrir(env, leerCookie(req, 'codigo'), 'codigo'); if (!e) return json({ error: 'vencio' }, 400); const id = await sha(e.id), mal = r => json({ error: r ? 'codigo' : 'vencio' }, 400);
  const r = await env.DB.prepare('UPDATE codigos SET intentos = intentos + 1 WHERE id = ? AND pedido > ? AND intentos < ? RETURNING codigo, intentos').bind(id, ahora() - CODIGO, MAX.intentos).first(); if (!r) return mal(false);
  if (typeof j.codigo !== 'string' || !/^\d{6}$/.test(j.codigo) || r.codigo !== await sello(env, `codigo/${e.id}/${j.codigo}`)) return mal(true);
  // se anula al usarlo, pero la fila queda un día para contar cuántos pidió
  if (!await env.DB.prepare('UPDATE codigos SET intentos = 99 WHERE id = ? AND intentos < 99 RETURNING id').bind(id).first()) return mal(false);
  const fuera = cookie('codigo', '', 0), c = await env.DB.prepare('SELECT id, google FROM cuentas WHERE correo = ? ORDER BY google IS NULL DESC LIMIT 1').bind(e.correo).first();
  if (c?.google) return con(json({ error: 'google' }, 400), fuera); if (c) { await env.DB.prepare('UPDATE cuentas SET vista = ? WHERE id = ?').bind(ahora(), c.id).run(); return con(json({ ir: '#cuenta' }), fuera, await abrirSesion(env, c.id)); }
  return con(json({ ir: '#cuenta-nueva' }), fuera, cookie('nueva', await firmar(env, { uso: 'nueva', sub: null, correo: e.correo, vence: ahora() + 900 }), 900));
}

/* ---------- viajes ---------- */
// de quién es el viaje que pide y qué puede hacer con él. Los que otra persona compartió empiezan por c_
async function ubicar(env, s, id) {
  if (!id.startsWith('c_')) return { dueno: s.id, id, rol: 'dueno' };
  const m = await env.DB.prepare('SELECT dueno, viaje id, rol FROM miembros WHERE cuenta = ? AND alias = ?').bind(s.id, id).first(); return m || null;
}
async function listaViajes(env, s) {
  const [a, b] = await env.DB.batch([
    env.DB.prepare('SELECT id, version v, datos IS NULL x, (SELECT count(*) FROM miembros m WHERE m.dueno = viajes.cuenta AND m.viaje = viajes.id) n FROM viajes WHERE cuenta = ?').bind(s.id),
    env.DB.prepare('SELECT m.alias id, v.version v, m.rol rol, c.correo de FROM miembros m JOIN viajes v ON v.cuenta = m.dueno AND v.id = m.viaje JOIN cuentas c ON c.id = m.dueno WHERE m.cuenta = ? AND v.datos IS NOT NULL').bind(s.id)]);
  return [...a.results.map(r => r.x ? { id: r.id, v: r.v, x: 1 } : { id: r.id, v: r.v, ...(r.n ? { n: r.n } : {}) }), ...b.results];
}
const abrirViaje = async (env, u) => { const r = await env.DB.prepare('SELECT version, datos FROM viajes WHERE cuenta = ? AND id = ?').bind(u.dueno, u.id).first(); return r && { v: r.version, viaje: r.datos ? JSON.parse(await descifrar(env, u.dueno, u.id, r.datos)) : null }; };
async function unViaje(env, s, id) { const u = await ubicar(env, s, id), r = u && await abrirViaje(env, u); if (!r || (!r.viaje && u.rol !== 'dueno')) return json({ error: 'no existe' }, 404); return json({ v: r.v, ...(r.viaje ? { viaje: { ...r.viaje, id } } : { x: 1 }) }); }
// base es la versión que tenía el teléfono. Si ya hay otra más nueva no se pisa: responde 409 y el teléfono une los cambios
// lo mínimo para que ningún teléfono se dañe al abrirlo. Cada teléfono, además, revisa y limpia campo por campo
const obj = x => !!x && typeof x === 'object' && !Array.isArray(x), fecha = s => typeof s === 'string' && /^20\d\d-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(`${s}T12:00:00Z`)) && new Date(`${s}T12:00:00Z`).toISOString().slice(0, 10) === s;
const punto = l => Array.isArray(l) && l.length === 2 && l.every(x => typeof x === 'number') && Math.abs(l[0]) <= 85 && Math.abs(l[1]) <= 180, paradas = L => Array.isArray(L) && L.length <= 400 && L.every(x => obj(x) && (x.ll == null || punto(x.ll)));
const sano = v => typeof v.name === 'string' && v.name.length <= 200 && fecha(v.start) && Array.isArray(v.days) && v.days.length > 0 && v.days.length <= 60 && v.days.every(d => obj(d) && paradas(d.stops)) && (v.saved == null || paradas(v.saved)) && (v.base == null || (obj(v.base) && punto(v.base.ll)));
async function guardarViaje(env, s, id, j) {
  const v = j.viaje, base = Number.isInteger(j.base) && j.base >= 0 ? j.base : -1; if (base < 0 || !obj(v) || v.id !== id || !sano(v)) return json({ error: 'formato' }, 400);
  const u = await ubicar(env, s, id); if (!u || (!base && u.rol !== 'dueno')) return json({ error: 'no existe' }, 404); if (u.rol === 'mira') return json({ error: 'mira' }, 403);
  const datos = await cifrar(env, u.dueno, u.id, JSON.stringify({ ...v, id: u.id })), mio = u.rol === 'dueno'; // quien no es dueño no puede revivir un viaje borrado
  const r = base ? await env.DB.prepare(`UPDATE viajes SET version = version + 1, datos = ?, cambio = ? WHERE cuenta = ? AND id = ? AND version = ?${mio ? '' : ' AND datos IS NOT NULL'} RETURNING version`).bind(datos, ahora(), u.dueno, u.id, base).first()
    : await env.DB.prepare('INSERT INTO viajes (cuenta, id, version, datos, cambio) SELECT ?1, ?2, 1, ?3, ?4 WHERE (SELECT count(*) FROM viajes WHERE cuenta = ?1 AND datos IS NOT NULL) < ?5 ON CONFLICT (cuenta, id) DO NOTHING RETURNING version').bind(s.id, id, datos, ahora(), MAX.viajes).first();
  if (r) return json({ v: r.version }); const hay = await env.DB.prepare('SELECT version FROM viajes WHERE cuenta = ? AND id = ?').bind(u.dueno, u.id).first('version'); return hay ? json({ error: 'cambio', v: hay }, 409) : json({ error: base ? 'no existe' : 'lleno' }, base ? 404 : 403);
}
// el dueño borra el viaje para todos: queda solo el número, sin datos, para que los otros teléfonos sepan que se quitó.
// Quien fue invitado solo sale del viaje
async function borrarViaje(env, s, id, j) {
  const u = await ubicar(env, s, id); if (!u) return json({ v: 0 }); if (u.rol !== 'dueno') { await env.DB.prepare('DELETE FROM miembros WHERE cuenta = ? AND alias = ?').bind(s.id, id).run(); return json({ v: 0 }); }
  const r = await env.DB.prepare('UPDATE viajes SET version = version + 1, datos = NULL, cambio = ? WHERE cuenta = ? AND id = ? AND version = ? RETURNING version').bind(ahora(), s.id, id, +j.base || 0).first('version'); return r ? json({ v: r }) : json({ error: 'cambio' }, 409);
}

/* ---------- compartir ---------- */
const ROL = r => r === 'edita' || r === 'mira';
const tapado = c => { const [a, b] = c.split('@'); return `${a.slice(0, Math.min(2, a.length - 1))}***@${b}`; }; // antes de entrar no se muestra el correo completo de quien invita
async function invitar(env, s, id, j) {
  if (!ROL(j.rol)) return json({ error: 'formato' }, 400); const hay = !id.startsWith('c_') && await env.DB.prepare('SELECT 1 x FROM viajes WHERE cuenta = ? AND id = ? AND datos IS NOT NULL').bind(s.id, id).first(); if (!hay) return json({ error: 'no existe' }, 404);
  await env.DB.prepare('DELETE FROM invitaciones WHERE vence < ? AND dueno = ?').bind(ahora(), s.id).run(); if ((await env.DB.prepare('SELECT count(*) n FROM invitaciones WHERE dueno = ? AND viaje = ?').bind(s.id, id).first('n')) >= MAX.invitaciones) return json({ error: 'muchas' }, 403);
  const clave = azar(24); await env.DB.prepare('INSERT INTO invitaciones (id, dueno, viaje, rol, vence) VALUES (?, ?, ?, ?, ?)').bind(await sha(clave), s.id, id, j.rol, ahora() + INVITA).run(); return json({ clave });
}
const buscarInv = async (env, j) => typeof j.clave === 'string' && /^[\w-]{32}$/.test(j.clave) ? env.DB.prepare('SELECT i.dueno, i.viaje id, i.rol, c.correo FROM invitaciones i JOIN cuentas c ON c.id = i.dueno WHERE i.id = ? AND i.vence > ?').bind(await sha(j.clave), ahora()).first() : null;
async function verInv(env, s, j) {
  const i = await buscarInv(env, j), r = i && await abrirViaje(env, i); if (!r?.viaje) return json({ error: 'no existe' }, 404);
  return json({ nombre: String(r.viaje.name || '').slice(0, 60), inicio: r.viaje.start, dias: r.viaje.days.length, rol: i.rol, de: s ? i.correo : tapado(i.correo), ...(s?.id === i.dueno ? { mio: i.id } : {}) });
}
async function aceptarInv(env, s, j) {
  const i = await buscarInv(env, j); if (!i || !(await env.DB.prepare('SELECT 1 x FROM viajes WHERE cuenta = ? AND id = ? AND datos IS NOT NULL').bind(i.dueno, i.id).first())) return json({ error: 'no existe' }, 404); if (i.dueno === s.id) return json({ id: i.id });
  // si ya estaba, se queda con el mejor permiso de los dos
  const r = await env.DB.prepare(`INSERT INTO miembros (cuenta, alias, dueno, viaje, rol, desde) SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE (SELECT count(*) FROM miembros WHERE dueno = ?3 AND viaje = ?4 AND cuenta <> ?1) < ?7 AND (SELECT count(*) FROM miembros WHERE cuenta = ?1) < ?8
    ON CONFLICT (dueno, viaje, cuenta) DO UPDATE SET rol = CASE WHEN excluded.rol = 'edita' THEN 'edita' ELSE rol END RETURNING alias`).bind(s.id, `c_${azar(12)}`, i.dueno, i.id, i.rol, ahora(), MAX.personas, MAX.viajes).first('alias'); return r ? json({ id: r }) : json({ error: 'lleno' }, 403);
}
async function personas(env, s, id) {
  if (id.startsWith('c_')) return json({ error: 'dueno' }, 403); const [a, b] = await env.DB.batch([env.DB.prepare('SELECT m.alias id, m.rol rol, c.correo correo FROM miembros m JOIN cuentas c ON c.id = m.cuenta WHERE m.dueno = ? AND m.viaje = ? ORDER BY m.desde').bind(s.id, id), env.DB.prepare('SELECT count(*) n FROM invitaciones WHERE dueno = ? AND viaje = ? AND vence > ?').bind(s.id, id, ahora())]);
  return json({ personas: a.results, abiertas: b.results[0].n });
}
async function cambiarPersona(env, s, id, j) { // rol vacío: se quita del viaje. También se cierran las invitaciones, para que no vuelva a entrar con el mismo enlace
  if (id.startsWith('c_') || typeof j.id !== 'string') return json({ error: 'dueno' }, 403); if (ROL(j.rol)) await env.DB.prepare('UPDATE miembros SET rol = ? WHERE dueno = ? AND viaje = ? AND alias = ?').bind(j.rol, s.id, id, j.id).run();
  else await env.DB.batch([env.DB.prepare('DELETE FROM miembros WHERE dueno = ? AND viaje = ? AND alias = ?').bind(s.id, id, j.id), env.DB.prepare('DELETE FROM invitaciones WHERE dueno = ? AND viaje = ?').bind(s.id, id)]); return personas(env, s, id);
}
const cerrarInv = async (env, s, id) => { await env.DB.prepare('DELETE FROM invitaciones WHERE dueno = ? AND viaje = ?').bind(s.id, id).run(); return personas(env, s, id); };

/* ---------- datos de la persona ---------- */
async function todo(env, s) {
  const f = x => new Date(x * 1000).toISOString(), L = (await env.DB.prepare('SELECT id, datos, cambio FROM viajes WHERE cuenta = ? AND datos IS NOT NULL').bind(s.id).all()).results, viajes = [];
  for (const r of L) viajes.push({ cambio: f(r.cambio), compartidoCon: (await env.DB.prepare('SELECT c.correo, m.rol FROM miembros m JOIN cuentas c ON c.id = m.cuenta WHERE m.dueno = ? AND m.viaje = ?').bind(s.id, r.id).all()).results, viaje: JSON.parse(await descifrar(env, s.id, r.id, r.datos)) });
  const conmigo = (await env.DB.prepare('SELECT c.correo de, m.rol, m.desde FROM miembros m JOIN cuentas c ON c.id = m.dueno WHERE m.cuenta = ?').bind(s.id).all()).results.map(x => ({ ...x, desde: f(x.desde) }));
  return json({ correo: s.correo, creado: f(s.creada), ultimaVisita: f(s.vista), terminosAceptados: s.terminos, viajes, compartidosConmigo: conmigo });
}
const cerrar = (env, donde, v) => env.DB.prepare(`UPDATE sesiones SET vence = ? WHERE ${donde} = ? AND vence > 0`).bind(-ahora(), v);
const borrarCuenta = (env, id) => env.DB.batch([cerrar(env, 'cuenta', id), ...['invitaciones WHERE dueno', 'miembros WHERE dueno', 'miembros WHERE cuenta', 'viajes WHERE cuenta', 'cuentas WHERE id'].map(q => env.DB.prepare(`DELETE FROM ${q} = ?`).bind(id))]);

/* ---------- entrada única ---------- */
export async function cuentas(req, env, url) {
  if (!hayCuentas(env)) return json({ error: 'no existe' }, 404); const p = url.pathname.slice(4), m = req.method;
  const mucho = async (cual, k) => env[cual] && !(await env[cual].limit({ key: k })).success, cambia = m !== 'GET' && m !== 'HEAD'; let j = {};
  if (cambia) { // solo desde esta misma página y con JSON: así otra web no puede actuar por la persona
    if (!mismoSitio(req, url)) return json({ error: 'origen' }, 403); if (!/^application\/json\b/i.test(req.headers.get('content-type') || '')) return json({ error: 'formato' }, 415);
    const raw = await leer(req, MAX.bytes); if (raw == null) return json({ error: 'largo' }, 413); try { j = JSON.parse(raw || '{}'); } catch { return json({ error: 'formato' }, 400); } if (!j || typeof j !== 'object') return json({ error: 'formato' }, 400);
  }
  if (await mucho('LIMITE_CUENTAS', red(req)) || (cambia && p.startsWith('/entrar/') && await mucho('LIMITE_CODIGO', red(req)))) return p.startsWith('/entrar/google') ? ir('/#entrar-espera') : json({ error: 'espera' }, 429);
  await tablas(env);
  if (p === '/entrar/google' && m === 'GET') return salidaGoogle(env, url);
  if (p === '/entrar/google/vuelta' && m === 'GET') return vueltaGoogle(req, env, url);
  if (p.startsWith('/entrar/') && m === 'POST' && hayCorreo(env)) { if (p === '/entrar/correo') return pedirCodigo(req, env, url, j); if (p === '/entrar/codigo') return usarCodigo(req, env, j); }
  if (p === '/cuenta/nueva' && m === 'GET') { const n = await abrir(env, leerCookie(req, 'nueva'), 'nueva'); return json(n ? { correo: n.correo, terminos: TERMINOS } : { vencio: true }); }
  if (p === '/cuenta/crear' && m === 'POST') return crear(req, env, j);
  const s0 = await sesion(req, env), s = s0?.id ? s0 : null;
  if (p === '/cuenta' && m === 'GET') { const r = json({ cuenta: s ? { id: s.id, correo: s.correo } : null, ...(s0?.cerrada ? { cerrada: true } : {}) }); return s?.renueva ? con(r, s.renueva) : r; }
  if (p === '/cuenta/salir' && m === 'POST') { if (s) await (j.todos === true ? cerrar(env, 'cuenta', s.id) : env.DB.prepare('DELETE FROM sesiones WHERE id = ?').bind(s.sesion)).run(); return con(json({ ok: true }), cookie('sesion', '', 0)); }
  if (p === '/invitacion' && m === 'POST') return verInv(env, s, j);
  if (!s) return json({ error: s0?.cerrada ? 'cerrada' : 'sesion' }, 401);
  if (cambia && await mucho('LIMITE_ESCRIBE', s.id)) return json({ error: 'espera' }, 429); // por persona, aunque cambie de conexión
  if (p === '/invitacion/aceptar' && m === 'POST') return aceptarInv(env, s, j);
  if (p === '/cuenta/borrar' && m === 'POST') { if (j.confirmo !== s.correo) return json({ error: 'confirma' }, 400); await borrarCuenta(env, s.id); return con(json({ ok: true }), cookie('sesion', '', 0)); }
  if (p === '/cuenta/datos' && m === 'GET') return todo(env, s);
  if (p === '/viajes' && m === 'GET') return json({ viajes: await listaViajes(env, s) });
  const [, id, mas] = p.match(/^\/viajes\/([a-z0-9][\w-]{0,39})(?:\/(invitar|personas))?$/i) || [];
  if (mas === 'invitar') return m === 'POST' ? invitar(env, s, id, j) : m === 'DELETE' ? cerrarInv(env, s, id) : json({ error: 'metodo' }, 405);
  if (mas === 'personas') return m === 'GET' ? personas(env, s, id) : m === 'POST' ? cambiarPersona(env, s, id, j) : json({ error: 'metodo' }, 405);
  if (id) return m === 'GET' ? unViaje(env, s, id) : m === 'PUT' ? guardarViaje(env, s, id, j) : m === 'DELETE' ? borrarViaje(env, s, id, j) : json({ error: 'metodo' }, 405);
  return json({ error: 'no existe' }, 404);
}
// cada semana: sesiones vencidas y cuentas que nadie abre hace dos años, como dice la política
export async function limpiar(env) {
  if (!hayCuentas(env)) return; await tablas(env); const t = ahora();
  await env.DB.batch([env.DB.prepare('DELETE FROM sesiones WHERE (vence > 0 AND vence < ?1) OR (vence < 0 AND -vence < ?1 - ?2)').bind(t, CERRADA), env.DB.prepare('DELETE FROM invitaciones WHERE vence < ?').bind(t), env.DB.prepare('DELETE FROM codigos WHERE pedido < ?').bind(t - DIA),
    env.DB.prepare('DELETE FROM miembros WHERE EXISTS (SELECT 1 FROM viajes v WHERE v.cuenta = miembros.dueno AND v.id = miembros.viaje AND v.datos IS NULL AND v.cambio < ?)').bind(t - 30 * DIA)]);
  for (const c of (await env.DB.prepare('SELECT id FROM cuentas WHERE vista < ? LIMIT 200').bind(ahora() - INACTIVA).all()).results) await borrarCuenta(env, c.id);
}
