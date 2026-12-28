// Vigilancia: cuenta señales de ataque y le avisa por correo al dueño de la app. Solo guarda cuántas hubo y a qué hora,
// nunca de quién. Para que un ataque no gaste la base, las cuenta en memoria y escribe como mucho cada dos minutos.
// Avisa al celular si existe AVISO_CANAL (Secret: el nombre largo y al azar de un canal de ntfy.sh) y al correo si existen el
// enlace AVISOS (wrangler.jsonc) y las variables AVISO_DE y AVISO_A. Siempre deja además un registro { event: 'ataque' } en los
// logs del Worker, que sirve para crear un Monitor en Cloudflare.
const TRAMO = 600, HORA = 6, SILENCIO = 6 * 3600, ahora = () => Math.floor(Date.now() / 1000), tramo = () => Math.floor(ahora() / TRAMO);
const TABLAS = ['CREATE TABLE IF NOT EXISTS senales (tramo INTEGER NOT NULL, tipo TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (tramo, tipo))', 'CREATE TABLE IF NOT EXISTS avisos (tipo TEXT PRIMARY KEY, ultimo INTEGER NOT NULL)'];
// tipo: [tramos de 10 minutos que se suman, desde cuántas avisa, qué significa, qué hacer]
const REGLAS = {
  limite: [1, 60, 'Alguien hace demasiadas solicitudes seguidas', 'La app ya las frena. Si sigue por horas, activa Under Attack Mode en Cloudflare.'],
  entrada: [HORA, 25, 'Muchas entradas con Google fallidas o falsificadas', 'Ninguna entró. Si te dicen que no pueden entrar, revisa GOOGLE_ID y GOOGLE_SECRETO.'],
  codigo: [HORA, 25, 'Alguien intenta adivinar códigos de entrada', 'Cada código se anula a los 5 intentos. Si sigue, pon la variable PAUSA en si por un rato.'],
  correos: [HORA, 1, 'Se llegó al tope de códigos por correo de hoy', 'Nadie más recibe códigos hasta mañana. Entrar con Google sigue funcionando.'],
  ajeno: [HORA, 40, 'Alguien intenta abrir viajes o invitaciones que no son suyos', 'Ninguno se abrió. Si sigue, activa Under Attack Mode.'],
  origen: [HORA, 30, 'Otra página web intenta usar la app a nombre de tus usuarios', 'Se bloqueó. Revisa si alguien copió la app con otra dirección.'],
  rastreo: [HORA, 150, 'Un robot busca archivos secretos o fallas conocidas', 'No hay nada que encontrar. Es común en internet; solo preocupa si se repite a diario.'],
  fallo: [1, 5, 'La app está fallando por dentro', 'Puede ser un ataque o un error. Revisa los logs del Worker en Cloudflare.'],
};
const RASTREO = /(^|\/)(\.(env|git|aws|ssh|svn|htaccess|ds_store)|wp-(login|admin|content|includes|config)|xmlrpc\.php|phpmyadmin|phpinfo|vendor\/phpunit|cgi-bin|actuator|\.well-known\/.*\.php)|\.(php|asp|aspx|jsp|sql|bak|old)$/i;

