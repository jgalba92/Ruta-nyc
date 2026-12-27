// Revisa un itinerario armado y dice qué cambiaría. Cada hallazgo trae su motivo y, cuando se puede, el viaje ya corregido para aplicarlo.
import { addDays, fmt, dur, real, sunset, HEAVY, drain } from './plan.js?v=15';

// lugares al aire libre que de noche pierden la gracia
export const DARK = new Set(['little', 'washsq', 'battery', 'prospect', 'cpsouth', 'bethesda', 'bow', 'belvedere', 'coney', 'parachute', 'strawberry', 'statue']);
const outdoors = p => DARK.has(p.p || p.id) || (!p.p && /^(park|garden)$/.test(p.k || ''));
const idOf = s => s.p || s.n, sweet = p => (p.g || []).includes('postre');

// cómo va un día en una palabra
export function dayState(L) { return !L.n ? 'free' : L.over || L.bad ? 'bad' : L.act > HEAVY ? 'heavy' : L.left + L.idle >= 150 ? 'room' : 'ok'; }

// name(i): fecha escrita del día. ref: crea una parada a partir de una ficha. foods: sitios de comida del índice cercanos
// va por pasos y dice en cuál va: 0 horarios, 1 trayectos, 2 comidas, 3 tiempo libre
export const review = (...a) => drain(reviewG(...a));
export function* reviewG(PL, trip, { name, ref, foods = () => [], only = null }) {
  yield 0; const skip = i => only != null && i !== only;
  const out = [], t = trip, N = t.days.length, L = [], S = []; for (let i = 0; i < N; i++) { S.push(PL.schedule(t, i)); L.push(PL.load(t, i, S[i])); yield 0; }
  const full = s => PL.full(s), iso = i => addDays(t.start, i);
  const add = (sev, k, i, title, x, f = [], o = {}) => out.push({ sev, key: `${k}:${i == null ? '' : iso(i)}:${o.id || ''}`, i, title, x, f, ...o });
  const used = new Set(t.days.flatMap(d => d.stops.map(idOf))), without = (T, i, j) => PL.with(T, i, T.days[i].stops.filter((_, q) => q !== j)), bare = ({ eat, ...s }) => s;
  // a qué día pasarlo: donde quepa y no cueste un viaje largo
  function* dest(T, s, i, max = 34) { return (yield* PL.roomG(T, s, [i], 3)).map(o => ({ ...o, extra: o.load.travel - PL.load(T, o.i).travel })).filter(o => o.extra <= max).sort((a, b) => a.extra - b.extra)[0]; }
  const movable = s => !s.role && s.fix == null && full(s).t !== 'h' && full(s).t !== 'a';
  const moved = M => M.map(m => m.gone ? `${full(m.s).n} sale de ese día` : m.to == null ? `${full(m.s).n} queda en imperdibles` : `${full(m.s).n} pasa al ${name(m.to)}`);

  // 1. días que no dan: se alargan, llegan tarde o encuentran algo cerrado
  for (let i = 0; i < N; i++) {
    const a = L[i]; if (skip(i) || (!a.over && !a.bad)) continue;
    const why = S[i].rows.flatMap(r => r.w.filter(w => w[0] === 'bad').map(w => [r.p.n, w[1]])); if (a.over) why.unshift([null, a.flight ? 'No alcanzarían a llegar a tiempo al aeropuerto.' : `Terminarían a las ${fmt(a.end)} y su tope son las ${fmt(a.lim)}.`]);
    S[i].rows.forEach((r, j) => { const s = t.days[i].stops[j]; if (s.eat && s.fix == null && !r.w.some(w => w[0] === 'bad') && r.beg > ({ desayuno: 675, almuerzo: 945, antojo: 1035, cena: 1365 })[s.eat]) why.push([r.p.n, `Quedaría a las ${fmt(r.beg)}, muy tarde para esa comida.`]); });
    const R = yield* PL.relieveG(t, i), b = PL.load(R.T, i), better = b.over + 90 * b.bad < a.over + 90 * a.bad;
    add(3, 'day', i, a.over ? `El ${name(i)} no da para tanto` : `El ${name(i)} tiene algo que no cuadra`, why, better ? [{ label: 'Acomodar este día', T: R.T, note: [...moved(R.moves), ...(R.moves.length ? [] : ['Solo cambia el orden y la hora de salida']), `Terminarían a las ${fmt(b.end)}`] }] : [], { see: !better, hint: better ? '' : 'Tiene hora fija o reserva, así que toca cambiarla o quitarla a mano.' });
  }

  // 2. falta el aeropuerto, y el día del vuelo puede quedar corto
  const y = t.stay; if (y && ((y.at != null && !y.al) || (y.dt != null && !y.dl))) {
    const x = [[null, 'Con el aeropuerto calculo el trayecto y a qué hora salir del hotel.']], i = N - 1, go = y.dt >= 240 && !y.dl ? y.dt - (y.intl === false ? 120 : 180) - 75 : null, last = real(t.days[i]).length ? S[i].rows.at(-1) : null;
    if (go != null && last && (last.p.t === 'a' ? last.beg - 75 : last.end) > go + 20) x.unshift([null, `Para el vuelo de las ${fmt(y.dt)} conviene salir hacia el aeropuerto a eso de las ${fmt(go)}, y ese día siguen ocupados hasta las ${fmt(last.end)}.`]);
    if (x.length > 1) L[i] = { ...L[i], bad: L[i].bad + 1 };
    add(x.length > 1 ? 3 : 2, 'air', null, x.length > 1 ? 'Van justos para el vuelo de regreso' : 'Falta elegir el aeropuerto', x, [], { act: ['dates', 'Elegir aeropuerto'] });
  }

  for (let i = 0; i < N; i++) {
    yield 1; const d = t.days[i], R = S[i].rows, a = L[i]; if (skip(i) || !a.n || a.over || a.bad) continue; let busy = false; // un cambio de orden por día, los demás aparecen después
    // 3. al aire libre cuando ya oscureció
    const sun = sunset(iso(i)), late = R.findIndex((r, j) => outdoors(r.p) && r.beg > sun + 10 && movable(d.stops[j]));
    if (late >= 0) {
      const s = d.stops[late], rest = d.stops.filter((_, q) => q !== late), base = PL.with(t, i, rest), [lo, hi] = PL.gap(base, i); let b = null;
      for (let k = lo; k <= hi; k++) { const T = PL.with(t, i, [...rest.slice(0, k), s, ...rest.slice(k)]), Z = PL.schedule(T, i), z = PL.load(T, i, Z); if (z.bad > a.bad || z.over || Z.rows.some((r, q) => outdoors(r.p) && r.beg > sun - 15 && T.days[i].stops[q].fix == null)) continue; if (!b || z.travel < b.z.travel) b = { T, z, at: Z.rows[k].beg }; }
      if (b && b.z.travel > a.travel + 45) b = null;
      const o = b ? null : (yield* PL.roomG(base, bare(s), [i], 2)).find(r => r.S.rows[r.k].beg < sunset(iso(r.i)) - 20);
      if (b || o) { busy = true; add(2, 'dark', i, `${full(s).n} les quedaría de noche`, [[null, `El ${name(i)} anochece a las ${fmt(sun)} y llegarían a las ${fmt(R[late].beg)}.`]], [b ? { label: 'Ponerlo más temprano', T: b.T, note: [`Quedaría a las ${fmt(b.at)}`] } : { label: `Pasarlo al ${name(o.i)}`, T: o.T, note: [`Quedaría a las ${fmt(o.S.rows[o.k].beg)}`] }], { id: idOf(s) }); }
    }
    // 4. el mismo día en otro orden
    yield 1; const o = busy ? null : PL.optimize(t, i); if (o) { const T = PL.with(t, i, o), z = PL.load(T, i), Z = PL.schedule(T, i); if (a.travel - z.travel >= 10 && PL.crowded(Z) <= PL.crowded(S[i]) && !z.bad && !z.over && !Z.rows.some((r, q) => outdoors(r.p) && r.beg > sun + 10 && o[q].fix == null)) { busy = true; add(2, 'order', i, `El ${name(i)} van y vuelven de más`, [[null, `En otro orden ahorran ${dur(a.travel - z.travel)} de trayectos.`]], [{ label: 'Cambiar el orden', T, note: [o.filter(s => !s.role).map(s => full(s).n).join(', ')] }]); } }
    // 5. una parada que obliga a desviarse y queda mejor otro día
    yield 1; if (!busy) { let b = null; d.stops.forEach((s, j) => { if (!movable(s) || a.n < 3) return; const T = without(t, i, j), z = PL.load(T, i), save = a.travel - z.travel; if (save >= 35 && !z.bad && (!b || save > b.save)) b = { s, T, z, save }; });
      if (b) { const o = yield* dest(b.T, bare(b.s), i), more = o ? o.extra : 999; if (more <= b.save - 20) { busy = true; add(2, 'far', i, `${full(b.s).n} queda lejos de lo demás`, [[null, `El ${name(i)} les cuesta ${dur(b.save)} de trayectos. El ${name(o.i)} serían ${dur(Math.max(0, more))}.`]], [{ label: `Pasarlo al ${name(o.i)}`, T: o.T, note: [`Quedaría a las ${fmt(o.S.rows[o.k].beg)}`] }], { id: idOf(b.s) }); } } }
    // 6. dos comidas casi seguidas
    if (!busy) for (let j = 1; j < R.length; j++) { const A = R[j - 1], B = R[j]; if (A.p.t !== 'c' || B.p.t !== 'c' || A.p.m < 30 || B.p.m < 30 || sweet(A.p) || sweet(B.p) || B.beg - A.end > 75) continue; const v = movable(d.stops[j]) ? j : movable(d.stops[j - 1]) ? j - 1 : -1; if (v < 0) continue;
      const s = d.stops[v], T = without(t, i, v), o = yield* dest(T, bare(s), i), [lo, hi] = PL.gap(T, i), rest = T.days[i].stops; busy = true; let w = null;
      for (let k = lo; k <= hi; k++) { const X = PL.with(t, i, [...rest.slice(0, k), s, ...rest.slice(k)]), Z = PL.schedule(X, i), z = PL.load(X, i, Z); if (!PL.crowded(Z) && !z.bad && !z.over && z.travel <= a.travel + 30 && (!w || z.travel < w.z.travel)) w = { X, z, at: Z.rows[k].beg }; } add(2, 'eat2', i, `El ${name(i)} hay dos comidas muy seguidas`, [[null, `Terminan en ${A.p.n} a las ${fmt(A.end)} y empiezan en ${B.p.n} a las ${fmt(B.beg)}.`]], [...(w ? [{ label: `Ir a ${full(s).n} a otra hora`, T: w.X, note: [`Quedaría a las ${fmt(w.at)}`] }] : []), ...(o ? [{ label: `Pasar ${full(s).n} al ${name(o.i)}`, T: o.T, note: [`Quedaría a las ${fmt(o.S.rows[o.k].beg)}`] }] : []), { label: `Dejar ${full(s).n} en imperdibles`, T: { ...T, saved: [...(t.saved || []), bare(s)] } }], { id: idOf(s) }); break; }
    // 7. un día que cansa aunque quepa
    if (!busy && (a.act > HEAVY || a.walk > 150)) {
      let b = null; d.stops.forEach((s, j) => { if (!movable(s) || full(s).t === 'c') return; const T = without(t, i, j), z = PL.load(T, i), cut = a.act - z.act; if (cut < 40 || z.bad) return; const c = cut - (full(s).g?.includes('iconos') ? 45 : 0); if (!b || c > b.c) b = { c, s, T, cut }; });
      const o = b && (yield* PL.roomG(b.T, bare(b.s), [i], 3)).find(r => r.load.act < Math.min(HEAVY - 60, a.act - 60));
      add(2, 'heavy', i, `El ${name(i)} viene muy cargado`, [[null, `Son ${dur(a.act)} entre visitas y trayectos, sin contar comidas, y ${dur(a.walk)} caminando.`]], o ? [{ label: `Pasar ${full(b.s).n} al ${name(o.i)}`, T: o.T, note: [`Le quitan ${dur(b.cut)} a ese día`] }] : [], { see: !o });
    }
    // 8. un hueco largo antes de algo con hora
    yield 1; const g = R.findIndex((r, j) => !r.role && d.stops[j].fix != null && r.beg - r.arr >= 75 + (r.p.lead || 0)); if (g >= 0) {
      const want = PL.meals(t, i, S[i]).miss, opts = PL.nearby(t, i, g).rows.filter(o => o.before != null && !used.has(idOf(ref(o.p))) && (o.p.t !== 'c' ? !(outdoors(o.p) && o.before > sun - 20) && (o.p.m || 45) >= 20 : want.length && (o.p.m || 50) >= 30 && !sweet(o.p) && o.before >= 690 && o.before < 900 && want.includes('almuerzo') && !R.some((r, q) => q < g && r.p.t === 'c' && r.p.m >= 30 && !sweet(r.p) && o.before - r.end < 75))).slice(0, 2);
      if (opts.length) add(1, 'gap', i, `El ${name(i)} tienen ${dur(R[g].beg - R[g].arr)} libres`, [[null, `Es antes de ${R[g].p.n}. Esto queda cerca y alcanza.`]], opts.map(o => { const s = ref(o.p); if (o.p.t === 'c') s.eat = 'almuerzo'; return { label: `Agregar ${o.p.n}`, T: PL.with(t, i, [...d.stops.slice(0, g), s, ...d.stops.slice(g)], (t.saved || []).filter(x => idOf(x) !== idOf(s))), note: [`Quedaría a las ${fmt(o.before)}`] }; }), { id: idOf(d.stops[g]) });
    }
  }

  // 9. lo mismo dos veces
  const seen = {}; t.days.forEach((d, i) => real(d).forEach(s => { const p = full(s); if (p.t !== 'h' && p.t !== 'a') (seen[idOf(s)] ||= []).push(i); }));
  for (const id in seen) { const D = [...new Set(seen[id])]; if (D.length < 2) continue; const n = full(real(t.days[D[0]]).find(s => idOf(s) === id)).n, only = k => ({ ...t, days: t.days.map((d, i) => i === k || !D.includes(i) ? d : { ...d, stops: d.stops.filter(s => s.role || idOf(s) !== id) }) }); add(1, 'twice', null, `${n} está en dos días`, [[null, `Aparece el ${D.slice(0, 2).map(name).join(' y el ')}.`]], D.slice(0, 2).map(k => ({ label: `Dejarlo solo el ${name(k)}`, T: only(k) })), { id }); }

  // 10. letra de sanidad más baja, con un cambio cercano que tenga A
  for (let i = 0; i < N; i++) for (const [j, s] of t.days[i].stops.entries()) {
    const d = t.days[i], p = full(s); if (p.t !== 'c' || p.gr?.[0] !== 'C') continue; if (skip(i)) continue; yield 2; const r = S[i].rows[j], meal = s.eat || (r.beg < 660 ? 'desayuno' : r.beg < 1020 ? 'almuerzo' : 'cena'), at = PL.start(p);
    const f = s.fix != null ? [] : PL.foods(t, at, meal, iso(i), r.beg, foods(i)).filter(q => q.gr?.[0] === 'A' && (q.m ?? 50) >= 30).slice(0, 8).map(q => { const n = { ...ref(q), ...(s.eat ? { eat: s.eat } : {}) }, T = PL.with(t, i, d.stops.map((x, k) => k === j ? n : x), [...(t.saved || []).filter(x => idOf(x) !== idOf(n)), bare(s)]), z = PL.load(T, i); return { q, T, z }; }).filter(o => !o.z.bad && !o.z.over && o.z.travel < L[i].travel + 20).slice(0, 2);
    add(1, 'grade', i, `${p.n} tiene letra C en sanidad`, [[null, 'Es la más baja de las tres. Si prefieren cambiarlo, estos quedan cerca y tienen A.'].slice(0, 2)], f.map(o => ({ label: `Cambiar por ${o.q.n}`, T: o.T, note: [o.q.o ? `Pide: ${o.q.o}` : o.q.a] })), { id: idOf(s), see: !f.length, hint: f.length ? '' : 'No encontré un cambio cercano que tenga A.' });
  }

  // 11. comidas que faltan
  if (only != null) return { list: out.sort((a, b) => b.sev - a.sev), load: L };
  yield 2; const miss = t.days.map((_, i) => L[i].n ? PL.meals(t, i, S[i]).miss : []), M = miss.flatMap((m, i) => m.length ? [[i, m]] : []);
  if (M.length) add(1, 'meals', null, M.length > 1 ? `Faltan comidas en ${M.length} días` : 'Falta una comida', M.map(([i, m]) => [name(i), m]), [], { act: ['rv-meals', 'Ponerlas por mí'], meals: true });

  // 12. imperdibles que sí tienen dónde caber
  const sv = (t.saved || []).filter(s => !used.has(idOf(s)) && full(s).t !== 'c'); if (sv.length) { yield 3; const r = yield* PL.spreadG(t, sv); if (r.put.length) add(1, 'saved', null, r.put.length > 1 ? `Caben ${r.put.length} imperdibles más` : 'Cabe un imperdible más', r.put.map(x => [full(x.s).n, name(x.i)]), [{ label: r.put.length > 1 ? 'Agregarlos' : 'Agregarlo', T: r.T }], { id: r.put.map(x => idOf(x.s)).join() }); }

  // 13. días con espacio de sobra: un clásico que falte y quede a la mano
  const taken = new Set(used), sug = []; for (let i = 0; i < N; i++) {
    yield 3; const d = t.days[i], a = L[i]; if (sug.length > 2 || !a.n || a.over || a.bad || a.flight || a.left < 170 || a.act > 400 || out.some(o => o.key.startsWith('gap') && o.i === i)) continue; const pts = real(d).map(full).filter(p => p.t !== 'h' && p.t !== 'a').map(p => p.ll); if (!pts.length) continue; const sun = sunset(iso(i));
    const near = PL.C.P.filter(p => p.t === 'v' && p.m && !taken.has(p.id) && p.g.some(g => ['iconos', 'museos', 'miradores', 'parques'].includes(g))).map(p => [p, Math.min(...pts.map(q => Math.hypot((q[0] - p.ll[0]) * 111000, (q[1] - p.ll[1]) * 84000)))]).filter(x => x[1] < 1500).sort((x, z) => x[1] - (x[0].g.includes('iconos') ? 700 : 0) - z[1] + (z[0].g.includes('iconos') ? 700 : 0)).slice(0, 7), tests = []; for (const [p] of near) { yield 3; tests.push(PL.test(t, i, ref(p))); }
    const f = tests.filter(r => r.ok && r.load.act < HEAVY - 60 && r.load.travel < a.travel + 25 && !r.S.rows.some((x, q) => outdoors(x.p) && x.beg > sun - 20 && r.T.days[i].stops[q].fix == null)).slice(0, 2);
    if (f.length) { f.forEach(r => taken.add(r.s.p)); sug.push(i); add(1, 'more', i, `Al ${name(i)} le sobra tiempo`, [[null, `Terminan a las ${fmt(a.end)}. Esto queda cerca de su ruta y cabe.`]], f.map(r => ({ label: `Agregar ${full(r.s).n}`, T: r.T, note: [`Quedaría a las ${fmt(r.S.rows[r.k].beg)}`] }))); }
  }
  return { list: out.sort((a, b) => b.sev - a.sev), load: L };
}
