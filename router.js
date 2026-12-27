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

// crear el formato de fecha es lo más caro de esta cuenta, así que se reutiliza
const NYF = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
export function nyEpoch(date, min) {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, 0, min);
  const p = NYF.formatToParts(new Date(guess)).reduce((o, x) => (o[x.type] = +x.value, o), {});
  const off = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - guess;
  return (guess - off) / 1000;
}

export class Router {
  constructor(net, closures = []) {
    this.net = net; this.S = net.S; this.closures = closures; this.alerts = [];
    // estaciones por número: buscar en listas es mucho más rápido que por nombre
    this.ids = Object.keys(this.S); const N = this.ids.length, ix = this.ix = Object.fromEntries(this.ids.map((s, i) => [s, i])); this.xy = this.ids.map(s => [this.S[s][1], this.S[s][2]]);
    this.pats = net.P.map(([sv, r, d, h, s, t, hw, w, x]) => ({ sv, r, d, h, s, t, hw, w, x, q: Int16Array.from(s, a => ix[a] ?? -1) }));
    this.tr = Array.from({ length: N }, () => []); for (const [a, b, t] of net.T) if (a in ix && b in ix) this.tr[ix[a]].push([ix[b], t / 60]);
    this.memo = new Map(); this.nearM = new Map(); this.ctxM = new Map();
  }
  service(date) {
    const h = this.net.hol[date.replaceAll('-', '')]; if (h) return h;
    const [y, m, d] = date.split('-').map(Number), w = new Date(y, m - 1, d).getDay();
    return w === 0 ? 'U' : w === 6 ? 'S' : 'W';
  }
  setAlerts(list) { this.alerts = list; this.memo.clear(); this.ctxM.clear(); }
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
    const k = ll[0] + ',' + ll[1]; let v = this.nearM.get(k); if (v) return v;
    const all = this.xy.map((p, i) => [i, dist(ll, p)]).sort((a, b) => a[1] - b[1]), c = []; for (const x of all) { if (x[1] >= 1300 || c.length === 14) break; c.push(x); }
    v = (c.length ? c : all.slice(0, 3)).map(([i, m]) => [i, (m * 1.28) / WALK]); if (this.nearM.size > 3000) this.nearM.clear(); this.nearM.set(k, v); return v;
  }
  // lo que está en servicio en cada media hora: líneas, paradas abiertas y qué líneas pasan por cada estación
  ctx(date, slot) {
    const k = date + slot; let v = this.ctxM.get(k); if (v) return v;
    const min = slot * 30 + 15, sv = this.service(date), B = this.blocked(date, min), hr = min / 60, L = this.pats.filter(p => p.sv === sv && !B.route.has(p.r) && hr >= p.w[0] - .4 && hr <= p.w[1] + 1.2), at = this.ids.map(() => []);
    const ok = L.map(p => Uint8Array.from(p.s, s => B.any.has(s) || B.stop.has(p.r + s + p.d) ? 0 : 1)); L.forEach((p, n) => p.q.forEach((s, i) => { if (s >= 0 && at[s].at(-1)?.[0] !== n) at[s].push([n, i]); }));
    v = { L, ok, at, sv }; if (this.ctxM.size > 260) this.ctxM.clear(); this.ctxM.set(k, v); return v;
  }
  route(from, to, date, min = 720, mode = 'auto') {
    const slot = Math.floor(min / 30), key = [from, to, date, slot, mode].join('|');
    if (this.memo.has(key)) return this.memo.get(key);
    const w = walkMin(from, to), walk = { mode: 'walk', min: Math.max(1, Math.round(w)), m: Math.round(dist(from, to) * 1.28), rides: [] };
    let out = walk;
    if (mode !== 'walk' && (w > 13 || mode === 'metro')) {
      const r = this.search(from, to, date, min, mode === 'metro' ? 1e9 : w - 2);
      if (r && (mode === 'metro' || r.cost < w - 2)) out = r;
    }
    if (out === walk && w > 75) out = { ...walk, far: true };
    if (this.memo.size > 12000) this.memo.clear();
    this.memo.set(key, out); return out;
  }
  // max: si llegar en metro cuesta más que eso no interesa, y se deja de buscar antes
  search(from, to, date, min, max = 1e9) {
    const { L, ok, at, sv } = this.ctx(date, Math.floor(min / 30)), N = this.ids.length, best = new Array(N), egress = new Map(this.near(to)), bc = new Float64Array(N).fill(1e9), nc = new Float64Array(N); let lab = new Array(N), T = [], fin = null, top = max - 1;
    for (const [s, m] of this.near(from)) { lab[s] = best[s] = { c: m + 2, a: m, s }; bc[s] = m + 2; T.push(s); }
    const from0 = new Int16Array(L.length);
    for (let k = 0; k < 4 && T.length; k++) {
      const nx = new Array(N), U = [], set = (s, l) => { if (!nx[s]) U.push(s); nx[s] = l; nc[s] = l.c; }; nc.fill(1e9);
      from0.fill(-1); for (const s of T) for (const [n, i] of at[s]) if (from0[n] < 0 || i < from0[n]) from0[n] = i;
      for (let n = 0; n < L.length; n++) {
        if (from0[n] < 0) continue; const p = L[n], q = p.q, o = ok[n], wait = Math.min(p.hw / 2, 10) + (k ? 3 : 0); let c = 0, l0 = null, i0 = 0;
        for (let i = from0[n]; i < q.length; i++) {
          const s = q[i]; if (s < 0) continue;
          if (l0) { c += p.t[i - 1] / 60; if (o[i] && c < top && c < bc[s] - .01 && c < nc[s] - .01) set(s, { c, s, p, i: i0, j: i, prev: l0 }); }
          const l = lab[s]; if (o[i] && l && (!l.p || l.p.r !== p.r) && (!l0 || l.c + wait < c)) { c = l.c + wait; l0 = l; i0 = i; }
        }
      }
      for (const s of U) if (nc[s] < bc[s]) { best[s] = nx[s]; bc[s] = nc[s]; }
      const ft = new Map(); for (const s of U) for (const [b, t] of this.tr[s]) { const c = nx[s].c + t; if (c < top && c < Math.min(bc[b], ft.get(b)?.c ?? 1e9) - .01) ft.set(b, { c, s: b, foot: s, t, prev: nx[s] }); }
      for (const [s, l] of ft) { best[s] = l; bc[s] = l.c; set(s, l); }
      for (const s of U) { const e = egress.get(s); if (e == null) continue; const c = nx[s].c + e + 1; if (!fin || c < fin.c) { fin = { c, l: nx[s], e }; top = Math.min(top, c - 1); } }
      lab = nx; T = U;
    }
    if (!fin) return null;
    const rides = []; let l = fin.l, first;
    while (l) {
      if (l.p) rides.unshift(this.ride(l, L, ok, at));
      else if (l.foot != null) rides.unshift({ foot: true, from: this.ids[l.foot], to: this.ids[l.s], min: Math.round(l.t) });
      else first = l;
      l = l.prev;
    }
    while (rides.length && rides.at(-1).foot) rides.pop();
    const real = rides.filter(r => !r.foot); if (!real.length) return null;
    return { mode: 'metro', min: Math.round(fin.c), cost: fin.c, in: Math.max(1, Math.round(first.a)), out: Math.max(1, Math.round(fin.e)), rides: real, date, at: min, sv };
  }
  ride(l, L, ok, at) {
    const { p, i, j } = l, a = p.s[i], b = p.s[j], t = p.t.slice(i, j).reduce((x, y) => x + y, 0) / 60;
    const alt = new Set();
    for (const [n] of at[p.q[i]]) {
      const q = L[n]; if (q.r === p.r) continue;
      const x = q.s.indexOf(a), y = q.s.indexOf(b);
      if (x >= 0 && y > x && ok[n][x] && ok[n][y] && q.hw <= 20 && q.t.slice(x, y).reduce((m, n) => m + n, 0) / 60 <= t + 3) alt.add(q.r);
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
