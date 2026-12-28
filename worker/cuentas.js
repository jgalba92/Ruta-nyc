// Cuentas opcionales. Se entra con Google, así que aquí no hay contraseñas que guardar ni que se puedan robar.
// Solo funcionan si en Cloudflare existen estas variables (Settings, Variables and Secrets del Worker):
//   GOOGLE_ID       identificador del cliente OAuth, termina en .apps.googleusercontent.com
//   GOOGLE_SECRETO  secreto del mismo cliente (tipo Secret)
//   CLAVE           frase al azar de 32 letras o más (tipo Secret). Cifra los viajes: si se pierde, los viajes guardados no se pueden leer
// Mientras falte una, la app no muestra nada de cuentas.
import { json, leer, mismoSitio } from './comun.js';

export const TERMINOS = '2026-12-27'; // versión que acepta quien crea la cuenta. Va con VIGE de legal.js
const DIA = 86400, SESION = 60 * DIA, INACTIVA = 730 * DIA, MAX = { viajes: 40, bytes: 90000, cuentasDia: 500 };
const enc = new TextEncoder(), dec = new TextDecoder(), ahora = () => Math.floor(Date.now() / 1000);
const b64 = b => btoa(Array.from(new Uint8Array(b), x => String.fromCharCode(x)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const de64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const azar = n => b64(crypto.getRandomValues(new Uint8Array(n))), sha = async s => b64(await crypto.subtle.digest('SHA-256', enc.encode(s)));
export const hayCuentas = env => !!(env.DB && env.GOOGLE_ID && env.GOOGLE_SECRETO && env.CLAVE?.length >= 32);

const TABLAS = [
  // correo: para mostrar con qué cuenta entró y responder. No se guarda nombre, foto ni nada más de Google
  `CREATE TABLE IF NOT EXISTS cuentas (id TEXT PRIMARY KEY, google TEXT NOT NULL UNIQUE, correo TEXT NOT NULL, creada INTEGER NOT NULL, vista INTEGER NOT NULL, terminos TEXT NOT NULL, autorizo INTEGER NOT NULL)`,
  // id es la huella del token: con una copia de esta tabla nadie puede entrar
  `CREATE TABLE IF NOT EXISTS sesiones (id TEXT PRIMARY KEY, cuenta TEXT NOT NULL, vence INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS sesiones_cuenta ON sesiones (cuenta)`,
  `CREATE TABLE IF NOT EXISTS viajes (cuenta TEXT NOT NULL, id TEXT NOT NULL, version INTEGER NOT NULL, datos TEXT, cambio INTEGER NOT NULL, PRIMARY KEY (cuenta, id))`,
];
let listas = false;
const tablas = async env => { if (listas) return; await env.DB.batch(TABLAS.map(q => env.DB.prepare(q))); listas = true; };

/* ---------- claves ---------- */
const derivar = async (env, uso, sal, alg, usos) => crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode(sal), info: enc.encode(uso) }, await crypto.subtle.importKey('raw', enc.encode(env.CLAVE), 'HKDF', false, ['deriveKey']), alg, false, usos);
const llaveFirma = env => derivar(env, 'firma', 'rutas', { name: 'HMAC', hash: 'SHA-256', length: 256 }, ['sign', 'verify']);
const llaveViajes = (env, cuenta) => derivar(env, 'viajes', cuenta, { name: 'AES-GCM', length: 256 }, ['encrypt', 'decrypt']); // una por cuenta
async function firmar(env, o) { const p = b64(enc.encode(JSON.stringify(o))); return `${p}.${b64(await crypto.subtle.sign('HMAC', await llaveFirma(env), enc.encode(p)))}`; }
async function abrir(env, s, uso) {
  try { const [p, f] = s.split('.'); if (!await crypto.subtle.verify('HMAC', await llaveFirma(env), de64(f), enc.encode(p))) return null; const o = JSON.parse(dec.decode(de64(p))); return o.uso === uso && o.vence > ahora() ? o : null; } catch { return null; }
}
async function cifrar(env, cuenta, id, texto) { const iv = crypto.getRandomValues(new Uint8Array(12)); return `${b64(iv)}.${b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(`${cuenta}/${id}`) }, await llaveViajes(env, cuenta), enc.encode(texto)))}`; }
async function descifrar(env, cuenta, id, s) { const [iv, d] = s.split('.').map(de64); return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(`${cuenta}/${id}`) }, await llaveViajes(env, cuenta), d)); }

