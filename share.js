// Compartir: copia sin datos personales, versión en texto y versión en imagen.
import { addDays, fmt, dur } from './plan.js?v=18';
import { tr, range } from './i18n.js?v=18';
import { paint } from './mosaic.js?v=18';

export const only = (t, i) => { const y = t.stay, a = !i, z = i === t.days.length - 1; return { ...t, start: addDays(t.start, i), days: [t.days[i]], saved: [], notes: '', stay: y && (a || z) ? { ...y, at: a ? y.at : null, ci: a ? y.ci : null, dt: z ? y.dt : null, co: z ? y.co : null } : null }; };
// quita hotel, notas y reservas; las fechas se omiten al empaquetar y al escribir
export function publicCopy(t, PL) {
  const st = s => { const { note, fix, lead, ...r } = s; return r; };
  return { ...t, base: null, stay: null, notes: '', days: t.days.map(d => ({ title: d.title, at: d.at, out: d.out, back: d.back, note: '', stops: d.stops.filter(s => !s.role && PL.full(s).t !== 'h').map(st) })), saved: (t.saved || []).filter(s => PL.full(s).t !== 'h').map(st) };
}
const legText = (leg, NET) => !leg || leg.far ? '' : leg.mode === 'walk' ? (leg.min > 4 ? tr(`A pie, ${dur(leg.min)}`) : '') : `metro ${leg.rides.map(r => r.r).join(' + ')}, ${range(NET.S[leg.rides[0].from][0], NET.S[leg.rides.at(-1).to][0])}, ${dur(leg.min)}`;

export function tripText(t, { PL, NET, dayName, pub }) {
  const n = t.days.length, L = [`*${t.name}*`];
  if (!pub) L.push((n > 1 ? range(dayName(t.start), dayName(addDays(t.start, n - 1))) : dayName(t.start)) + (t.base ? `. ${tr(`Salen de ${t.base.n}`)}` : ''));
  t.days.forEach((d, i) => {
    const S = PL.schedule(t, i); L.push('', `*${pub ? tr(`Día ${i + 1}`) : dayName(addDays(t.start, i))}: ${tr(d.title || 'Día libre')}*`);
    if (d.note) L.push(d.note);
    S.rows.forEach((r, j) => { const g = legText(r.leg, NET); if (g) L.push(`   ${g}`); L.push(`${fmt(r.beg)}  ${tr(r.p.n)}, ${r.p.a}${d.stops[j].note ? `\n   ${d.stops[j].note}` : ''}`); });
    if (S.back) { const g = legText(S.back, NET); L.push(`   ${tr('De vuelta en el hotel')}${g ? `: ${g}` : ''}`); }
  });
  if (t.notes) L.push('', `*${tr('Notas del viaje')}*`, t.notes);
  return L.join('\n');
}

