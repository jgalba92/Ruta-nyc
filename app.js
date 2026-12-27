import { Router, parseAlerts, dist, nyEpoch, CROSS } from './router.js?v=5';
import { Planner, addDays, dow, fmt, dur, DOW, pack, unpack } from './plan.js?v=5';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '');
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const dayName = iso => `${DOW[dow(iso)].slice(0, 3)} ${+iso.slice(8)} ${MES[+iso.slice(5, 7) - 1]}`;
const hhmm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const toMin = v => { const [a, b] = v.split(':').map(Number); return a * 60 + b; };
const nyToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const T = { v: ['📍', 'Lugar', '#0039a6'], c: ['🍽️', 'Comida', '#e2520a'], m: ['🚇', 'Metro', '#00793a'], h: ['🏨', 'Hotel', '#111'], e: ['🎭', 'Evento', '#9a1f8f'], a: ['✈️', 'Aeropuerto', '#5a5d60'] };
const LIKES = { iconos: 'Clásicos', comida: 'Comida', museos: 'Museos', parques: 'Parques', miradores: 'Miradores', barrios: 'Barrios', compras: 'Compras', navidad: 'Navidad', noche: 'De noche', ninos: 'Con niños' };
const I = {
  down: '<svg viewBox="0 0 14 9" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m1 1 6 6 6-6"/></svg>',
  x: '<svg viewBox="0 0 20 20" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="m3 3 14 14M17 3 3 17"/></svg>',
  grip: '<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M2 5h16v2.4H2zM2 9h16v2.4H2zM2 13h16v2.4H2z"/></svg>',
  viaje: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M6 3v18"/><circle cx="6" cy="6" r="2.6" fill="#111"/><circle cx="6" cy="17" r="2.6" fill="#111"/><path d="M12 6h9M12 17h9"/></svg>',
  explora: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 6 6"/></svg>',
  metro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14M8 21l2-4M16 21l-2-4"/><path d="M9 13.6h.01M15 13.6h.01" stroke-width="3" stroke-linecap="round"/></svg>',
  guia: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M4 4h6a2 2 0 0 1 2 2v14a3 3 0 0 0-3-2H4zM20 4h-6a2 2 0 0 0-2 2v14a3 3 0 0 1 3-2h5z"/></svg>'
};

/* ---------- datos y guardado ---------- */
const KEY = 'ruta-nyc';
let store = { v: 1, cur: null, trips: {} };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.trips) store = s; } catch {}
const [NET, CAT] = await Promise.all(['data/subway.json', 'data/places.json'].map(u => fetch(u).then(r => r.json())));
const R = new Router(NET, CAT.close), PL = new Planner(CAT, R);
const trip = () => store.trips[store.cur];
let openDay = null, tab = 'viaje', filter = 'all', showNet = false, netAuto = false, me = null, undoState = null, alertsAt = 0;
let saveOK = true;
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); saveOK = true; } catch { if (saveOK) toast('No se pudo guardar en este navegador. Comparte el enlace para no perder cambios.'); saveOK = false; } };
function change(msg, fn) { const before = JSON.stringify(store); fn(); undoState = before; persist(); render(); if (msg) toast(msg, true); }
function toast(msg, undo) {
  const t = $('#toast'); t.innerHTML = `<span>${h(msg)}</span>${undo ? '<button data-a="undo">Deshacer</button>' : ''}`; t.classList.add('on');
  clearTimeout(toast.k); toast.k = setTimeout(() => t.classList.remove('on'), undo ? 6500 : 4200);
}
const dates = t => t.days.map((_, i) => addDays(t.start, i));
const cache = new Map();
const sched = i => { const t = trip(), k = JSON.stringify([t.base, t.start, i, t.days[i], alertsAt]); if (!cache.has(k)) { if (cache.size > 80) cache.clear(); cache.set(k, PL.schedule(t, i)); } return cache.get(k); };

/* ---------- mapa ---------- */
const dark = matchMedia('(prefers-color-scheme: dark)');
const map = L.map('map', { zoomControl: false, attributionControl: true }).setView([40.742, -73.985], 12);
map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
let baseLayer;
async function setBase() {
  baseLayer?.remove(); const key = window.RUTA?.googleMapsKey;
  if (key) {
    try {
      const js = (src, id) => document.getElementById(id) ? 0 : new Promise((ok, no) => { const s = Object.assign(document.createElement('script'), { src, id, onload: ok, onerror: no }); document.head.append(s); });
      await js(`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&language=es&v=weekly`, 'gmjs'); await js('vendor/googlemutant.js', 'gmut');
      baseLayer = L.gridLayer.googleMutant({ type: 'roadmap', maxZoom: 21 }).addTo(map); return;
    } catch { /* sin Google: sigue el mapa estándar */ }
  }
  baseLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'osm', attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
}
setBase(); dark.addEventListener('change', () => render());
const gLegs = L.layerGroup().addTo(map), gMk = L.layerGroup().addTo(map), gPick = L.layerGroup().addTo(map), gNet = L.layerGroup();
const col = r => NET.R[r]?.[1] || '#808183';
const bullet = (r, big) => `<span class="bl${big ? ' big' : ''}" style="--b:${col(r)};--f:${NET.R[r]?.[2] || '#fff'}">${h(({ GS: 'S', FS: 'S', H: 'S', SI: 'SIR' })[r] || r)}</span>`;
const stLL = s => [NET.S[s][1], NET.S[s][2]];
function poly(str) { const o = []; let i = 0, a = 0, b = 0; while (i < str.length) for (const k of [0, 1]) { let r = 0, s = 0, c; do { c = str.charCodeAt(i++) - 63; r |= (c & 31) << s; s += 5; } while (c >= 32); const v = r & 1 ? ~(r >> 1) : r >> 1; if (k) { b += v; o.push([a / 1e5, b / 1e5]); } else a += v; } return o; }
const stR = () => { const z = map.getZoom(); return z < 12 ? 1.8 : z < 13 ? 3 : z < 15 ? 4.5 : 6.5; };
map.on('zoomend', () => gNet.eachLayer(l => l.setRadius?.(stR())));
function buildNet() {
  if (gNet.getLayers().length) return;
  const cv = L.canvas({ padding: .3 });
  for (const r in NET.L) for (const s of NET.L[r]) L.polyline(poly(s), { color: col(r), weight: 3.2, opacity: .85, renderer: cv, interactive: false }).addTo(gNet);
  for (const [id, s] of Object.entries(NET.S)) L.circleMarker([s[1], s[2]], { radius: stR(), color: '#111', weight: 1.6, fillColor: '#fff', fillOpacity: 1, renderer: cv }).bindPopup(() => stationPop(id)).addTo(gNet);
}
const stationPop = id => { const s = NET.S[id]; return `<b>🚇 ${h(s[0])}</b>${s[6].split(' ').map(r => bullet(r === 'S' ? 'GS' : r)).join('')}<div class="btns"><button class="b s" data-a="st-to" data-id="${id}">Ir a esta estación</button></div>`; };
const icon = (t, n, m) => L.divIcon({ className: '', iconSize: m ? [26, 26] : [34, 34], iconAnchor: m ? [13, 13] : [17, 17], popupAnchor: [0, -15], html: `<div class="mk${m ? ' m' : ''}" style="--k:${T[t][2]}">${T[t][0]}${n ? `<i>${n}</i>` : ''}</div>` });
const vis = t => filter === 'all' || filter === t;
function legLines(leg, a, b) {
  if (!leg) return;
  if (leg.nj) { const g = leg.gll, i = leg.nj === 'in'; L.polyline(i ? [a, g] : [g, b], { color: '#0039a6', weight: 3, dashArray: '8 6' }).addTo(gLegs); return legLines({ ...leg, nj: 0 }, i ? g : a, i ? b : g); }
  if (leg.mode === 'walk') return L.polyline([a, b], { color: dark.matches ? '#ddd' : '#333', weight: 3, dashArray: '2 7' }).addTo(gLegs);
  let p = a;
  for (const r of leg.rides) {
    const pts = r.stops.map(stLL);
    L.polyline([p, pts[0]], { color: dark.matches ? '#ddd' : '#333', weight: 3, dashArray: '2 7' }).addTo(gLegs);
    L.polyline(pts, { color: '#fff', weight: 8 }).addTo(gLegs); L.polyline(pts, { color: col(r.r), weight: 5 }).addTo(gLegs);
    if (vis('m')) for (const s of [r.from, r.to]) L.marker(stLL(s), { icon: icon('m', 0, 1), zIndexOffset: -200, title: NET.S[s][0] }).bindPopup(() => stationPop(s)).addTo(gMk);
    p = pts.at(-1);
  }
  L.polyline([p, b], { color: dark.matches ? '#ddd' : '#333', weight: 3, dashArray: '2 7' }).addTo(gLegs);
}
let lastFit = '';
function drawMap(force) {
  gLegs.clearLayers(); gMk.clearLayers(); const t = trip(), B = [];
  if (showNet) { buildNet(); gNet.addTo(map); } else gNet.remove();
  if (!t || tab === 'metro') return;
  if (t.base && vis('h')) { L.marker(t.base.ll, { icon: icon('h'), zIndexOffset: 500, title: t.base.n }).bindPopup(`<b>🏨 ${h(t.base.n)}</b>${h(t.base.a)}<br>Punto de partida de todos los días`).addTo(gMk); }
  if (t.base) B.push(t.base.ll);
  t.days.forEach((d, i) => {
    if (openDay != null && openDay !== i) return;
    const S = openDay === i ? sched(i) : null; let cur = t.base?.ll;
    d.stops.forEach((s, j) => {
      const p = PL.full(s); B.push(p.ll);
      if (S?.rows[j].leg && cur) legLines(S.rows[j].leg, cur, PL.start(p));
      if (S && p.v && p.t !== 'a') L.polyline([p.v[0], p.ll], { color: '#0039a6', weight: 3, dashArray: '8 6' }).addTo(gLegs);
      if (S && p.e) L.polyline([p.ll, p.e], { color: dark.matches ? '#ddd' : '#333', weight: 3, dashArray: '2 7' }).addTo(gLegs);
      cur = PL.end(p);
      if (vis(p.t)) L.marker(p.ll, { icon: icon(p.t, openDay === i ? j + 1 : 0), title: p.n }).bindPopup(`<b>${T[p.t][0]} ${h(p.n)}</b>${h(p.a)}<br><strong>${dayName(addDays(t.start, i))}</strong>${S ? ', ' + fmt(S.rows[j].beg) : ''}<div class="btns"><button class="b s" data-a="stop" data-i="${i}" data-j="${j}">Ver y editar</button><a class="b s" target="_blank" rel="noopener" href="${gmPlace(p)}">Google Maps</a></div>`).addTo(gMk);
    });
    if (S?.back) legLines(S.back, cur, t.base.ll);
  });
  const k = [store.cur, openDay, tab, t.base?.ll, openDay != null ? t.days[openDay].stops.length : 0].join();
  if (B.length && (force || k !== lastFit)) { lastFit = k; map.fitBounds(L.latLngBounds(B).pad(.08), { maxZoom: 16, paddingBottomRight: [14, 46], paddingTopLeft: [14, 14], animate: false }); }
}
const gmPlace = p => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.n}, ${p.a}, New York`)}`;
const gmDir = (a, b, w) => `https://www.google.com/maps/dir/?api=1&origin=${a}&destination=${b}&travelmode=${w ? 'walking' : 'transit'}`;
const gmEmb = (a, b, w) => `https://maps.google.com/maps?saddr=${a}&daddr=${b}&dirflg=${w ? 'w' : 'r'}&hl=es&output=embed`;

