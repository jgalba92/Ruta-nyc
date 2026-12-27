// Horario del día, orden de paradas y generador de itinerarios.
import { dist, isNJ, GATES, CROSS } from './router.js?v=4';

export const DOW = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number), t = new Date(y, m - 1, d + n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
export const dow = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).getDay(); };
export const fmt = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; const h = Math.floor(m / 60), k = String(m % 60).padStart(2, '0'); return `${h % 12 || 12}:${k} ${h < 12 ? 'a. m.' : 'p. m.'}`; };
export const dur = m => { m = Math.round(m); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };

export class Planner {
  constructor(cat, router) { this.C = cat; this.R = router; this.by = Object.fromEntries(cat.P.map(p => [p.id, p])); }
  // une la parada guardada con la ficha del catálogo
  full(s) { const p = s.p && this.by[s.p]; return p ? { ...p, ...s, id: s.id, n: s.n || p.n, m: s.m ?? p.m } : { g: [], t: 'v', m: 45, d: '', ...s }; }
  start(p) { return p.v?.[0] || p.ll; }
  end(p) { return p.v?.[0] || p.e || p.ll; }
  hours(p, date) {
    if (p.xd && date in p.xd) return p.xd[date];
    const w = dow(date); if (p.x?.includes(w)) return 0;
    return p.h ? p.h[w] || p.h['*'] || null : null;
  }
  leg(a, b, date, t, mode, extra = 0) {
    const A = isNJ(a), B = isNJ(b);
    if (A !== B) {
      const best = GATES.map(([n, g]) => ({ n, g, r: A ? this.R.route(g, b, date, t + CROSS, mode) : this.R.route(a, g, date, t, mode) })).sort((x, y) => x.r.min - y.r.min)[0];
      return { ...best.r, min: best.r.min + CROSS + extra, extra, nj: A ? 'in' : 'out', gate: best.n, gll: best.g };
    }
    const r = this.R.route(a, b, date, t, mode); return extra ? { ...r, min: r.min + extra, extra } : r; }
  schedule(trip, i) {
    const day = trip.days[i], date = addDays(trip.start, i), rows = [];
    let t = day.at ?? 540, cur = day.out !== false && trip.base ? trip.base.ll : null, prevV = null;
    for (const s of day.stops) {
      const p = this.full(s), row = { p, w: [] };
      if (cur) { row.leg = this.leg(cur, this.start(p), date, t, s.go, (p.t === 'a' ? p.v?.[1] || 0 : 0) + (prevV || 0)); t += row.leg.min; }
      row.arr = t; row.beg = t;
      if (s.fix != null) {
        const lead = s.lead ?? p.lead ?? 0;
        if (t > s.fix) row.w.push(['bad', `Llegas ${dur(t - s.fix)} tarde a tu reserva de las ${fmt(s.fix)}. Sal antes o quita una parada.`]);
        else if (t > s.fix - lead) row.w.push(['bad', `Llegas con ${dur(s.fix - t)} de margen y aquí conviene llegar ${lead} min antes.`]);
        else if (s.fix - t - lead > 45) row.w.push(['info', `Te quedan ${dur(s.fix - t - lead)} libres antes de esta parada.`]);
        row.beg = Math.max(t, s.fix);
      }
      const h = this.hours(p, date);
      if (h === 0) row.w.push(['bad', `Este día está cerrado (${DOW[dow(date)]}).`]);
      else if (h) {
        if (row.beg < h[0] * 60 - 5) row.w.push(['bad', `Abre a las ${fmt(h[0] * 60)}. Llegarías antes.`]);
        else if (row.beg >= h[1] * 60 - 10) row.w.push(['bad', `Cierra a las ${fmt(h[1] * 60)}.`]);
      }
      t = row.end = row.beg + p.m; cur = this.end(p); prevV = p.t === 'a' ? p.v?.[1] || 0 : 0;
      rows.push(row);
    }
    const o = { date, rows, end: t };
    if (rows.length && day.back !== false && trip.base && rows.at(-1).p.t !== 'a') { o.back = this.leg(cur, trip.base.ll, date, t, 'auto'); o.end = t + o.back.min; }
    o.travel = rows.reduce((a, r) => a + (r.leg?.min || 0), 0) + (o.back?.min || 0);
    return o;
  }
  optimize(trip, i) {
    const day = trip.days[i], n = day.stops.length, date = addDays(trip.start, i); if (n < 3) return null;
    const P = day.stops.map(s => this.full(s)), base = trip.base?.ll, hasOut = day.out !== false && base, hasBack = day.back !== false && base;
    const M = P.map(a => P.map(b => a === b ? 0 : this.leg(this.end(a), this.start(b), date, 780).min));
    const o = P.map(p => hasOut ? this.leg(base, this.start(p), date, 600).min : 0), k = P.map(p => hasBack ? this.leg(this.end(p), base, date, 1080).min : 0);
    const anchor = P.map((p, j) => p.t === 'a' || p.t === 'h' || (j === 0 && p.g?.includes('desayuno')));
    const cost = q => {
      let t = day.at ?? 540, c = 0;
      q.forEach((j, x) => {
        const m = x ? M[q[x - 1]][j] : o[j]; t += m; c += m;
        const p = P[j], s = day.stops[j];
        if (s.fix != null) { const due = s.fix - (s.lead ?? p.lead ?? 0); if (t > due) c += 60 + 6 * (t - due); else c += (due - t) * .15; t = Math.max(t, s.fix); }
        const h = this.hours(p, date);
        if (h) { if (t < h[0] * 60) { c += (h[0] * 60 - t) * .8; } if (t > h[1] * 60 - 15) c += 90; }
        t += p.m;
      });
      c += k[q.at(-1)];
      for (let a = 0; a < q.length; a++) if (anchor[q[a]]) for (let b = 0; b < q.length; b++) if ((a - b) * (q[a] - q[b]) < 0) c += 400;
      return c;
    };
    const improve = q => {
      let c = cost(q), go = true;
      while (go) {
        go = false;
        for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b) {
          const r = q.slice(); r.splice(b, 0, r.splice(a, 1)[0]); const d = cost(r); if (d < c - .5) { q = r; c = d; go = true; }
        }
        for (let a = 0; a < n - 1; a++) for (let b = a + 1; b < n; b++) {
          const r = [...q.slice(0, a), ...q.slice(a, b + 1).reverse(), ...q.slice(b + 1)]; const d = cost(r); if (d < c - .5) { q = r; c = d; go = true; }
        }
      }
      return [q, c];
    };
    const id = P.map((_, j) => j), c0 = cost(id);
    const nn = []; let left = id.slice(), at = null;
    while (left.length) { left.sort((x, y) => (at == null ? o[x] - o[y] : M[at][x] - M[at][y])); at = left.shift(); nn.push(at); }
    const [q, c] = [improve(id), improve(nn)].sort((x, y) => x[1] - y[1])[0];
    if (c > c0 - 3) return null;
    return q.map(j => day.stops[j]);
  }
  // para cada pendiente, el día y la parada que le quedan más cerca y en que esté abierto
  fit(trip, p) {
    let best = null; p = this.full(p);
    trip.days.forEach((d, i) => {
      if (this.hours(p, addDays(trip.start, i)) === 0) return;
      const seq = d.stops.map(s => this.full(s)).filter(s => s.t !== 'a' && s.t !== 'h');
      for (const s of seq) for (const ll of [s.v?.[0] || s.ll, s.e]) if (ll) { const m = dist(ll, p.ll) * 1.28; if (!best || m < best.m) best = { i, s, m }; }
    });
    if (trip.base) { const m = dist(trip.base.ll, p.ll) * 1.28; if (!best || m < best.m * .6) best = { i: best?.i ?? 0, s: { n: 'tu hotel' }, m, hotel: true }; }
    return best;
  }
  generate({ start, days, base, zones, likes, pace, free }) {
    const H = { suave: 300, normal: 420, intenso: 540 }[pace] || 420, used = new Set(), usedPl = new Set(), out = [];
    const open = (p, date) => this.hours(p, date) !== 0, okCost = p => !free || (p.t === 'c' ? p.c <= 1 : p.c === 0);
    const cen = pl => { const L = pl.p.map(i => this.by[i].ll); return [L.reduce((a, l) => a + l[0], 0) / L.length, L.reduce((a, l) => a + l[1], 0) / L.length]; };
    for (let i = 0; i < days; i++) {
      const date = addDays(start, i); let best = null;
      for (const pl of this.C.plans) {
        if (usedPl.has(pl.id) || pl.id === 'noche' || pl.id === 'lluvia') continue;
        const ps = pl.p.map(k => this.by[k]).filter(p => !used.has(p.id) && open(p, date) && okCost(p)); if (ps.length < 2) continue;
        let sc = ps.length * .4;
        if (likes.length) sc += 6 * ps.filter(p => p.g.some(g => likes.includes(g))).length / ps.length;
        if (zones.length && !zones.includes('hotel')) sc += zones.includes(pl.z) ? 12 - zones.indexOf(pl.z) * .1 : ps.some(p => zones.includes(p.z)) ? 5 : -8;
        if (base) { const km = dist(base.ll, cen(pl)) / 1000; sc -= km * (zones.includes('hotel') ? 1.6 : .12); }
        sc += { estatua: 1.5, parque: 1.5, dumbo: 1.4, postal: 1.2, chelsea: .9 }[pl.id] || 0;
        sc -= pl.p.length - ps.length;
        if (!best || sc > best.sc) best = { sc, pl, ps };
      }
      if (!best) { out.push({ stops: [] }); continue; }
      usedPl.add(best.pl.id); let ps = best.ps.slice(), c = cen(best.pl);
      const near = this.C.P.filter(p => !used.has(p.id) && !ps.includes(p) && p.t !== 'a' && p.m && open(p, date) && okCost(p) && dist(p.ll, c) < 1400)
        .map(p => [p, dist(p.ll, c) / 700 - (p.g.some(g => likes.includes(g)) ? 1.6 : 0)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
      if (!ps.some(p => p.t === 'c')) { const f = near.find(p => p.t === 'c'); if (f) ps.splice(Math.ceil(ps.length / 2), 0, f); }
      const sum = () => ps.reduce((a, p) => a + p.m + 14, 0);
      for (const p of near) { if (sum() + p.m > H) continue; if (ps.includes(p) || (p.t === 'c' && ps.filter(x => x.t === 'c').length >= 2) || !(likes.length ? p.g.some(g => likes.includes(g)) : true)) continue; ps.push(p); }
      while (sum() > H + 45 && ps.length > 2) { const j = ps.map((p, x) => [x, (p.g.some(g => likes.includes(g)) ? 2 : 0) + (p.g.includes('iconos') ? 1 : 0) + (p.t === 'c' && ps.filter(y => y.t === 'c').length === 1 ? 3 : 0) - p.m / 100]).sort((a, b) => a[1] - b[1])[0][0]; ps.splice(j, 1); }
      ps.forEach(p => used.add(p.id));
      out.push({ title: best.pl.n, at: 540, stops: ps.map(p => ({ p: p.id })) });
    }
    return out;
  }
}

// ---- enlace para compartir: todo el itinerario viaja en el propio enlace, sin servidor ----
const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const pipe = async (u, T) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(T)).arrayBuffer());
const packS = s => { const a = [s.p || [s.n, s.a || '', ...s.ll, s.t || 'v'], s.m ?? 0, s.fix ?? 0, s.note || 0, s.go || 0, s.p && s.n ? s.n : 0]; while (a.length > 1 && !a.at(-1)) a.pop(); return a.length === 1 && s.p ? s.p : a; };
const unS = (x, id) => { if (typeof x === 'string') return { id: id(), p: x }; const [w, m, fix, note, go, n] = x, o = { id: id() }; if (typeof w === 'string') o.p = w; else Object.assign(o, { n: w[0], a: w[1], ll: [w[2], w[3]], t: w[4] }); if (m) o.m = m; if (fix) o.fix = fix; if (note) o.note = note; if (go) o.go = go; if (n) o.n = n; return o; };
export async function pack(t) {
  const j = { i: t.id, n: t.name, s: t.start, b: t.base ? [t.base.n, t.base.a, ...t.base.ll] : 0, d: t.days.map(d => [d.title || 0, d.at ?? 540, (d.out === false ? 0 : 1) + (d.back === false ? 0 : 2), d.note || 0, d.stops.map(packS)]), g: (t.saved || []).map(packS) };
  return b64(await pipe(new TextEncoder().encode(JSON.stringify(j)), new CompressionStream('deflate-raw')));
}
export async function unpack(s, id) {
  const j = JSON.parse(new TextDecoder().decode(await pipe(un64(s), new DecompressionStream('deflate-raw'))));
  if (!/^\d{4}-\d\d-\d\d$/.test(j.s) || !Array.isArray(j.d)) throw new Error('formato');
  return { id: String(j.i || id()), name: String(j.n || 'Viaje'), start: j.s, base: j.b ? { n: j.b[0], a: j.b[1], ll: [+j.b[2], +j.b[3]] } : null, days: j.d.map(([title, at, f, note, st]) => ({ title: title || '', at, out: !!(f & 1), back: !!(f & 2), note: note || '', stops: st.map(x => unS(x, id)) })), saved: (j.g || []).map(x => unS(x, id)) };
}