export async function tripImage(t, { PL, NET, T, dayName, pub }) {
  await Promise.all(['600 64px Jost', '600 40px Jost', '500 30px Figtree', '600 32px Figtree', '400 28px Figtree'].map(f => document.fonts.load(f).catch(() => 0)));
  const W = 1080, P = 64, one = t.days.length === 1, cv = document.createElement('canvas'), x = cv.getContext('2d'), HEAD = 400;
  const wrap = (s, w) => { const o = ['']; for (const k of s.split(' ')) { const n = o.at(-1) ? `${o.at(-1)} ${k}` : k; if (x.measureText(n).width > w && o.at(-1)) o.push(k); else o[o.length - 1] = n; } return o; };
  const svg = {}; for (const k in T) svg[k] = await new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'data:image/svg+xml,' + encodeURIComponent(T[k][0].replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"').replaceAll('currentColor', '#fff')); });
  const tile = (k, X, Y, s) => { x.fillStyle = T[k][2]; x.beginPath(); x.roundRect(X, Y, s, s, s * .24); x.fill(); if (svg[k]) x.drawImage(svg[k], X + s * .2, Y + s * .2, s * .6, s * .6); };
  const bul = (r, X, Y) => { const [n, b, f] = NET.R[r] || [r, '#808183', '#fff']; x.fillStyle = b; x.beginPath(); x.roundRect(X, Y - 19, 38, 38, 9); x.fill(); x.fillStyle = f; x.font = '700 24px Figtree, sans-serif'; x.textAlign = 'center'; x.fillText(n, X + 19, Y + 9); x.textAlign = 'left'; };
  const S = t.days.map((_, i) => PL.schedule(t, i));
  const body = draw => {
    let y = HEAD + 58; const put = (s, X, Y, f, c) => { s = tr(s); x.font = f; x.fillStyle = c; if (draw) x.fillText(s, X, Y); };
    if (one) S[0].rows.forEach((r, j) => {
      if (r.leg && !r.leg.far && (j || t.base)) { if (draw) { let X = P + 92; if (r.leg.mode === 'walk') put(`A pie, ${dur(r.leg.min)}`, X, y + 8, '500 28px Figtree, sans-serif', '#5a6b82'); else { for (const k of r.leg.rides) { bul(k.r, X, y - 2); X += 48; } put(`${dur(r.leg.min)}, ${range(NET.S[r.leg.rides[0].from][0], NET.S[r.leg.rides.at(-1).to][0])}`, X + 6, y + 8, '500 28px Figtree, sans-serif', '#5a6b82'); } } y += 62; }
      if (draw) tile(r.p.t in T ? r.p.t : 'v', P, y - 22, 64);
      put(fmt(r.beg), P + 92, y, '600 28px Figtree, sans-serif', '#1e4f9c'); y += 42; x.font = '600 38px Jost, sans-serif'; for (const l of wrap(tr(r.p.n), W - P * 2 - 92)) { put(l, P + 92, y, '600 38px Jost, sans-serif', '#14233f'); y += 44; }
      put(wrap(r.p.a, W - P * 2 - 92)[0], P + 92, y - 4, '400 28px Figtree, sans-serif', '#5a6b82'); y += 62;
    });
    else t.days.forEach((d, i) => {
      if (draw) { x.fillStyle = '#1e4f9c'; x.beginPath(); x.roundRect(P, y - 24, 72, 72, 14); x.fill(); x.fillStyle = '#fff'; x.font = '600 38px Jost, sans-serif'; x.textAlign = 'center'; x.fillText(pub ? i + 1 : +addDays(t.start, i).slice(8), P + 36, y + 25); x.textAlign = 'left'; }
      put(pub ? `Día ${i + 1}` : dayName(addDays(t.start, i)), P + 100, y, '600 27px Figtree, sans-serif', '#1e4f9c'); y += 42; x.font = '600 38px Jost, sans-serif'; for (const l of wrap(tr(d.title || 'Día libre'), W - P * 2 - 100)) { put(l, P + 100, y, '600 38px Jost, sans-serif', '#14233f'); y += 44; }
      x.font = '400 29px Figtree, sans-serif'; for (const l of wrap(S[i].rows.filter(r => r.p.t !== 'h').map(r => tr(r.p.n)).join(', ') || tr('Sin paradas todavía'), W - P * 2 - 100)) { put(l, P + 100, y - 2, '400 29px Figtree, sans-serif', '#42526a'); y += 39; } y += 40;
    });
    return y;
  };
  cv.width = W; const H = body(false) + 60; cv.height = H; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  const m = document.createElement('canvas'); paint(m, { w: W, h: HEAD - 40, dpr: 1, tile: 14, hmax: 11, hold: .6, snow: true, clear: 190 }); x.drawImage(m, 0, 0);
  x.fillStyle = '#fff'; x.font = '600 70px Jost, sans-serif'; let y = 98; const ttl = wrap(tr(one ? t.days[0].title || 'Día libre' : t.name), W - P * 2).slice(0, 2); for (const l of ttl) { x.fillText(l, P, y); y += 72; }
  x.font = '500 32px Figtree, sans-serif'; x.fillText(tr(pub ? (one ? 'Plan para un día en Nueva York' : `${t.days.length} días en Nueva York`) : one ? dayName(t.start) : range(dayName(t.start), dayName(addDays(t.start, t.days.length - 1)))), P, y - 18);
  body(true); x.font = '500 25px Figtree, sans-serif'; x.fillStyle = '#5a6b82'; x.fillText(`Ruta NYC, ${location.host}${location.pathname.replace(/\/(index\.html)?$/, '')}`, P, H - 34);
  return new Promise(ok => cv.toBlob(ok, 'image/png'));
}