/* ---------- piezas ---------- */
const DIRES = { Uptown: 'Uptown (hacia el norte)', Downtown: 'Downtown (hacia el sur)', 'Last Stop': '', Outbound: '', Southbound: 'Southbound', Northbound: 'Northbound' };
function legSteps(leg, dest) {
  if (leg.far) return `<ol class="steps"><li>El metro no conecta bien estos dos puntos. Ábrelo en Google Maps para ver bus, ferry o carro.</li></ol>`;
  if (leg.nj) { const cr = `Cruza ${leg.nj === 'in' ? 'de Nueva Jersey a Manhattan' : 'a Nueva Jersey'} en PATH, tren o bus${leg.nj === 'in' ? ` hasta <strong>${h(leg.gate)}</strong>` : ` desde <strong>${h(leg.gate)}</strong>`}. Calculé ${CROSS} min de cruce, confírmalo en Google Maps.`, r = { ...leg, nj: 0 }; return leg.nj === 'in' ? `<div class="msg">${cr}</div>${legSteps(r, dest)}` : `${legSteps(r, leg.gate)}<div class="msg">${cr}</div>`; }
  if (leg.mode === 'walk') return `<ol class="steps"><li>Camina unos ${leg.m < 950 ? Math.round(leg.m / 50) * 50 + ' m' : (leg.m / 1000).toFixed(1).replace('.', ',') + ' km'} hasta ${h(dest)}.</li></ol>`;
  return `<ol class="steps"><li>Camina ${leg.in} min hasta la estación <b>${h(NET.S[leg.rides[0].from][0])}</b>.</li>${leg.rides.map((r, i) => {
    const lab = NET.S[r.from][3 + r.d], pl = lab in DIRES ? DIRES[lab] : lab;
    return `<li>${i ? `Transbordo en <b>${h(NET.S[r.from][0])}</b>. ` : ''}Toma ${bullet(r.r)}${r.alt.length ? 'o ' + r.alt.map(a => bullet(a)).join('') : ''} dirección <b>${h(r.head)}</b>${pl ? `<small>En la estación sigue el letrero ${h(pl)}</small>` : ''}<small>Baja en <b>${h(NET.S[r.to][0])}</b>, ${r.n} ${r.n === 1 ? 'parada' : 'paradas'}, unos ${r.min} min. Pasa cada ${Math.round(r.hw)} min.</small></li>`;
  }).join('')}<li>Camina ${leg.out} min hasta ${h(dest)}.</li></ol>`;
}
const warnHTML = leg => R.warn(leg).map(w => `<div class="msg warn">${w.lines.map(r => bullet(r)).join('')} ${h(w.text.replace(/\[(\w+)\]/g, '$1').replace(/\[[^\]]*\]/g, ''))} <small style="display:block">Aviso oficial de la MTA</small></div>`).join('');
function legHTML(leg, a, b, dest, via) {
  if (!leg) return '';
  const wn = R.warn(leg), walk = leg.mode === 'walk', c = walk ? '' : col(leg.rides[0].r);
  const head = leg.far ? '<span class="tm">Sin metro directo</span>' : walk ? `<span class="tm">${leg.nj ? 'Cruce del Hudson y a pie' : 'A pie'}, ${dur(leg.min)}</span>` : `<span>${leg.rides.map(r => bullet(r.r)).join(' ')}</span><span class="tm">${dur(leg.min)}</span><span>${h(NET.S[leg.rides[0].from][0])} → ${h(NET.S[leg.rides.at(-1).to][0])}</span>`;
  return `<li class="lg${walk ? ' walk' : ''}" style="--c:${c}"><details><summary>${head}${wn.length ? '<span class="al" style="color:var(--bad);font-weight:600">Cambio de servicio</span>' : ''}<u>Ver ruta</u></summary>${legSteps(leg, dest)}${via ? `<div class="msg">${h(via)}</div>` : ''}${warnHTML(leg)}<div class="btns" style="margin-bottom:12px"><button class="b s" data-a="gdir" data-x="${a}" data-y="${b}" data-w="${walk ? 1 : ''}" data-n="${h(dest)}">Ver en Google Maps</button></div></details></li>`;
}
const placeRow = (p, sub, act, btn) => `<div class="row"><span class="e" aria-hidden="true">${T[p.t]?.[0] || '📍'}</span><button class="g" ${act}><b>${h(p.n)}</b><small>${sub}</small></button>${btn || ''}</div>`;

