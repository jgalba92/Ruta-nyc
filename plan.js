// Horario del día, orden de paradas y generador de itinerarios.
import { dist, isNJ, GATES, CROSS } from './router.js?v=6';

// comidas: ventana de inicio [desde, hasta], hora ideal y desde cuándo tiene sentido sentarse
export const MEAL = { desayuno: { a: 360, z: 660, ideal: 540, min: 0 }, almuerzo: { a: 660, z: 930, ideal: 765, min: 705 }, antojo: { a: 930, z: 1020, ideal: 960, min: 930 }, cena: { a: 1020, z: 1350, ideal: 1140, min: 1080 } };
export const WANT = [[], ['almuerzo'], ['almuerzo', 'cena'], ['desayuno', 'almuerzo', 'cena'], ['desayuno', 'almuerzo', 'antojo', 'cena']];
export const mealAt = m => Object.keys(MEAL).find(k => m < MEAL[k].z) || 'cena';
const SWEET = /cafe|coffee|bakery|ice cream|dessert|donut|pastry|chocolate|confectionery|juice|\btea\b/, MORN = /breakfast|bagel|diner|cafe|coffee|bakery|pancake|deli/, BARS = /^(bar|pub)$/, CHAIN = /chipotle|dunkin|starbucks|mcdonald|^subway|burger king|wendy|taco bell|^kfc|domino|pret a manger|popeyes|five guys|panera|capital one|sweetgreen|chick-fil|pizza hut|papa john|pain quotidien|au bon pain|tim hortons|7-eleven|applebee|olive garden|tgi |denny|pronto pizza|just salad|chopt|dos toros|gregorys/i;

export const DOW = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number), t = new Date(y, m - 1, d + n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
export const dow = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).getDay(); };
export const fmt = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; const h = Math.floor(m / 60), k = String(m % 60).padStart(2, '0'); return `${h % 12 || 12}:${k} ${h < 12 ? 'a. m.' : 'p. m.'}`.replace(/ /g, '\u00a0'); };
export const dur = m => { m = Math.round(m); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };

