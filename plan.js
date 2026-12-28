// Horario del día, orden de paradas y generador de itinerarios.
import { dist, isNJ, GATES, CROSS } from './router.js?v=18';
import { lang, weekday } from './i18n.js?v=18';

// comidas: ventana de inicio [desde, hasta], hora ideal y desde cuándo tiene sentido sentarse
export const MEAL = { desayuno: { a: 360, z: 660, ideal: 540, min: 0 }, almuerzo: { a: 660, z: 930, ideal: 765, min: 705 }, antojo: { a: 930, z: 1020, ideal: 960, min: 930 }, cena: { a: 1020, z: 1350, ideal: 1140, min: 1080 } };
export const WANT = [[], ['almuerzo'], ['almuerzo', 'cena'], ['desayuno', 'almuerzo', 'cena'], ['desayuno', 'almuerzo', 'antojo', 'cena']];
export const mealAt = m => Object.keys(MEAL).find(k => m < MEAL[k].z) || 'cena';
const SWEET = /cafe|coffee|bakery|ice cream|dessert|donut|pastry|chocolate|confectionery|juice|\btea\b/, MORN = /breakfast|bagel|diner|cafe|coffee|bakery|pancake|deli/, BARS = /^(bar|pub)$/, CHAIN = /chipotle|dunkin|starbucks|mcdonald|^subway|burger king|wendy|taco bell|^kfc|domino|pret a manger|popeyes|five guys|panera|capital one|sweetgreen|chick-fil|pizza hut|papa john|pain quotidien|au bon pain|tim hortons|7-eleven|applebee|olive garden|tgi |denny|pronto pizza|just salad|chopt|dos toros|gregorys/i;

export const DOW = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number), t = new Date(y, m - 1, d + n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
export const dow = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).getDay(); };
export const fmt = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; const h = Math.floor(m / 60), k = String(m % 60).padStart(2, '0'); if (lang === 'en') return `${h % 12 || 12}:${k}\u00a0${h < 12 ? 'AM' : 'PM'}`; if (lang !== 'es') return `${String(h).padStart(2, '0')}:${k}`; return `${h % 12 || 12}:${k} ${h < 12 ? 'a. m.' : 'p. m.'}`.replace(/ /g, '\u00a0'); };
export const dur = m => { m = Math.round(m); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };

export const AIR = ['jfk', 'lga', 'ewr'];
// Llegada y regreso. stay: { ci, co (check in y check out), at, al (aterrizaje y aeropuerto), dt, dl (vuelo de regreso y aeropuerto), intl }
// Sus paradas llevan «role» y se vuelven a poner cada vez que algo cambia, así siempre quedan en el primer y el último día.
export function applyStay(t) {
  t.days.forEach(d => { if (d.stops.some(s => s.role)) d.stops = d.stops.filter(s => !s.role); });
  const y = t.stay, n = t.days.length; if (!y || !n) return t;
  const H = t.base && { n: t.base.n, a: t.base.a, ll: t.base.ll, t: 'h' }; let last = n - 1, dt = y.dt;
  if (y.at != null && y.al) t.days[0].stops.unshift({ id: 'arr', role: 'arr', p: y.al, fix: y.at, lead: 0, m: y.intl === false ? 35 : 75 }, ...(H ? [{ id: 'ci', role: 'ci', ...H, m: 20 }] : []));
  if (dt != null && y.dl) { if (dt < 240 && n > 1) { last--; dt += 1440; } t.days[last].stops.push(...(H ? [{ id: 'bag', role: 'bag', ...H, m: 15 }] : []), { id: 'dep', role: 'dep', p: y.dl, fix: dt, lead: y.intl === false ? 120 : 180, m: 0 }); }
  return t;
}
// cuánto cuesta: entrada por adulto, o rango por persona según el nivel de precio del restaurante
export const RNG = { 1: [8, 15], 2: [15, 30], 3: [30, 60], 4: [60, 120] };
export const cost = p => p.t === 'c' ? (p.c === 1 ? 'Hasta USD 15 por persona' : p.c === 4 ? 'Más de USD 60 por persona' : RNG[p.c] ? `USD ${RNG[p.c][0]} a ${RNG[p.c][1]} por persona` : '') : p.t === 'a' || p.t === 'h' ? '' : p.pt || (p.pr ? (p.pf === 1 ? `Desde USD ${p.pr}` : p.pf === 2 ? `USD ${p.pr} sugeridos` : `USD ${p.pr}`) : p.c ? 'Con entrada' : p.c === 0 ? 'Gratis' : '');
export function sunset(iso) {
  const D = new Date(iso + 'T17:00:00Z'), n = Math.round((D - Date.UTC(D.getUTCFullYear(), 0, 0)) / 864e5), g = 2 * Math.PI / 365 * (n - 1 + .5), rad = Math.PI / 180;
  const eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g)), de = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g);
  const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(40.75 * rad) * Math.cos(de)) - Math.tan(40.75 * rad) * Math.tan(de)) / rad, off = /-04/.test(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'longOffset' }).format(D)) ? -240 : -300;
  return Math.round(720 - 4 * (-73.98 - ha) - eq + off);
}
// los trabajos largos van por pasos (yield): quien los llama puede soltar la pantalla entre uno y otro, o hacerlos de una vez
export const drain = g => { let r; while (!(r = g.next()).done); return r.value; };
export const HEAVY = 540; // nueve horas entre visitas y trayectos, sin contar comidas
export const real = d => d.stops.filter(s => !s.role);