/* ---------- pestaña Viaje ---------- */
function dayTips(i) {
  const t = trip(), d = addDays(t.start, i), pts = [...t.days[i].stops.map(s => PL.full(s).ll), ...(t.base ? [t.base.ll] : [])];
  return CAT.date.filter(x => x.d === d && (!x.box || pts.some(p => p[0] > x.box[0] && p[0] < x.box[2] && p[1] > x.box[1] && p[1] < x.box[3])));
}
function viewViaje() {
  const t = trip(); if (!t) return welcome();
  return t.days.map((d, i) => {
    const iso = addDays(t.start, i), op = openDay === i, S = sched(i), bad = S.rows.filter(r => r.w.some(w => w[0] === 'bad')).length;
    return `<details class="day" data-i="${i}"${op ? ' open' : ''}><summary data-a="day" data-i="${i}"><span class="num">${+iso.slice(8)}</span><span><h2>${h(d.title || 'Día libre')}</h2><small>${dayName(iso)}, ${d.stops.length ? `${d.stops.length} ${d.stops.length === 1 ? 'parada' : 'paradas'}, termina ${fmt(S.end)}` : 'sin paradas todavía'}</small>${bad ? `<small class="al">${bad} ${bad === 1 ? 'parada por revisar' : 'paradas por revisar'}</small>` : ''}</span>${I.down}</summary>${op ? dayBody(i, S) : ''}</details>`;
  }).join('') + `<div class="btns" style="margin:16px 0"><button class="b" data-a="add-day">Agregar día</button><button class="b" data-a="trips">Mis itinerarios</button></div>` + savedView();
}
function dayBody(i, S) {
  const t = trip(), d = t.days[i], out = d.out !== false && t.base; let cur = out ? t.base.ll : null, html = '';
  const tip = w => dayTips(i).filter(x => !!x.w === w).map(x => `<div class="msg${x.w ? ' warn' : ''}"><b>${h(x.t)}</b>${h(x.x)} <a href="${h(x.u)}" target="_blank" rel="noopener">${h(x.s)}</a></div>`).join('');
  const colr = l => !l ? 'transparent' : l.mode === 'walk' ? 'transparent' : col(l.rides[0].r);
  const lastC = l => !l ? 'transparent' : l.mode === 'walk' ? 'transparent' : col(l.rides.at(-1).r);
  if (out && d.stops.length) html += `<li class="st hq" data-fixed style="--c1:${colr(S.rows[0].leg)}"><button class="go" data-a="day-set" data-i="${i}"><span class="t">${fmt(d.at ?? 540)}</span><span class="n">Sales de ${h(t.base.n)}</span></button></li>`;
  const near = (t.saved || []).map(s => [s, PL.fit(t, s)]).filter(([, f]) => f && f.i === i && !f.hotel && f.m < 1300).sort((a, b) => a[1].m - b[1].m);
  S.rows.forEach((r, j) => {
    const p = r.p, nx = S.rows[j + 1]?.leg || (j === S.rows.length - 1 ? S.back : null);
    if (r.leg) html += legHTML(r.leg, cur, PL.start(p), p.v ? (p.t === 'a' ? 'la conexión al aeropuerto' : 'Castle Clinton, en Battery Park') : p.n, p.v?.[2]);
    cur = PL.end(p);
    html += `<li class="st" data-j="${j}" style="--c0:${lastC(r.leg)};--c1:${colr(nx)}"><button class="go" data-a="stop" data-i="${i}" data-j="${j}"><span class="t">${fmt(r.beg)}${d.stops[j].fix != null ? '<em>Hora fija</em>' : ''}</span><span class="n">${T[p.t]?.[0] || '📍'} ${h(p.n)}</span><span class="a">${h(p.a)}${p.m ? `, ${dur(p.m)}` : ''}</span></button><span class="grip" title="Arrastra para mover" aria-hidden="true">${I.grip}</span></li>`;
    const notes = (d.stops[j].note ? `<div class="msg">${h(d.stops[j].note)}</div>` : '') + r.w.map(w => `<div class="msg ${w[0] === 'bad' ? 'bad' : ''}">${h(w[1])}</div>`).join('');
    if (notes) html += `<li class="nt" style="--c:${colr(nx)}">${notes}</li>`;
  });
  if (S.back) html += legHTML(S.back, cur, t.base.ll, t.base.n) + `<li class="st hq" data-fixed style="--c0:${lastC(S.back)}"><div class="go" style="padding:8px 0"><span class="t">${fmt(S.end)}</span><span class="n">De vuelta en el hotel</span></div></li>`;
  return `${d.note ? `<div class="msg">${h(d.note)}</div>` : ''}${tip(true)}<div class="btns" style="margin-top:8px"><button class="b s p" data-a="add-to" data-i="${i}">Agregar parada</button>${d.stops.length > 2 ? `<button class="b s" data-a="opt" data-i="${i}">Ordenar por cercanía</button>` : ''}<button class="b s" data-a="day-set" data-i="${i}">Ajustes del día</button></div>
  ${d.stops.length ? `<ol class="strip" data-i="${i}">${html}</ol><p class="muted">${dur(S.travel)} de trayectos en total. Los tiempos son aproximados.</p>` : `<p style="margin:16px 0">Este día está vacío. Agrega una parada o usa un plan listo de Explorar.</p>`}${tip(false)}
  <div class="near">${near.length ? `<h3>Imperdibles cerca de esta ruta</h3>${near.slice(0, 8).map(([s, f]) => { const p = PL.full(s); return placeRow(p, `A ${dur(f.m / 75)} a pie de ${h(f.s.n)}`, `data-a="saved" data-id="${s.id}"`, `<button class="b s" data-a="sv-add" data-id="${s.id}" data-i="${i}">Agregar</button>`); }).join('')}` : ''}</div>`;
}
function savedView() {
  const t = trip(), sv = t.saved || []; if (!sv.length) return '';
  const g = {}; for (const s of sv) { const f = PL.fit(t, s); (g[f ? (f.hotel ? 'h' : f.i) : 'n'] ||= []).push([s, f]); }
  const keys = Object.keys(g).sort((a, b) => (a === 'h' ? -1 : b === 'h' ? 1 : a - b));
  return `<h2 class="sec">Imperdibles por ubicar (${sv.length})</h2><p class="muted">No caben todos en un día. Aquí ves dónde encaja cada uno según lo que ya vas a visitar.</p>${keys.map(k => `<details class="grp"${openDay == null && k === keys[0] ? ' open' : ''}><summary class="row" style="cursor:pointer;font-weight:700">${k === 'h' ? 'Cerca de tu hotel, cualquier día' : k === 'n' ? 'Sin día cercano' : dayName(addDays(t.start, +k)) + ', ' + h(t.days[k].title || 'Día libre')} (${g[k].length})</summary>${g[k].sort((a, b) => (a[1]?.m || 0) - (b[1]?.m || 0)).map(([s, f]) => { const p = PL.full(s); return placeRow(p, f ? (`${f.m > 2200 ? (f.m / 1000).toFixed(1).replace('.', ',') + ' km' : dur(f.m / 75) + ' a pie'} de ${h(f.s.n)}`) : h(p.a), `data-a="saved" data-id="${s.id}"`, `<button class="b s" data-a="sv-pick" data-id="${s.id}">Agregar</button>`); }).join('')}</details>`).join('')}`;
}
const welcome = () => `<h2 class="sec" style="font-size:26px;line-height:1.1;margin-top:20px">¿Dónde te vas a quedar en Nueva York?</h2><p style="margin-bottom:4px">Pon tu hotel y la app calcula cada salida y regreso en metro desde ahí.</p>${newForm()}<p style="margin:20px 0 6px" class="muted">¿Te pasaron un itinerario?</p><div class="btns"><button class="b" data-a="import">Importar enlace o archivo</button></div>`;

/* ---------- crear itinerario ---------- */
let draft = null;
const freshDraft = () => ({ name: '', start: nyToday(), n: 5, base: null, how: 'arma', likes: ['iconos', 'comida'], pace: 'normal', free: false, zones: [] });
function newForm() {
  draft ||= freshDraft(); const d = draft, z = Object.entries(CAT.Z).filter(([k]) => k !== 'aeropuerto' && CAT.plans.some(p => p.z === k));
  return `<form id="nf">
  <label class="f">Hotel o dirección<input id="nf-base" class="q" type="search" autocomplete="off" placeholder="Nombre del hotel o dirección" value="${h(d.base ? d.base.n : '')}"></label><div id="nf-res" class="res"></div>
  <div class="two"><label class="f">Primer día<input id="nf-start" type="date" value="${d.start}" required></label><label class="f">Días<input id="nf-n" type="number" min="1" max="21" value="${d.n}" required></label></div>
  <label class="f">Nombre del viaje<input id="nf-name" value="${h(d.name)}" placeholder="Nueva York con mi familia" maxlength="60"></label>
  <fieldset><legend>¿Cómo empezamos?</legend><div class="chips"><label><input type="radio" name="how" value="arma"${d.how === 'arma' ? ' checked' : ''}><span>Ármame un plan</span></label><label><input type="radio" name="how" value="vacio"${d.how === 'vacio' ? ' checked' : ''}><span>Empezar vacío</span></label></div></fieldset>
  <div id="nf-arma"${d.how === 'vacio' ? ' hidden' : ''}>${prefs(d, z)}</div>
  <button class="b p w" style="margin-top:20px">Crear itinerario</button></form>`;
}
const prefs = (d, z) => `<fieldset><legend>¿Qué te gusta?</legend><div class="chips">${Object.entries(LIKES).map(([k, v]) => `<label><input type="checkbox" name="like" value="${k}"${d.likes.includes(k) ? ' checked' : ''}><span>${v}</span></label>`).join('')}</div></fieldset>
  <fieldset><legend>¿Por dónde quieres moverte?</legend><div class="chips"><label><input type="checkbox" name="zone" value="hotel"${d.zones.includes('hotel') ? ' checked' : ''}><span>Cerca de mi hotel</span></label>${z.map(([k, v]) => `<label><input type="checkbox" name="zone" value="${k}"${d.zones.includes(k) ? ' checked' : ''}><span>${h(v)}</span></label>`).join('')}</div><p class="muted" style="margin-top:6px">Sin marcar nada, recorre toda la ciudad.</p></fieldset>
  <fieldset><legend>Ritmo</legend><div class="chips">${[['suave', 'Suave'], ['normal', 'Normal'], ['intenso', 'Intenso']].map(([k, v]) => `<label><input type="radio" name="pace" value="${k}"${d.pace === k ? ' checked' : ''}><span>${v}</span></label>`).join('')}</div></fieldset>
  <label class="ck" style="margin-top:12px"><input type="checkbox" name="free"${d.free ? ' checked' : ''}>Solo lugares gratis</label>`;
function readPrefs(f, d) { const c = n => $$(`input[name=${n}]:checked`, f).map(x => x.value); d.likes = c('like'); d.zones = c('zone'); d.pace = c('pace')[0] || 'normal'; d.free = $('input[name=free]', f)?.checked || false; if (c('how')[0]) d.how = c('how')[0]; }
function createTrip() {
  const d = draft; let days = Array.from({ length: d.n }, () => ({ title: '', at: 540, stops: [] }));
  if (d.how === 'arma') days = PL.generate({ start: d.start, days: d.n, base: d.base, zones: d.zones, likes: d.likes, pace: d.pace, free: d.free }).map(x => ({ ...x, stops: x.stops.map(s => ({ id: uid(), ...s })) }));
  const t = { id: uid(), name: d.name || 'Nueva York', start: d.start, base: d.base, days, saved: [] };
  days.forEach((x, i) => { const o = PL.optimize(t, i); if (o) x.stops = o; });
  close(); draft = null; openDay = 0; tab = 'viaje';
  change('Itinerario creado', () => { store.trips[t.id] = t; store.cur = t.id; }); $('#panel').scrollTop = 0;
}