// qué señal deja una respuesta. codigo es el error que puso json()
export function senal(url, r) {
  const p = url.pathname, e = r.codigo; if (r.status === 429) return e === 'tope' ? 'correos' : 'limite'; if (r.status >= 500 && e !== 'pausa') return 'fallo'; if (e === 'origen') return 'origen'; if (e === 'codigo') return 'codigo';
  if (r.status === 302 && /#entrar-error$/.test(r.headers.get('location') || '')) return 'entrada'; if (r.status === 404 && (p.startsWith('/api/viajes/c_') || p.startsWith('/api/invitacion'))) return 'ajeno';
  return !p.startsWith('/api/') && RASTREO.test(p) ? 'rastreo' : null;
}
let pend = new Map(), sigue = 0, listas = false;
const tablas = async env => { if (!listas) { await env.DB.batch(TABLAS.map(q => env.DB.prepare(q))); listas = true; } };
async function escribir(env) { const L = [...pend]; pend = new Map(); if (!L.length) return; await tablas(env); await env.DB.batch(L.map(([t, n]) => env.DB.prepare('INSERT INTO senales (tramo, tipo, n) VALUES (?, ?, ?) ON CONFLICT (tramo, tipo) DO UPDATE SET n = n + excluded.n').bind(tramo(), t, n))); }
export function anotar(env, ctx, tipo, seg = 20) { if (!env.DB) return; pend.set(tipo, (pend.get(tipo) || 0) + 1); if (Date.now() < sigue) return; sigue = Date.now() + seg * 6000; ctx.waitUntil(new Promise(r => setTimeout(r, seg * 1000)).then(() => escribir(env)).catch(e => console.error('vigia', e?.message))); }

async function enviar(env, asunto, texto, urgente) { // si un camino falla, intenta el otro. Devuelve si alguno salió
  const P = []; if (/^[\w-]{16,64}$/.test(env.AVISO_CANAL || '')) P.push(fetch(env.AVISO_PRUEBA || 'https://ntfy.sh', { method: 'POST', signal: AbortSignal.timeout(8000), body: JSON.stringify({ topic: env.AVISO_CANAL, title: asunto, message: texto, priority: urgente ? 5 : 2 }) }).then(r => { if (!r.ok) throw Error(`canal ${r.status}`); }));
  if (env.AVISOS && env.AVISO_DE && env.AVISO_A) P.push(env.AVISOS.send({ from: { email: env.AVISO_DE, name: 'Vigilancia de la app' }, to: env.AVISO_A, subject: asunto, text: texto }));
  const R = await Promise.allSettled(P); for (const x of R) if (x.status === 'rejected') console.error('aviso', x.reason?.message); return !P.length || R.some(x => x.status === 'fulfilled');
}
const contar = async (env, q, ...v) => { try { return await env.DB.prepare(q).bind(...v).first('n') || 0; } catch { return 0; } }; // la tabla puede no existir todavía
async function tamano(env) { try { return Math.round(((await env.DB.prepare('SELECT 1 n').run()).meta?.size_after || 0) / 1e6); } catch { return 0; } }

// cada 10 minutos: suma lo reciente y avisa una vez cada 6 horas por tipo, para no llenar el correo
export async function revisar(env) {
  if (!env.DB) return []; await tablas(env); const t = tramo(), L = [];
  const S = (await env.DB.prepare('SELECT tramo, tipo, n FROM senales WHERE tramo >= ?').bind(t - HORA).all()).results, U = new Map((await env.DB.prepare('SELECT tipo, ultimo FROM avisos').all()).results.map(x => [x.tipo, x.ultimo]));
  for (const [tipo, [tramos, desde, que, hacer]] of Object.entries(REGLAS)) { const n = S.filter(x => x.tipo === tipo && x.tramo >= t - tramos).reduce((a, x) => a + x.n, 0); if (n >= desde) L.push({ tipo, n, que, hacer }); }
  const dia = ahora() - 86400, cuentas = await contar(env, 'SELECT count(*) n FROM cuentas WHERE creada > ?', dia), mb = await tamano(env);
  if (cuentas >= 150) L.push({ tipo: 'cuentas', n: cuentas, que: 'Se crearon muchísimos perfiles en un día', hacer: 'Si no hiciste publicidad, pueden ser robots. Pon PAUSA en si y revisa.' });
  if (mb >= 400) L.push({ tipo: 'espacio', n: mb, que: 'La base de datos se está llenando (MB usados)', hacer: 'El plan gratis llega a 500 MB. Pasa al plan de pago o revisa qué la llena.' });
  const N = L.filter(x => !(U.get(x.tipo) > ahora() - SILENCIO)); if (!N.length) return []; console.warn({ event: 'ataque', senales: N.map(x => `${x.tipo}:${x.n}`).join(' ') });
  if (!await enviar(env, `Alerta en tu app: ${N[0].que[0].toLowerCase()}${N[0].que.slice(1)}`, `${N.map(x => `${x.que}\nVeces: ${x.n}\nQué hacer: ${x.hacer}`).join('\n\n')}\n\nNo se repite este aviso en 6 horas. Botón de emergencia: en Cloudflare, Settings, Variables and Secrets, crea PAUSA con el valor si. Nadie podrá entrar ni guardar hasta que la borres, y no se pierde nada.`, true)) return N; // no salió: lo intenta otra vez en 10 minutos
  await env.DB.batch(N.map(x => env.DB.prepare('INSERT INTO avisos (tipo, ultimo) VALUES (?, ?) ON CONFLICT (tipo) DO UPDATE SET ultimo = excluded.ultimo').bind(x.tipo, ahora()))); return N;
}
// cada lunes: un resumen corto. Sirve también para saber que los avisos siguen llegando
export async function resumen(env) {
  if (!env.DB) return; await tablas(env); const S = (await env.DB.prepare('SELECT tipo, sum(n) n FROM senales WHERE tramo >= ? GROUP BY tipo ORDER BY n DESC').bind(tramo() - 1008).all()).results; await env.DB.prepare('DELETE FROM senales WHERE tramo < ?').bind(tramo() - 144 * 90).run();
  await enviar(env, 'Resumen semanal de tu app', `Perfiles: ${await contar(env, 'SELECT count(*) n FROM cuentas')}\nViajes guardados: ${await contar(env, 'SELECT count(*) n FROM viajes WHERE datos IS NOT NULL')}\nMensajes de Escríbenos en la semana: ${await contar(env, "SELECT count(*) n FROM mensajes WHERE creado > datetime('now', '-7 days')")}\nBase de datos: ${await tamano(env)} MB\n\nSeñales de la semana:\n${S.map(x => `${REGLAS[x.tipo]?.[2] || x.tipo}: ${x.n}`).join('\n') || 'Ninguna'}\n\nSi un lunes no llega este resumen, revisa que los avisos sigan activos.`);
}