/* ---------- cookies y sesión ---------- */
// __Host- obliga a que la cookie sea segura y de este sitio. HttpOnly: el código de la página no la puede leer
const cookie = (n, v, seg) => `__Host-${n}=${v}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${seg}`;
const leerCookie = (req, n) => (req.headers.get('cookie') || '').split(/;\s*/).find(x => x.startsWith(`__Host-${n}=`))?.slice(n.length + 8) || '';
const ir = (a, galletas = []) => { const r = new Response(null, { status: 302, headers: { location: a, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } }); galletas.forEach(g => r.headers.append('set-cookie', g)); return r; };
const con = (r, ...galletas) => { galletas.forEach(g => r.headers.append('set-cookie', g)); return r; };
async function abrirSesion(env, cuenta) { const t = azar(32); await env.DB.prepare('INSERT INTO sesiones (id, cuenta, vence) VALUES (?, ?, ?)').bind(await sha(t), cuenta, ahora() + SESION).run(); return cookie('sesion', t, SESION); }
async function sesion(req, env) {
  const t = leerCookie(req, 'sesion'); if (!/^[\w-]{43}$/.test(t)) return null; const id = await sha(t);
  const s = await env.DB.prepare('SELECT s.vence, c.id, c.correo, c.creada, c.vista, c.terminos FROM sesiones s JOIN cuentas c ON c.id = s.cuenta WHERE s.id = ? AND s.vence > ?').bind(id, ahora()).first(); if (!s) return null;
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
  const r = await fetch(google(env, url).token, { method: 'POST', body: new URLSearchParams({ code, client_id: env.GOOGLE_ID, client_secret: env.GOOGLE_SECRETO, redirect_uri: `${url.origin}/api/entrar/google/vuelta`, grant_type: 'authorization_code', code_verifier: e.prueba }) });
  if (!r.ok) { console.error('google', r.status); return mal('error'); }
  // el token llega directo de Google por una conexión segura; aun así se revisa que sea para esta app y para esta entrada
  let t; try { t = JSON.parse(dec.decode(de64((await r.json()).id_token.split('.')[1]))); } catch { return mal('error'); }
  if (!['https://accounts.google.com', 'accounts.google.com'].includes(t.iss) || t.aud !== env.GOOGLE_ID || !(t.exp > ahora()) || t.nonce !== e.nonce || t.email_verified !== true || !t.sub || !t.email) return mal('error');
  const correo = String(t.email).slice(0, 200), c = await env.DB.prepare('SELECT id FROM cuentas WHERE google = ?').bind(String(t.sub)).first();
  if (c) { await env.DB.prepare('UPDATE cuentas SET correo = ?, vista = ? WHERE id = ?').bind(correo, ahora(), c.id).run(); return ir('/#cuenta', [fuera, await abrirSesion(env, c.id)]); }
  // cuenta nueva: no se guarda nada hasta que acepte. El correo espera quince minutos en una cookie firmada de su propio teléfono
  return ir('/#cuenta-nueva', [fuera, cookie('nueva', await firmar(env, { uso: 'nueva', sub: String(t.sub), correo, vence: ahora() + 900 }), 900)]);
}
async function crear(req, env, j) {
  const n = await abrir(env, leerCookie(req, 'nueva'), 'nueva'); if (!n) return json({ error: 'vencio' }, 400); if (j.acepta !== true || j.autoriza !== true || j.terminos !== TERMINOS) return json({ error: 'acepta' }, 400);
  if ((await env.DB.prepare('SELECT count(*) n FROM cuentas WHERE creada > ?').bind(ahora() - DIA).first('n')) >= MAX.cuentasDia) return json({ error: 'espera' }, 429);
  await env.DB.prepare('INSERT INTO cuentas (id, google, correo, creada, vista, terminos, autorizo) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (google) DO NOTHING').bind(azar(16), n.sub, n.correo, ahora(), ahora(), TERMINOS, ahora()).run();
  const c = await env.DB.prepare('SELECT id, correo FROM cuentas WHERE google = ?').bind(n.sub).first(); return con(json({ ok: true, cuenta: { id: c.id, correo: c.correo } }), cookie('nueva', '', 0), await abrirSesion(env, c.id));
}