/* ---------- búsqueda ---------- */
const inNYC = ([a, b]) => a > 40.48 && a < 40.95 && b > -74.3 && b < -73.65;
const local = q => { const w = norm(q).split(/\s+/).filter(Boolean); if (!w.length) return []; return CAT.P.map(p => { const n = norm(p.n), all = norm([p.n, p.a, CAT.Z[p.z], p.g.join(' '), T[p.t][1], p.d].join(' ')); return [p, w.every(x => all.includes(x)) ? (n.startsWith(w[0]) ? 3 : 0) + w.filter(x => n.includes(x)).length * 2 + 1 : 0]; }).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0]); };
const J = (u, ms = 9000) => fetch(u, { signal: AbortSignal.timeout(ms) }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
const kind = p => { const v = p.osm_value, k = p.osm_key; return /hotel|hostel|guest_house|apartment/.test(v) ? 'h' : /restaurant|cafe|fast_food|bar|pub|food_court|ice_cream|bakery|deli/.test(v) ? 'c' : /theatre|cinema|arts_centre|stadium/.test(v) ? 'e' : k === 'aeroway' ? 'a' : 'v'; };
const ph2 = f => { const p = f.properties, st = [p.housenumber, p.street].filter(Boolean).join(' '); return { n: p.name || st, a: [p.name ? st : '', p.district || p.city].filter(Boolean).join(', ') || p.city || 'Nueva York', ll: [+f.geometry.coordinates[1].toFixed(5), +f.geometry.coordinates[0].toFixed(5)], t: kind(p) }; };
// índice propio: hoteles, comida y atracciones de OpenStreetMap. Se carga aparte para no frenar el arranque.
let IDX = null, idxP = null;
const loadIdx = () => idxP ||= fetch('data/osm.json').then(r => r.json()).then(j => IDX = j.P.map(([n, a, y, x, t, g, nj]) => ({ n, a, ll: [(y + 4000000) / 1e5, (x - 7400000) / 1e5], t, k: g, nj, q: norm(n), w: norm(`${n} ${a} ${g}`) }))).catch(() => { idxP = null; });
const ES = { hamburguesa: 'burger', hamburguesas: 'burger', pollo: 'chicken', colombiana: 'colombian', colombiano: 'colombian', colombianos: 'colombian', italiana: 'italian', italiano: 'italian', china: 'chinese', chino: 'chinese', mexicana: 'mexican', mexicano: 'mexican', japonesa: 'japanese', japones: 'japanese', coreana: 'korean', coreano: 'korean', india: 'indian', francesa: 'french', peruana: 'peruvian', carne: 'steak', mariscos: 'seafood', helado: 'ice cream', helados: 'ice cream', postre: 'dessert', postres: 'dessert', panaderia: 'bakery', donas: 'donut', desayuno: 'breakfast', cafeteria: 'cafe', libreria: 'books', juguetes: 'toys', museo: 'museum', museos: 'museum', parque: 'park', teatro: 'theatre', cine: 'cinema', mirador: 'viewpoint', biblioteca: 'library', tacos: 'taco', restaurantes: '', restaurante: '', cerca: '', de: '', en: '', comida: '' };
const nearSt = ll => { let b = null, m = 1e9; for (const k in NET.S) { const d = dist(ll, stLL(k)); if (d < m) { m = d; b = NET.S[k][0]; } } return b; };
const withA = p => p.a ? p : { ...p, a: `Cerca de la estación ${nearSt(p.ll)}` };
function idxFind(q, act) {
  if (!IDX) return []; const w = norm(q).split(/\s+/).map(x => x in ES ? ES[x] : x).filter(Boolean); if (!w.length) return [];
  const c = trip()?.base?.ll || [40.7527, -73.9857], o = [];
  for (const p of IDX) { if (!w.every(x => p.w.includes(x))) continue; const nm = w.filter(x => p.q.includes(x)).length; o.push([p, nm * 3 + (p.q.startsWith(w[0]) ? 2 : 0) + (p.q === w.join(' ') ? 4 : 0) + (act === 'pick-base' && p.t === 'h' ? 6 : 0) - Math.min(8, dist(c, p.ll) / 1500)]); }
  return o.sort((a, b) => b[1] - a[1]).slice(0, 10).map(x => withA(x[0]));
}
const title = s => s.toLowerCase().replace(/(^|[\s-])\w/g, x => x.toUpperCase());
const addresses = q => J(`https://geosearch.planninglabs.nyc/v2/autocomplete?size=5&text=${encodeURIComponent(q)}`, 6000).then(j => j.features.map(f => { const [n, ...r] = f.properties.label.replace(/, USA$/, '').split(', '); return { n: title(n), a: r.join(', '), ll: [+f.geometry.coordinates[1].toFixed(5), +f.geometry.coordinates[0].toFixed(5)], t: 'v' }; }).filter(x => /^\d/.test(x.n)));
// búsqueda más amplia en internet, solo cuando la persona la pide
const more = q => { const c = trip()?.base?.ll || [40.75, -73.985]; return J(`https://photon.komoot.io/api/?limit=12&lat=${c[0]}&lon=${c[1]}&zoom=13&location_bias_scale=0.3&bbox=-74.27,40.48,-73.68,40.93&q=${encodeURIComponent(q)}`, 5000).then(j => j.features.map(ph2))
  .catch(() => J(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=10&viewbox=-74.27,40.93,-73.68,40.48&bounded=1&q=${encodeURIComponent(q)}`, 9000).then(j => j.map(x => ({ n: x.name || x.display_name.split(',')[0], a: x.display_name.split(', ').slice(1, 4).join(', '), ll: [+(+x.lat).toFixed(5), +(+x.lon).toFixed(5)], t: kind({ osm_value: x.type, osm_key: x.category }) })))); };
let hits = [];
const uniq = L => { const o = []; for (const p of L) if (p.n && inNYC(p.ll) && !o.some(x => dist(x.ll, p.ll) < 120 && (norm(x.n).includes(norm(p.n).slice(0, 7)) || norm(p.n).includes(norm(x.n).slice(0, 7))))) o.push(p); return o; };
function searchInto(el, q, act, note) {
  const my = el._q = q; el._act = act; el._note = note; el._ext = null; el._ad = []; clearTimeout(el._t);
  if (q.trim().length < 2) { el.innerHTML = ''; return; }
  if (!IDX) loadIdx().then(() => el._q === my && drawHits(el));
  drawHits(el);
  if (/\d/.test(q)) el._t = setTimeout(async () => { try { const a = await addresses(q); if (el._q === my) { el._ad = a; drawHits(el); } } catch { /* quedan los demás resultados */ } }, 350);
}
function drawHits(el) {
  const q = el._q, act = el._act, from = act === 'pick-base' ? null : trip()?.base, num = /^\d/.test(q.trim());
  const base = [...(act === 'pick-base' ? [] : local(q)), ...idxFind(q, act)], L = uniq(num ? [...el._ad, ...base] : [...base, ...el._ad]).slice(0, 12), ext = el._ext && el._ext !== 'wait' && el._ext !== 'err' ? uniq([...L, ...el._ext]).slice(L.length) : [];
  const row = p => { const i = hits.push(p) - 1, m = from ? `${(dist(from.ll, p.ll) / 1000).toFixed(1).replace('.', ',')} km del hotel, ` : ''; return placeRow(p, m + h(p.a), `data-a="${act}" data-h="${i}"`); };
  el.innerHTML = L.map(row).join('') + (ext.length ? `<h3 class="sec" style="font-size:16px">En internet</h3>${ext.map(row).join('')}` : '')
    + (el._ext === 'wait' ? '<p class="muted" style="padding:10px 0">Buscando en internet…</p>' : el._ext === 'err' ? '<div class="msg bad">El buscador en internet no respondió. Prueba con la dirección o ábrelo en Google Maps.</div>' : el._ext && !ext.length ? '<p class="muted" style="padding:10px 0">Internet no trajo nada distinto.</p>' : '')
    + (!L.length && !el._ext ? `<p style="padding:10px 0">${IDX ? 'No lo tengo guardado. Prueba con la dirección o búscalo en internet.' : 'Cargando lugares…'}</p>` : '')
    + `<div class="btns" style="margin:12px 0">${el._ext ? '' : '<button type="button" class="b s" data-a="more">Buscar en internet</button>'}${el._note ? `<a class="b s" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q + ' New York')}">Google Maps</a><a class="b s" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(q + ' New York site:reddit.com')}">Reddit</a>` : ''}</div>`;
}
async function goMore(el) { const my = el._q; el._ext = 'wait'; drawHits(el); let x; try { x = await more(my); } catch { x = 'err'; } if (el._q === my) { el._ext = x; drawHits(el); } }

/* ---------- pestaña Explorar ---------- */
let addTo = null, exq = '', zf = 'todo';
function viewExplora() {
  const t = trip(), pl = CAT.plans.filter(p => zf === 'todo' || p.z === zf).slice();
  if (t?.base) pl.sort((a, b) => dist(t.base.ll, PL.by[a.p[0]].ll) - dist(t.base.ll, PL.by[b.p[0]].ll));
  return `${addTo != null && t?.days[addTo] ? `<div class="msg" style="margin-top:12px">Agregando al ${dayName(addDays(t.start, addTo))}. <button data-a="add-any" style="color:var(--act);font-weight:600;text-decoration:underline">Quitar día</button></div>` : ''}
  <label class="f">Busca un lugar, comida o dirección<input class="q" id="ex-q" type="search" autocomplete="off" placeholder="Ramen, MoMA, 20 W 34th St" value="${h(exq)}"></label><div id="ex-res" class="res"></div>
  <div id="ex-plans"><h2 class="sec">Planes listos por zona</h2>${t?.base ? '<p class="muted">Primero los más cercanos a tu hotel.</p>' : ''}
  <label class="f" style="margin-top:8px">¿Dónde quieres ir?<select id="ex-z"><option value="todo">Toda la ciudad</option>${Object.entries(CAT.Z).filter(([k]) => CAT.plans.some(p => p.z === k)).map(([k, v]) => `<option value="${k}"${zf === k ? ' selected' : ''}>${h(v)}</option>`).join('')}</select></label>
  <div style="margin-top:12px">${pl.map(p => `<div class="plan"><h3>${h(p.n)}</h3><p>${h(p.d)}</p><p class="muted">${p.p.map(k => h(PL.by[k].n)).join(', ')}</p><div class="btns"><button class="b s p" data-a="plan" data-id="${p.id}">Usar este plan</button><button class="b s" data-a="plan-map" data-id="${p.id}">Ver en el mapa</button></div></div>`).join('')}</div>
  <h2 class="sec">Que la app lo arme</h2><p style="margin-bottom:10px">Dile qué te gusta y por dónde, y crea un itinerario completo desde tu hotel.</p><button class="b" data-a="new">Armar itinerario nuevo</button></div>`;
}

/* ---------- pestaña Metro ---------- */
let mt = { a: null, b: null, date: null, at: null, r: null };
function viewMetro() {
  const t = trip(); mt.date ||= t && t.start > nyToday() ? t.start : nyToday(); mt.at ??= 600; mt.a ||= t?.base ? { n: t.base.n, ll: t.base.ll } : null;
  return `<h2 class="sec">¿Cómo llego?</h2>
  <label class="f" style="margin-top:0">Desde<input class="q" id="mt-a" type="search" autocomplete="off" placeholder="Hotel, lugar o estación" value="${h(mt.a?.n || '')}"></label><div id="mt-ar" class="res"></div>
  <label class="f">Hasta<input class="q" id="mt-b" type="search" autocomplete="off" placeholder="Lugar o dirección" value="${h(mt.b?.n || '')}"></label><div id="mt-br" class="res"></div>
  <div class="btns" style="margin-top:10px"><button class="b s" data-a="mt-me">Usar mi ubicación</button><button class="b s" data-a="mt-swap">Invertir</button></div>
  <div class="two"><label class="f">Fecha<input id="mt-d" type="date" value="${mt.date}"></label><label class="f">Hora<input id="mt-t" type="time" value="${hhmm(mt.at)}"></label></div>
  <div id="mt-out">${metroOut()}</div>
  <h2 class="sec">Mapa del metro</h2><p>El mapa de arriba muestra toda la red con los datos oficiales de la MTA. Toca una estación para ver sus líneas.</p><div class="btns" style="margin-top:10px"><a class="b s" target="_blank" rel="noopener" href="https://www.mta.info/maps">Mapa oficial de la MTA</a><a class="b s" target="_blank" rel="noopener" href="https://www.mta.info/alerts">Estado del servicio</a></div>
  <h2 class="sec">Avisos para esa fecha y hora</h2>${alertList()}`;
}
function metroOut() {
  gLegs.clearLayers(); gPick.clearLayers(); if (!mt.a || !mt.b) return '';
  const leg = PL.leg(mt.a.ll, mt.b.ll, mt.date, mt.at, 'auto'); legLines(leg, mt.a.ll, mt.b.ll);
  L.marker(mt.a.ll, { icon: icon('h') }).addTo(gPick); L.marker(mt.b.ll, { icon: icon('v') }).addTo(gPick);
  map.fitBounds(L.latLngBounds([mt.a.ll, mt.b.ll]).pad(.15), { maxZoom: 16 });
  return `<div style="margin-top:18px"><p style="font-size:20px;font-weight:700;margin-bottom:8px">${leg.mode === 'walk' ? 'A pie' : leg.rides.map(r => bullet(r.r)).join(' ')} ${dur(leg.min)}</p>${legSteps(leg, mt.b.n)}${warnHTML(leg)}<div class="btns"><button class="b s" data-a="gdir" data-x="${mt.a.ll}" data-y="${mt.b.ll}" data-w="${leg.mode === 'walk' ? 1 : ''}" data-n="${h(mt.b.n)}">Ver en Google Maps</button></div></div>`;
}
function alertList() {
  if (!alertsAt) return '<p class="muted">Sin conexión con los avisos de la MTA. Revisa el estado del servicio en su web.</p>';
  const t = nyEpoch(mt.date, mt.at), A = R.alerts.filter(a => !/Extra Service|Station Notice|Boarding Change/i.test(a.type) && a.on.some(([s, e]) => t >= s && t <= e)), seen = new Set();
  const L2 = A.filter(a => !seen.has(a.text) && seen.add(a.text));
  return L2.length ? L2.slice(0, 40).map(a => `<div class="tip">${[...new Set(a.ent.map(e => e[0]))].slice(0, 8).filter(r => NET.R[r]).map(r => bullet(r)).join('')}<p>${h(a.text.replace(/\[(\w+)\]/g, '$1'))}</p></div>`).join('') : '<p>No hay cambios anunciados para ese momento.</p>';
}

/* ---------- pestaña Guía ---------- */
function viewGuia() {
  const t = trip(), ds = t ? dates(t) : [], g = {}; for (const x of CAT.tips) (g[x.k] ||= []).push(x);
  const dt = CAT.date.filter(x => ds.includes(x.d));
  const tip = x => `<div class="tip"><h3>${h(x.t)}</h3><p>${h(x.d && x.x ? x.x : x.d)}</p><a href="${h(x.u)}" target="_blank" rel="noopener">${h(x.s)}</a></div>`;
  return `${dt.length ? `<h2 class="sec">En tus fechas</h2>${dt.map(x => tip({ ...x, t: `${dayName(x.d)}: ${x.t}` })).join('')}` : ''}${Object.entries(g).map(([k, v]) => `<h2 class="sec">${h(k)}</h2>${v.map(tip).join('')}`).join('')}<h2 class="sec">Sobre los datos</h2><p>Metro: horario oficial GTFS de la MTA, vigente del ${NET.from_.slice(6)}/${NET.from_.slice(4, 6)}/${NET.from_.slice(0, 4)} al ${NET.to.slice(6)}/${NET.to.slice(4, 6)}/${NET.to.slice(0, 4)}, más sus avisos en vivo. Lugares y horarios revisados el 26 de diciembre de 2026. Los festivos cambian: confirma en Google Maps antes de salir.</p>`;
}

/* ---------- hojas ---------- */
const sheet = $('#sheet');
function show(title, body) { sheet.innerHTML = `<div class="sh"><header><h2 id="sheet-t">${title}</h2><button class="cl" data-a="close" aria-label="Cerrar">${I.x}</button></header>${body}</div>`; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
const close = () => { if (sheet.open) sheet.close(); };
sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
const dayOpts = sel => trip().days.map((d, i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${dayName(addDays(trip().start, i))}${d.title ? ', ' + h(d.title) : ''}</option>`).join('');
function info(p) {
  const hr = p.h, l = [];
  if (hr) { const v = Object.values(hr); const f = x => `${fmt(x[0] * 60)} a ${fmt(x[1] * 60)}`; l.push(v[0][0] === 0 && v[0][1] === 24 ? 'Abre 24 horas' : `Horario habitual ${f(hr['*'] || v[0])}`); }
  if (p.x) l.push(`Cierra ${p.x.map(d => DOW[d]).join(' y ')}`);
  if (p.t === 'c' && p.c) l.push(`Precio ${'$'.repeat(p.c)}`); else if (p.t !== 'a' && p.id && PL.by[p.p || p.id]) l.push(p.c ? 'Con entrada' : 'Gratis');
  return `${p.d ? `<p>${h(p.d)}</p>` : ''}${l.length ? `<p class="muted" style="margin-top:6px">${l.join('. ').replace(/\.\. /g, '. ')}${/\.$/.test(l.at(-1)) ? '' : '.'}</p>` : ''}${p.v ? `<div class="msg">${h(p.v[2])}</div>` : ''}<div id="wiki"></div>`;
}
const links = p => `<div class="btns" style="margin-top:12px"><a class="b s" target="_blank" rel="noopener" href="${gmPlace(p)}">Abrir en Google Maps</a><a class="b s" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(p.n + ' New York site:reddit.com')}">Qué dicen en Reddit</a></div><iframe class="gm" loading="lazy" title="Google Maps de ${h(p.n)}" src="https://maps.google.com/maps?q=${encodeURIComponent(`${p.n}, ${p.a}, New York`)}&z=16&hl=es&output=embed"></iframe>`;
async function wiki(p) {
  if (!['v', 'e'].includes(p.t)) return;
  try {
    const j = await J(`https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=3&gsrsearch=${encodeURIComponent(p.n.replace(/,.*| y .*/, '') + ' New York City')}&prop=pageimages|coordinates|info&inprop=url&piprop=thumbnail&pithumbsize=720`, 7000);
    const g = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).find(x => x.thumbnail && x.coordinates && dist([x.coordinates[0].lat, x.coordinates[0].lon], p.ll) < 700), el = $('#wiki');
    if (g && el) el.innerHTML = `<img class="ph" style="margin-top:12px" src="${h(g.thumbnail.source)}" alt="${h(p.n)}"><a class="muted" href="${h(g.fullurl)}" target="_blank" rel="noopener">Foto e historia en Wikipedia</a>`;
  } catch { /* la foto es opcional */ }
}
function stopSheet(i, j) {
  const s = trip().days[i].stops[j], p = PL.full(s);
  show(`${T[p.t]?.[0] || ''} ${h(p.n)}`, `<p class="muted" style="margin-bottom:8px">${h(p.a)}</p>${info(p)}
  <form id="sf" data-i="${i}" data-j="${j}"><div class="two"><label class="f">Hora fija<input id="sf-fix" type="time" value="${s.fix != null ? hhmm(s.fix) : ''}"></label><label class="f">Minutos ahí<input id="sf-m" type="number" min="0" max="720" step="5" value="${p.m}"></label></div>
  <p class="muted" style="margin-top:6px">Pon hora fija solo si tienes reserva. Lo demás se acomoda solo.</p>
  <div class="two"><label class="f">Día<select id="sf-d">${dayOpts(i)}</select></label><label class="f">Cómo llegar<select id="sf-go"><option value="">Lo más rápido</option><option value="walk"${s.go === 'walk' ? ' selected' : ''}>A pie</option><option value="metro"${s.go === 'metro' ? ' selected' : ''}>En metro</option></select></label></div>
  <label class="f">Nombre<input id="sf-n" value="${h(p.n)}" maxlength="80"></label><label class="f">Nota<textarea id="sf-note" placeholder="Número de reserva, qué pedir…">${h(s.note || '')}</textarea></label>
  <div class="btns" style="margin-top:16px"><button class="b p">Guardar</button><button type="button" class="b" data-a="up" data-i="${i}" data-j="${j}"${j ? '' : ' disabled hidden'}>Subir</button><button type="button" class="b" data-a="down" data-i="${i}" data-j="${j}"${j < trip().days[i].stops.length - 1 ? '' : ' disabled hidden'}>Bajar</button><button type="button" class="b" data-a="to-saved" data-i="${i}" data-j="${j}">Pasar a imperdibles</button><button type="button" class="b x" data-a="del" data-i="${i}" data-j="${j}">Quitar</button></div></form>${links(p)}`); wiki(p);
}
const ref = p => PL.by[p.id] ? { id: uid(), p: p.id } : { id: uid(), n: p.n, a: p.a, ll: p.ll, t: p.t || 'v', m: p.t === 'c' ? 50 : p.t === 'h' ? 0 : 45 };
let cand = null;
function placeSheet(p, savedId) {
  cand = p; const t = trip(), has = t ? t.days.findIndex(d => d.stops.some(s => s.p ? s.p === p.id : s.n === p.n)) : -1, f = t && PL.fit(t, p), sel = addTo ?? (f?.i ?? openDay ?? 0);
  show(`${T[p.t]?.[0] || '📍'} ${h(p.n)}`, `<p class="muted" style="margin-bottom:8px">${h(p.a)}</p>${info(p)}
  ${t ? `${has >= 0 ? `<div class="msg">Ya está en tu itinerario, el ${dayName(addDays(t.start, has))}.</div>` : f && !f.hotel ? `<div class="msg">Te queda mejor el ${dayName(addDays(t.start, f.i))}: está a ${f.m > 2200 ? (f.m / 1000).toFixed(1).replace('.', ',') + ' km' : dur(f.m / 75) + ' a pie'} de ${h(f.s.n)}.</div>` : ''}<label class="f">Día<select id="pd">${dayOpts(sel)}</select></label><div class="btns" style="margin-top:12px"><button class="b p" data-a="put"${savedId ? ` data-id="${savedId}"` : ''}>Agregar al día</button>${savedId ? `<button class="b x" data-a="sv-del" data-id="${savedId}">Quitar de imperdibles</button>` : '<button class="b" data-a="save">Guardar en imperdibles</button>'}<button class="b" data-a="around">Plan por esta zona</button><button class="b" data-a="mt-go">Cómo llegar</button>${savedId ? '' : '<button class="b" data-a="as-base">Es mi hotel</button>'}</div>` : ''}${links(p)}`); wiki(p);
}
function baseSheet() {
  show('¿De dónde sales cada día?', `<p>Al cambiar el hotel se recalculan todas las rutas de metro del viaje.</p><label class="f">Hotel, Airbnb o dirección<input class="q" id="bs-q" type="search" autocomplete="off" placeholder="Nombre del hotel o dirección"></label><label class="ck" style="margin-top:8px"><input type="checkbox" id="bs-o" checked>Reordenar también las paradas según el nuevo hotel</label><div id="bs-res" class="res"></div>${trip().base ? `<p class="muted" style="margin-top:14px">Ahora: ${h(trip().base.n)}, ${h(trip().base.a)}</p>` : ''}`); $('#bs-q').focus();
}
function setBaseTo(p, reorder) {
  const t = trip(), b = { n: p.n, a: p.a, ll: p.ll }; let n = 0;
  change(null, () => { t.base = b; if (reorder) t.days.forEach((d, i) => { const o = PL.optimize(t, i); if (o) { d.stops = o; n++; } }); });
  close(); mt.a = null; toast(`Rutas recalculadas desde ${b.n}.${n ? ` ${n} ${n === 1 ? 'día reordenado' : 'días reordenados'}.` : ''}`, true); drawMap(true);
}
function tripsSheet() {
  const L = Object.values(store.trips);
  show('Mis itinerarios', `${L.map(t => `<div class="row"><button class="g" data-a="use" data-id="${h(t.id)}"><b>${h(t.name)}${t.id === store.cur ? ' (abierto)' : ''}</b><small>${dayName(t.start)} a ${dayName(addDays(t.start, t.days.length - 1))}${t.base ? ', ' + h(t.base.n) : ''}</small></button></div>`).join('') || '<p>Todavía no tienes itinerarios.</p>'}
  <div class="btns" style="margin:16px 0"><button class="b p" data-a="new">Crear otro</button><button class="b" data-a="import">Importar</button></div>
  ${trip() ? `<h3 class="sec">Editar ${h(trip().name)}</h3><form id="tf"><label class="f">Nombre<input id="tf-n" value="${h(trip().name)}" maxlength="60" required></label><label class="f">Primer día<input id="tf-s" type="date" value="${trip().start}" required></label><div class="btns" style="margin-top:14px"><button class="b p">Guardar</button><button type="button" class="b" data-a="dup">Duplicar</button><button type="button" class="b" data-a="file">Descargar copia</button><button type="button" class="b x" data-a="rm-trip">Eliminar</button></div></form>` : ''}`);
}
async function shareSheet() {
  const u = `${location.origin}${location.pathname}#v=${await pack(trip())}`; shareSheet.u = u;
  show('Compartir', `<p>Este enlace lleva el itinerario completo por dentro, con el hotel y las fechas. Quien lo abra recibe su propia copia para editar.</p><p class="muted" style="margin-top:6px">Los cambios no se sincronizan solos: si editas algo, vuelve a enviar el enlace.</p><textarea id="sh-u" class="q" readonly style="width:100%;min-height:90px;margin-top:12px;padding:10px;border-radius:4px;background:var(--soft);border:1px solid var(--line);font-size:13px;word-break:break-all">${h(u)}</textarea><div class="btns" style="margin-top:12px"><button class="b p" data-a="copy">Copiar enlace</button>${navigator.share ? '<button class="b" data-a="native">Enviar</button>' : ''}</div>`);
}
function daySheet(i) {
  const d = trip().days[i];
  show(dayName(addDays(trip().start, i)), `<form id="df" data-i="${i}"><label class="f" style="margin-top:0">Título<input id="df-t" value="${h(d.title || '')}" maxlength="80" placeholder="Día libre"></label><label class="f">Hora de salida<input id="df-at" type="time" value="${hhmm(d.at ?? 540)}" required></label><label class="f">Nota del día<textarea id="df-n">${h(d.note || '')}</textarea></label><label class="ck" style="margin-top:10px"><input type="checkbox" id="df-o"${d.out !== false ? ' checked' : ''}>Empieza en el hotel</label><label class="ck"><input type="checkbox" id="df-b"${d.back !== false ? ' checked' : ''}>Termina en el hotel</label><div class="btns" style="margin-top:14px"><button class="b p">Guardar</button><button type="button" class="b" data-a="rest" data-i="${i}">Agregar descanso en el hotel</button><button type="button" class="b x" data-a="rm-day" data-i="${i}">Eliminar día</button></div></form>`);
}
function planSheet(p) {
  const id = p.id, t = trip(); if (!t) { draft = freshDraft(); return newSheet(); }
  const free = t.days.findIndex(d => !d.stops.length);
  show(h(p.n), `<p>${h(p.d)}</p><div style="margin-top:10px">${p.L.map(x => `<div class="row"><span class="e">${T[x.t][0]}</span><span class="g"><b>${h(x.n)}</b><small>${h(x.a)}</small></span></div>`).join('')}</div><label class="f">¿Qué día?<select id="pl-d">${dayOpts(addTo ?? (free >= 0 ? free : openDay ?? 0))}</select></label><div class="btns" style="margin-top:14px"><button class="b p" data-a="pl-add" data-id="${id}">Sumar a ese día</button><button class="b" data-a="pl-rep" data-id="${id}">Reemplazar ese día</button></div>`);
}
let adhoc = null;
async function around(c) {
  if (!IDX) { toast('Buscando qué hay alrededor…'); await loadIdx(); }
  const t = trip(), used = new Set(t.days.flatMap(d => d.stops.map(s => s.p || s.n))), score = p => dist(p.ll, c.ll) / 420 - (p.g?.includes('iconos') ? 1.4 : 0) - (p.z ? 1.2 : 0) + (/bar|pub|garden|library/.test(p.k || '') ? 1.5 : 0) - (p.k === 'museum' ? .6 : 0);
  const pool = L => L.filter(p => p.n !== c.n && !used.has(p.id || p.n) && p.t !== 'h' && p.t !== 'a' && dist(p.ll, c.ll) < 1500 && dist(p.ll, c.ll) > 30).map(p => [p, score(p)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  const all = uniq(pool([...CAT.P.filter(p => p.m), ...(IDX || []).filter(p => !p.nj && (p.t === 'c' ? p.k && dist(p.ll, c.ll) < 500 : !/store|electronics|toys|library|cinema|mall|books/.test(p.k)))])).slice(0, 80);
  const pick = [...all.filter(p => p.t !== 'c').slice(0, 4), ...all.filter(p => p.t === 'c').slice(0, 2)];
  if (c.t !== 'h') pick.unshift(c);
  if (pick.length < 2) return toast('Por ahí hay muy poco para armar un plan. Prueba con un punto cercano.');
  adhoc = { id: 'adhoc', n: `Alrededores de ${c.n}`, d: 'Lo que hay a menos de 20 minutos caminando. Al agregarlo, la app ordena las paradas.', L: pick.map(p => withA(p)) }; planSheet(adhoc);
}
const planOf = id => { if (id === 'adhoc') return adhoc; const p = CAT.plans.find(x => x.id === id); return { ...p, L: p.p.map(k => PL.by[k]) }; };
const newSheet = () => show('Nuevo itinerario', newForm());
const importSheet = () => show('Importar itinerario', `<form id="im"><label class="f" style="margin-top:0">Pega el enlace<textarea id="im-t" placeholder="https://…#v=…"></textarea></label><label class="f">O elige el archivo de copia<input id="im-f" type="file" accept=".json,application/json"></label><button class="b p w" style="margin-top:14px">Importar</button></form>`);
const str = (v, n) => String(v ?? '').slice(0, n), num = (v, a, b) => Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : null;
const ll2 = v => Array.isArray(v) && v.length === 2 && v.every(x => Number.isFinite(+x)) ? [+v[0], +v[1]] : null;
function cleanStop(s) {
  const o = { id: uid() }, k = PL.by[s?.p] ? s.p : null, L2 = ll2(s?.ll); if (!k && !(s?.n && L2)) return null;
  if (k) o.p = k; else Object.assign(o, { a: str(s.a, 160), ll: L2, t: T[s.t] ? s.t : 'v' });
  if (s.n) o.n = str(s.n, 80); if (s.m != null) o.m = num(s.m, 0, 720) ?? 45; if (s.fix != null) o.fix = num(s.fix, 0, 1439) ?? undefined;
  if (s.note) o.note = str(s.note, 600); if (['walk', 'metro'].includes(s.go)) o.go = s.go; return o;
}
const cleanTrip = t => ({ id: /^[\w-]{1,40}$/.test(t.id) ? t.id : uid(), name: str(t.name || 'Nueva York', 60), start: t.start, base: t.base && ll2(t.base.ll) ? { n: str(t.base.n, 100), a: str(t.base.a, 160), ll: ll2(t.base.ll) } : null,
  days: t.days.slice(0, 31).map(d => ({ title: str(d.title, 80), at: num(d.at, 0, 1439) ?? 540, out: d.out !== false, back: d.back !== false, note: str(d.note, 600), stops: (Array.isArray(d.stops) ? d.stops : []).map(cleanStop).filter(Boolean) })), saved: (Array.isArray(t.saved) ? t.saved : []).map(cleanStop).filter(Boolean) });
async function takeTrip(raw) {
  const t = cleanTrip(raw);
  const mine = store.trips[t.id];
  if (mine && await pack(mine) === await pack(t)) { store.cur = t.id; persist(); render(); return close(); }
  if (mine) {
    takeTrip.t = t; return show(h(t.name), `<p>Ya tienes este itinerario. ¿Qué hacemos con la versión que acabas de abrir?</p><div class="btns" style="margin-top:14px"><button class="b p" data-a="im-rep">Reemplazar la mía</button><button class="b" data-a="im-both">Guardar las dos</button></div>`);
  }
  putTrip(t);
}
function putTrip(t) { close(); const ds = dates(t), k = ds.indexOf(nyToday()); openDay = k >= 0 ? k : 0; tab = 'viaje'; change(`Itinerario ${t.name} guardado en este teléfono`, () => { store.trips[t.id] = t; store.cur = t.id; }); $('#panel').scrollTop = 0; }
function gSheet(a, b, w, n) { show(`Hasta ${h(n)}`, `<iframe class="gm" style="height:56vh;margin-top:0" title="Ruta en Google Maps" src="${gmEmb(a, b, w)}"></iframe><p class="muted" style="margin-top:8px">Google calcula con la hora actual. Para navegar en vivo abre la app.</p><div class="btns" style="margin-top:12px"><a class="b p" target="_blank" rel="noopener" href="${gmDir(a, b, w)}">Abrir la app de Google Maps</a></div>`); }

/* ---------- acciones ---------- */
const stopsOf = i => trip().days[+i].stops;
const place = (i, s) => { const d = trip().days[i]; const last = d.stops.at(-1); if (last && PL.full(last).t === 'a') d.stops.splice(-1, 0, s); else d.stops.push(s); };
const A = {
  undo() { if (!undoState) return; store = JSON.parse(undoState); undoState = null; persist(); if (openDay != null && !trip()?.days[openDay]) openDay = null; $('#toast').classList.remove('on'); render(); },
  close, trips: tripsSheet, new() { draft = freshDraft(); if (trip()?.base) draft.base = trip().base; newSheet(); }, import: importSheet, share: shareSheet, base: baseSheet,
  tab(d) { tab = d.t; if (tab !== 'explora') addTo = null; if (tab !== 'metro') gPick.clearLayers(); if (tab === 'metro') { if (!showNet) netAuto = showNet = true; } else if (netAuto) netAuto = showNet = false; document.body.classList.remove('big'); render(); $('#panel').scrollTop = 0; if (tab === 'metro' && !mt.b) map.setView([40.735, -73.965], 12); },
  day(d, e) { e.preventDefault(); const i = +d.i; openDay = openDay === i ? null : i; render(); $(`.day[data-i="${i}"]`)?.scrollIntoView({ block: 'start' }); },
  stop: d => stopSheet(+d.i, +d.j), 'day-set': d => daySheet(+d.i),
  'add-to'(d) { addTo = +d.i; tab = 'explora'; exq = ''; render(); $('#panel').scrollTop = 0; $('#ex-q').focus(); }, 'add-any'() { addTo = null; render(); },
  opt(d) { const i = +d.i, o = PL.optimize(trip(), i); if (!o) return toast('Ya está en el mejor orden que encuentro.'); const a = sched(i).travel; change(null, () => { trip().days[i].stops = o; }); const b = sched(i).travel; toast(b < a ? `Listo, ${dur(a - b)} menos de trayectos.` : 'Reordenado para respetar horarios y reservas.', true); },
  del(d) { close(); const n = PL.full(stopsOf(d.i)[d.j]).n; change(`Quitaste ${n}`, () => stopsOf(d.i).splice(+d.j, 1)); },
  'to-saved'(d) { close(); change('Pasó a imperdibles', () => { const [s] = stopsOf(d.i).splice(+d.j, 1); delete s.fix; (trip().saved ||= []).push(s); }); },
  up(d) { close(); change('Orden cambiado', () => { const s = stopsOf(d.i), j = +d.j; [s[j - 1], s[j]] = [s[j], s[j - 1]]; }); },
  down(d) { close(); change('Orden cambiado', () => { const s = stopsOf(d.i), j = +d.j; [s[j + 1], s[j]] = [s[j], s[j + 1]]; }); },
  place: d => placeSheet(hits[+d.h]), saved: d => { const s = trip().saved.find(x => x.id === d.id); if (s) placeSheet({ ...PL.full(s), id: s.p || s.id }, s.id); },
  put(d) { const i = +$('#pd').value; close(); exq = ''; openDay = i; tab = 'viaje'; addTo = null; change(`Agregado al ${dayName(addDays(trip().start, i))}`, () => { const t = trip(); const k = d.id ? t.saved.findIndex(x => x.id === d.id) : -1; place(i, k >= 0 ? t.saved.splice(k, 1)[0] : ref(cand)); }); },
  save() { close(); change('Guardado en imperdibles', () => (trip().saved ||= []).push(ref(cand))); },
  'sv-del'(d) { close(); change('Quitado de imperdibles', () => { trip().saved = trip().saved.filter(x => x.id !== d.id); }); },
  'sv-add'(d) { change('Agregado al día', () => { const t = trip(), k = t.saved.findIndex(x => x.id === d.id), s = t.saved.splice(k, 1)[0], f = PL.fit(t, s), D = t.days[+d.i].stops, at = D.findIndex(x => (x.p || x.n) === (f.s.p || f.s.id || f.s.n)); D.splice(at < 0 ? D.length : at + 1, 0, s); }); },
  'sv-pick': d => A.saved(d), 'as-base'() { setBaseTo(cand, true); },
  'pick-base'(d) { const p = hits[+d.h]; if (sheet.open && $('#bs-q')) return setBaseTo(p, $('#bs-o').checked); draft.base = { n: p.n, a: p.a, ll: p.ll }; $('#nf-base').value = p.n; $('#nf-res').innerHTML = `<div class="msg">Sales desde ${h(p.n)}, ${h(p.a)}</div>`; },
  plan: d => planSheet(planOf(d.id)), around: () => around(cand), more(d, e) { goMore(e.target.closest('.res')); },
  'plan-map'(d) { const p = CAT.plans.find(x => x.id === d.id); gPick.clearLayers(); gLegs.clearLayers(); gMk.clearLayers(); p.p.forEach((k, i) => { const x = PL.by[k]; L.marker(x.ll, { icon: icon(x.t, i + 1) }).bindPopup(`<b>${T[x.t][0]} ${h(x.n)}</b>${h(x.a)}`).addTo(gPick); }); map.fitBounds(L.latLngBounds(p.p.map(k => PL.by[k].ll)).pad(.15)); },
  'pl-add'(d) { A._plan(d.id, false); }, 'pl-rep'(d) { A._plan(d.id, true); },
  _plan(id, rep) { const p = planOf(id), i = +$('#pl-d').value; close(); openDay = i; tab = 'viaje'; addTo = null; gPick.clearLayers(); change(rep ? 'Día reemplazado' : 'Plan agregado', () => { const t = trip(), D = t.days[i]; if (rep) { D.stops = D.stops.filter(s => s.fix != null || PL.full(s).t === 'a'); D.title = p.n; } if (!D.title) D.title = p.n; const has = new Set(D.stops.map(s => s.p || s.n)); p.L.filter(x => !has.has(PL.by[x.id] ? x.id : x.n)).forEach(x => place(i, ref(x))); const o = PL.optimize(t, i); if (o) D.stops = o; }); },
  'add-day'() { openDay = trip().days.length; change('Día agregado', () => trip().days.push({ title: '', at: 540, stops: [] })); },
  'rm-day'(d) { close(); openDay = null; change('Día eliminado. Las fechas siguientes se corren', () => trip().days.splice(+d.i, 1)); },
  rest(d) { const t = trip(); if (!t.base) return toast('Primero pon tu hotel.'); close(); change('Descanso agregado', () => place(+d.i, { id: uid(), n: 'Descanso en el hotel', a: t.base.a, ll: t.base.ll, t: 'h', m: 90 })); },
  use(d) { close(); store.cur = d.id; openDay = null; mt = { a: null, b: null, date: null, at: null }; persist(); render(); },
  dup() { close(); openDay = null; change('Copia creada', () => { const t = JSON.parse(JSON.stringify(trip())); t.id = uid(); t.name += ' (copia)'; store.trips[t.id] = t; store.cur = t.id; }); },
  'rm-trip'() { close(); openDay = null; change('Itinerario eliminado', () => { delete store.trips[store.cur]; store.cur = Object.keys(store.trips)[0] || null; }); },
  file() { const t = trip(), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(t, null, 1)], { type: 'application/json' })); a.download = `${norm(t.name).replace(/[^a-z0-9]+/g, '-')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  async copy() { try { await navigator.clipboard.writeText(shareSheet.u); toast('Enlace copiado'); close(); } catch { $('#sh-u').select(); toast('Mantén presionado el enlace para copiarlo'); } },
  native() { navigator.share({ title: trip().name, url: shareSheet.u }).catch(() => {}); },
  'im-rep'() { putTrip(takeTrip.t); }, 'im-both'() { putTrip({ ...takeTrip.t, id: uid(), name: takeTrip.t.name + ' (nueva)' }); },
  gdir: d => gSheet(d.x, d.y, d.w, d.n), 'st-to'(d) { mt.b = { n: NET.S[d.id][0], ll: stLL(d.id) }; map.closePopup(); A.tab({ t: 'metro' }); mtShow(); },
  'mt-go'() { mt.b = { n: cand.n, ll: cand.v?.[0] || cand.ll }; close(); A.tab({ t: 'metro' }); mtShow(); },
  'mt-pick-a'(d) { mt.a = hits[+d.h]; mt.a = { n: mt.a.n, ll: mt.a.v?.[0] || mt.a.ll }; render(); mtShow(); }, 'mt-pick-b'(d) { mt.b = hits[+d.h]; mt.b = { n: mt.b.n, ll: mt.b.v?.[0] || mt.b.ll }; render(); mtShow(); },
  'mt-swap'() { [mt.a, mt.b] = [mt.b, mt.a]; render(); }, 'mt-me'() { locate(ll => { if (!inNYC(ll)) return toast('Todavía no estás en Nueva York, usa el hotel como origen.'); mt.a = { n: 'Mi ubicación', ll }; render(); }); },
  net() { showNet = !showNet; netAuto = false; mapCtl(); drawMap(); }, big() { document.body.classList.toggle('big'); mapCtl(); setTimeout(() => { map.invalidateSize(); }, 230); }, me() { locate(ll => { me?.remove(); me = L.circleMarker(ll, { radius: 9, color: '#fff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1 }).addTo(map); map.setView(ll, 15); }); },
  filt(d) { filter = d.t; filters(); drawMap(); }
};
const mtShow = () => { if (mt.a && mt.b) $('#mt-out').scrollIntoView({ block: 'start' }); };
const locate = ok => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok([+p.coords.latitude.toFixed(5), +p.coords.longitude.toFixed(5)]), () => toast('No pude leer tu ubicación. Revisa el permiso del navegador.'), { enableHighAccuracy: true, timeout: 9000 }) : toast('Este navegador no da la ubicación.');
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a]?.(b.dataset, e); });
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'sf') { const i = +f.dataset.i, j = +f.dataset.j, ni = +$('#sf-d').value; const v = { fix: $('#sf-fix').value, m: +$('#sf-m').value, go: $('#sf-go').value, n: $('#sf-n').value.trim(), note: $('#sf-note').value.trim() }; close(); if (ni !== i) openDay = ni; change('Guardado', () => { const s = stopsOf(i)[j], p = PL.by[s.p]; if (v.fix) s.fix = toMin(v.fix); else delete s.fix; if (!p || v.m !== p.m) s.m = v.m; else delete s.m; if (v.go) s.go = v.go; else delete s.go; if (v.note) s.note = v.note; else delete s.note; if (v.n && v.n !== p?.n) s.n = v.n; else if (p) delete s.n; if (ni !== i) { stopsOf(i).splice(j, 1); place(ni, s); } }); }
  if (f.id === 'df') { const v = { title: $('#df-t').value.trim(), at: toMin($('#df-at').value), note: $('#df-n').value.trim(), out: $('#df-o').checked, back: $('#df-b').checked }; close(); change('Guardado', () => Object.assign(trip().days[+f.dataset.i], v)); }
  if (f.id === 'tf') { const n = $('#tf-n').value.trim(), s = $('#tf-s').value; close(); change('Guardado', () => { trip().name = n || 'Nueva York'; if (s) trip().start = s; }); }
  if (f.id === 'nf') { readDraft(f); if (!draft.base && $('#nf-base').value.trim()) return toast('Elige tu hotel en la lista de resultados.'); createTrip(); }
  if (f.id === 'im') { try { const file = $('#im-f').files[0], tx = $('#im-t').value.trim(); let t; if (file) { t = JSON.parse(await file.text()); if (!Array.isArray(t.days) || !/^\d{4}-\d\d-\d\d$/.test(t.start)) throw 0; } else t = await unpack((tx.split('#v=')[1] || tx).trim(), uid); await takeTrip(t); } catch { toast('No pude leer ese itinerario. Copia el enlace completo.'); } }
});
function readDraft(f) { readPrefs(f, draft); draft.name = $('#nf-name').value.trim(); draft.start = $('#nf-start').value || draft.start; draft.n = Math.min(21, Math.max(1, +$('#nf-n').value || 1)); }
document.addEventListener('input', e => {
  const t = e.target, id = t.id;
  if (id === 'ex-q') { exq = t.value; $('#ex-plans').hidden = exq.trim().length > 1; searchInto($('#ex-res'), exq, 'place', true); }
  if (id === 'nf-base') { draft.base = null; searchInto($('#nf-res'), t.value, 'pick-base'); }
  if (id === 'bs-q') searchInto($('#bs-res'), t.value, 'pick-base');
  if (id === 'mt-a' || id === 'mt-b') searchInto($(`#${id}r`), t.value, `mt-pick-${id.slice(-1)}`);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.name === 'how') $('#nf-arma').hidden = t.value === 'vacio';
  if (t.id === 'ex-z') { zf = t.value; render(); }
  if (t.id === 'mt-d' && t.value) { mt.date = t.value; render(); }
  if (t.id === 'mt-t' && t.value) { mt.at = toMin(t.value); render(); }
});
document.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.target.type !== 'search') return; e.preventDefault(); const el = { 'ex-q': '#ex-res', 'nf-base': '#nf-res', 'bs-q': '#bs-res', 'mt-a': '#mt-ar', 'mt-b': '#mt-br' }[e.target.id]; if (el && $(el)?._q) { goMore($(el)); e.target.blur(); } });
document.addEventListener('focusin', e => { if (e.target.type === 'search') loadIdx(); if (/^(mt-[ab]|nf-base)$/.test(e.target.id)) e.target.select(); });

