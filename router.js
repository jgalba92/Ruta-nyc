// Rutas de metro calculadas en el navegador con el GTFS oficial de la MTA.
// Devuelve estación de origen, línea, dirección, destino y transbordos.
const rad = Math.PI / 180;
export function dist(a, b) {
  const x = (b[1] - a[1]) * rad * Math.cos(((a[0] + b[0]) / 2) * rad), y = (b[0] - a[0]) * rad;
  return Math.hypot(x, y) * 6371000;
}
const WALK = 75;            // metros por minuto
export const walkMin = (a, b) => (dist(a, b) * 1.28) / WALK;   // 1.28 compensa la cuadrícula

// lado oeste del Hudson: el metro no llega, hay que cruzar en PATH, tren o bus
const HUD = [[40.49, -74.3], [40.6, -74.22], [40.645, -74.2], [40.651, -74.03], [40.7, -74.028], [40.76, -74.008], [40.82, -73.968], [40.88, -73.932], [40.95, -73.905]];
export function isNJ([la, lo]) {
  if (la > 40.685 && la < 40.703 && lo > -74.05 && lo < -74.036) return false;
  for (let i = 0; i < HUD.length - 1; i++) { const [a, x] = HUD[i], [b, y] = HUD[i + 1]; if (la >= a && la <= b) return lo < x + (y - x) * (la - a) / (b - a); }
  return lo < -74.26;
}
export const GATES = [['World Trade Center', [40.71154, -74.01142]], ['33 St con 6th Ave', [40.7491, -73.9882]]];
export const CROSS = 25;

export function nyEpoch(date, min) {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, 0, min);
  const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
    .formatToParts(new Date(guess)).reduce((o, x) => (o[x.type] = +x.value, o), {});
  const off = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - guess;
  return (guess - off) / 1000;
}