/* ---------- viajes ---------- */
const listaViajes = async (env, s) => (await env.DB.prepare('SELECT id, version v, datos IS NULL x FROM viajes WHERE cuenta = ?').bind(s.id).all()).results.map(r => r.x ? { id: r.id, v: r.v, x: 1 } : { id: r.id, v: r.v });
async function unViaje(env, s, id) { const r = await env.DB.prepare('SELECT version, datos FROM viajes WHERE cuenta = ? AND id = ?').bind(s.id, id).first(); if (!r) return json({ error: 'no existe' }, 404); return json({ v: r.version, ...(r.datos ? { viaje: JSON.parse(await descifrar(env, s.id, id, r.datos)) } : { x: 1 }) }); }
// base es la versión que tenía el teléfono. Si ya hay otra más nueva no se pisa: responde 409 y el teléfono decide
async function guardarViaje(env, s, id, j) {
  const v = j.viaje, base = Number.isInteger(j.base) && j.base >= 0 ? j.base : -1; if (base < 0 || !v || typeof v !== 'object' || !Array.isArray(v.days) || v.id !== id) return json({ error: 'formato' }, 400);
  const datos = await cifrar(env, s.id, id, JSON.stringify(v));
  const r = base ? await env.DB.prepare('UPDATE viajes SET version = version + 1, datos = ?, cambio = ? WHERE cuenta = ? AND id = ? AND version = ? RETURNING version').bind(datos, ahora(), s.id, id, base).first()
    : await env.DB.prepare('INSERT INTO viajes (cuenta, id, version, datos, cambio) SELECT ?1, ?2, 1, ?3, ?4 WHERE (SELECT count(*) FROM viajes WHERE cuenta = ?1 AND datos IS NOT NULL) < ?5 ON CONFLICT (cuenta, id) DO NOTHING RETURNING version').bind(s.id, id, datos, ahora(), MAX.viajes).first();
  if (r) return json({ v: r.version }); const hay = await env.DB.prepare('SELECT version FROM viajes WHERE cuenta = ? AND id = ?').bind(s.id, id).first('version'); return hay ? json({ error: 'cambio', v: hay }, 409) : json({ error: base ? 'no existe' : 'lleno' }, base ? 404 : 403);
}
// al borrar queda solo el número, sin datos, para que los otros teléfonos sepan que se quitó
const borrarViaje = async (env, s, id, j) => { const r = await env.DB.prepare('UPDATE viajes SET version = version + 1, datos = NULL, cambio = ? WHERE cuenta = ? AND id = ? AND version = ? RETURNING version').bind(ahora(), s.id, id, +j.base || 0).first('version'); return r ? json({ v: r }) : json({ error: 'cambio' }, 409); };
async function todo(env, s) { const L = (await env.DB.prepare('SELECT id, datos, cambio FROM viajes WHERE cuenta = ? AND datos IS NOT NULL').bind(s.id).all()).results, viajes = []; for (const r of L) viajes.push({ cambio: new Date(r.cambio * 1000).toISOString(), viaje: JSON.parse(await descifrar(env, s.id, r.id, r.datos)) }); const f = x => new Date(x * 1000).toISOString(); return json({ correo: s.correo, creada: f(s.creada), ultimaVisita: f(s.vista), terminosAceptados: s.terminos, viajes }); }
const borrarCuenta = (env, id) => env.DB.batch(['viajes WHERE cuenta', 'sesiones WHERE cuenta', 'cuentas WHERE id'].map(q => env.DB.prepare(`DELETE FROM ${q} = ?`).bind(id)));