/* ---------- pintar ---------- */
function mapCtl() { const b = document.body.classList.contains('big'); $('#mapctl').innerHTML = `<button data-a="big">${b ? 'Reducir' : 'Ampliar'}</button><button data-a="net" aria-pressed="${!!showNet}">Metro</button><button data-a="me">Yo</button>`; }
function filters() { $('#filters').innerHTML = [['all', 'Todo'], ['v', '📍 Lugares'], ['c', '🍽️ Comida'], ['m', '🚇 Metro'], ['h', '🏨 Hotel'], ['e', '🎭 Eventos']].map(([k, v]) => `<button data-a="filt" data-t="${k}" aria-pressed="${filter === k}">${v}</button>`).join(''); $('#filters').hidden = tab === 'metro'; $('#filters').style.display = tab === 'metro' ? 'none' : ''; }
let sorter;
function render() {
  const t = trip(); document.body.dataset.tab = tab;
  $('#top').innerHTML = t ? `<div class="r"><button class="trip" data-a="trips" aria-label="Itinerario ${h(t.name)}, cambiar o editar"><span>${h(t.name)}</span>${I.down}</button><button class="sbtn" data-a="share">Compartir</button></div><button class="base" data-a="base"><span>Sales de <b>${h(t.base ? t.base.n : 'ningún hotel todavía')}</b></span><i>${t.base ? 'Cambiar hotel' : 'Poner hotel'}</i></button>` : `<div class="r"><div class="trip"><span>Ruta NYC</span></div></div>`;
  $('#tabs').innerHTML = [['viaje', 'Viaje'], ['explora', 'Explorar'], ['metro', 'Metro'], ['guia', 'Guía']].map(([k, v]) => `<button data-a="tab" data-t="${k}"${tab === k ? ' aria-current="page"' : ''}>${I[k]}${v}</button>`).join('');
  mapCtl(); filters(); const y = $('#panel').scrollTop;
  map.invalidateSize({ animate: false }); drawMap();
  $('#panel').innerHTML = { viaje: viewViaje, explora: viewExplora, metro: viewMetro, guia: viewGuia }[tab](); $('#panel').scrollTop = y;
  if (tab === 'explora' && exq.trim().length > 1) { $('#ex-plans').hidden = true; searchInto($('#ex-res'), exq, 'place', true); }
  sorter?.destroy(); sorter = null; const st = $('.strip');
  if (st && window.Sortable) sorter = Sortable.create(st, { handle: '.grip', draggable: '.st[data-j]', animation: 120, onStart: () => $$('.lg,.nt', st).forEach(x => x.style.display = 'none'), onEnd: () => { const i = +st.dataset.i, o = $$('.st[data-j]', st).map(x => +x.dataset.j); if (o.every((v, k) => v === k)) return render(); change('Orden cambiado', () => { const s = stopsOf(i).slice(); trip().days[i].stops = o.map(k => s[k]); }); } });
}
async function fromHash() {
  const m = location.hash.match(/^#v=([\w-]+)/); if (!m) return;
  history.replaceState(null, '', location.pathname);
  try { await takeTrip(await unpack(m[1], uid)); } catch { toast('Ese enlace está incompleto. Pide que te lo envíen otra vez.'); }
}
async function loadAlerts() { try { const j = await J('https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/camsys%2Fsubway-alerts.json', 20000); R.setAlerts(parseAlerts(j)); alertsAt = Date.now(); cache.clear(); if (trip() && tab !== 'explora' && !sheet.open && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) render(); } catch { /* sin avisos: la app lo dice en Metro */ } }
if (trip()) { const k = dates(trip()).indexOf(nyToday()); openDay = k >= 0 ? k : null; }
render(); await fromHash(); loadAlerts(); setTimeout(loadIdx, 2500); setInterval(loadAlerts, 600000);
addEventListener('hashchange', fromHash);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