export class Planner {
  constructor(cat, router) { this.C = cat; this.R = router; this.by = Object.assign(Object.create(null), Object.fromEntries(cat.P.map(p => [p.id, p]))); }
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
      } else if (s.eat && MEAL[s.eat] && t < MEAL[s.eat].min) {
        row.beg = MEAL[s.eat].min;
        if (row.beg - t > 45) row.w.push(['info', `Tienen ${dur(row.beg - t)} libres antes de ${s.eat === 'almuerzo' ? 'almorzar' : s.eat === 'cena' ? 'cenar' : 'esta parada'}.`]);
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
        else if (s.eat && MEAL[s.eat]) { const e = MEAL[s.eat]; if (t < e.min) { c += (e.min - t) * .25; t = e.min; } if (t > e.z) c += (t - e.z) * 3; }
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
  // qué comidas del día ya están cubiertas por una parada a esa hora
  meals(trip, i, S = this.schedule(trip, i)) {
    const d = trip.days[i], n = d.meals ?? trip.meals ?? 3, all = WANT[n] || [], ok = {}, go = d.at ?? 540, leaves = S.rows.length && (d.back === false || S.rows.at(-1).p.t === 'a');
    // un día que empieza a las 2 p. m. no necesita desayuno, y uno que termina en el aeropuerto a las 3 no necesita cena
    const want = all.filter(m => go < MEAL[m].z - 30 && !(leaves && S.end < MEAL[m].min));
    S.rows.forEach((r, j) => { if (r.p.t !== 'c') return; const e = d.stops[j].eat, m = MEAL[e] ? e : mealAt(r.beg); if (e || r.p.m >= 30 || m === 'antojo') ok[m] = true; });
    return { n, want, late: all.filter(m => go >= MEAL[m].z - 30), early: all.filter(m => leaves && S.end < MEAL[m].min), have: want.filter(m => ok[m]), miss: want.filter(m => !ok[m]) };
  }
  // sitios para comer cerca de un punto, abiertos a esa hora; primero los imperdibles de la persona
  foods(trip, ll, meal, date, min, extra = [], skip = new Set()) {
    const used = new Set(trip.days.flatMap(d => d.stops.map(s => s.p || s.n))), saved = new Set((trip.saved || []).map(s => s.p || s.n));
    const own = (trip.saved || []).filter(s => !s.p).map(s => this.full(s)).filter(p => p.t === 'c');
    const fits = p => { const g = (p.g || []).join(' '), k = p.k || '', sweet = /postre/.test(g) || SWEET.test(k), am = /desayuno/.test(g) || MORN.test(k); return meal === 'desayuno' ? am : meal === 'antojo' ? sweet : !sweet && !BARS.test(k) && (p.m ?? 50) >= 25; };
    return [...this.C.P.filter(p => p.t === 'c'), ...own, ...extra].map(p => {
      const id = this.by[p.id] ? p.id : p.n, m = dist(p.ll, ll) * 1.28 / 75;
      if (used.has(id) || skip.has(id) || m > (saved.has(id) ? 22 : 16) || !fits(p)) return null;
      const h = this.hours(p, date); if (h === 0 || (h && (min < h[0] * 60 || min > h[1] * 60 - 40))) return null;
      return [p, m - (saved.has(id) ? 12 : 0) - (this.by[p.id] ? 6 : 0) + (CHAIN.test(p.n) ? 9 : 0)];
    }).filter(Boolean).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  }
  // opciones para una comida, cada una puesta donde menos estorba y sin hacer llegar tarde a ninguna reserva
  mealOptions(trip, i, meal, mk, extra = []) {
    const d = trip.days[i], date = addDays(trip.start, i), S = this.schedule(trip, i), M = MEAL[meal], bad = S.rows.reduce((a, r) => a + r.w.filter(w => w[0] === 'bad').length, 0), base = trip.base?.ll;
    const best = {}, n = d.stops.length;
    for (let k = 0; k <= n; k++) {
      const prev = S.rows[k - 1], next = S.rows[k], t0 = prev ? prev.end : d.at ?? 540;
      if (next?.p.t === 'a' && meal === 'cena') { /* antes del aeropuerto sí se puede */ } else if (prev?.p.t === 'a') continue;
      if (meal !== 'desayuno' && (t0 > M.z || (t0 < M.a - 100 && k < n))) continue;
      if (meal === 'desayuno' && k > 1) break;
      const late = t0 < M.min - 60 && base && !next, near = late ? base : prev ? this.end(prev.p) : next ? (base || this.start(next.p)) : base; if (!near) continue;
      for (const at of new Set([near, next ? this.start(next.p) : near])) for (const p of this.foods(trip, at, meal, date, Math.max(t0, M.min || t0), extra).slice(0, 6)) {
        const s = { ...mk(p), eat: meal }; if (this.full(s).m < 30 && meal !== 'antojo') s.m = 30;
        for (const back of meal === 'desayuno' ? [0, 45, 75, 105] : [0]) {
          const go = (d.at ?? 540) - back; if (go < 390) break;
          const T = { ...trip, days: trip.days.map((x, q) => q === i ? { ...d, at: go, stops: [...d.stops.slice(0, k), s, ...d.stops.slice(k)] } : x) }, Z = this.schedule(T, i), me = Z.rows[k];
          const b = Z.rows.reduce((a, r) => a + r.w.filter(w => w[0] === 'bad').length, 0); if (b > bad || me.beg >= M.z || me.beg < M.a || Z.rows.some((r, q) => { const e = MEAL[T.days[i].stops[q].eat]; return e && r.beg > e.z + 15; })) continue;
          const saved = (trip.saved || []).some(x => (x.p || x.n) === (s.p || s.n)), c = Math.abs(me.beg - M.ideal) / 14 + (Z.travel - S.travel) + back / 12 + Math.max(0, (me.leg?.min || 0) - 20) / 3 - (saved ? 9 : 0) - (s.p ? 3 : 0) + (CHAIN.test(p.n) && !saved ? 9 : 0);
          const id = s.p || s.n; if (!best[id] || c < best[id].c) best[id] = { c, k, s, at: go, p, beg: me.beg, leg: me.leg, prev }; break;
        }
      }
    }
    return Object.values(best).sort((a, b) => a.c - b.c).filter((x, _, L) => x.c < L[0].c + 25);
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
  generate({ start, days, base, zones, likes, pace, free, must = [], meals = 3 }) {
    const H = { suave: 300, normal: 420, intenso: 540 }[pace] || 420, used = new Set(), usedPl = new Set(), out = [];
    const open = (p, date) => this.hours(p, date) !== 0, okCost = p => !free || (p.t === 'c' ? p.c <= 1 : p.c === 0);
    const mustId = new Set(must.map(p => p.id).filter(k => this.by[k])), isMust = p => mustId.has(p.id);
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
        for (const m of must) if (!used.has(m.id)) sc += pl.p.includes(m.id) ? 9 : dist(m.ll, cen(pl)) < 1300 ? 6 : 0;
        if (!best || sc > best.sc) best = { sc, pl, ps };
      }
      if (!best) { out.push({ stops: [] }); continue; }
      usedPl.add(best.pl.id); let ps = best.ps.slice(), c = cen(best.pl);
      const near = this.C.P.filter(p => !used.has(p.id) && !ps.includes(p) && p.t !== 'a' && p.m && open(p, date) && okCost(p) && dist(p.ll, c) < 1400)
        .map(p => [p, dist(p.ll, c) / 700 - (p.g.some(g => likes.includes(g)) ? 1.6 : 0)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
      if (!meals) ps = ps.filter(p => p.t !== 'c' || isMust(p));
      else if (!ps.some(p => p.t === 'c')) { const f = near.find(p => p.t === 'c'); if (f) ps.splice(Math.ceil(ps.length / 2), 0, f); }
      const sum = () => ps.reduce((a, p) => a + p.m + 14, 0);
      for (const p of near) { if (sum() + p.m > H) continue; if (ps.includes(p) || (p.t === 'c' && ps.filter(x => x.t === 'c').length >= Math.min(2, meals)) || !(likes.length ? p.g.some(g => likes.includes(g)) : true)) continue; ps.push(p); }
      while (sum() > H + 45 && ps.length > 2) { const j = ps.map((p, x) => [x, (p.g.some(g => likes.includes(g)) ? 2 : 0) + (p.g.includes('iconos') ? 1 : 0) + (p.t === 'c' && ps.filter(y => y.t === 'c').length === 1 ? 3 : 0) + (isMust(p) ? 99 : 0) - p.m / 100]).sort((a, b) => a[1] - b[1])[0][0]; ps.splice(j, 1); }
      ps.forEach(p => used.add(p.id));
      out.push({ title: best.pl.n, at: 540, stops: ps.map(p => ({ p: p.id })) });
    }
    // lo que no se quieren perder entra siempre: al día más cercano en que esté abierto, y si no cabe sale otra cosa
    const keep = new Set(must.map(p => this.by[p.id] ? p.id : p.n)), idOf = s => s.p || s.n;
    for (const m of must) {
      const id = this.by[m.id] ? m.id : m.n; if (out.some(d => d.stops.some(s => idOf(s) === id))) continue;
      let b = null; out.forEach((d, i) => { if (!open(m, addDays(start, i))) return; const L = d.stops.map(s => this.full(s)), near = L.length ? Math.min(...L.map(p => dist(p.ll, m.ll))) : base ? dist(base.ll, m.ll) : 0, load = L.reduce((a, p) => a + p.m + 14, 0), c = near / 90 + Math.max(0, load + m.m - H) / 12; if (!b || c < b.c) b = { c, i }; });
      const d = out[b?.i ?? 0]; if (!d) continue; d.stops.push(this.by[m.id] ? { p: m.id } : { n: m.n, a: m.a, ll: m.ll, t: m.t || 'v', m: m.m ?? 60 }); if (!d.title) d.title = m.n;
      while (d.stops.reduce((a, s) => a + this.full(s).m + 14, 0) > H + 60) { const j = d.stops.findLastIndex(s => !keep.has(idOf(s)) && this.full(s).t !== 'c'); if (j < 0) break; d.stops.splice(j, 1); }
    }
    return out;
  }
}

// ---- enlace para compartir: todo el itinerario viaja en el propio enlace, sin servidor ----
const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
// con tope: un enlace alterado podría inflarse hasta llenar la memoria del teléfono
const pipe = async (u, T, max = 2e6) => { const rd = new Blob([u]).stream().pipeThrough(T).getReader(), L = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; if ((n += value.length) > max) { rd.cancel(); throw new Error('muy grande'); } L.push(value); } const o = new Uint8Array(n); let i = 0; for (const c of L) { o.set(c, i); i += c.length; } return o; };
export const okDate = s => { if (!/^20\d\d-\d\d-\d\d$/.test(s)) return false; const d = new Date(s + 'T12:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === s; };
const EAT = [0, ...Object.keys(MEAL)];
const packS = s => { const a = [s.p || [s.n, s.a || '', ...s.ll, s.t || 'v'], s.m ?? 0, s.fix ?? 0, s.note || 0, s.go || 0, s.p && s.n ? s.n : 0, Math.max(0, EAT.indexOf(s.eat || 0))]; while (a.length > 1 && !a.at(-1)) a.pop(); return a.length === 1 && s.p ? s.p : a; };
const unS = (x, id) => { if (typeof x === 'string') return { id: id(), p: x }; const [w, m, fix, note, go, n, e] = x, o = { id: id() }; if (typeof w === 'string') o.p = w; else Object.assign(o, { n: w[0], a: w[1], ll: [w[2], w[3]], t: w[4] }); if (m) o.m = m; if (fix) o.fix = fix; if (note) o.note = note; if (go) o.go = go; if (n) o.n = n; if (Number.isInteger(e) && EAT[e]) o.eat = EAT[e]; return o; };
// kind: vacío es el viaje completo, 'x' una copia pública sin fechas ni datos personales, 'd' un solo día
export async function pack(t, { pub = false, one = false } = {}) {
  const j = { n: t.name, s: pub ? 0 : t.start, b: t.base ? [t.base.n, t.base.a, ...t.base.ll] : 0, d: t.days.map(d => [d.title || 0, d.at ?? 540, (d.out === false ? 0 : 1) + (d.back === false ? 0 : 2), d.note || 0, d.stops.map(packS), ...(d.meals != null ? [d.meals] : [])]), g: (t.saved || []).map(packS) };
  if (!pub && !one) j.i = t.id; if (t.meals != null) j.c = t.meals; if (pub) j.x = 1; if (one) j.k = 1;
  return b64(await pipe(new TextEncoder().encode(JSON.stringify(j)), new CompressionStream('deflate-raw')));
}
export async function unpack(s, id) {
  if (typeof s !== 'string' || s.length > 60000) throw new Error('muy grande');
  const j = JSON.parse(new TextDecoder().decode(await pipe(un64(s), new DecompressionStream('deflate-raw'))));
  if (!(j.x || okDate(j.s)) || !Array.isArray(j.d)) throw new Error('formato');
  return { pub: !!j.x, one: !!j.k, trip: { id: String(j.i || id()), name: String(j.n || 'Viaje'), start: j.x ? null : j.s, meals: j.c, base: j.b ? { n: j.b[0], a: j.b[1], ll: [+j.b[2], +j.b[3]] } : null, days: j.d.map(([title, at, f, note, st, meals]) => ({ title: title || '', at, out: !!(f & 1), back: !!(f & 2), note: note || '', meals, stops: st.map(x => unS(x, id)) })), saved: (j.g || []).map(x => unS(x, id)) } };
}
