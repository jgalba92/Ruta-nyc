// Perfiles: aquí viven los viajes. Se entra con Google, así que aquí no hay contraseñas que guardar ni que se puedan robar.
// Solo funcionan si en Cloudflare existen estas variables (Settings, Variables and Secrets del Worker):
//   GOOGLE_ID       identificador del cliente OAuth, termina en .apps.googleusercontent.com
//   GOOGLE_SECRETO  secreto del mismo cliente (tipo Secret)
//   CLAVE           frase al azar de 32 letras o más (tipo Secret). Cifra los viajes: si se pierde, los viajes guardados no se pueden leer
// Mientras falte una, la app no muestra nada de cuentas.
import { json, leer, mismoSitio } from './comun.js';

export const TERMINOS = '2026-12-27'; // versión que acepta quien crea la cuenta. Va con VIGE de legal.js
const DIA = 86400, SESION = 60 * DIA, INACTIVA = 730 * DIA, CERRADA = 90 * DIA, INVITA = 7 * DIA, MAX = { viajes: 40, bytes: 90000, cuentasDia: 500, personas: 12, invitaciones: 20 };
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
  const s = await env.DB.prepare('SELECT s.vence, c.id, c.correo, c.creada, c.vista, c.terminos FROM sesiones s LEFT JOIN cuentas c ON c.id = s.cuenta WHERE s.id = ?').bind(id).first();
  // vence en negativo: la persona la cerró desde otro teléfono o borró su perfil. El teléfono quita entonces su copia de los viajes
  if (s && s.vence < 0) return { cerrada: true }; if (!s?.id || s.vence <= ahora()) return null;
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
async function guardarViaje(env, s, id, j) {
  const v = j.viaje, base = Number.isInteger(j.base) && j.base >= 0 ? j.base : -1; if (base < 0 || !v || typeof v !== 'object' || !Array.isArray(v.days) || v.id !== id) return json({ error: 'formato' }, 400);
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
const tapado = c => { const [a, b] = c.split('@'); return `${a.slice(0, 2)}***@${b}`; }; // antes de entrar no se muestra el correo completo de quien invita
async function invitar(env, s, id, j) {
  if (!ROL(j.rol)) return json({ error: 'formato' }, 400); const hay = !id.startsWith('c_') && await env.DB.prepare('SELECT 1 x FROM viajes WHERE cuenta = ? AND id = ? AND datos IS NOT NULL').bind(s.id, id).first(); if (!hay) return json({ error: 'no existe' }, 404);
  await env.DB.prepare('DELETE FROM invitaciones WHERE vence < ? AND dueno = ?').bind(ahora(), s.id).run(); if ((await env.DB.prepare('SELECT count(*) n FROM invitaciones WHERE dueno = ? AND viaje = ?').bind(s.id, id).first('n')) >= MAX.invitaciones) return json({ error: 'muchas' }, 403);
  const clave = azar(24); await env.DB.prepare('INSERT INTO invitaciones (id, dueno, viaje, rol, vence) VALUES (?, ?, ?, ?, ?)').bind(await sha(clave), s.id, id, j.rol, ahora() + INVITA).run(); return json({ clave });
}
const buscarInv = async (env, j) => /^[\w-]{32}$/.test(j.clave) ? env.DB.prepare('SELECT i.dueno, i.viaje id, i.rol, c.correo FROM invitaciones i JOIN cuentas c ON c.id = i.dueno WHERE i.id = ? AND i.vence > ?').bind(await sha(j.clave), ahora()).first() : null;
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
  const s0 = await sesion(req, env), s = s0?.id ? s0 : null;
  if (p === '/cuenta' && m === 'GET') { const r = json({ cuenta: s ? { id: s.id, correo: s.correo } : null, ...(s0?.cerrada ? { cerrada: true } : {}) }); return s?.renueva ? con(r, s.renueva) : r; }
  if (p === '/cuenta/salir' && m === 'POST') { if (s) await (j.todos === true ? cerrar(env, 'cuenta', s.id) : env.DB.prepare('DELETE FROM sesiones WHERE id = ?').bind(s.sesion)).run(); return con(json({ ok: true }), cookie('sesion', '', 0)); }
  if (p === '/invitacion' && m === 'POST') return verInv(env, s, j);
  if (!s) return json({ error: s0?.cerrada ? 'cerrada' : 'sesion' }, 401);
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
  await env.DB.batch([env.DB.prepare('DELETE FROM sesiones WHERE (vence > 0 AND vence < ?1) OR (vence < 0 AND -vence < ?1 - ?2)').bind(t, CERRADA), env.DB.prepare('DELETE FROM invitaciones WHERE vence < ?').bind(t),
    env.DB.prepare('DELETE FROM miembros WHERE EXISTS (SELECT 1 FROM viajes v WHERE v.cuenta = miembros.dueno AND v.id = miembros.viaje AND v.datos IS NULL AND v.cambio < ?)').bind(t - 30 * DIA)]);
  for (const c of (await env.DB.prepare('SELECT id FROM cuentas WHERE vista < ? LIMIT 200').bind(ahora() - INACTIVA).all()).results) await borrarCuenta(env, c.id);
}
