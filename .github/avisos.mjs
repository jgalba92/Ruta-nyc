// Copia los avisos del metro que publica la MTA en data/alerts.json. Lo corre .github/workflows/avisos.yml una vez al día.
// La app lee esta copia porque las condiciones de la MTA no permiten que una app consulte sus servidores directamente.
import { readFile, writeFile } from 'node:fs/promises';

const URL = 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/camsys%2Fsubway-alerts.json', OUT = 'data/alerts.json';
const r = await fetch(URL, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(`La MTA respondió ${r.status}`);
const j = await r.json(), at = +j.header?.timestamp, en = x => (x?.translation || []).find(t => t.language === 'en')?.text || '';
if (!(at > 1.7e9) || !Array.isArray(j.entity)) throw new Error('La MTA cambió el formato');

const alerts = [];
for (const { alert: a } of j.entity) {
  if (!a) continue; const type = a['transit_realtime.mercury_alert']?.alert_type || ''; if (/Extra Service|Station Notice|Boarding Change/i.test(type)) continue;
  // un aviso sin hora de fin es del momento: se da por vigente tres horas
  const on = (a.active_period || []).map(p => [+p.start || 0, +p.end || at + 10800]).filter(p => p[1] > at);
  const ent = (a.informed_entity || []).filter(i => i.route_id).map(i => [String(i.route_id).replace(/X$/, ''), i.stop_id || null, i.direction_id ?? null]);
  if (on.length && ent.length) alerts.push({ type, text: en(a.header_text), on, ent });
}
const old = JSON.parse(await readFile(OUT, 'utf8'));
if (at <= old.at) { console.log('Ya estaba al día'); process.exit(0); }
if (alerts.length < 5) throw new Error(`Llegaron solo ${alerts.length} avisos, se deja la copia anterior`);
await writeFile(OUT, JSON.stringify({ at, alerts })); console.log(`${alerts.length} avisos, ${new Date(at * 1000).toISOString()}`);
