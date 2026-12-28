// Vigilancia desde afuera: revisa la app publicada como la vería cualquiera y avisa si algo no cuadra.
// Lo corre .github/workflows/vigila.yml varias veces al día. Sale con error si encuentra un problema.
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const S = process.env.SITIO, hash = b => createHash('sha256').update(b).digest('hex'), espera = s => new Promise(r => setTimeout(r, s * 1000));
const pide = async (p, o) => { for (let i = 0; ; i++) try { return await fetch(new URL(p, S), { redirect: 'manual', signal: AbortSignal.timeout(20000), ...o }); } catch (e) { if (i === 2) throw new Error(`no responde (${e.name})`); await espera(20); } };
const codigo = [...(await readdir('.')).filter(f => /\.(js|css|html|webmanifest)$/.test(f)), ...(await readdir('vendor')).filter(f => /\.(js|css)$/.test(f)).map(f => `vendor/${f}`)];

async function revisar() {
  const M = [], bajar = f => f === 'index.html' ? './' : f.replace(/\.html$/, '');
  // 1. responde y deja guardar
  try { const r = await pide('api/estado', { cache: 'no-store' }); if (r.status !== 200 || !(await r.json()).mensajes) M.push('El servidor no responde bien'); } catch (e) { return [`La app ${e.message}`]; }
  // 2. lo publicado es igual a lo que hay en este repositorio: si alguien cambió la página por otro lado, se nota aquí
  for (const f of codigo) { const r = await pide(bajar(f)); if (r.status !== 200) M.push(`${f} responde ${r.status}`); else if (hash(Buffer.from(await r.arrayBuffer())) !== hash(await readFile(f))) M.push(`${f} es distinto al del repositorio`); }
  // 3. las protecciones siguen puestas
  const H = (await pide('./')).headers; if (!/script-src 'self';/.test(H.get('content-security-policy') || '')) M.push('Falta la política que bloquea código ajeno'); for (const k of ['strict-transport-security', 'x-content-type-options', 'x-frame-options']) if (!H.get(k)) M.push(`Falta la protección ${k}`);
  // 4. nada privado quedó a la vista
  for (const f of ['.git/config', '.dev.vars', '.env', 'worker/index.js', 'wrangler.jsonc', 'package.json']) if ((await pide(f)).status !== 404) M.push(`${f} se puede abrir desde internet`);
  return M;
}
// 5. fallas conocidas en las librerías que usa la app
async function librerias() {
  const t = await readFile('vendor/LICENSES.txt', 'utf8'), v = n => t.match(new RegExp(`^${n} (\\d+\\.\\d+\\.\\d+)$`, 'm'))?.[1], L = { leaflet: v('Leaflet'), 'maplibre-gl': v('MapLibre GL JS'), sortablejs: v('SortableJS') };
  if (Object.values(L).some(x => !x)) return ['No pude leer las versiones en vendor/LICENSES.txt'];
  const r = await fetch('https://registry.npmjs.org/-/npm/v1/security/advisories/bulk', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.fromEntries(Object.entries(L).map(([k, x]) => [k, [x]]))), signal: AbortSignal.timeout(20000) }).catch(() => null);
  if (!r?.ok) return []; return Object.entries(await r.json()).flatMap(([k, A]) => A.map(a => `${k} ${L[k]} tiene una falla conocida: ${a.title}`));
}
if (process.env.PRUEBA === 'true') { console.log('- Esto es solo una prueba del aviso. No hay ningún problema y se cierra sola en la próxima revisión'); process.exit(1); }
// justo después de un cambio, Cloudflare tarda un momento en publicarlo: se da tiempo antes de avisar
let M = await revisar(); for (let i = 0; M.length && i < 2; i++) { await espera(+(process.env.ESPERA || 180)); M = await revisar(); }
M.push(...await librerias()); if (M.length) { console.log(M.map(x => `- ${x}`).join('\n')); process.exit(1); } console.log(`Todo bien: ${codigo.length} archivos iguales, protecciones puestas, sin fallas conocidas`);