export class Planner {
  constructor(cat, router) { this.C = cat; this.R = router; this.by = Object.assign(Object.create(null), Object.fromEntries(cat.P.map(p => [p.id, p]))); }
  // une la parada guardada con la ficha del catálogo
  full(s) { const p = s.p && this.by[s.p]; return p ? { ...p, ...s, id: s.id, n: s.n || p.n, m: s.m ?? p.m } : { g: [], t: 'v', m: 45, d: '', ...s }; }
  start(p) { return p.v?.[0] || p.ll; }
  end(p) { return p.v?.[0] || p.e || p.ll; }
  // a qué hora arranca el día y desde dónde: el hotel, o el aeropuerto si ese día aterrizan
  at0(d) { return d.stops[0]?.role === 'arr' ? d.stops[0].fix : d.at ?? 540; }
  from(trip, d) { return d.out !== false && trip.base && d.stops[0]?.role !== 'arr' ? trip.base.ll : null; }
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
    let t = this.at0(day), cur = this.from(trip, day), prevV = null;
    for (const [j, s] of day.stops.entries()) {
      const p = this.full(s), row = { p, w: [], role: s.role };
      if (cur) { row.leg = this.leg(cur, this.start(p), date, t, s.go, (p.t === 'a' ? p.v?.[1] || 0 : 0) + (prevV || 0)); t += row.leg.min; }
      row.arr = t; row.beg = t;
      if (s.role === 'arr') row.beg = s.fix;
      else if (s.role === 'dep') {
        row.due = s.fix - s.lead; row.beg = Math.max(t, s.fix);
        if (t > row.due + 8) { row.late = true; row.w.push(['bad', `Llegarían al aeropuerto a las ${fmt(t)} y conviene estar a las ${fmt(row.due)}. Salgan antes o quiten una parada.`]); }
      } else if (s.role === 'bag') {
        const z = day.stops[j + 1], P = this.full(z), due = z.fix - z.lead, ride = x => this.leg(this.end(p), this.start(P), date, Math.max(0, x), z.go, P.v?.[1] || 0).min;
        row.go = Math.floor((due - ride(due - ride(due - 60))) / 5) * 5; row.beg = Math.max(t, row.go - p.m); p.n = `Recoger maletas en ${p.n}`;
        if (row.beg - t > 45) row.w.push(['info', `Tienen ${dur(row.beg - t)} libres antes de recoger las maletas.`]);
      } else if (s.role === 'ci') p.n = trip.stay?.ci != null && t < trip.stay.ci - 10 ? `Dejar maletas en ${p.n}` : `Check in en ${p.n}`;
      else if (s.fix != null) {
        const lead = s.lead ?? p.lead ?? 0;
        if (t > s.fix - lead) row.late = true;
        if (t > s.fix) row.w.push(['bad', `Llegas ${dur(t - s.fix)} tarde a tu reserva de las ${fmt(s.fix)}. Sal antes o quita una parada.`]);
        else if (t > s.fix - lead) row.w.push(['bad', `Llegas con ${dur(s.fix - t)} de margen y aquí conviene llegar ${lead} min antes.`]);
        else if (s.fix - t - lead > 45) row.w.push(['info', `Te quedan ${dur(s.fix - t - lead)} libres antes de esta parada.`]);
        row.beg = Math.max(t, s.fix);
      } else if (s.eat && MEAL[s.eat] && t < MEAL[s.eat].min) {
        row.beg = MEAL[s.eat].min;
        if (row.beg - t > 45) row.w.push(['info', `Tienen ${dur(row.beg - t)} libres antes de ${s.eat === 'almuerzo' ? 'almorzar' : s.eat === 'cena' ? 'cenar' : 'esta parada'}.`]);
      }
      const h = this.hours(p, date);
      if (h === 0) row.w.push(['bad', `Este día está cerrado (${weekday(date)}).`]);
      else if (h) {
        if (row.beg < h[0] * 60 - 5) row.w.push(['bad', `Abre a las ${fmt(h[0] * 60)}. Llegarías antes.`]);
        else if (row.beg >= h[1] * 60 - 10) row.w.push(['bad', `Cierra a las ${fmt(h[1] * 60)}.`]);
        else if (p.m >= 40 && h[1] * 60 - row.beg < Math.min(p.m * .6, p.m - 20)) row.w.push(['bad', `Cierra a las ${fmt(h[1] * 60)} y solo alcanzarían a estar ${dur(h[1] * 60 - row.beg)}.`]);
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
    const P = day.stops.map(s => this.full(s)), base = trip.base?.ll, hasOut = !!this.from(trip, day), hasBack = day.back !== false && base;
    const M = P.map(a => P.map(b => a === b ? 0 : this.leg(this.end(a), this.start(b), date, 780).min));
    const o = P.map(p => hasOut ? this.leg(base, this.start(p), date, 600).min : 0), k = P.map(p => hasBack ? this.leg(this.end(p), base, date, 1080).min : 0);
    const anchor = P.map((p, j) => p.t === 'a' || p.t === 'h' || (j === 0 && p.g?.includes('desayuno')));
    const meal = P.map(p => p.t === 'c' && p.m >= 30 && !p.g?.includes('postre'));
    const cost = q => {
      let t = this.at0(day), c = 0, ate = -999;
      q.forEach((j, x) => {
        const m = x ? M[q[x - 1]][j] : o[j]; t += m; c += m;
        const p = P[j], s = day.stops[j];
        if (s.fix != null) { const due = s.fix - (s.lead ?? p.lead ?? 0); if (t > due) c += 60 + 6 * (t - due); else c += (due - t) * .15; t = Math.max(t, s.fix); }
        else if (s.eat && MEAL[s.eat]) { const e = MEAL[s.eat]; if (t < e.min) { c += (e.min - t) * .25; t = e.min; } if (t > e.z) c += (t - e.z) * 3; }
        const h = this.hours(p, date);
        if (h) { if (t < h[0] * 60) { c += (h[0] * 60 - t) * .8; } if (t > h[1] * 60 - 15) c += 90; }
        if (meal[j]) { if (t - ate < 75) c += 20 + (75 - t + ate) * .8; ate = t + p.m; } // que no queden dos comidas pegadas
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
    const d = trip.days[i], n = d.meals ?? trip.meals ?? 3, all = WANT[n] || [], ok = {}, leaves = S.rows.length && (d.back === false || S.rows.at(-1).p.t === 'a');
    const lead = S.rows.findLast(r => r.role === 'arr' || r.role === 'ci'), go = lead ? lead.end : this.at0(d), bag = S.rows.find(r => r.role === 'bag') || S.rows.find(r => r.role === 'dep'), fin = bag ? (bag.role === 'dep' ? bag.arr : bag.beg) : S.end;
    // un día que empieza a las 2 p. m. no necesita desayuno, y uno que termina en el aeropuerto a las 3 no necesita cena
    const lim = this.till(trip, d), cut = m => (leaves && fin < MEAL[m].min + (bag ? 40 : 0)) || lim < MEAL[m].min + 40, want = all.filter(m => go < MEAL[m].z - 30 && !cut(m));
    S.rows.forEach((r, j) => { if (r.p.t !== 'c') return; const e = d.stops[j].eat, m = MEAL[e] ? e : mealAt(r.beg); if (e || r.p.m >= 30 || m === 'antojo') ok[m] = true; });
    return { n, want, late: all.filter(m => go >= MEAL[m].z - 30), early: all.filter(m => go < MEAL[m].z - 30 && cut(m)), go, fin: leaves ? Math.min(fin, lim) : lim, have: want.filter(m => ok[m]), miss: want.filter(m => !ok[m]) };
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
    const d = trip.days[i], date = addDays(trip.start, i), S = this.schedule(trip, i), over0 = this.load(trip, i, S).over, M = MEAL[meal], bad = S.rows.reduce((a, r) => a + r.w.filter(w => w[0] === 'bad').length, 0), base = trip.base?.ll;
    const best = {}, [lo, hi] = this.gap(trip, i);
    for (let k = lo; k <= hi; k++) {
      const prev = S.rows[k - 1], next = k < hi ? S.rows[k] : null, t0 = prev ? prev.end : this.at0(d);
      if (next?.p.t === 'a' && meal === 'cena') { /* antes del aeropuerto sí se puede */ } else if (prev?.p.t === 'a') continue;
      if (meal !== 'desayuno' && (t0 > M.z || (t0 < M.a - 100 && k < hi))) continue;
      if (meal === 'desayuno' && k > lo + 1) break;
      const late = t0 < M.min - 60 && base && !next, near = late ? base : prev ? this.end(prev.p) : next ? (base || this.start(next.p)) : base; if (!near) continue;
      for (const at of new Set([near, next ? this.start(next.p) : near])) for (const p of this.foods(trip, at, meal, date, Math.max(t0, M.min || t0), extra).slice(0, 6)) {
        const s = { ...mk(p), eat: meal }; if (this.full(s).m < 30 && meal !== 'antojo') s.m = 30;
        for (const back of meal === 'desayuno' && !lo && !d.fx ? [0, 45, 75, 105] : [0]) {
          const go = (d.at ?? 540) - back; if (go < 390) break;
          const T = { ...trip, days: trip.days.map((x, q) => q === i ? { ...d, at: go, stops: [...d.stops.slice(0, k), s, ...d.stops.slice(k)] } : x) }, Z = this.schedule(T, i), me = Z.rows[k];
          const b = Z.rows.reduce((a, r) => a + r.w.filter(w => w[0] === 'bad').length, 0); if (b > bad || me.beg >= M.z || me.beg < M.a || Z.rows.some((r, q) => { const e = MEAL[T.days[i].stops[q].eat]; return e && r.beg > e.z + 15; }) || this.load(T, i, Z).over > over0 + 10) continue;
          const saved = (trip.saved || []).some(x => (x.p || x.n) === (s.p || s.n)), c = Math.abs(me.beg - M.ideal) / 14 + (Z.travel - S.travel) + back / 12 + Math.max(0, (me.leg?.min || 0) - 20) / 3 - (saved ? 22 : 0) - (s.p ? 6 : 0) + (CHAIN.test(p.n) && !saved ? 9 : 0);
          const id = s.p || s.n; if (!best[id] || c < best[id].c) best[id] = { c, k, s, at: go, p, beg: me.beg, leg: me.leg, prev }; break;
        }
      }
    }
    return Object.values(best).sort((a, b) => a.c - b.c).filter((x, _, L) => x.c < L[0].c + 25);
  }
  // entre qué puestos del día se puede meter algo: nunca antes de aterrizar ni después de salir al aeropuerto
  gap(trip, i) {
    const st = trip.days[i].stops, n = trip.days.length; let lo = 0, hi = st.length; const P = st.map(s => this.full(s));
    while (lo < hi && (['arr', 'ci'].includes(st[lo].role) || (i === 0 && n > 1 && P[lo].t === 'a'))) lo++;
    while (hi > lo && (['bag', 'dep'].includes(st[hi - 1].role) || (i === n - 1 && (P[hi - 1].t === 'a' || (P[hi - 1].t === 'h' && st[hi - 1].fix != null))))) hi--;
    return [lo, hi];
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
  // en qué días conviene un sitio: qué tan cerca queda de lo que ya van a ver, si abre y si el día todavía aguanta
  fitDays(trip, p, sched = i => this.schedule(trip, i)) {
    p = this.full(p); const at = p.v?.[0] || p.ll, L = [];
    trip.days.forEach((d, i) => {
      if (this.hours(p, addDays(trip.start, i)) === 0) return; let b = null;
      for (const s of real(d).map(x => this.full(x))) if (s.t !== 'a' && s.t !== 'h') for (const ll of [s.v?.[0], s.ll, s.e]) if (ll) { const m = dist(ll, at) * 1.28; if (!b || m < b.m) b = { s, m }; }
      if (!b && trip.base) b = { s: { n: 'tu hotel' }, m: dist(trip.base.ll, at) * 1.28, hotel: true }; if (!b) return;
      const S = sched(i), dep = S.rows.findIndex(r => r.role === 'dep'), end = dep >= 0 ? (S.rows[dep - 1]?.role === 'bag' ? S.rows[dep - 1].beg : S.rows[dep].arr) : S.end, last = S.rows.findLast(r => !r.role), busy = (dep >= 0 ? last?.end ?? this.at0(d) : S.end) + (p.m || 45);
      L.push({ i, ...b, c: b.m / 75 + Math.max(0, busy - (dep >= 0 ? end : this.till(trip, d))) / 2 });
    });
    return L.sort((a, b) => a.c - b.c);
  }
  // el puesto del día donde menos estorba, sin hacer llegar tarde a una reserva y a buena hora si es comida
  slot(trip, i, s) {
    const d = trip.days[i], p = this.full(s), [lo, hi] = this.gap(trip, i); if (s.fix != null) { const R = this.schedule(trip, i).rows, q = R.findIndex((r, j) => j >= lo && (r.beg >= s.fix || j >= hi)); return q < 0 ? hi : q; }
    let b = { k: hi, c: Infinity };
    for (let k = lo; k <= hi; k++) {
      const S = this.schedule({ ...trip, days: trip.days.map((x, q) => q === i ? { ...d, stops: [...d.stops.slice(0, k), s, ...d.stops.slice(k)] } : x) }, i), t = S.rows[k].beg, am = p.g?.includes('desayuno');
      const c = S.travel + 300 * S.rows.reduce((a, r) => a + r.w.filter(w => w[0] === 'bad').length, 0) + .3 * S.rows.reduce((a, r) => a + (r.role ? 0 : Math.max(0, r.beg - r.arr)), 0) + (p.t === 'c' && p.m >= 30 && !((t >= 690 && t < 900) || (t >= 1050 && t < 1290) || (am && t < 660)) ? 45 : 0);
      if (c < b.c) b = { k, c };
    }
    return b.k;
  }
  // ---- cuánto aguanta un día
  till(trip, d) { return d.till ?? trip.till ?? 1320; }
  // start y end del día, lim es hasta dónde puede ir, over lo que se pasa y left lo que le sobra
  load(trip, i, S = this.schedule(trip, i)) {
    const d = trip.days[i], R = S.rows, L = R.filter(r => !r.role), dep = R.find(r => r.role === 'dep'), bag = R.find(r => r.role === 'bag'), ci = R.findLast(r => r.role === 'arr' || r.role === 'ci');
    let end = S.end, lim = this.till(trip, d); if (bag) { end = L.length ? bag.arr : ci?.end ?? this.at0(d); lim = bag.go - bag.p.m; } else if (dep) { end = dep.arr; lim = dep.due; }
    else { const y = trip.stay; if (i === trip.days.length - 1 && y?.dt >= 240) lim = Math.min(lim, y.dt - (y.intl === false ? 120 : 180) - 75); // sin aeropuerto elegido, una hora y cuarto de trayecto
    for (const [j, r] of R.entries()) if (d.stops[j].fix != null && !r.role) lim = Math.max(lim, r.end + 40); } // una función de noche no cuenta como alargarse
    const start = ci ? ci.end : this.at0(d), late = L.filter(r => { const s = d.stops[R.indexOf(r)], e = MEAL[s.eat]; return e && s.fix == null && r.beg > e.z + 15; }).length;
    const walk = [...R.map(r => r.leg), S.back].reduce((a, l) => a + (!l || l.far ? 0 : l.mode === 'walk' ? l.min : (l.in || 0) + (l.out || 0)), 0), idle = L.reduce((a, r) => a + Math.max(0, r.beg - r.arr), 0), visits = L.reduce((a, r) => a + r.p.m, 0), eat = L.reduce((a, r) => a + (r.p.t === 'c' ? r.p.m : 0), 0);
    return { start, end, lim, over: L.length && end > lim + 10 ? Math.round(end - lim) : 0, left: Math.max(0, lim - end), idle, visits, walk, travel: S.travel, busy: visits + S.travel, act: visits - eat + S.travel, n: L.length, bad: R.reduce((a, r) => a + (r.w.some(w => w[0] === 'bad') ? 1 : 0), 0) + late, flight: !!dep };
  }
  with(trip, i, stops, saved) { return { ...trip, ...(saved ? { saved } : {}), days: trip.days.map((x, q) => q === i ? { ...x, stops } : x) }; }
  // prueba a poner algo en un día sin tocar el viaje: dice si cabe y, si no, por qué
  test(trip, i, s, k = this.slot(trip, i, s)) {
    const st = trip.days[i].stops, a = this.load(trip, i), T = this.with(trip, i, [...st.slice(0, k), s, ...st.slice(k)]), S = this.schedule(T, i), b = this.load(T, i, S), old = new Set(), why = [];
    this.schedule(trip, i).rows.forEach((r, j) => { if (r.w.some(w => w[0] === 'bad')) old.add(st[j]); });
    S.rows.forEach((r, j) => { const w = r.w.find(w => w[0] === 'bad'); if (w && !old.has(T.days[i].stops[j])) why.push([r.p.n, w[1]]); });
    return { i, k, s, T, S, load: b, why, over: b.over > a.over + 4 ? b.over : 0, ok: !(b.over > a.over + 4) && b.bad <= a.bad };
  }
  // un restaurante ocupa el turno de una comida que falte; lo demás entra tal cual
  forms(trip, i, s) {
    const p = this.full(s); if (s.fix != null) return [s]; const { eat, ...x } = s, g = (p.g || []).join(' '), kk = p.k || ''; if (p.t !== 'c') return [x];
    if ((p.m ?? 50) < 30) { const Q = trip.days[i].stops.map(y => this.full(y)).filter(y => y.t === 'c' && y.m < 30); return Q.length > 1 || Q.some(y => (y.g || []).join() === (p.g || []).join()) ? [] : [x]; } // dos cositas de pasada por día, y no del mismo tipo
    const sweet = /postre/.test(g) || SWEET.test(kk), am = /desayuno/.test(g) || MORN.test(kk);
    return this.meals(trip, i).miss.filter(m => m === 'desayuno' ? am : m === 'antojo' ? sweet : !sweet).map(m => ({ ...x, eat: m }));
  }
  // dos comidas de verdad con menos de una hora larga entre una y otra
  crowd(S, k) {
    const food = r => r.p.t === 'c' && r.p.m >= 30 && !(r.p.g || []).includes('postre'), a = S.rows[k]; if (!food(a)) return false;
    return S.rows.some((b, q) => q !== k && food(b) && (q < k ? a.beg - b.end : b.beg - a.end) < 75);
  }
  crowded(S) { return S.rows.filter((_, k) => this.crowd(S, k)).length; }
  // días donde de verdad cabe, del más conveniente al menos
  room(...a) { return drain(this.roomG(...a)); }
  *roomG(trip, s, skip = [], max = 1) {
    const p = this.full(s), id = s.p || s.n, out = [];
    for (const f of this.fitDays(trip, p)) {
      if (skip.includes(f.i) || trip.days[f.i].stops.some(y => (y.p || y.n) === id)) continue;
      yield; const o = this.forms(trip, f.i, s).map(q => this.test(trip, f.i, q)).filter(r => r.ok && r.load.act <= HEAVY && !this.crowd(r.S, r.k)).sort((a, b) => a.load.travel - b.load.travel)[0]; if (o) { out.push({ ...f, ...o, near: f.s, s: o.s }); if (out.length >= max) break; }
    }
    return out;
  }
  // descarga un día que no da más: reordena, y lo que no quepa va al día donde sí, o a imperdibles
  relieve(...a) { return drain(this.relieveG(...a)); }
  *relieveG(trip, i, keep = new Set()) {
    let T = { ...trip, days: trip.days.map(d => ({ ...d, stops: d.stops.slice() })), saved: (trip.saved || []).slice() }; const moves = [], pen = L => L.over + 90 * L.bad;
    const tidy = () => { const o = this.optimize(T, i); if (o) { const X = this.with(T, i, o); if (pen(this.load(X, i)) <= pen(this.load(T, i))) T = X; } }; tidy();
    const early = () => { for (let q = 0; q < 6 && this.schedule(T, i).rows.some(r => r.late) && (T.days[i].at ?? 540) > 465 && T.days[i].stops[0]?.role !== 'arr'; q++) T.days[i].at = (T.days[i].at ?? 540) - 15; }; if (!trip.days[i].fx) early();
    for (let q = 0; q < 14; q++) {
      yield;
      const L = this.load(T, i); if (!L.over && !L.bad) break; const st = T.days[i].stops; let b = null;
      st.forEach((s, j) => { if (s.role || s.fix != null || keep.has(s.p || s.n)) return; const p = this.full(s), X = this.with(T, i, st.filter((_, k) => k !== j)), c = pen(this.load(X, i)) + (p.g?.includes('iconos') ? 25 : 0) + (s.eat ? 45 : 0) + (s.note ? 20 : 0); if (!b || c < b.c) b = { c, j, X, s }; });
      if (!b) break; T = b.X; const { eat, ...s } = b.s; if (this.full(s).t === 'h') { moves.push({ s, gone: true }); continue; } const to = (yield* this.roomG(T, s, [i]))[0]; if (to) T = to.T; else T = { ...T, saved: [...T.saved, s] }; moves.push({ s, to: to ? to.i : null });
    }
    yield; if (moves.length) tidy(); early(); return { T, moves };
  }
  // reparte una lista de cosas en los días que ya existen
  spread(...a) { return drain(this.spreadG(...a)); }
  *spreadG(trip, items) {
    let T = { ...trip, days: trip.days.map(d => ({ ...d, stops: d.stops.slice() })), saved: (trip.saved || []).slice() }; const put = [], left = [], val = s => { const p = this.full(s); return (s.fix != null ? 500 : 0) + (s.day != null ? 300 : 0) + (p.g?.includes('iconos') ? 60 : 0) + (p.t === 'c' ? 0 : 40) + Math.min(120, p.m || 45) / 4; };
    let n = 0; for (const it of items.slice().sort((a, b) => val(b) - val(a))) {
      yield ++n / items.length;
      const { day, ...s } = it, id = s.p || s.n; let to = null;
      if (day != null) { const r = this.forms(T, day, s).concat([s]).map(q => this.test(T, day, q)).sort((a, b) => b.ok - a.ok)[0]; to = { ...r, i: day }; } else to = (yield* this.roomG(T, s))[0];
      if (to) { T = { ...to.T, saved: T.saved.filter(x => (x.p || x.n) !== id) }; put.push({ s: to.s, i: to.i }); }
      else { left.push(s); if (!T.saved.some(x => (x.p || x.n) === id)) T = { ...T, saved: [...T.saved, s] }; }
    }
    for (const i of new Set(put.map(x => x.i))) { const o = this.optimize(T, i); if (o) { const X = this.with(T, i, o), a = this.load(T, i), b = this.load(X, i); if (b.bad <= a.bad && b.over <= a.over && b.travel < a.travel) T = X; } }
    return { T, put, left };
  }
  // must: lugares que piden, con día (índice) y hora si ya los tienen agendados. asks: qué quieren cada día ('x' sorpresa, 'l:museos', 'z:soho', 'rest')
  generate({ start, days, base, zones, likes, pace, free, must = [], meals = 3, asks = [], cap = [], list = [], at = 540, till = 1320, hrs = [] }) {
    const atOf = i => hrs[i]?.[0] ?? at, HD = i => Math.max(60, Math.min({ suave: 300, normal: 420, intenso: 540 }[pace] || 420, (hrs[i]?.[1] ?? till) - atOf(i) - 50 * Math.min(meals, 3) - 60)), HC = i => Math.min(HD(i), cap[i] ?? 999), usedPl = new Set(), idP = p => this.by[p.id] ? p.id : p.n, mean = L => [L.reduce((a, l) => a + l[0], 0) / L.length, L.reduce((a, l) => a + l[1], 0) / L.length];
    const out = Array.from({ length: days }, (_, i) => ({ title: '', at: atOf(i), stops: [] })), used = new Set(must.filter(m => m.day != null).map(idP)), any = must.filter(m => m.day == null);
    const open = (p, date) => this.hours(p, date) !== 0, okCost = p => !free || (p.t === 'c' ? p.c <= 1 : p.c === 0), dur0 = m => m.m ?? this.by[m.id]?.m ?? 60;
    const toStop = m => ({ ...(this.by[m.id] ? { p: m.id } : { n: m.n, a: m.a, ll: m.ll, t: m.t || 'v', m: m.m ?? 60 }), ...(m.fix != null ? { fix: m.fix } : {}) });
    const mustId = new Set(any.map(idP)), isMust = p => mustId.has(p.id), cen = pl => mean(pl.p.map(i => this.by[i].ll));
    // primero los días con algo agendado, después los que tienen un gusto pedido, y al final los libres
    const rank = i => must.some(m => m.day === i) ? 0 : asks[i] && asks[i] !== 'x' ? 1 : 2, order = [...out.keys()].sort((a, b) => rank(a) - rank(b) || a - b);
    for (const i of order) {
      const date = addDays(start, i), A = must.filter(m => m.day === i), ask = asks[i] || 'x', H = HC(i) - A.reduce((a, m) => a + dur0(m) + 14, 0), lk = ask.startsWith('l:') ? [ask.slice(2)] : likes, zn = ask.startsWith('z:') ? [ask.slice(2)] : zones, ac = A.length ? mean(A.map(m => m.v?.[0] || this.by[m.id]?.v?.[0] || m.ll)) : cap[i] < 300 && base && ask === 'x' ? base.ll : null;
      const title = A.length > 1 ? A.map(m => m.n).slice(0, 3).join(', ') : A.length ? `${A[0].n} y alrededores` : '', free0 = cap[i] == null ? 'Día libre' : i ? 'Día de regreso' : 'Día de llegada';
      if (ask === 'rest' || H < 45) { out[i] = { title: title || free0, at: atOf(i), stops: A.map(toStop) }; continue; }
      let best = null;
      for (const pl of this.C.plans) {
        if (usedPl.has(pl.id) || pl.id === 'noche' || pl.id === 'lluvia') continue;
        const ps = pl.p.map(k => this.by[k]).filter(p => !used.has(p.id) && open(p, date) && okCost(p)); if (ps.length < 2) continue;
        let sc = ps.length * .4;
        if (lk.length) sc += (ask === 'x' ? 6 : 12) * ps.filter(p => p.g.some(g => lk.includes(g))).length / ps.length;
        if (zn.length && !zn.includes('hotel')) sc += zn.includes(pl.z) ? 12 - zn.indexOf(pl.z) * .1 : ps.some(p => zn.includes(p.z)) ? 5 : -8;
        if (ac) sc += 14 - dist(ac, cen(pl)) / 220;
        else if (base) { const km = dist(base.ll, cen(pl)) / 1000; sc -= km * (zn.includes('hotel') ? 1.6 : .12); }
        sc += { estatua: 1.5, parque: 1.5, dumbo: 1.4, postal: 1.2, chelsea: .9 }[pl.id] || 0;
        sc -= pl.p.length - ps.length; sc += Math.min(6, 2 * list.filter(m => dist(m.ll, cen(pl)) < 1000).length);
        for (const m of any) if (!used.has(idP(m))) sc += pl.p.includes(m.id) ? 9 : dist(m.ll, cen(pl)) < 1300 ? 6 : 0;
        if (!best || sc > best.sc) best = { sc, pl, ps };
      }
      const far = best && ac && !ask.startsWith('z:') && dist(ac, cen(best.pl)) > 2200; if (!best && !ac) continue;
      let ps = best && !far ? best.ps.slice() : [], c = far || !best ? ac : cen(best.pl); if (best && !far) usedPl.add(best.pl.id);
      const near = this.C.P.filter(p => !used.has(p.id) && !ps.includes(p) && p.t !== 'a' && p.m && open(p, date) && okCost(p) && dist(p.ll, c) < 1700)
        .map(p => [p, dist(p.ll, c) / 700 - (p.g.some(g => lk.includes(g)) ? 1.6 : 0)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
      if (!meals) ps = ps.filter(p => p.t !== 'c' || isMust(p));
      else if (!ps.some(p => p.t === 'c')) { const f = near.find(p => p.t === 'c'); if (f) ps.splice(Math.ceil(ps.length / 2), 0, f); }
      const sum = () => ps.reduce((a, p) => a + p.m + 14, 0);
      for (const any2 of [0, 1]) for (const p of near) { if (sum() + p.m > (any2 ? H * .9 : H) || ps.includes(p) || (p.t === 'c' && (any2 || ps.filter(x => x.t === 'c').length >= Math.min(2, meals))) || !(any2 || !lk.length || p.g.some(g => lk.includes(g)))) continue; ps.push(p); }
      while (sum() > H + 45 && ps.length > (ac ? 0 : 2)) { const j = ps.map((p, x) => [x, (p.g.some(g => lk.includes(g)) ? 2 : 0) + (p.g.includes('iconos') ? 1 : 0) + (p.t === 'c' && ps.filter(y => y.t === 'c').length === 1 ? 3 : 0) + (isMust(p) ? 99 : 0) - p.m / 100 - (ac ? dist(p.ll, ac) / 900 : 0)]).sort((a, b) => a[1] - b[1])[0][0]; ps.splice(j, 1); }
      ps.forEach(p => used.add(p.id));
      const whole = best && !far && best.pl.p.length - best.ps.length < 2 && best.ps[0]?.id === best.pl.p[0];
      out[i] = { title: title || (whole ? best.pl.n : far ? 'Cerca del hotel' : this.C.Z[best.pl.z] || best.pl.n), at: atOf(i), stops: [...A.map(toStop), ...ps.map(p => ({ p: p.id }))] };
    }
    // lo que no se quieren perder y no tiene día: al más cercano en que esté abierto, y si no cabe sale otra cosa
    const keep = new Set(must.map(idP)), idOf = s => s.p || s.n;
    for (const m of any) {
      const id = idP(m); if (out.some(d => d.stops.some(s => idOf(s) === id))) continue;
      let b = null; out.forEach((d, i) => { if (!open(m, addDays(start, i)) || asks[i] === 'rest') return; const L = d.stops.map(s => this.full(s)), near = L.length ? Math.min(...L.map(p => dist(p.ll, m.ll))) : base ? dist(base.ll, m.ll) : 0, load = L.reduce((a, p) => a + p.m + 14, 0), c = near / 90 + Math.max(0, load + dur0(m) - HC(i)) / 12; if (!b || c < b.c) b = { c, i }; });
      const d = out[b?.i ?? 0]; if (!d) continue; d.stops.push(toStop(m)); if (!d.title) d.title = m.n;
      while (d.stops.reduce((a, s) => a + this.full(s).m + 14, 0) > HC(b?.i ?? 0) + 60) { const j = d.stops.findLastIndex(s => !keep.has(idOf(s)) && s.fix == null && this.full(s).t !== 'c'); if (j < 0) break; d.stops.splice(j, 1); }
    }
    return out;
  }
  // si una reserva queda tarde: sale más temprano, y si no alcanza quita lo que nadie pidió. Devuelve lo que salió
  settle(trip, i, keep = new Set()) {
    const d = trip.days[i], gone = [], at0 = d.at ??= 540;
    for (let n = 0; n < 40; n++) {
      const S = this.schedule(trip, i), j = S.rows.findIndex(r => r.late); if (j < 0) break;
      const early = () => d.at > 465 && d.stops[0]?.role !== 'arr' && (d.at -= 15); if (!d.fx && early()) continue;
      const k = d.stops.findLastIndex((s, q) => q < j && s.fix == null && !s.role && !keep.has(s.p || s.n)); if (k < 0) { if (d.fx && early()) continue; break; } gone.push(...d.stops.splice(k, 1)); d.at = at0;
    }
    // sin nada antes de la reserva no hace falta madrugar
    const S = this.schedule(trip, i), f = d.stops[0]; if (f?.fix != null && !f.role && S.rows[0]) d.at = Math.max(390, Math.floor((f.fix - (f.lead ?? S.rows[0].p.lead ?? 0) - (S.rows[0].leg?.min || 0) - 10) / 5) * 5);
    return gone;
  }
  // dos comidas ya elegidas pueden cambiar de turno si así se espera y se viaja menos
  swapMeals(trip, i) {
    const d = trip.days[i], cost = S => S.travel + .6 * S.rows.reduce((a, r) => a + (r.role ? 0 : Math.max(0, r.beg - r.arr)), 0) + 500 * S.rows.reduce((a, r) => a + r.w.filter(w => w[0] === 'bad').length, 0);
    const okAt = (r, e) => r.beg >= MEAL[e].a && r.beg <= MEAL[e].z + 15; let c = cost(this.schedule(trip, i)), any = false;
    const E = d.stops.map((s, j) => s.eat && s.fix == null ? j : -1).filter(j => j >= 0);
    for (const a of E) for (const b of E) {
      if (a >= b) continue; const L = d.stops.slice(), A = L[a], Z = L[b]; if (A.eat === 'desayuno' || Z.eat === 'antojo' || A.eat === 'antojo' || A.eat === Z.eat) continue;
      L[a] = { ...Z, eat: A.eat }; L[b] = { ...A, eat: Z.eat };
      const T = { ...trip, days: trip.days.map((x, q) => q === i ? { ...d, stops: L } : x) }, o = this.optimize(T, i); if (o) T.days[i].stops = o;
      const S = this.schedule(T, i), k = cost(S); if (k < c - 8 && T.days[i].stops.every((s, q) => !s.eat || okAt(S.rows[q], s.eat))) { d.stops = T.days[i].stops; c = k; any = true; }
    }
    return any;
  }
  // qué hay a pie de una parada y cabe antes o después sin dañar lo que ya tiene hora
  nearby(trip, i, j, extra = []) {
    const d = trip.days[i], date = addDays(trip.start, i), S = this.schedule(trip, i), r = S.rows[j], s = d.stops[j], prev = S.rows[j - 1], next = S.rows[j + 1], A = this.start(r.p), Z = this.end(r.p);
    const used = new Set(trip.days.flatMap(x => x.stops.map(y => y.p || y.n))), saved = new Set((trip.saved || []).map(x => x.p || x.n)), due = (st, p) => st.fix - (st.lead ?? p.lead ?? 0);
    const from = prev ? this.end(prev.p) : this.from(trip, d) || A, t0 = prev ? prev.end : this.at0(d), limit = s.fix != null ? due(s, r.p) : r.beg - r.arr > 45 ? r.beg : null;
    const own = (trip.saved || []).filter(x => !x.p).map(x => ({ ...this.full(x), id: undefined }));
    const L = [...this.C.P.filter(p => p.t !== 'a' && p.m), ...own, ...extra].map(p => [p, dist(p.ll, A) * 1.28 / 75, this.by[p.id] ? p.id : p.n]).filter(([p, w, id]) => w <= 18 && !used.has(id) && p.n !== r.p.n && this.hours(p, date) !== 0)
      .map(x => [...x, x[1] - (saved.has(x[2]) ? 14 : 0) - (this.by[x[0].id] ? 4 : 0) - (x[0].g?.includes('iconos') ? 2 : 0) + (CHAIN.test(x[0].n) ? 6 : 0)]).sort((a, b) => a[3] - b[3]).slice(0, 46);
    const fits = (p, beg, m) => { const h = this.hours(p, date); return !h || (beg >= h[0] * 60 - 5 && beg + Math.min(m, 30) <= h[1] * 60); };
    const seen = new Set(), rows = [];
    for (const [p, walk, id] of L) {
      if (seen.has(id)) continue; seen.add(id); const m = p.m ?? (p.t === 'c' ? 50 : 45), o = { p, walk: Math.max(1, Math.round(walk)), saved: saved.has(id) };
      const a = this.leg(from, this.start(p), date, t0), b0 = t0 + a.min, b1 = b0 + m + this.leg(this.end(p), A, date, b0 + m).min;
      if (fits(p, b0, m) && (limit == null ? b0 < 1300 : b1 <= limit)) o.before = b0;
      const c = this.leg(Z, this.start(p), date, r.end), c0 = r.end + c.min, c1 = c0 + m, nf = d.stops.slice(j + 1).findIndex(x => x.fix != null);
      if (r.p.t !== 'a' && fits(p, c0, m) && c0 < 1350 && (nf < 0 || (nf === 0 && c1 + this.leg(this.end(p), this.start(next.p), date, c1).min <= due(d.stops[j + 1], next.p)) || (nf > 0 && c1 - r.end + 5 <= due(d.stops[j + 1 + nf], S.rows[j + 1 + nf].p) - S.rows[j + 1 + nf].arr))) o.after = c0;
      if (o.before != null || o.after != null) rows.push(o);
    }
    return { rows, free: limit == null ? null : [t0, limit], p: r.p };
  }
}

// ---- enlace para compartir: todo el itinerario viaja en el propio enlace, sin servidor ----
const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
// con tope: un enlace alterado podría inflarse hasta llenar la memoria del teléfono
const pipe = async (u, T, max = 2e6) => { const rd = new Blob([u]).stream().pipeThrough(T).getReader(), L = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; if ((n += value.length) > max) { rd.cancel(); throw new Error('muy grande'); } L.push(value); } const o = new Uint8Array(n); let i = 0; for (const c of L) { o.set(c, i); i += c.length; } return o; };
export const diffDays = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
export const okDate = s => { if (!/^20\d\d-\d\d-\d\d$/.test(s)) return false; const d = new Date(s + 'T12:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === s; };
const EAT = [0, ...Object.keys(MEAL)];
const packS = s => { const a = [s.p || [s.n, s.a || '', ...s.ll, s.t || 'v'], s.m ?? 0, s.fix ?? 0, s.note || 0, s.go || 0, s.p && s.n ? s.n : 0, Math.max(0, EAT.indexOf(s.eat || 0))]; while (a.length > 1 && !a.at(-1)) a.pop(); return a.length === 1 && s.p ? s.p : a; };
const unS = (x, id) => { if (typeof x === 'string') return { id: id(), p: x }; const [w, m, fix, note, go, n, e] = x, o = { id: id() }; if (typeof w === 'string') o.p = w; else Object.assign(o, { n: w[0], a: w[1], ll: [w[2], w[3]], t: w[4] }); if (m) o.m = m; if (fix) o.fix = fix; if (note) o.note = note; if (go) o.go = go; if (n) o.n = n; if (Number.isInteger(e) && EAT[e]) o.eat = EAT[e]; return o; };
// kind: vacío es el viaje completo, 'x' una copia pública sin fechas ni datos personales, 'd' un solo día
export async function pack(t, { pub = false, one = false } = {}) {
  const j = { n: t.name, s: pub ? 0 : t.start, b: t.base ? [t.base.n, t.base.a, ...t.base.ll] : 0, d: t.days.map(d => [d.title || 0, d.at ?? 540, (d.out === false ? 0 : 1) + (d.back === false ? 0 : 2) + (d.fx ? 4 : 0), d.note || 0, real(d).map(packS), ...(d.till != null ? [d.meals ?? null, d.till] : d.meals != null ? [d.meals] : [])]), g: (t.saved || []).map(packS) };
  if (!pub && !one) j.i = t.id; if (t.meals != null) j.c = t.meals; if (t.till != null) j.l = t.till; if (t.notes && !pub && !one) j.o = t.notes; if (pub) j.x = 1; if (one) j.k = 1; if (t.stay && !pub) j.y = ['ci', 'co', 'at', 'al', 'dt', 'dl', 'intl'].map(k => t.stay[k] ?? null);
  return b64(await pipe(new TextEncoder().encode(JSON.stringify(j)), new CompressionStream('deflate-raw')));
}
export async function unpack(s, id) {
  if (typeof s !== 'string' || s.length > 60000) throw new Error('muy grande');
  const j = JSON.parse(new TextDecoder().decode(await pipe(un64(s), new DecompressionStream('deflate-raw'))));
  if (!(j.x || okDate(j.s)) || !Array.isArray(j.d)) throw new Error('formato');
  return { pub: !!j.x, one: !!j.k, trip: { id: String(j.i || id()), name: String(j.n || 'Viaje'), start: j.x ? null : j.s, meals: j.c, till: j.l, notes: typeof j.o === 'string' ? j.o : '', stay: Array.isArray(j.y) ? Object.fromEntries(['ci', 'co', 'at', 'al', 'dt', 'dl', 'intl'].map((k, i) => [k, j.y[i]])) : null, base: j.b ? { n: j.b[0], a: j.b[1], ll: [+j.b[2], +j.b[3]] } : null, days: j.d.map(([title, at, f, note, st, meals, till]) => ({ title: title || '', at, out: !!(f & 1), back: !!(f & 2), ...(f & 4 ? { fx: true } : {}), note: note || '', meals, till, stops: st.map(x => unS(x, id)) })), saved: (j.g || []).map(x => unS(x, id)) } };
}