export class Router {
  constructor(net, closures = []) {
    this.net = net; this.S = net.S; this.closures = closures; this.alerts = [];
    this.pats = net.P.map(([sv, r, d, h, s, t, hw, w, x]) => ({ sv, r, d, h, s, t, hw, w, x }));
    this.tr = {}; for (const [a, b, t] of net.T) (this.tr[a] ||= []).push([b, t / 60]);
    this.memo = new Map();
  }
  service(date) {
    const h = this.net.hol[date.replaceAll('-', '')]; if (h) return h;
    const [y, m, d] = date.split('-').map(Number), w = new Date(y, m - 1, d).getDay();
    return w === 0 ? 'U' : w === 6 ? 'S' : 'W';
  }
  setAlerts(list) { this.alerts = list; this.memo.clear(); }
  // paradas y líneas sin servicio a esa hora, según avisos planeados de la MTA y cierres conocidos
  blocked(date, min) {
    const t = nyEpoch(date, min), B = { stop: new Set(), route: new Set(), any: new Set() };
    for (const a of this.alerts) {
      if (!a.on.some(([s, e]) => t >= s && t <= e)) continue;
      if (/Stops Skipped/i.test(a.type)) for (const [r, s, d] of a.ent) if (s) { if (d == null) { B.stop.add(r + s + 0); B.stop.add(r + s + 1); } else B.stop.add(r + s + d); }
      if (/No Scheduled Service/i.test(a.type)) for (const [r, s] of a.ent) if (!s) B.route.add(r);
    }
    for (const c of this.closures) if (c.d === date && min >= c.f && min <= c.to) c.s.forEach(s => B.any.add(s));
    return B;
  }
  near(ll) {
    const all = Object.entries(this.S).map(([id, s]) => [id, dist(ll, [s[1], s[2]])]).sort((a, b) => a[1] - b[1]);
    const c = all.filter(x => x[1] < 1300).slice(0, 14);
    return (c.length ? c : all.slice(0, 3)).map(([id, m]) => [id, (m * 1.28) / WALK]);
  }
  route(from, to, date, min = 720, mode = 'auto') {
    const slot = Math.floor(min / 30), key = [from, to, date, slot, mode].join('|');
    if (this.memo.has(key)) return this.memo.get(key);
    const w = walkMin(from, to), walk = { mode: 'walk', min: Math.max(1, Math.round(w)), m: Math.round(dist(from, to) * 1.28), rides: [] };
    let out = walk;
    if (mode !== 'walk' && (w > 13 || mode === 'metro')) {
      const r = this.search(from, to, date, min);
      if (r && (mode === 'metro' || r.cost < w - 2)) out = r;
    }
    if (out === walk && w > 75) out = { ...walk, far: true };
    if (this.memo.size > 4000) this.memo.clear();
    this.memo.set(key, out); return out;
  }
  search(from, to, date, min) {
    const sv = this.service(date), B = this.blocked(date, min), hr = min / 60;
    const pats = this.pats.filter(p => p.sv === sv && !B.route.has(p.r) && hr >= p.w[0] - .4 && hr <= p.w[1] + 1.2);
    const no = (p, s) => B.any.has(s) || B.stop.has(p.r + s + p.d);
    let lab = {}; const best = {};
    for (const [s, m] of this.near(from)) lab[s] = best[s] = { c: m + 2, a: m, s };
    const egress = new Map(this.near(to)); let fin = null;
    const done = l => { const e = egress.get(l.s); if (e == null) return; const c = l.c + e + 1; if (!fin || c < fin.c) fin = { c, l, e }; };
    for (let k = 0; k < 4; k++) {
      const nx = {};
      for (const p of pats) {
        let on = null;
        for (let i = 0; i < p.s.length; i++) {
          const s = p.s[i], ok = !no(p, s);
          if (on && i) {
            on.c += p.t[i - 1] / 60;
            if (ok && on.c < Math.min(best[s]?.c ?? 1e9, nx[s]?.c ?? 1e9) - .01) nx[s] = { c: on.c, s, p, i: on.i, j: i, prev: on.l };
          }
          const l = lab[s];
          if (ok && l && (!l.p || l.p.r !== p.r)) {
            const c = l.c + Math.min(p.hw / 2, 10) + (k ? 3 : 0);
            if (!on || c < on.c) on = { c, l, i };
          }
        }
      }
      for (const s in nx) if (!best[s] || nx[s].c < best[s].c) best[s] = nx[s];
      const ft = {};
      for (const s in nx) for (const [b, t] of this.tr[s] || []) {
        const c = nx[s].c + t; if (c < Math.min(best[b]?.c ?? 1e9, ft[b]?.c ?? 1e9) - .01) ft[b] = { c, s: b, foot: s, t, prev: nx[s] };
      }
      for (const s in ft) { best[s] = ft[s]; nx[s] = ft[s]; }
      Object.values(nx).forEach(done);
      lab = nx; if (!Object.keys(nx).length) break;
    }
    if (!fin) return null;
    const rides = []; let l = fin.l, first;
    while (l) {
      if (l.p) rides.unshift(this.ride(l, pats, no));
      else if (l.foot) rides.unshift({ foot: true, from: l.foot, to: l.s, min: Math.round(l.t) });
      else first = l;
      l = l.prev;
    }
    while (rides.length && rides.at(-1).foot) rides.pop();
    const real = rides.filter(r => !r.foot); if (!real.length) return null;
    return { mode: 'metro', min: Math.round(fin.c), cost: fin.c, in: Math.max(1, Math.round(first.a)), out: Math.max(1, Math.round(fin.e)), rides: real, date, at: min, sv };
  }
  ride(l, pats, no) {
    const { p, i, j } = l, a = p.s[i], b = p.s[j], t = p.t.slice(i, j).reduce((x, y) => x + y, 0) / 60;
    const alt = new Set();
    for (const q of pats) {
      if (q.r === p.r || no(q, a) || no(q, b)) continue;
      const x = q.s.indexOf(a), y = q.s.indexOf(b);
      if (x >= 0 && y > x && q.hw <= 20 && q.t.slice(x, y).reduce((m, n) => m + n, 0) / 60 <= t + 3) alt.add(q.r);
    }
    return { r: p.r, d: p.d, head: p.h, from: a, to: b, min: Math.max(1, Math.round(t)), n: j - i, stops: p.s.slice(i, j + 1), alt: [...alt], hw: p.hw };
  }
  // avisos que tocan un viaje: misma línea, a esa hora, y si el aviso nombra estaciones, alguna del tramo
  warn(leg) {
    if (leg.mode !== 'metro') return [];
    const t = nyEpoch(leg.date, leg.at), out = [];
    for (const a of this.alerts) {
      if (!a.on.some(([s, e]) => t >= s - 1800 && t <= e)) continue;
      if (/Sunday Schedule|Extra Service|Saturday Schedule/i.test(a.type)) continue;
      let hit = false, lines = new Set();
      for (const r of leg.rides) for (const [ar, s, d] of a.ent) {
        if (ar !== r.r) continue;
        if (!s) { hit = true; lines.add(ar); }
        else if (r.stops.includes(s) && (d == null || d === r.d)) { hit = true; lines.add(ar); }
      }
      if (hit) out.push({ ...a, lines: [...lines] });
    }
    const seen = new Set(); return out.filter(a => !seen.has(a.text) && seen.add(a.text));
  }
}

export function parseAlerts(j, now = Date.now() / 1000) {
  const en = x => (x?.translation || []).find(t => t.language === 'en')?.text || '';
  return (j.entity || []).filter(e => e.alert).map(({ alert: a }) => ({
    type: a['transit_realtime.mercury_alert']?.alert_type || '',
    text: en(a.header_text), more: en(a.description_text),
    on: (a.active_period || []).map(p => [p.start || 0, p.end || Math.max(now, p.start || 0) + 10800]),
    ent: (a.informed_entity || []).map(i => [i.route_id?.replace(/X$/, ''), i.stop_id || null, i.direction_id ?? null]).filter(e => e[0])
  }));
}
