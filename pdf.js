// Escribe el itinerario en un PDF, sin servidor ni librerías: texto real que se puede buscar, enlaces a Google Maps y letras incluidas.
import { addDays, fmt, dur, cost } from './plan.js?v=18';
import { tr, range, lang } from './i18n.js?v=18';
import { paint } from './mosaic.js?v=18';

const W = 595.28, H = 841.89, M = 44, INK = '#14233f', DIM = '#54647c', ACT = '#1e4f9c';
const n2 = v => +v.toFixed(2), rgb = c => [1, 3, 5].map(i => n2(parseInt(c.length === 4 ? c[(i + 1) / 2] + c[(i + 1) / 2] : c.slice(i, i + 2), 16) / 255)).join(' ');
const bytes = s => Uint8Array.from(s, c => c.charCodeAt(0) & 255);
const zip = async u => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
const u16 = s => 'FEFF' + [...Array(s.length)].map((_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('').toUpperCase();
const esc = u => encodeURI(decodeURI(u)).replace(/[()\\]/g, c => '%' + c.charCodeAt(0).toString(16));

class Doc {
  constructor(F) { this.F = F; this.pages = []; this.img = null; this.add(); }
  add() { this.p = { s: [], links: [] }; this.pages.push(this.p); }
  ch(f, c) { const g = this.F[f].g; return g[c] || g[c.normalize('NFD')[0]] || g['?']; }
  width(s, f, z) { let w = 0; for (const c of s) w += this.ch(f, c)[1]; return w * z / 1000; }
  text(s, x, y, z, f = 'text', c = INK) { if (s) this.p.s.push(`BT /${f} ${z} Tf ${rgb(c)} rg ${n2(x)} ${n2(H - y)} Td <${[...s].map(k => this.ch(f, k)[0].toString(16).padStart(4, '0')).join('')}> Tj ET`); }
  wrap(s, w, z, f = 'text') { const o = ['']; for (const k of String(s).split(/\s+/)) { const t = o.at(-1) ? `${o.at(-1)} ${k}` : k; if (o.at(-1) && this.width(t, f, z) > w) o.push(k); else o[o.length - 1] = t; } return o; }
  box(x, y, w, h, c, r = 0) {
    const Y = H - y - h, k = r * .4477, a = n2;
    this.p.s.push(`${rgb(c)} rg ` + (r ? `${a(x + r)} ${a(Y)} m ${a(x + w - r)} ${a(Y)} l ${a(x + w - k)} ${a(Y)} ${a(x + w)} ${a(Y + k)} ${a(x + w)} ${a(Y + r)} c ${a(x + w)} ${a(Y + h - r)} l ${a(x + w)} ${a(Y + h - k)} ${a(x + w - k)} ${a(Y + h)} ${a(x + w - r)} ${a(Y + h)} c ${a(x + r)} ${a(Y + h)} l ${a(x + k)} ${a(Y + h)} ${a(x)} ${a(Y + h - k)} ${a(x)} ${a(Y + h - r)} c ${a(x)} ${a(Y + r)} l ${a(x)} ${a(Y + k)} ${a(x + k)} ${a(Y)} ${a(x + r)} ${a(Y)} c f` : `${a(x)} ${a(Y)} ${a(w)} ${a(h)} re f`));
  }
  link(x, y, w, h, u) { this.p.links.push(`<</Type/Annot/Subtype/Link/Border[0 0 0]/Rect[${n2(x)} ${n2(H - y - h)} ${n2(x + w)} ${n2(H - y)}]/A<</S/URI/URI(${esc(u)})>>>>`); }
  async out(title) {
    const O = [], add = (d, st) => (O.push([d, st]), O.length), Z = async (u, d = '') => { const z = await zip(u); return add(`<<${d}/Filter/FlateDecode/Length ${z.length}>>`, z); };
    const res = []; for (const f in this.F) {
      const x = this.F[f], gs = Object.entries(x.g), W1 = gs.map(([, g]) => g).sort((a, b) => a[0] - b[0]).filter((g, i, L) => !i || L[i - 1][0] !== g[0]).map(g => `${g[0]}[${g[1]}]`).join(' ');
      const file = await Z(x.ttf, `/Length1 ${x.ttf.length}`), name = `RUTANY+${x.n}`, de = add(`<</Type/FontDescriptor/FontName/${name}/Flags 4/FontBBox[${x.b.join(' ')}]/ItalicAngle 0/Ascent ${x.a}/Descent ${x.d}/CapHeight 700/StemV 80/FontFile2 ${file} 0 R>>`);
      const cid = add(`<</Type/Font/Subtype/CIDFontType2/BaseFont/${name}/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/FontDescriptor ${de} 0 R/CIDToGIDMap/Identity/DW 500/W[${W1}]>>`);
      const maps = gs.map(([c, g]) => `<${g[0].toString(16).padStart(4, '0')}> <${u16(c).slice(4)}>`), parts = []; for (let i = 0; i < maps.length; i += 100) { const q = maps.slice(i, i + 100); parts.push(`${q.length} beginbfchar\n${q.join('\n')}\nendbfchar`); }
      const uni = await Z(bytes(`/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo <</Registry(Adobe)/Ordering(UCS)/Supplement 0>> def /CMapName /Adobe-Identity-UCS def /CMapType 2 def 1 begincodespacerange <0000> <ffff> endcodespacerange\n${parts.join('\n')}\nendcmap CMapName currentdict /CMap defineresource pop end end`));
      res.push(`/${f} ${add(`<</Type/Font/Subtype/Type0/BaseFont/${name}/Encoding/Identity-H/DescendantFonts[${cid} 0 R]/ToUnicode ${uni} 0 R>>`)} 0 R`);
    }
    const im = this.img && add(`<</Type/XObject/Subtype/Image/Width ${this.img.w}/Height ${this.img.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${this.img.d.length}>>`, this.img.d);
    const root = O.length + 1 + this.pages.length * 2, kids = [];
    for (const p of this.pages) { const c = await Z(bytes(p.s.join('\n'))); kids.push(add(`<</Type/Page/Parent ${root} 0 R/MediaBox[0 0 ${W} ${H}]/Contents ${c} 0 R/Resources<</Font<<${res.join('')}>>${im ? `/XObject<</sky ${im} 0 R>>` : ''}>>${p.links.length ? `/Annots[${p.links.join('')}]` : ''}>>`)); }
    add(`<</Type/Pages/Kids[${kids.map(k => `${k} 0 R`).join(' ')}]/Count ${kids.length}>>`); const cat = add(`<</Type/Catalog/Pages ${root} 0 R/Lang(${lang})/ViewerPreferences<</DisplayDocTitle true>>>>`), inf = add(`<</Title<${u16(title)}>/Creator(Ruta NYC)>>`);
    const P = [bytes('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n')], at = []; let n = P[0].length; const put = u => { P.push(u); n += u.length; };
    O.forEach(([d, st], i) => { at.push(n); put(bytes(`${i + 1} 0 obj\n${d}\n`)); if (st) { put(bytes('stream\n')); put(st); put(bytes('\nendstream\n')); } put(bytes('endobj\n')); });
    const x0 = n; put(bytes(`xref\n0 ${O.length + 1}\n0000000000 65535 f \n${at.map(a => `${String(a).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${O.length + 1}/Root ${cat} 0 R/Info ${inf} 0 R>>\nstartxref\n${x0}\n%%EOF`));
    return new Blob(P, { type: 'application/pdf' });
  }
}

let fonts;
const load = async () => { if (fonts) return fonts; const F = await fetch('data/fonts.json').then(r => r.json()); await Promise.all(Object.keys(F).map(async k => { F[k].ttf = new Uint8Array(await fetch(`vendor/pdf-${k}.ttf`).then(r => r.arrayBuffer())); })); return fonts = F; };

export async function tripPDF(t, { PL, NET, T, dayName, pub, maps }) {
  const D = new Doc(await load()), one = t.days.length === 1, n = t.days.length, y9 = pub ? null : t.stay, R = W - M;
  const HEAD = 150, cv = document.createElement('canvas'); paint(cv, { w: Math.round(W * 2), h: HEAD * 2, dpr: 1, tile: 15, hmax: 9, hold: .62, snow: true, clear: 150 });
  const jp = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', .9)); D.img = { w: cv.width, h: cv.height, d: new Uint8Array(await jp.arrayBuffer()) };
  D.p.s.push(`q ${W} 0 0 ${HEAD} 0 ${H - HEAD} cm /sky Do Q`);
  const title = one ? tr(t.days[0].title || 'Día libre') : tr(t.name); let y = 50; for (const l of D.wrap(title, R - M, 27, 'title').slice(0, 2)) { D.text(l, M, y, 27, 'title', '#ffffff'); y += 29; }
  D.text(tr(pub ? (one ? 'Plan para un día en Nueva York' : `${n} días en Nueva York`) : one ? dayName(t.start) : range(dayName(t.start), dayName(addDays(t.start, n - 1)))), M, y - 9, 12.5, 'bold', '#ffffff');
  y = HEAD + 26;
  // datos del hotel y los vuelos
  const air = k => PL.by[k] ? tr(PL.by[k].n) : '', facts = pub ? [] : [t.base && ['Hotel', `${t.base.n}, ${t.base.a}`], y9?.at != null && ['Llegada', [fmt(y9.at), air(y9.al)].filter(Boolean).join(', ')], y9?.ci != null && ['Check in', fmt(y9.ci)], y9?.co != null && ['Check out', fmt(y9.co)], y9?.dt != null && ['Vuelo de regreso', [fmt(y9.dt), air(y9.dl)].filter(Boolean).join(', ')]].filter(Boolean);
  for (const [k, v] of facts) { D.text(tr(k), M, y, 10.5, 'bold', DIM); for (const l of D.wrap(v, R - M - 110, 10.5)) { D.text(l, M + 110, y, 10.5); y += 15; } }
  if (facts.length) y += 14;
  const room = h => { if (y + h > H - 52) { D.add(); y = 56; } };
  const badge = (r, x, yy) => { const [q, b, f] = NET.R[r] || [r, '#808183', '#ffffff'], w = Math.max(14, D.width(q, 'bold', 9) + 7); D.box(x, yy - 10.5, w, 14, b, 3.5); D.text(q, x + (w - D.width(q, 'bold', 9)) / 2, yy, 9, 'bold', f || '#ffffff'); return w + 4; };
  const X = M + 92, wide = R - X;
  const legLines = (leg, dest) => {
    if (!leg) return; if (leg.far) { room(16); D.text(tr('El metro no conecta bien estos dos puntos.'), X, y, 9.5, 'text', DIM); y += 16; return; }
    if (leg.mode === 'walk') { room(18); D.text(tr(`A pie, ${dur(leg.min)}`), X, y, 9.5, 'text', DIM); y += 18; return; }
    leg.rides.forEach((r, i) => { const S = NET.S, s = `${S[r.from][0]} a ${S[r.to][0]}`, L = D.wrap(`${tr(`Dirección ${r.head}`)}. ${range(S[r.from][0], S[r.to][0])}, ${tr(`${r.n} ${r.n === 1 ? 'parada' : 'paradas'}`)}${i === leg.rides.length - 1 ? `. ${tr(`${dur(leg.min)} en total`)}` : ''}`, wide - 24, 9.5); room(L.length * 12.5 + 5); const w = badge(r.r, X, y); L.forEach(l => { D.text(l, X + w, y, 9.5, 'text', DIM); y += 12.5; }); y += 4; }); y += 1;
  };
  t.days.forEach((d, i) => {
    const S = PL.schedule(t, i); if (i) y += 12; room(120);
    if (!one || pub) { D.box(M, y - 15, R - M, 1, '#dbe3ed'); y += 8; D.text(pub ? tr(`Día ${i + 1}`) : dayName(addDays(t.start, i)), M, y, 10.5, 'bold', ACT); y += 21; for (const l of D.wrap(tr(d.title || 'Día libre'), R - M, 18, 'title')) { D.text(l, M, y, 18, 'title'); y += 21; } }
    if (d.note && !pub) for (const l of D.wrap(d.note, R - M, 9.5)) { room(14); D.text(l, M, y, 9.5, 'text', DIM); y += 13; }
    y += 4; if (!d.stops.length) { D.text(tr('Sin paradas todavía'), M, y, 10.5, 'text', DIM); y += 16; }
    let num = 0;
    S.rows.forEach((r, j) => {
      const s = d.stops[j], p = r.p; if (r.leg) { room(78); legLines(r.leg); }
      const nm = D.wrap(tr(p.n), wide, 12.5, 'title'), sub = r.role === 'dep' ? `Estar en el aeropuerto a las ${fmt(r.due)}` : r.role === 'bag' ? `Salgan a más tardar a las ${fmt(r.go)}` : r.role === 'arr' ? `Unos ${dur(p.m)} para salir del aeropuerto` : `${tr(p.a)}${p.m && !r.role ? `, ${dur(p.m)}` : ''}`;
      const L = [...D.wrap(r.role ? tr(sub) : [sub, PL.by[p.p] && cost(p) ? tr(cost(p)) : '', /^[ABC]$/.test(p.gr?.[0] || '') ? tr(`Sanidad ${p.gr[0]}`) : ''].filter(Boolean).join('. '), wide, 9.5).map(l => [l, 'text', DIM]), ...(p.t === 'c' && p.o ? D.wrap(tr(`Pide: ${p.o}`), wide, 9.5).map(l => [l, 'bold', INK]) : []), ...(s.note && !pub ? D.wrap(s.note, wide, 9.5).map(l => [l, 'text', INK]) : [])];
      room(nm.length * 15 + L.length * 12.5 + 10); const y0 = y;
      D.box(M, y - 11.5, 16, 16, (T[p.t] || T.v)[2], 4); if (!r.role) { const q = String(++num); D.text(q, M + 8 - D.width(q, 'bold', 9.5) / 2, y, 9.5, 'bold', '#ffffff'); }
      D.text(fmt(r.beg), M + 23, y, 10.5, 'bold', ACT); if (s.fix != null && !r.role) D.text(tr('Hora fija'), M + 23, y + 12, 8.5, 'text', DIM); else if (s.eat) D.text(tr(s.eat[0].toUpperCase() + s.eat.slice(1)), M + 23, y + 12, 8.5, 'text', DIM);
      nm.forEach(l => { D.text(l, X, y, 12.5, 'title'); y += 15; }); L.forEach(([l, f, c]) => { D.text(l, X, y - 1.5, 9.5, f, c); y += 12.5; }); D.link(X, y0 - 11, wide, y - y0, maps(p)); y += 8;
    });
    if (S.back) { legLines(S.back); room(16); D.box(M, y - 11.5, 16, 16, T.h[2], 4); D.text(fmt(S.end), M + 23, y, 10.5, 'bold', ACT); D.text(tr('De vuelta en el hotel'), X, y, 12.5, 'title'); y += 18; }
  });
  const sv = one ? [] : (t.saved || []).map(s => PL.full(s));
  if (sv.length) { y += 14; room(70); D.box(M, y - 15, R - M, 1, '#dbe3ed'); y += 12; D.text(tr('Imperdibles por ubicar'), M, y, 18, 'title'); y += 20; for (const p of sv) { const a = D.wrap(`${tr(p.n)}, ${p.a}${p.t === 'c' && p.o ? `. ${tr(`Pide: ${p.o}`)}` : ''}`, R - M - 16, 9.5); room(a.length * 12.5 + 3); D.box(M, y - 8, 8, 8, (T[p.t] || T.v)[2], 2); D.link(M, y - 9, R - M, a.length * 12.5, maps(p)); a.forEach(l => { D.text(l, M + 16, y, 9.5); y += 12.5; }); y += 3; } }
  if (t.notes && !pub && !one) { y += 14; room(70); D.box(M, y - 15, R - M, 1, '#dbe3ed'); y += 12; D.text(tr('Notas del viaje'), M, y, 18, 'title'); y += 20; for (const q of t.notes.split('\n')) for (const l of D.wrap(q, R - M, 10)) { room(14); D.text(l, M, y, 10); y += 14; } }
  y += 12; for (const l of D.wrap(tr('Toca un lugar para abrirlo en Google Maps. Las horas y los trayectos son aproximados. Los horarios del metro se obtuvieron de la MTA y pueden no estar al día. Ruta NYC no está afiliada a la MTA.'), R - M, 8.5)) { room(12); D.text(l, M, y, 8.5, 'text', DIM); y += 11; }
  D.pages.forEach((p, i) => { D.p = p; const u = location.host + location.pathname.replace(/\/(index\.html)?$/, ''), q = `${i + 1} / ${D.pages.length}`; D.text(`Ruta NYC, ${u}`, M, H - 26, 8.5, 'text', DIM); D.link(M, H - 38, 190, 16, `https://${u}/`); D.text(q, R - D.width(q, 'text', 8.5), H - 26, 8.5, 'text', DIM); });
  return D.out(title);
}
