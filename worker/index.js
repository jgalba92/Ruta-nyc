// Lo que corre en el servidor: los mensajes de Escríbenos y las cuentas. El resto de la app son archivos fijos.
import { json, leer, mismoSitio } from './comun.js';
import { cuentas, hayCuentas, limpiar } from './cuentas.js';

const TIPOS = ['error', 'idea', 'pregunta', 'datos'], DIA = 400; // tope de mensajes por día, para que nadie llene la base
const TABLA = `CREATE TABLE IF NOT EXISTS mensajes (id INTEGER PRIMARY KEY, creado TEXT NOT NULL DEFAULT (datetime('now')), tipo TEXT NOT NULL, texto TEXT NOT NULL, correo TEXT, idioma TEXT, version TEXT, estado TEXT NOT NULL DEFAULT 'nuevo')`;
const limpio = (s, n) => typeof s === 'string' ? s.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n) : '';

async function mensaje(req, env, url) {
  if (!mismoSitio(req, url)) return json({ error: 'origen' }, 403);
  if (!/^application\/json\b/i.test(req.headers.get('content-type') || '')) return json({ error: 'formato' }, 415);
  // cinco por minuto desde la misma conexión. Cloudflare lleva esa cuenta un momento, aquí no se guarda la dirección IP
  if (env.LIMITE && !(await env.LIMITE.limit({ key: req.headers.get('cf-connecting-ip') || 'x' })).success) return json({ error: 'espera' }, 429);
  const raw = await leer(req, 12000); if (raw == null) return json({ error: 'largo' }, 413);
  let j; try { j = JSON.parse(raw); } catch { return json({ error: 'formato' }, 400); } if (!j || typeof j !== 'object') return json({ error: 'formato' }, 400);
  if (j.web) return json({ ok: true }); // casilla escondida: solo la llenan los robots
  const tipo = TIPOS.includes(j.tipo) ? j.tipo : 'pregunta', texto = limpio(j.texto, 1500), correo = limpio(j.correo, 120);
  if (texto.length < 10) return json({ error: 'corto' }, 400);
  if (correo && (!/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(correo) || j.autoriza !== true)) return json({ error: 'correo' }, 400);
  await env.DB.prepare(TABLA).run();
  if ((await env.DB.prepare("SELECT count(*) n FROM mensajes WHERE creado > datetime('now', '-1 day')").first('n')) >= DIA) return json({ error: 'espera' }, 429);
  await env.DB.prepare('INSERT INTO mensajes (tipo, texto, correo, idioma, version) VALUES (?, ?, ?, ?, ?)').bind(tipo, texto, correo || null, limpio(j.idioma, 5), limpio(j.version, 12)).run();
  return json({ ok: true });
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (url.pathname === '/api/estado' && req.method === 'GET') return json({ mensajes: !!env.DB, cuentas: hayCuentas(env) });
      if (url.pathname === '/api/mensaje') return req.method === 'POST' && env.DB ? await mensaje(req, env, url) : json({ error: 'metodo' }, 405);
      if (/^\/api\/(entrar|cuenta|viajes|invitacion)(\/|$)/.test(url.pathname)) return await cuentas(req, env, url);
    } catch (e) { console.error(url.pathname.split('/')[2], e?.message); return json({ error: 'interno' }, 500); }
    return json({ error: 'no existe' }, 404);
  },
  // una vez por semana borra lo que ya cumplió doce meses, como dice la política de privacidad
  async scheduled(_, env) { await env.DB.prepare(TABLA).run(); await env.DB.prepare("DELETE FROM mensajes WHERE creado < datetime('now', '-12 months')").run(); await limpiar(env); },
};