/* ---------- entrada única ---------- */
export async function cuentas(req, env, url) {
  if (!hayCuentas(env)) return json({ error: 'no existe' }, 404); const p = url.pathname.slice(4), m = req.method, ip = req.headers.get('cf-connecting-ip') || 'x';
  const mucho = async (cual, k) => env[cual] && !(await env[cual].limit({ key: k })).success, cambia = m !== 'GET' && m !== 'HEAD'; let j = {};
  if (cambia) { // solo desde esta misma página y con JSON: así otra web no puede actuar por la persona
    if (!mismoSitio(req, url)) return json({ error: 'origen' }, 403); if (!/^application\/json\b/i.test(req.headers.get('content-type') || '')) return json({ error: 'formato' }, 415);
    const raw = await leer(req, MAX.bytes); if (raw == null) return json({ error: 'largo' }, 413); try { j = JSON.parse(raw || '{}'); } catch { return json({ error: 'formato' }, 400); } if (!j || typeof j !== 'object') return json({ error: 'formato' }, 400);
  }
  if (await mucho('LIMITE_CUENTAS', ip)) return p.startsWith('/entrar') ? ir('/#entrar-espera') : json({ error: 'espera' }, 429);
  await tablas(env);
  if (p === '/entrar/google' && m === 'GET') return salidaGoogle(env, url);
  if (p === '/entrar/google/vuelta' && m === 'GET') return vueltaGoogle(req, env, url);
  if (p === '/cuenta/nueva' && m === 'GET') { const n = await abrir(env, leerCookie(req, 'nueva'), 'nueva'); return json(n ? { correo: n.correo, terminos: TERMINOS } : { vencio: true }); }
  if (p === '/cuenta/crear' && m === 'POST') return crear(req, env, j);
  const s = await sesion(req, env);
  if (p === '/cuenta' && m === 'GET') { const r = json({ cuenta: s ? { id: s.id, correo: s.correo } : null }); return s?.renueva ? con(r, s.renueva) : r; }
  if (p === '/cuenta/salir' && m === 'POST') { if (s) await env.DB.prepare(j.todos === true ? 'DELETE FROM sesiones WHERE cuenta = ?' : 'DELETE FROM sesiones WHERE id = ?').bind(j.todos === true ? s.id : s.sesion).run(); return con(json({ ok: true }), cookie('sesion', '', 0)); }
  if (!s) return json({ error: 'sesion' }, 401);
  if (p === '/cuenta/borrar' && m === 'POST') { if (j.confirmo !== s.correo) return json({ error: 'confirma' }, 400); await borrarCuenta(env, s.id); return con(json({ ok: true }), cookie('sesion', '', 0)); }
  if (p === '/cuenta/datos' && m === 'GET') return todo(env, s);
  if (p === '/viajes' && m === 'GET') return json({ viajes: await listaViajes(env, s) });
  const id = p.match(/^\/viajes\/([a-z0-9][\w-]{0,39})$/i)?.[1];
  if (id) return m === 'GET' ? unViaje(env, s, id) : m === 'PUT' ? guardarViaje(env, s, id, j) : m === 'DELETE' ? borrarViaje(env, s, id, j) : json({ error: 'metodo' }, 405);
  return json({ error: 'no existe' }, 404);
}
// cada semana: sesiones vencidas y cuentas que nadie abre hace dos años, como dice la política
export async function limpiar(env) {
  if (!hayCuentas(env)) return; await tablas(env); await env.DB.prepare('DELETE FROM sesiones WHERE vence < ?').bind(ahora()).run();
  for (const c of (await env.DB.prepare('SELECT id FROM cuentas WHERE vista < ? LIMIT 200').bind(ahora() - INACTIVA).all()).results) await borrarCuenta(env, c.id);
}
