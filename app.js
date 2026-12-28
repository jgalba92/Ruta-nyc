import { Router, dist, nyEpoch, CROSS } from './router.js?v=18';
import { Planner, addDays, dow, fmt, dur, DOW, MEAL, pack, unpack, okDate, diffDays, applyStay, real, AIR, cost, RNG, drain } from './plan.js?v=18';
import { LANGS, lang, setLang, firstLang, tr, watch, weekday, shortDate, range } from './i18n.js?v=18';
import { paint } from './mosaic.js?v=18';
import { mapStyle } from './mapstyle.js?v=18';
import { only, publicCopy, tripText, tripImage } from './share.js?v=18';
import { tripPDF } from './pdf.js?v=18';
import { reviewG, dayState } from './review.js?v=18';
import { terms, privacy, VIGE } from './legal.js?v=18';
import { Cuenta } from './cuenta.js?v=18';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
try { await setLang(firstLang()); } catch { /* sin conexión la primera vez: queda en español */ }
const uid = () => Math.random().toString(36).slice(2, 9);
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '');
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const dayName = iso => lang !== 'es' ? shortDate(iso) : `${DOW[dow(iso)].slice(0, 3)} ${+iso.slice(8)} ${MES[+iso.slice(5, 7) - 1]}`;
const hhmm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const toMin = v => { const [a, b] = v.split(':').map(Number); return a * 60 + b; };
const nyToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const svg = (d, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const T = {
  v: [svg('<path d="M12 2.5V7M9 21V11l1.5-4h3L15 11v10M9 14.5H5.5V21M15 14.5h3.5V21M3.5 21h17"/>'), 'Lugar', '#1e4f9c'],
  c: [svg('<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-2 1-3.2 3.4-3.2 6.500 0 2.600 1.200 4 3.200 4"/>'), 'Comida', '#cf4a26'],
  m: [svg('<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14M8.500 21l2-4M15.500 21l-2-4M9 13.500h.01M15 13.500h.01"/>'), 'Metro', '#147a6c'],
  h: [svg('<path d="M3 19V6M3 16.500h18V19M21 16.500V13a3 3 0 0 0-3-3h-7v6.500"/><circle cx="7" cy="12" r="1.900"/>'), 'Hotel', '#34486e'],
  e: [svg('<path d="M3.500 7h17v3.200a2 2 0 0 0 0 3.600V17h-17v-3.200a2 2 0 0 0 0-3.600z"/><path d="M14 7.500v9" stroke-dasharray="1.500 3"/>'), 'Evento', '#7b3f7a'],
  a: [svg('<path fill="currentColor" stroke="none" d="M21.500 15.700v-2L13.600 9V4.300a1.600 1.600 0 0 0-3.200 0V9l-7.900 4.700v2l7.900-2.400v4.600l-2 1.500v1.800l3.600-1 3.600 1v-1.800l-2-1.500v-4.600z"/>'), 'Aeropuerto', '#4c5f7d']
};
const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const tile = (t, c = '', n = '') => `<span class="ti ${c}" style="--k:${(T[t] || T.v)[2]}">${(T[t] || T.v)[0]}${n ? `<i>${n}</i>` : ''}</span>`;
const MN = { desayuno: ['Desayuno', 'el desayuno', 'desayunar'], almuerzo: ['Almuerzo', 'el almuerzo', 'almorzar'], antojo: ['Antojo', 'el antojo de la tarde', 'antojarse'], cena: ['Cena', 'la cena', 'cenar'] };
const LIKES = { iconos: 'Clásicos', comida: 'Comida', museos: 'Museos', parques: 'Parques', miradores: 'Miradores', barrios: 'Barrios', compras: 'Compras', navidad: 'Navidad', noche: 'De noche', ninos: 'Con niños' };
const I = {
  down: '<svg viewBox="0 0 14 9" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m1 1 6 6 6-6"/></svg>',
  x: '<svg viewBox="0 0 20 20" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="m3 3 14 14M17 3 3 17"/></svg>',
  grip: '<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M2 5h16v2.4H2zM2 9h16v2.4H2zM2 13h16v2.4H2z"/></svg>',
  viaje: svg('<path d="M6 3v18M12 6h9M12 17h9"/><circle cx="6" cy="6" r="2.600" fill="var(--up)"/><circle cx="6" cy="17" r="2.600" fill="var(--up)"/>'),
  globe: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.600 2.600 3.900 5.600 3.900 9s-1.300 6.400-3.900 9c-2.600-2.600-3.900-5.600-3.900-9S9.400 5.600 12 3z"/>'),
  explora: svg('<circle cx="10.500" cy="10.500" r="6.500"/><path d="m15.500 15.500 5.500 5.500"/>', 2.2), metro: T.m[0],
  guia: svg('<path d="M4 4h6a2 2 0 0 1 2 2v14a3 3 0 0 0-3-2H4zM20 4h-6a2 2 0 0 0-2 2v14a3 3 0 0 1 3-2h5z"/>'),
  share: svg('<path d="M12 15V3M7.500 7 12 2.800 16.500 7M5 12v8h14v-8"/>', 2.2), plus: svg('<path d="M12 4v16M4 12h16"/>', 2.4), check: svg('<path d="m4 12.500 5.500 5.500L20 6.500"/>', 2.8),
  big: svg('<path d="M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6"/>'), small: svg('<path d="M10 4v6H4M14 20v-6h6M10 10 4 4M14 14l6 6"/>'), me: svg('<path d="M20.500 3.500 3.500 10.500l7.500 2.500 2.500 7.500z"/>')
};

/* ---------- datos y guardado ---------- */
const KEY = 'ruta-nyc';
let store = { v: 1, cur: null, trips: {} };
// Con perfil, los viajes viven en la cuenta y aquí hay una copia para usar sin internet. Sin perfil, el viaje dura mientras la página esté abierta.
// Los que ya estaban guardados en el teléfono antes de que existieran los perfiles se quedan hasta que la persona cree el suyo.
const read = (S, k) => { try { const s = JSON.parse(S.getItem(k)); return s?.trips && Object.keys(s.trips).length ? s : null; } catch { return null; } };
const WAIT = 'ruta-nyc-espera'; let waitInv = null; // lo que estaba haciendo la persona al salir a la página de Google
const viejo = !!read(localStorage, KEY); { let w = null; try { w = JSON.parse(localStorage.getItem(WAIT)); localStorage.removeItem(WAIT); } catch {} if (!(Date.now() - w?.t < 18e5)) w = null; waitInv = w?.i || null; const s = read(localStorage, KEY) || read(sessionStorage, KEY) || (w?.s?.trips ? w.s : null); if (s) store = s; }
store.trips = Object.assign(Object.create(null), store.trips);
const [NET, CAT, GRD] = await Promise.all(['data/subway.json', 'data/places.json', 'data/grades.json'].map(u => fetch(u).then(r => r.json())));
for (const p of CAT.P) if (own(GRD.cat, p.id)) p.gr = GRD.cat[p.id];
const R = new Router(NET, CAT.close), PL = new Planner(CAT, R);
const trip = () => store.trips[store.cur];
/* fotos con licencia libre de Wikimedia Commons */
// en las listas va una copia pequeña guardada aquí; la grande la da Wikimedia al abrir el lugar
const IMG = (k, big) => { if (!big) return `img/${k}.webp`; const f = CAT.F[k]; return `https://thumb.wikimedia.org/wikipedia/commons/thumb/${f[0]}/${f[3] ? 500 : 960}px-${f[0].slice(5)}`; };
const LICU = n => n === 'CC0' ? 'https://creativecommons.org/publicdomain/zero/1.0/' : /^CC BY/.test(n) ? `https://creativecommons.org/licenses/${n.slice(3, -4).toLowerCase()}/${n.slice(-3)}/` : '';
const licA = n => LICU(n) ? `<a href="${LICU(n)}" target="_blank" rel="noopener">${h(n)}</a>` : h(n);
const thumb = p => own(CAT.F, p.f) ? `<img class="th" src="${IMG(p.f)}" alt="" loading="lazy" width="58" height="58" data-t="${h(p.t)}">` : tile(p.t, 'lgt');
document.addEventListener('error', e => { const x = e.target; if (x.classList?.contains('th')) x.outerHTML = tile(x.dataset.t, 'lgt'); else if (x.classList?.contains('ph')) x.dataset.k ? (x.src = IMG(x.dataset.k), delete x.dataset.k) : x.closest('figure')?.remove(); }, true);
const ampm = f => fmt(f * 60), hoursTxt = p => { if (!p.h) return ''; const v = p.h['*'] || Object.values(p.h)[0]; return v[0] === 0 && v[1] === 24 ? 'abierto 24 horas' : range(ampm(v[0]), ampm(v[1])); };
const CUI = { 'coffee shop': 'café', burger: 'hamburguesas', pizza: 'pizza', chinese: 'comida china', italian: 'comida italiana', mexican: 'comida mexicana', japanese: 'comida japonesa', korean: 'comida coreana', indian: 'comida india', american: 'comida americana', sandwich: 'sándwiches', chicken: 'pollo', ramen: 'ramen', bagel: 'bagels', thai: 'comida tailandesa', french: 'comida francesa', steak: 'carnes', seafood: 'mariscos', sushi: 'sushi', diner: 'diner', deli: 'deli', bakery: 'panadería', cafe: 'café', bar: 'bar', pub: 'pub', museum: 'museo', gallery: 'galería', park: 'parque', garden: 'jardín', theatre: 'teatro', cinema: 'cine', library: 'biblioteca', viewpoint: 'mirador', colombian: 'comida colombiana', peruvian: 'comida peruana', spanish: 'comida española', greek: 'comida griega', turkish: 'comida turca', dessert: 'postres', 'ice cream': 'heladería', donut: 'donas' };
const kindTxt = p => { const k = (p.k || '').split(' '), x = own(CUI, p.k) ? CUI[p.k] : k.map(w => own(CUI, w) ? CUI[w] : '').filter(Boolean)[0]; return x ? x[0].toUpperCase() + x.slice(1) : ''; };
// lo esencial de un sitio en una línea: qué se pide o qué es, precio y horario
const brief = p => p.t === 'c' ? (p.o ? `Pide: ${p.o}` : kindTxt(p)) : p.d || kindTxt(p);
const facts = p => { const u = PL.by[p.p || p.id], c = u ? cost(p) : ''; return [p.t === 'c' ? '$'.repeat(p.c || 0) : c, hoursTxt(p)].filter(Boolean).join(', '); };
// letra de la inspección sanitaria de la ciudad: A es la mejor
const badge = p => /^[ABC]$/.test(p.gr?.[0] || '') ? `<i class="gr g${p.gr[0]}" title="Sanidad ${p.gr[0]}">${p.gr[0]}</i>` : '';
const hrs = p => { if (p.al) return ['Abierto siempre, es al aire libre']; const L = [], f = v => v[0] === 0 && v[1] === 24 ? 'Abierto 24 horas' : range(fmt(v[0] * 60), fmt(v[1] * 60)); if (p.h) { const b = p.h['*'] || Object.values(p.h)[0]; L.push(f(b)); const g = {}; for (const k in p.h) if (k !== '*' && !p.x?.includes(+k) && f(p.h[k]) !== f(b)) (g[f(p.h[k])] ||= []).push(weekday(addDays('2027-01-03', +k), 'short')); for (const k in g) L.push(`${g[k].join(', ')}: ${k}`); }
  if (p.x?.length) L.push(`Cierra: ${p.x.map(d => weekday(addDays('2027-01-03', d), 'short')).join(', ')}`); const D = trip() ? dates(trip()) : []; for (const k in p.xd || {}) if (D.includes(k)) L.push(p.xd[k] === 0 ? `Cerrado el ${dayName(k)}` : `${dayName(k)}: ${f(p.xd[k])}`); return L; };
const sheetFacts = p => { const u = PL.by[p.p || p.id], c = cost(u ? p : { ...p, c: null }), H = hrs(p), host = p.w && p.w.replace(/^https?:\/\/(www\.)?/, '').split('/')[0], g = p.gr, row = (k, v) => v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '';
  if (p.t === 'a' || p.t === 'h') return p.w ? `<dl class="ft">${row('Página', `<a href="${h(p.w)}" target="_blank" rel="noopener" data-raw>${h(host)}</a>`)}</dl>` : '';
  return `<dl class="ft">${row('Horario', H.length ? H.map(x => `<span>${h(x)}</span>`).join('') : `<span>${p.w ? 'Confírmalo en su página' : 'Confírmalo en Google Maps'}</span>`)}${row('Costo', c && `<span>${p.t !== 'c' && p.pr ? `${c} por adulto` : c}</span>`)}${p.t === 'c' ? row('Sanidad', g ? `<span>${badge(p)}${g[0] === 'A' ? ' La mejor calificación' : g[0] === 'B' ? ' Intermedia, A es la mejor' : g[0] === 'C' ? ' La más baja de las tres' : ' Calificación pendiente'}</span>${g[1] ? `<span class="muted">Inspección del ${dayName(g[1])} ${g[1].slice(0, 4)}</span>` : ''}` : u ? '<span class="muted">La ciudad no publica letra para este local</span>' : '') : ''}${row('Página', host && `<a href="${h(p.w)}" target="_blank" rel="noopener" data-raw>${h(host)}</a>`)}</dl>`; };
let openDay = null, tab = 'viaje', filter = 'all', showNet = false, netAuto = false, me = null, undoState = null, alertsAt = 0;
let saveOK = true;
const enPerfil = () => acc.activa, temporal = () => conCuentas && !acc.d && !viejo;
const persist = () => { bestC.clear(); bestV++; acc.touch(); try { const t = temporal(); (t ? sessionStorage : localStorage).setItem(KEY, JSON.stringify(store)); if (t) localStorage.removeItem(KEY); saveOK = true; } catch { if (saveOK) toast('No se pudo guardar en este navegador. Comparte el enlace para no perder cambios.'); saveOK = false; } };
// el perfil. Lo que llega de otro teléfono o de otra persona entra por aquí, siempre limpio y sin pasar por Deshacer
const quiet = fn => { fn(); undoState = null; if (!own(store.trips, store.cur)) { store.cur = Object.keys(store.trips)[0] || null; openDay = null; } if (openDay != null && !trip()?.days[openDay]) openDay = null; persist(); render(); };
const acc = new Cuenta({
  trips: () => store.trips, clean: t => cleanTrip(t), idle: () => !sheet.open && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && (!!trip() || !draft?.base),
  put: (id, t) => quiet(() => { store.trips[id] = t; if (!store.cur) store.cur = id; }), drop: id => quiet(() => { delete store.trips[id]; }),
  copy: t => quiet(() => { const c = JSON.parse(JSON.stringify(t)); c.id = uid(); c.name = str(`${tr(t.name)} ${tr('(mi versión)')}`, 60); store.trips[c.id] = c; }),
  clear: () => { store = { v: 1, cur: null, trips: Object.create(null) }; undoState = null; openDay = null; tab = 'viaje'; for (const S of [localStorage, sessionStorage]) try { S.removeItem(KEY); } catch {} close(); render(); },
  moved: () => { persist(); try { sessionStorage.removeItem(KEY); } catch {} }, say: m => toast(m), draw: () => { $$('.acc').forEach(x => { x.outerHTML = accBox(x.dataset.k); }); }
});
// un viaje que otra persona compartió solo para ver no se cambia, venga el cambio de donde venga
const soloVer = () => !!store.cur && acc.mira(store.cur);
function change(msg, fn) {
  const before = JSON.stringify(store), id = store.cur, ro = soloVer() ? JSON.stringify(trip()) : null; fn();
  if (ro && (!own(store.trips, id) || JSON.stringify(store.trips[id]) !== ro)) { store = JSON.parse(before); store.trips = Object.assign(Object.create(null), store.trips); render(); return toast('Este viaje es solo para ver. Haz tu copia si quieres cambiarlo.'); }
  if (trip() && !soloVer()) applyStay(trip()); undoState = before; persist(); render(); if (msg) toast(msg, true); }
function toast(msg, undo) {
  const t = $('#toast'); t.innerHTML = `<span>${h(dot(msg))}</span>${undo ? '<button data-a="undo">Deshacer</button>' : ''}`; t.classList.add('on'); if (t.showPopover) { if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); }
  clearTimeout(toast.k); toast.k = setTimeout(() => t.classList.remove('on'), undo ? 6500 : 4200);
}
// en el celular baja toda la página; en pantalla ancha, solo el panel
const wide = matchMedia('(min-width:900px)');
const toTop = all => { if (wide.matches) return void ($('#panel').scrollTop = 0); const y = all ? 0 : $('#panel').getBoundingClientRect().top + scrollY; if (all || scrollY > y || tab === 'explora' || tab === 'metro' || !trip()) scrollTo(0, y); };
const dot = s => String(s).replace(/\.\.(?=\s|$)/g, '.');
const dates = t => t.days.map((_, i) => addDays(t.start, i));
const cache = new Map();
const sched = i => { const t = trip(), k = JSON.stringify([t.base, t.stay, t.start, i, t.days[i], alertsAt, lang]); if (!cache.has(k)) { if (cache.size > 80) cache.clear(); cache.set(k, PL.schedule(t, i)); } return cache.get(k); };

/* ---------- mapa ---------- */
const dark = matchMedia('(prefers-color-scheme: dark)');
const map = L.map('map', { zoomControl: false, attributionControl: true }).setView([40.742, -73.985], 12);
map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
let baseLayer;
const raster = () => { baseLayer?.remove(); baseLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'osm', attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map); };
const js = (src, id) => document.getElementById(id) ? 0 : new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src, id, onload: ok, onerror: no })));
async function setBase() {
  const key = window.RUTA?.googleMapsKey;
  if (key) {
    try {
      await js(`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&language=es&v=weekly`, 'gmjs'); await js('vendor/googlemutant.js', 'gmut');
      baseLayer = L.gridLayer.googleMutant({ type: 'roadmap', maxZoom: 21 }).addTo(map); return;
    } catch { /* sin Google: sigue el mapa estándar */ }
  }
  try {
    if (!document.createElement('canvas').getContext('webgl2')) throw 0;
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'vendor/maplibre-gl.css' }));
    await js('vendor/maplibre-gl.js', 'mljs'); await js('vendor/leaflet-maplibre-gl.js', 'mllf');
    baseLayer = L.maplibreGL({ style: await mapStyle(dark.matches), attributionControl: false }).addTo(map);
    map.attributionControl.addAttribution('<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openmaptiles.org">OpenMapTiles</a>, datos de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>');
    const gl = baseLayer.getMaplibreMap(); let seen = false;
    gl.on('sourcedata', e => { if (e.tile) seen = true; }); gl.on('error', () => { if (!seen && navigator.onLine) { seen = true; raster(); } }); // si ese servicio falla, vuelve al mapa clásico
    dark.addEventListener('change', async () => gl.setStyle(await mapStyle(dark.matches)));
  } catch { raster(); }
}
setBase(); dark.addEventListener('change', () => render());
const gLegs = L.layerGroup().addTo(map), gMk = L.layerGroup().addTo(map), gPick = L.layerGroup().addTo(map), gNet = L.layerGroup();
const col = r => NET.R[r]?.[1] || '#808183';
const bullet = (r, big) => `<span class="bl${big ? ' big' : ''}" style="--b:${col(r)};--f:${NET.R[r]?.[2] || '#fff'}">${h(({ GS: 'S', FS: 'S', H: 'S', SI: 'SIR' })[r] || r)}</span>`;
const stLL = s => [NET.S[s][1], NET.S[s][2]];
function poly(str) { const o = []; let i = 0, a = 0, b = 0; while (i < str.length) for (const k of [0, 1]) { let r = 0, s = 0, c; do { c = str.charCodeAt(i++) - 63; r |= (c & 31) << s; s += 5; } while (c >= 32); const v = r & 1 ? ~(r >> 1) : r >> 1; if (k) { b += v; o.push([a / 1e5, b / 1e5]); } else a += v; } return o; }
const stR = () => { const z = map.getZoom(); return z < 12 ? 1.2 : z < 13 ? 2.2 : z < 15 ? 4.2 : 6.5; }, stW = () => map.getZoom() < 13 ? .7 : 1.6;
map.on('zoomend', () => gNet.eachLayer(l => { if (l.setRadius) { l.setRadius(stR()); l.setStyle({ weight: stW() }); } }));
function buildNet() {
  if (gNet.getLayers().length) return;
  const cv = L.canvas({ padding: .3 });
  for (const r in NET.L) for (const s of NET.L[r]) L.polyline(poly(s), { color: col(r), weight: 3.2, opacity: .85, renderer: cv, interactive: false }).addTo(gNet);
  for (const [id, s] of Object.entries(NET.S)) L.circleMarker([s[1], s[2]], { radius: stR(), color: '#14233f', weight: stW(), fillColor: '#fff', fillOpacity: 1, renderer: cv }).bindPopup(() => stationPop(id)).addTo(gNet);
}
const stationPop = id => { const s = NET.S[id]; return `<b>${h(s[0])}</b>${s[6].split(' ').map(r => bullet(r === 'S' ? 'GS' : r)).join('')}<div class="btns"><button class="b s" data-a="st-to" data-id="${id}">Ir a esta estación</button></div>`; };
const icon = (t, n, m) => L.divIcon({ className: '', iconSize: m ? [24, 24] : [32, 32], iconAnchor: m ? [12, 12] : [16, 16], popupAnchor: [0, -14], html: `<div class="mk${m ? ' m' : ''}" style="--k:${T[t][2]}">${T[t][0]}${n ? `<i>${n}</i>` : ''}</div>` });
const vis = t => filter === 'all' || filter === t;
function legLines(leg, a, b) {
  if (!leg) return;
  if (leg.nj) { const g = leg.gll, i = leg.nj === 'in'; L.polyline(i ? [a, g] : [g, b], { color: '#2f6ea8', weight: 3, dashArray: '8 6' }).addTo(gLegs); return legLines({ ...leg, nj: 0 }, i ? g : a, i ? b : g); }
  if (leg.mode === 'walk') return L.polyline([a, b], { color: dark.matches ? '#c9d6ea' : '#33425e', weight: 3, dashArray: '2 7' }).addTo(gLegs);
  let p = a;
  for (const r of leg.rides) {
    const pts = r.stops.map(stLL);
    L.polyline([p, pts[0]], { color: dark.matches ? '#c9d6ea' : '#33425e', weight: 3, dashArray: '2 7' }).addTo(gLegs);
    L.polyline(pts, { color: '#fff', weight: 8 }).addTo(gLegs); L.polyline(pts, { color: col(r.r), weight: 5 }).addTo(gLegs);
    if (vis('m')) for (const s of [r.from, r.to]) L.marker(stLL(s), { icon: icon('m', 0, 1), zIndexOffset: -200, title: NET.S[s][0] }).bindPopup(() => stationPop(s)).addTo(gMk);
    p = pts.at(-1);
  }
  L.polyline([p, b], { color: dark.matches ? '#c9d6ea' : '#33425e', weight: 3, dashArray: '2 7' }).addTo(gLegs);
}
let lastFit = '';
function drawMap(force) {
  gLegs.clearLayers(); gMk.clearLayers(); const t = trip(), B = [];
  if (showNet) { buildNet(); gNet.addTo(map); } else gNet.remove();
  if (!t || tab === 'metro' || !map.getSize().y) return;
  if (t.base && vis('h')) { L.marker(t.base.ll, { icon: icon('h'), zIndexOffset: 500, title: t.base.n }).bindPopup(`<b>${h(t.base.n)}</b>${h(t.base.a)}<br>Punto de partida de todos los días`).addTo(gMk); }
  if (t.base) B.push(t.base.ll);
  t.days.forEach((d, i) => {
    if (openDay != null && openDay !== i) return;
    const S = openDay === i ? sched(i) : null; let cur = PL.from(t, d), num = 0;
    d.stops.forEach((s, j) => { if (!s.role) num++; if (s.role === 'ci' || s.role === 'bag') { if (S?.rows[j].leg && cur) legLines(S.rows[j].leg, cur, s.ll); cur = s.ll; return; }
      const p = PL.full(s); B.push(p.ll);
      if (S?.rows[j].leg && cur) legLines(S.rows[j].leg, cur, PL.start(p));
      if (S && p.v && p.t !== 'a') L.polyline([p.v[0], p.ll], { color: '#2f6ea8', weight: 3, dashArray: '8 6' }).addTo(gLegs);
      if (S && p.e) L.polyline([p.ll, p.e], { color: dark.matches ? '#c9d6ea' : '#33425e', weight: 3, dashArray: '2 7' }).addTo(gLegs);
      cur = PL.end(p);
      if (vis(p.t)) L.marker(p.ll, { icon: icon(p.t, openDay === i && !s.role ? num : 0), title: p.n }).bindPopup(`<b>${h(p.n)}</b>${h(p.a)}<br><strong>${dayName(addDays(t.start, i))}</strong>${S ? ', ' + fmt(S.rows[j].beg) : ''}<div class="btns"><button class="b s" data-a="${s.role ? 'dates' : 'stop'}" data-i="${i}" data-j="${j}">Ver y editar</button><a class="b s" target="_blank" rel="noopener" href="${gmPlace(p)}">Google Maps</a></div>`).addTo(gMk);
    });
    if (S?.back) legLines(S.back, cur, t.base.ll);
  });
  const k = [store.cur, openDay, tab, t.base?.ll, openDay != null ? t.days[openDay].stops.length : 0].join();
  if (B.length && (force || k !== lastFit)) { lastFit = k; map.fitBounds(L.latLngBounds(B).pad(.08), { maxZoom: 16, paddingBottomRight: [56, 52], paddingTopLeft: [20, 24], animate: false }); }
}
const gmPlace = p => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.n}, ${p.a}, New York`)}`;
const gmDir = (a, b, w) => `https://www.google.com/maps/dir/?api=1&origin=${a}&destination=${b}&travelmode=${w ? 'walking' : 'transit'}`;
const gmEmb = (a, b, w) => `https://maps.google.com/maps?saddr=${a}&daddr=${b}&dirflg=${w ? 'w' : 'r'}&hl=${lang}&output=embed`;

/* ---------- piezas ---------- */
const DIRES = { Uptown: 'Uptown (hacia el norte)', Downtown: 'Downtown (hacia el sur)', 'Last Stop': '', Outbound: '', Southbound: 'Southbound', Northbound: 'Northbound' };
function legSteps(leg, dest) {
  if (leg.far) return `<ol class="steps"><li>El metro no conecta bien estos dos puntos. Ábrelo en Google Maps para ver bus, ferry o carro.</li></ol>`;
  if (leg.nj) { const cr = `Cruza ${leg.nj === 'in' ? 'de Nueva Jersey a Manhattan' : 'a Nueva Jersey'} en PATH, tren o bus${leg.nj === 'in' ? ` hasta <strong>${h(leg.gate)}</strong>` : ` desde <strong>${h(leg.gate)}</strong>`}. Calculé ${CROSS} min de cruce, confírmalo en Google Maps.`, r = { ...leg, nj: 0 }; return leg.nj === 'in' ? `<div class="msg">${cr}</div>${legSteps(r, dest)}` : `${legSteps(r, leg.gate)}<div class="msg">${cr}</div>`; }
  if (leg.mode === 'walk') return `<ol class="steps"><li>Camina unos ${leg.m < 950 ? Math.round(leg.m / 50) * 50 + ' m' : (leg.m / 1000).toFixed(1).replace('.', lang === 'en' ? '.' : ',') + ' km'} hasta ${h(dest)}.</li></ol>`;
  return `<ol class="steps"><li>Camina ${leg.in} min hasta la estación <b>${h(NET.S[leg.rides[0].from][0])}</b>.</li>${leg.rides.map((r, i) => {
    const lab = NET.S[r.from][3 + r.d], pl = lab in DIRES ? DIRES[lab] : lab;
    return `<li>${i ? `Transbordo en <b>${h(NET.S[r.from][0])}</b>. ` : ''}Toma ${bullet(r.r)}${r.alt.length ? 'o ' + r.alt.map(a => bullet(a)).join('') : ''} dirección <b>${h(r.head)}</b>${pl ? `<small>En la estación sigue el letrero ${h(pl)}</small>` : ''}<small>Baja en <b>${h(NET.S[r.to][0])}</b>, ${r.n} ${r.n === 1 ? 'parada' : 'paradas'}, unos ${r.min} min. Pasa cada ${Math.round(r.hw)} min.</small></li>`;
  }).join('')}<li>Camina ${leg.out} min hasta ${h(dest)}.</li></ol>`;
}
const warnHTML = leg => R.warn(leg).map(w => `<div class="msg warn">${w.lines.map(r => bullet(r)).join('')} ${h(w.text.replace(/\[(\w+)\]/g, '$1').replace(/\[[^\]]*\]/g, ''))} <small style="display:block">Aviso obtenido de la MTA el ${alertDay()}</small></div>`).join('');
function legHTML(leg, a, b, dest, via) {
  if (!leg) return '';
  const wn = R.warn(leg), walk = leg.mode === 'walk', c = walk ? '' : col(leg.rides[0].r);
  const head = leg.far ? '<span class="tm">Sin metro directo</span>' : walk ? `<span class="tm">${leg.nj ? 'Cruce del Hudson y a pie' : 'A pie'}, ${dur(leg.min)}</span>` : `<span>${leg.rides.map(r => bullet(r.r)).join(' ')}</span><span class="tm">${dur(leg.min)}</span><span>${h(range(NET.S[leg.rides[0].from][0], NET.S[leg.rides.at(-1).to][0]))}</span>`;
  return `<li class="lg${walk ? ' walk' : ''}" style="--c:${c}"><details><summary>${head}${wn.length ? '<span class="al">Cambio de servicio</span>' : ''}<u>Ver ruta</u></summary>${legSteps(leg, dest)}${via ? `<div class="msg">${h(via)}</div>` : ''}${warnHTML(leg)}<div class="btns" style="margin-bottom:12px"><button class="b s" data-a="gdir" data-x="${a}" data-y="${b}" data-w="${walk ? 1 : ''}" data-n="${h(dest)}">Ver en Google Maps</button></div></details></li>`;
}
const km = m => (m / 1000).toFixed(1).replace('.', lang === 'en' ? '.' : ',');
const placeRow = (p, sub, act, btn, tip) => { const b = brief(p), f = facts(p); return `<div class="row">${thumb(p)}<button type="button" class="g" ${act}><b>${h(p.n)} ${badge(p)}</b>${b ? `<small class="br">${h(b)}</small>` : ''}<small>${[sub, f].filter(Boolean).join('. ')}</small>${tip ? `<small class="tp">${tip}</small>` : ''}</button>${btn || ''}</div>`; };

const OUTA = { jfk: 'Toma el AirTrain JFK en tu terminal hasta Jamaica (USD 8.75) y ahí sigue en metro.', lga: 'Toma el bus Q70 LaGuardia Link, gratis, hasta Jackson Hts-Roosevelt Av y ahí sigue en metro.', ewr: 'Toma el AirTrain hasta la estación del tren y NJ Transit hasta Penn Station.' };
/* ---------- pestaña Viaje ---------- */
function dayTips(i) {
  const t = trip(), d = addDays(t.start, i), pts = [...t.days[i].stops.map(s => PL.full(s).ll), ...(t.base ? [t.base.ll] : [])];
  return CAT.date.filter(x => x.d === d && (!x.box || pts.some(p => p[0] > x.box[0] && p[0] < x.box[2] && p[1] > x.box[1] && p[1] < x.box[3])));
}
const badOf = S => S.rows.filter(r => r.w.some(w => w[0] === 'bad')).length;
const dTile = (i, on, tag = 'button') => { const iso = addDays(trip().start, i); return `<${tag} class="d"${tag === 'button' ? ` data-a="day" data-i="${i}" aria-pressed="${on}" aria-label="${dayName(iso)}"` : ''}><span>${weekday(iso, 'short').slice(0, 4)}</span><b>${+iso.slice(8)}</b>${badOf(sched(i)) ? '<em></em>' : ''}</${tag}>`; };
const loads = i => PL.load(trip(), i, sched(i));
// una línea que dice si al día le cabe algo más
function room(i) {
  const L = loads(i), d = trip().days[i], k = dayState(L); if (!L.n) return '';
  const pc = Math.min(100, Math.max(4, Math.round((L.over ? 1 : (L.end - L.start) / Math.max(60, L.lim - L.start)) * 100))), free = L.left + (L.idle > 45 ? L.idle : 0);
  const say = L.over ? `Se alarga ${dur(L.over)} más de lo que tienen` : k === 'heavy' ? `Día cargado, ${dur(L.act)} entre visitas y trayectos` : free >= 45 ? `Les quedan ${dur(free)} libres` : 'Ya está completo';
  return `<div class="cap c-${k}"><i><b style="width:${pc}%"></b></i><span>${say}</span></div>`;
}
const stepper = (n, act, i = '', what = 'comida') => `<div class="stp" role="group" aria-label="Comidas al día"><button type="button" data-a="${act}" data-i="${i}" data-n="${n - 1}" aria-label="Una comida menos"${n < 1 ? ' disabled' : ''}>−</button><b aria-live="polite">${n ? `${n} ${what}${n === 1 ? '' : 's'}` : 'Sin comidas'}</b><button type="button" data-a="${act}" data-i="${i}" data-n="${n + 1}" aria-label="Una comida más"${n > 3 ? ' disabled' : ''}>+</button></div>`;
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
function viewViaje() {
  const t = trip(); if (!t) return welcome();
  return `<nav class="days" aria-label="Días del viaje"><button class="d wide" data-a="day" data-i="" aria-pressed="${openDay == null}">Todo</button>${t.days.map((_, i) => dTile(i, openDay === i)).join('')}<button class="d" data-a="add-day" aria-label="Agregar un día">${I.plus}</button></nav>${accBox('v')}${openDay == null ? allDays() : dayBody(openDay, sched(openDay))}`;
}
// lo de cada extremo del viaje en una línea
const ends = (t, i) => { const y = t.stay, L = []; if (!y) return ''; if (!i) { if (y.at != null) L.push(`Aterrizan ${fmt(y.at)}`); if (y.ci != null) L.push(`Check in ${fmt(y.ci)}`); } if (i === t.days.length - 1) { if (y.co != null) L.push(`Check out ${fmt(y.co)}`); if (y.dt != null) L.push(`Vuelo ${fmt(y.dt)}`); } return L.map(x => `<span>${x}</span>`).join(' '); };
function allDays() {
  const t = trip(), n = t.days.length, stops = t.days.reduce((a, d) => a + real(d).length, 0);
  return `<div class="dh"><h2>${plural(n, 'día', 'días')} en Nueva York</h2><p>${range(dayName(t.start), dayName(addDays(t.start, n - 1)))}</p><p>${plural(stops, 'parada', 'paradas')}</p><div class="tops">${stops ? `<button class="b p" data-a="review">Revisar mi itinerario<small>Les digo qué cambiaría y por qué</small></button>` : ''}<button class="b" data-a="many">Agregar cosas y repartirlas<small>Busco en qué día cabe cada una</small></button></div><div class="btns" style="margin-top:10px"><button class="b s" data-a="hours">Horario de cada día</button><button class="b s" data-a="dates">Fechas, check in y vuelos</button></div></div>
  ${t.days.map((d, i) => { const S = sched(i), bad = badOf(S), m = PL.meals(t, i, S), k = real(d).length, e = ends(t, i); return `<button class="dl" data-a="day" data-i="${i}">${dTile(i, false, 'span')}<span><h3>${h(d.title || 'Día libre')}</h3><small>${k ? `${plural(k, 'parada', 'paradas')}, de ${range(fmt(PL.at0(d)), fmt(S.end))}` : 'Sin paradas todavía'}</small>${e ? `<small class="en">${e}</small>` : ''}${bad ? `<small class="al">${plural(bad, 'parada', 'paradas')} por revisar</small>` : ''}${loads(i).over ? `<small class="al">Se alarga ${dur(loads(i).over)} más de lo que tienen</small>` : ''}${k && m.miss.length ? `<small>Falta ${m.miss.map(k => MN[k][1]).join(' y ')}</small>` : ''}</span></button>`; }).join('')}
  <div class="eat"><b>¿Cuántas veces quieren comer al día?</b>${stepper(t.meals ?? 3, 'meals-all')}</div>
  <div class="btns" style="margin:18px 0 0"><button class="b" data-a="trips">Mis itinerarios</button><button class="b" data-a="share">${I.share}Compartir o PDF</button></div>
  <h2 class="sec"><label for="tn">Notas del viaje</label></h2><p class="muted">Reservas, teléfonos, lista de compras o lo que quieran recordar. Se guardan solas.</p><div class="f"><textarea id="tn" class="tn" maxlength="4000" placeholder="Confirmación del hotel, asientos del vuelo, qué comprar">${h(t.notes || '')}</textarea></div><p class="muted" id="tn-ok" role="status"></p>${savedView()}`;
}
function eatRow(i, S) {
  const m = PL.meals(trip(), i, S);
  return `<div class="eat">${stepper(m.n, 'meals', i)}${m.want.map(k => m.have.includes(k) ? `<span class="ml">${I.check}${MN[k][0]}</span>` : `<button class="ml" data-a="meal" data-i="${i}" data-k="${k}">Elegir ${MN[k][0].toLowerCase()}</button>`).join('')}${m.miss.length > 1 ? `<button class="b s" data-a="meals-fill" data-i="${i}">Ponerlas por mí</button>` : ''}${m.late.length ? `<span class="muted">Sin ${m.late.map(k => MN[k][0].toLowerCase()).join(' ni ')}, este día empieza a las ${fmt(m.go)}</span>` : ''}${m.early.length ? `<span class="muted">Sin ${m.early.map(k => MN[k][0].toLowerCase()).join(' ni ')}, este día termina a las ${fmt(m.fin)}</span>` : ''}</div>`;
}
// lo que cuesta el día por persona, sin transporte ni compras
function dayCost(d) {
  let e = 0, from = false, a = 0, b = 0, un = 0; for (const s of real(d)) { const p = PL.full(s); if (p.t === 'c') { if (PL.by[p.p] && RNG[p.c]) { a += RNG[p.c][0]; b += RNG[p.c][1]; } else un++; } else if (p.pr) { e += p.pr; from ||= !!p.pf; } }
  const L = []; if (e) L.push(from ? `Entradas: desde USD ${e} por adulto` : `Entradas: USD ${e} por adulto`); if (b) L.push(`Comida: entre USD ${a} y ${b} por persona`); return L.length ? `<div class="msg"><b>Costo aproximado del día</b>${L.map(x => `<span>${x}</span>`).join('<br>')}${un ? `<br><small>${plural(un, 'restaurante', 'restaurantes')} sin precio conocido</small>` : ''}</div>` : '';
}
function dayBody(i, S) {
  const t = trip(), d = t.days[i], iso = addDays(t.start, i), out = PL.from(t, d), last = i === t.days.length - 1, y = t.stay || {}; let cur = out, html = '', num = 0;
  const tip = w => dayTips(i).filter(x => !!x.w === w).map(x => `<div class="msg${x.w ? ' warn' : ''}"><b>${h(x.t)}</b>${h(x.x)} <a href="${h(x.u)}" target="_blank" rel="noopener">${h(x.s)}</a></div>`).join('');
  const colr = l => !l ? 'transparent' : l.mode === 'walk' ? 'transparent' : col(l.rides[0].r);
  const lastC = l => !l ? 'transparent' : l.mode === 'walk' ? 'transparent' : col(l.rides.at(-1).r);
  if (out && d.stops.length) html += `<li class="st hq" data-fixed style="--c1:${colr(S.rows[0].leg)}">${tile('h')}<button class="go" data-a="day-set" data-i="${i}"><span class="t">${fmt(d.at ?? 540)}</span><span class="n">Sales de ${h(t.base.n)}</span>${last && y.co != null ? `<span class="a">Check out hasta las ${fmt(y.co)}</span>` : ''}</button></li>`;
  const near = (t.saved || []).map(s => [s, PL.fit(t, s)]).filter(([, f]) => f && f.i === i && !f.hotel && f.m < 1300).sort((a, b) => a[1].m - b[1].m);
  S.rows.forEach((r, j) => {
    const p = r.p, nx = S.rows[j + 1]?.leg || (j === S.rows.length - 1 ? S.back : null);
    if (r.role) {
      const x = { arr: ['Aterrizan', p.m > 60 ? `Unos ${dur(p.m)} en inmigración y maletas` : `Unos ${dur(p.m)} para salir con las maletas`], ci: ['Hotel', y.ci != null && r.beg < y.ci - 10 ? `El check in es desde las ${fmt(y.ci)}` : p.a], bag: ['Hotel', `Salgan a más tardar a las ${fmt(r.go ?? r.beg)}`], dep: ['Vuelo', `Estar en el aeropuerto a las ${fmt(r.due ?? r.beg)}`] }[r.role], pr = S.rows[j - 1]?.p;
      if (r.leg) html += legHTML(r.leg, cur, PL.start(p), p.t === 'a' ? 'la conexión al aeropuerto' : p.n, p.t === 'a' ? p.v?.[2] : own(OUTA, pr?.p) ? OUTA[pr.p] : ''); cur = PL.end(p);
      html += `<li class="st" data-j="${j}" data-fixed style="--c0:${lastC(r.leg)};--c1:${colr(nx)}">${tile(p.t)}<button class="go" data-a="dates"><span class="t">${fmt(r.beg)}<em>${x[0]}</em></span><span class="n">${h(p.n)}</span><span class="a">${h(x[1])}</span></button></li>${r.w.length ? `<li class="nt" style="--c:${colr(nx)}">${r.w.map(w => `<div class="msg ${w[0] === 'bad' ? 'bad' : ''}">${h(dot(w[1]))}</div>`).join('')}</li>` : ''}`; return;
    }
    if (r.leg) html += legHTML(r.leg, cur, PL.start(p), p.v ? (p.t === 'a' ? 'la conexión al aeropuerto' : 'Castle Clinton, en Battery Park') : p.n, p.v?.[2]);
    cur = PL.end(p);
    html += `<li class="st" data-j="${j}" style="--c0:${lastC(r.leg)};--c1:${colr(nx)}">${tile(p.t, '', ++num)}<button class="go" data-a="stop" data-i="${i}" data-j="${j}"><span class="t">${fmt(r.beg)}${d.stops[j].fix != null ? '<em>Hora fija</em>' : d.stops[j].eat ? `<em>${MN[d.stops[j].eat][0]}</em>` : ''}</span><span class="n">${h(p.n)} ${badge(p)}</span><span class="a">${h(p.a)}${p.m ? `, ${dur(p.m)}` : ''}</span>${PL.by[p.p] && cost(p) ? `<span class="a">${cost(p)}</span>` : ''}${p.t === 'c' && p.o ? `<span class="a">Pide: ${h(p.o)}</span>` : ''}</button>${own(CAT.F, p.f) ? `<button class="pic" data-a="stop" data-i="${i}" data-j="${j}" tabindex="-1" aria-hidden="true">${thumb(p)}</button>` : ''}<span class="grip" title="Arrastra para mover" aria-hidden="true">${I.grip}</span></li>`;
    let notes = (d.stops[j].note ? `<button class="msg nt2" data-a="note" data-i="${i}" data-j="${j}" data-raw>${h(d.stops[j].note)}</button>` : '') + r.w.map(w => `<div class="msg ${w[0] === 'bad' ? 'bad' : ''}">${h(dot(w[1]))}</div>`).join('');
    if ((d.stops[j].fix != null || r.w.some(w => w[0] === 'info')) && p.t !== 'a' && p.t !== 'h') notes += `<button class="b s" data-a="near" data-i="${i}" data-j="${j}">Qué hay cerca mientras llega la hora</button>`;
    if (!d.stops[j].note) notes += `<button class="nb" data-a="note" data-i="${i}" data-j="${j}" aria-label="Poner nota en ${h(p.n)}">Poner nota</button>`;
    if (notes) html += `<li class="nt" style="--c:${colr(nx)}">${notes}</li>`;
  });
  if (S.back) html += legHTML(S.back, cur, t.base.ll, t.base.n) + `<li class="st hq" data-fixed style="--c0:${lastC(S.back)}">${tile('h')}<div class="go"><span class="t">${fmt(S.end)}</span><span class="n">De vuelta en el hotel</span></div></li>`;
  const LD = loads(i), b = badOf(S), k = num, ask = (!i && y.at != null && !y.al) || (last && y.dt != null && !y.dl), nxt = i + 1 < t.days.length ? addDays(t.start, i + 1) : null;
  return `<div class="dh"><h2>${h(d.title || 'Día libre')}</h2><p>${dayName(iso)}${k ? `. ${plural(k, 'parada', 'paradas')}, termina ${fmt(S.end)}` : ''}</p>${room(i)}</div>${b || LD.over ? `<div class="msg bad"><b>${b ? `${plural(b, 'parada', 'paradas')} por revisar` : 'Es mucho para un solo día'}</b>${LD.over ? `<span>${LD.flight ? 'No alcanzarían a llegar a tiempo al aeropuerto.' : dot(`Terminarían a las ${fmt(LD.end)} y su tope son las ${fmt(LD.lim)}.`)}</span> ` : ''}<span>Puedo cambiar el orden y pasar lo que no quepa a otro día.</span><div class="btns" style="margin-top:8px"><button class="b s" data-a="fit" data-i="${i}">Acomodar este día</button>${LD.over && !b && !LD.flight ? `<button class="b s" data-a="till-ok" data-i="${i}">Está bien así</button>` : ''}</div></div>` : ''}${ask ? `<div class="msg">Falta elegir el aeropuerto para calcular el trayecto y la hora de salida.<div class="btns" style="margin-top:8px"><button class="b s" data-a="dates">Elegir aeropuerto</button></div></div>` : ''}${d.note ? `<button class="msg nt2" data-a="note" data-i="${i}" data-raw>${h(d.note)}</button>` : ''}${tip(true)}
  <div class="btns" style="margin-top:12px"><button class="b s p" data-a="add-to" data-i="${i}">${I.plus}Agregar parada</button><button class="b s" data-a="day-set" data-i="${i}">Editar día</button>${d.note ? '' : `<button class="b s" data-a="note" data-i="${i}">Nota del día</button>`}<button class="b s" data-a="share-day" data-i="${i}">${I.share}Compartir o PDF</button>${k > 2 ? `<button class="b s" data-a="opt" data-i="${i}">Ordenar por cercanía</button>` : ''}${k > 1 ? `<button class="b s" data-a="review" data-i="${i}">Revisar este día</button>` : ''}</div>
  ${eatRow(i, S)}
  ${d.stops.length ? `<ol class="strip" data-i="${i}">${html}</ol>${dayCost(d)}<p class="muted">${dur(S.travel)} de trayectos en total. Los tiempos son aproximados.</p>` : `<p style="margin:18px 0">Este día está vacío. Agrega una parada o usa un plan listo de Explorar.</p>`}${tip(false)}
  <div class="near">${near.length ? `<h3>Imperdibles cerca de esta ruta</h3>${near.slice(0, 8).map(([s, f]) => { const p = PL.full(s); return placeRow(p, `A ${dur(f.m / 75)} a pie de ${h(f.s.n)}`, `data-a="saved" data-id="${s.id}"`, `<button class="b s" data-a="sv-add" data-id="${s.id}" data-i="${i}">Agregar</button>`); }).join('')}` : ''}</div>${nxt ? `<button class="b w" data-a="day" data-i="${i + 1}">Ver el ${dayName(nxt)}</button>` : ''}`;
}
/* comidas: sugiere sitios abiertos y cercanos a esa hora */
const foodNear = i => { const t = trip(), pts = [...t.days[i].stops.map(s => PL.full(s).ll), ...(t.base ? [t.base.ll] : [])]; return (IDX || []).filter(p => p.t === 'c' && p.k && !p.nj && pts.some(q => dist(q, p.ll) < 1100)); };
const mealPick = (t, i, k, extra) => PL.mealOptions(t, i, k, p => ref(withA(p)), extra);
const putMeal = (t, i, o) => { const D = t.days[i], id = o.s.p || o.s.n; D.at = o.at; D.stops.splice(o.k, 0, o.s); t.saved = (t.saved || []).filter(x => (x.p || x.n) !== id); };
const fillMeals = (...a) => drain(fillG(...a));
function* fillG(t, i, extra) { const got = [], no = new Set(); for (let n = 0; n < 6; n++) { const k = PL.meals(t, i).miss.find(x => !no.has(x)); if (!k) break; yield; const o = mealPick(t, i, k, extra)[0]; no.add(k); if (o) { putMeal(t, i, o); got.push(k); } } return got; }
// al armar un viaje: los restaurantes pedidos van a su hora, y los del plan que caen a deshoras le dejan el cupo a uno que sí cuadre
let wish = new Set();
function* arrangeG(t, i, must, rest) {
  const x = t.days[i], opt = () => { const o = PL.optimize(t, i); if (o) x.stops = o; }; let c = 0; if (!real(x).length && (rest || !t.base)) return;
  const mine = (t.saved || []).some(s => PL.full(s).t === 'c');
  for (const s of x.stops) { const p = PL.full(s); if (p.t === 'c' && p.m >= 30 && must.has(sid(s))) s.eat = s.fix != null ? (s.fix < 660 ? 'desayuno' : s.fix < 930 ? 'almuerzo' : 'cena') : p.g?.includes('desayuno') ? 'desayuno' : c++ ? 'cena' : 'almuerzo'; }
  opt(); const S = PL.schedule(t, i), was = x.stops; x.stops = x.stops.filter((s, j) => { const p = PL.full(s), b = S.rows[j].beg; return p.t !== 'c' || s.eat || must.has(sid(s)) || (!mine && (p.m < 30 || (b >= 675 && b < 870) || b >= 1050 || (b < 630 && p.g?.includes('desayuno')))); });
  t.saved.push(...was.filter(s => !x.stops.includes(s) && wish.has(sid(s)) && !t.saved.some(y => sid(y) === sid(s)))); opt(); // los de su lista vuelven a la fila para elegirles un turno
  yield; PL.settle(t, i, must); for (let k = 0; k < 3; k++) { const R = PL.schedule(t, i).rows, n = x.stops.length; x.stops = x.stops.filter((s, j) => s.role || must.has(sid(s)) || !R[j].w.some(w => w[0] === 'bad')); if (x.stops.length === n) break; } if (rest) return;
  const pts = [...x.stops.map(s => PL.full(s).ll), ...(t.base ? [t.base.ll] : [])];
  yield; yield* fillG(t, i, (IDX || []).filter(p => p.t === 'c' && p.k && !p.nj && pts.some(q => dist(q, p.ll) < 1100))); yield; PL.swapMeals(t, i);
}
async function mealSheet(i, k) {
  if (!IDX) { toast('Buscando sitios para comer…'); await loadIdx(); }
  const t = trip(), saved = new Set((t.saved || []).map(s => s.p || s.n)), L = mealSheet.o = mealPick(t, i, k, foodNear(i)).slice(0, 8);
  show(`¿Dónde quieren ${MN[k][2]}?`, L.length ? `<p class="muted">Cerca de tu ruta del ${dayName(addDays(t.start, i))} y sin hacerlos llegar tarde a nada.</p>${L.map((o, x) => { const p = withA(o.p), from = o.prev ? o.prev.p.n : t.base?.n, g = o.leg; return placeRow(p, `${fmt(o.beg)}${g && from ? `, ${g.mode === 'walk' ? `a ${dur(g.min)} a pie de` : `a ${dur(g.min)} en metro de`} ${h(from)}` : ''}${saved.has(p.id) || saved.has(p.n) ? '. Está en tus imperdibles' : p.h || PL.by[p.id] ? '' : '. Confirma el horario'}${o.at !== (t.days[i].at ?? 540) ? `. Saldrían a las ${fmt(o.at)}` : ''}`, `data-a="place" data-h="${hits.push(p) - 1}"`, `<button class="b s p" data-a="meal-put" data-i="${i}" data-x="${x}">Agregar</button>`); }).join('')}<div class="btns" style="margin-top:14px"><button class="b" data-a="add-to" data-i="${i}">Buscar otro sitio</button></div>`
    : `<p>No encontré un sitio cercano que quepa a esa hora sin mover tus reservas.</p><div class="btns" style="margin-top:14px"><button class="b p" data-a="add-to" data-i="${i}">Buscarlo yo</button></div>`, tile('c'));
}
async function nearSheet(i, j) {
  if (!IDX) { toast('Buscando qué hay cerca…'); await loadIdx(); }
  const t = trip(), s = t.days[i].stops[j], c = PL.start(PL.full(s)), N = nearSheet.o = PL.nearby(t, i, j, (IDX || []).filter(p => !p.nj && (p.t === 'c' ? p.k : /museum|gallery|viewpoint|park|garden/.test(p.k || '')) && dist(p.ll, c) < 700).map(withA)); N.i = i; N.j = j;
  const row = (o, x) => placeRow(o.p, `A ${dur(o.walk)} a pie`, `data-a="place" data-h="${hits.push(o.p) - 1}"`, `<span class="ab">${o.before != null ? `<button class="b s p" data-a="near-put" data-x="${x}" data-w="0">Antes<small>${fmt(o.before)}</small></button>` : ''}${o.after != null ? `<button class="b s" data-a="near-put" data-x="${x}" data-w="1">Después<small>${fmt(o.after)}</small></button>` : ''}</span>`);
  const all = N.rows.map((o, x) => [o, x]), G = [['De su lista', all.filter(([o]) => o.saved)], ['Para comer', all.filter(([o]) => !o.saved && o.p.t === 'c').slice(0, 9)], ['Para ver', all.filter(([o]) => !o.saved && o.p.t !== 'c').slice(0, 9)]];
  show(`Cerca de ${h(N.p.n)}`, `<p>${N.free ? (N.free[1] - N.free[0] > 25 ? `Tienen libre de ${fmt(N.free[0])} a ${fmt(N.free[1])}. Todo esto cabe sin llegar tarde.` : 'Antes casi no queda tiempo, pero esto cabe después.') : 'Todo queda a menos de 18 minutos caminando.'}</p>${G.filter(g => g[1].length).map(([n, L]) => `<h3 class="sec">${n}</h3>${L.map(([o, x]) => row(o, x)).join('')}`).join('') || '<p style="margin-top:12px">No encontré nada abierto que quepa sin mover la reserva.</p>'}`, tile(N.p.t));
}
function savedView() {
  const t = trip(), sv = t.saved || [], add = `<div class="btns" style="margin-top:12px"><button class="b" data-a="add-saved">${I.plus}Agregar algo que quieran ver</button></div>`; if (!sv.length) return `<h2 class="sec">Lo que no se quieren perder</h2><p>Guarda aquí lugares o restaurantes y la app te dice en qué día encajan mejor.</p>${add}`;
  const g = {}; for (const s of sv) { const f = PL.fit(t, s); (g[f ? (f.hotel ? 'h' : f.i) : 'n'] ||= []).push([s, f]); }
  const keys = Object.keys(g).sort((a, b) => (a === 'h' ? -1 : b === 'h' ? 1 : a - b));
  return `<h2 class="sec">Imperdibles por ubicar (${sv.length})</h2><p class="muted">No caben todos en un día. Aquí ves dónde encaja cada uno según lo que ya vas a visitar.</p>${add}${keys.map(k => `<details class="grp"${openDay == null && k === keys[0] ? ' open' : ''}><summary class="row">${k === 'h' ? 'Cerca de tu hotel, cualquier día' : k === 'n' ? 'Sin día cercano' : dayName(addDays(t.start, +k)) + ', ' + h(t.days[k].title || 'Día libre')} (${g[k].length})</summary>${g[k].sort((a, b) => (a[1]?.m || 0) - (b[1]?.m || 0)).map(([s, f]) => { const p = PL.full(s); return placeRow(p, f ? (`${f.m > 2200 ? (f.m / 1000).toFixed(1).replace('.', lang === 'en' ? '.' : ',') + ' km' : dur(f.m / 75) + ' a pie'} de ${h(f.s.n)}`) : h(p.a), `data-a="saved" data-id="${s.id}"`, `<button class="b s" data-a="sv-pick" data-id="${s.id}">Agregar</button>`, s.note ? `<span class="nl" data-raw>${h(s.note)}</span>` : ''); }).join('')}</details>`).join('')}`;
}
const welcome = () => `${newForm()}${accBox('w')}<div class="msg" style="margin-top:26px"><b>¿Ya te compartieron un viaje?</b>Ábrelo con el enlace que te mandaron y verás los mismos lugares y reservas. Aquí se empieza uno nuevo.<div class="btns" style="margin-top:10px"><button class="b s" data-a="import">Pegar el enlace</button></div></div>`;

/* ---------- crear itinerario ---------- */
let draft = null;
const freshDraft = () => ({ name: '', start: nyToday(), end: addDays(nyToday(), 4), base: null, how: 'arma', step: 0, stay: { ci: 900, co: 660, at: null, al: '', dt: null, dl: '', intl: true }, likes: ['iconos', 'comida'], pace: 'normal', at: 540, till: 1320, hrs: {}, free: false, zones: [], must: [], list: [], asks: {}, meals: 3, bring: true });
const MEALS = { 1: 'Solo el almuerzo.', 2: 'Almuerzo y cena.', 3: 'Desayuno, almuerzo y cena.', 4: 'Desayuno, almuerzo, un antojo en la tarde y cena.' };
const span = d => Math.min(31, Math.max(1, diffDays(d.start, d.end) + 1)), dDates = d => Array.from({ length: span(d) }, (_, i) => addDays(d.start, i));
const zonesL = () => Object.entries(CAT.Z).filter(([k]) => k !== 'aeropuerto' && CAT.plans.some(p => p.z === k));
// lugares pedidos: cada uno con su día y su hora si ya hay reserva
const mustList = () => (draft.must || []).map((p, i) => `<div class="mu">${thumb(p)}<div class="g"><b>${h(p.n)}</b><small>${h(brief(p) || p.a)}</small></div><button type="button" class="cl" data-a="rm-must" data-x="${i}" aria-label="Quitar ${h(p.n)}">${I.x}</button><div class="two"><label class="f">Día<select data-mu="date" data-x="${i}"><option value="">El que mejor quede</option>${dDates(draft).map(x => `<option value="${x}"${p.date === x ? ' selected' : ''}>${dayName(x)}</option>`).join('')}</select></label><label class="f">Hora<input type="time" data-mu="fix" data-x="${i}" value="${p.fix != null ? hhmm(p.fix) : ''}"></label></div></div>`).join('');
// de qué hora a qué hora están afuera. fly: el día que aterrizan no tiene salida, y el del vuelo no tiene regreso
const hrIn = (iso, H, fly = {}) => `<div class="two hh">${fly.at != null ? `<p class="fx">Aterrizan ${fmt(fly.at)}</p>` : `<label class="f">Desde<input type="time" data-hr="0" data-x="${iso}" value="${hhmm(H[0])}"></label>`}${fly.dt != null ? `<p class="fx">Vuelo ${fmt(fly.dt)}</p>` : `<label class="f">Hasta<input type="time" data-hr="1" data-x="${iso}" value="${hhmm(H[1] % 1440)}"></label>`}</div>`;
const hrAll = (a, b) => `<div class="hall"><b>Todos los días</b><div class="two hh"><label class="f">Desde<input type="time" data-hra="0" value="${hhmm(a)}"></label><label class="f">Hasta<input type="time" data-hra="1" value="${hhmm(b % 1440)}"></label></div></div>`;
const flyOf = (y, i, n) => ({ at: !i && y?.at != null && y.al ? y.at : null, dt: i === n - 1 && y?.dt >= 240 && y.dl ? y.dt : null });
const readHrs = f => { const o = {}; $$('[data-hr]', f).forEach(e => { const k = +e.dataset.hr, H = o[e.dataset.x] ||= [null, null]; if (e.value) H[k] = k ? tillOf(e.value, H[0] ?? 540) : toMin(e.value); }); return o; };
const hrsOf = (d, x) => { const H = d.hrs[x] || []; return [H[0] ?? d.at, H[1] ?? d.till]; };
const daysForm = () => dDates(draft).map((x, i, D) => { const A = draft.must.filter(m => m.date === x).sort((a, b) => (a.fix ?? 0) - (b.fix ?? 0)), v = draft.asks[x] || 'x', o = (k, n) => `<option value="${k}"${v === k ? ' selected' : ''}>${h(n)}</option>`; return `<div class="qd"><span class="d"><span>${weekday(x, 'short').slice(0, 4)}</span><b>${+x.slice(8)}</b></span><div class="g">${A.length ? `<small class="br">${A.map(m => `${h(m.n)}${m.fix != null ? `, ${fmt(m.fix)}` : ''}`).join('. ')}</small>` : ''}<select data-ask="${x}" aria-label="Qué quieren hacer el ${dayName(x)}">${o('x', A.length ? 'Lo que quede cerca' : 'Sorpréndeme')}${o('rest', 'Nada más, día libre')}<optgroup label="Quiero">${Object.entries(LIKES).map(([k, n]) => o('l:' + k, n)).join('')}</optgroup><optgroup label="Quiero ir a">${zonesL().map(([k, n]) => o('z:' + k, n)).join('')}</optgroup></select>${hrIn(x, hrsOf(draft, x), flyOf(draft.stay, i, D.length))}</div></div>`; }).join('');
const listChips = () => draft.list.map((p, i) => `<span class="pk">${h(p.n)}<button type="button" data-a="rm-list" data-x="${i}" aria-label="Quitar ${h(p.n)}">${I.x}</button></span>`).join('');
const AIRN = { jfk: 'JFK', lga: 'LaGuardia', ewr: 'Newark' };
// llegada y regreso: sirve para el viaje nuevo y para cambiar uno que ya existe
const stayF = (y, s, e) => { const tm = (id, n, v) => `<label class="f">${n}<input id="${id}" type="time" value="${v != null ? hhmm(v) : ''}"></label>`, air = (id, v) => `<label class="f">Aeropuerto<select id="${id}"><option value="">Elegir</option>${Object.entries(AIRN).map(([k, n]) => `<option value="${k}"${v === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`; return `<h3 class="sec">Llegada</h3><div class="two"><label class="f">Día<input id="st-s" type="date" value="${s}" required></label>${tm('st-ci', 'Check in', y.ci)}${tm('st-at', 'Aterriza el vuelo', y.at)}${air('st-al', y.al)}</div>
  <h3 class="sec">Regreso</h3><div class="two"><label class="f">Día<input id="st-e" type="date" value="${e}" min="${s}" required></label>${tm('st-co', 'Check out', y.co)}${tm('st-dt', 'Sale el vuelo', y.dt)}${air('st-dl', y.dl)}</div>
  <label class="f">¿Con cuánto tiempo llegar al aeropuerto?<select id="st-in"><option value="1"${y.intl !== false ? ' selected' : ''}>3 horas antes, vuelo internacional</option><option value="0"${y.intl === false ? ' selected' : ''}>2 horas antes, vuelo nacional</option></select></label>
  <p class="muted" style="margin-top:8px">Los vuelos son opcionales. Confirma el check in y el check out con tu hotel.</p>`; };
const readStay = () => { const m = id => $(id).value ? toMin($(id).value) : null, y = { ci: m('#st-ci'), co: m('#st-co'), at: m('#st-at'), al: $('#st-al').value, dt: m('#st-dt'), dl: $('#st-dl').value, intl: $('#st-in').value === '1' }; return { s: $('#st-s').value, e: $('#st-e').value, y }; };
const badStay = ({ s, e, y }) => !okDate(s) || !okDate(e) ? 'Revisa las fechas de llegada y de regreso.' : e < s ? 'El regreso debe ser después de la llegada.' : diffDays(s, e) > 30 ? 'El viaje puede tener hasta 31 días.' : y.at != null && !y.al ? 'Elige el aeropuerto al que llegan.' : y.dt != null && !y.dl ? 'Elige el aeropuerto del que salen.' : '';
const drawAsk = () => { $('#nf-mlist').innerHTML = mustList(); };
const STEPS = ['Hotel, fechas y vuelos', 'Reservas y antojos', 'Qué hacer cada día', 'Comidas'];
function newForm() {
  if (!draft || draft.add) draft = freshDraft(); const d = draft, prev = trip(), k = d.step, body = [
    () => `<label class="f">¿Dónde se quedan?<input id="nf-base" class="q" type="search" autocomplete="off" placeholder="Nombre del hotel o dirección" value="${h(d.base ? d.base.n : '')}"></label><div id="nf-res" class="res">${d.base ? `<div class="msg">Sales desde ${h(d.base.n)}, ${h(d.base.a)}</div>` : ''}</div>${stayF(d.stay, d.start, d.end)}`,
    () => `<h2>¿Qué tienen ya agendado?</h2><p class="muted">Boletas, reservas o algo que no se quieren perder. Con el día y la hora armo lo demás alrededor. Si no tienen nada, sigan.</p>
    <label class="f">Buscar un lugar<input id="nf-must" class="q" type="search" autocomplete="off" placeholder="Estatua de la Libertad, SUMMIT, pastrami"></label><div id="nf-mres" class="res"></div><div id="nf-mlist">${mustList()}</div>`,
    () => `<h2>¿Qué quieren hacer cada día?</h2><p class="muted">Dejen en sorpresa los que quieran, yo los lleno. Con las horas en que van a estar afuera sé cuánto cabe.</p>${hrAll(d.at, d.till)}<div id="nf-days" style="margin-top:8px">${daysForm()}</div><details class="mo"><summary>Gustos, zonas y ritmo</summary>${prefs(d, zonesL())}</details>`,
    () => `<h2>¿Cuántas veces quieren comer al día?</h2><fieldset style="margin-top:12px"><legend class="vh">Comidas al día</legend><div class="chips seg">${[1, 2, 3, 4].map(n => `<label><input type="radio" name="meals" value="${n}"${d.meals === n ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div><p class="muted" id="nf-mh" style="margin-top:6px">${MEALS[d.meals]}</p></fieldset>
    ${prev ? `<label class="ck" style="margin-top:8px"><input type="checkbox" id="nf-bring"${d.bring ? ' checked' : ''}>Usar los restaurantes e imperdibles de ${h(prev.name)}</label>` : ''}
    <details class="mo"${d.list.length ? ' open' : ''}><summary>Tengo mi lista de restaurantes</summary><label class="f">Pega los nombres, uno por línea<textarea id="nf-list" placeholder="Katz's Delicatessen&#10;Pastrami Queen&#10;Joe's Pizza"></textarea></label><button type="button" class="b s" data-a="read-list" style="margin-top:8px">Buscar los de mi lista</button><div id="nf-miss"></div><div class="btns" id="nf-chips" style="margin-top:10px">${listChips()}</div></details>
    <label class="f">Nombre del viaje<input id="nf-name" value="${h(d.name)}" placeholder="Nueva York con mi familia" maxlength="60"></label>
    <div class="msg" style="margin-top:18px"><b>${plural(span(d), 'día', 'días')} en Nueva York</b><span>${range(dayName(d.start), dayName(d.end))}</span>${d.base ? `<br><span>Salen de ${h(d.base.n)}</span>` : ''}${d.must.length ? `<br><span>${plural(d.must.length, 'lugar pedido', 'lugares pedidos')}</span>` : ''}</div>`][k]();
  return `<form id="nf"><div class="wz"><div class="pg" aria-hidden="true">${STEPS.map((_, i) => `<i${i <= k ? ' class="on"' : ''}></i>`).join('')}</div><p>Paso ${k + 1} de 4: ${STEPS[k]}</p></div>${body}
  <div class="nx">${k ? '<button type="button" class="b" data-a="nf-back">Atrás</button>' : ''}<button class="b p">${k < 3 ? 'Siguiente' : 'Crear mi itinerario'}</button></div>${k < 3 ? '<button type="button" class="b w x2" data-a="nf-now">Créalo ya y lo ajusto después</button>' : '<button type="button" class="b w x2" data-a="nf-blank">Crear solo con lo que puse, sin sugerencias</button>'}${accept('Al crear el viaje aceptas los')}</form>`;
}
const drawForm = () => { $('#nf').outerHTML = newForm(); if (sheet.open) sheet.scrollTop = 0; else if (wide.matches) toTop(); else scrollTo(0, $('#panel').getBoundingClientRect().top + scrollY); };
const prefs = (d, z) => `<fieldset><legend>Para los días de sorpresa, ¿qué les gusta?</legend><div class="chips">${Object.entries(LIKES).map(([k, v]) => `<label><input type="checkbox" name="like" value="${k}"${d.likes.includes(k) ? ' checked' : ''}><span>${v}</span></label>`).join('')}</div></fieldset>
  <fieldset><legend>¿Por dónde quieren moverse?</legend><div class="chips"><label><input type="checkbox" name="zone" value="hotel"${d.zones.includes('hotel') ? ' checked' : ''}><span>Cerca de mi hotel</span></label>${z.map(([k, v]) => `<label><input type="checkbox" name="zone" value="${k}"${d.zones.includes(k) ? ' checked' : ''}><span>${h(v)}</span></label>`).join('')}</div><p class="muted" style="margin-top:6px">Sin marcar nada, recorre toda la ciudad.</p></fieldset>
  <fieldset><legend>Ritmo</legend><div class="chips seg">${[['suave', 'Suave'], ['normal', 'Normal'], ['intenso', 'Intenso']].map(([k, v]) => `<label><input type="radio" name="pace" value="${k}"${d.pace === k ? ' checked' : ''}><span>${v}</span></label>`).join('')}</div></fieldset>
  <label class="ck" style="margin-top:12px"><input type="checkbox" name="free"${d.free ? ' checked' : ''}>Solo lugares gratis</label>`;
// una hora tope de madrugada, hasta las 5 a. m., pertenece al día siguiente
const tillOf = (v, at = 540) => { if (!v) return null; const m = toMin(v); return m <= Math.min(at, 300) ? m + 1440 : m; };
function readPrefs(f, d) { const c = n => $$(`input[name=${n}]:checked`, f).map(x => x.value); if ($('input[name=like]', f)) { d.likes = c('like'); d.zones = c('zone'); d.pace = c('pace')[0] || 'normal'; d.free = $('input[name=free]', f).checked; } if (c('meals')[0]) d.meals = +c('meals')[0]; }
// lee una lista pegada: cada línea contra el catálogo y el índice, perdonando errores de escritura
async function readList() {
  const L = $('#nf-list').value.split(/[\n;]+/).map(x => x.replace(/^[\s\-*•·\d.)]+/, '').replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').replace(/\s*[(:].*$|\s+[–—-]\s.*$/, '').trim()).filter(x => x.length > 2).slice(0, 120); if (!L.length) return;
  if (!IDX) { toast('Buscando tu lista…'); await loadIdx(); } const miss = []; let n = 0;
  for (const q of L) { const w = norm(q).split(/\s+/).filter(x => x.length > 2), ok = p => { const m = norm(p.n), al = norm(`${p.n} ${p.as || ''}`); return w.every(x => al.includes(x)) || norm(q).includes(m); }, q2 = spell(q), near = L2 => { const m = Math.max(1, Math.floor(norm(q).length / 6)); let b = null; for (const x of L2) { const e = lev(norm(q), norm(x.n).split(',')[0], m); if (e <= m && (!b || e < b.e)) b = { e, x }; } return b?.x; }, p = [...local(q), ...idxFind(q, 'list')].find(ok) || near(CAT.P) || near((IDX || []).filter(x => x.t === 'c')) || (q2 !== norm(q) ? [...local(q2), ...idxFind(q2, 'list')][0] : null) || local(q).find(x => w.some(y => y.length > 4 && norm(x.n).includes(y))); if (!p) miss.push(q); else if (!draft.list.some(x => x.n === p.n)) { draft.list.push(p); n++; } }
  $('#nf-list').value = miss.join('\n'); $('#nf-chips').innerHTML = listChips(); $('#nf-miss').innerHTML = `<div class="msg">${n ? `Encontré ${plural(n, 'sitio', 'sitios')}.${draft.add ? '' : ' Son los primeros que uso para las comidas.'}` : 'No reconocí ninguno nuevo.'}${miss.length ? ` No reconocí ${plural(miss.length, 'nombre', 'nombres')}. Quedaron arriba para que los revises.` : ''}</div>`;
}
const sid = s => s.p || s.n;
// dónde está ya un sitio dentro del viaje
const pid = p => PL.by[p.id] ? p.id : PL.by[p.p] ? p.p : p.n;
const inTrip = p => trip() ? trip().days.flatMap((d, i) => { const j = d.stops.findIndex(s => !s.role && sid(s) === pid(p)); return j < 0 ? [] : [{ i, j, s: d.stops[j] }]; }) : [];
const dayOf = i => dayName(addDays(trip().start, i)), onDays = L => L.map(x => dayOf(x.i) + (x.s?.fix != null ? ` (${fmt(x.s.fix)})` : '')).join(', ');
// minutos que de verdad quedan libres el día que aterrizan y el día del vuelo de regreso
const capOf = (y, n, till = 1320) => { const c = []; if (y.at != null && y.al) c[0] = Math.max(0, till - 150 - (y.at + (y.intl ? 75 : 35) + 75)); if (y.dt >= 240 && y.dl) c[n - 1] = Math.min(c[n - 1] ?? 999, Math.max(0, y.dt - (y.intl ? 180 : 120) - 90 - 540 - 40)); return c; };
async function createTrip() {
  const d = draft, n = span(d), arma = d.how === 'arma', must = d.must.map(m => { const k = m.date ? diffDays(d.start, m.date) : null; return { ...m, day: k == null || k < 0 || k >= n ? null : k, out: m.date && (k < 0 || k >= n) }; });
  const lost = must.find(m => m.out); if (lost) return toast(`${lost.n} tiene una fecha por fuera del viaje. Cámbiala o déjala libre.`);
  if (createTrip.on) return; createTrip.on = true; try { return await build(d, n, arma, must); } finally { createTrip.on = false; }
}
async function build(d, n, arma, must) {
  const hrs = dDates(d).map(x => hrsOf(d, x)); if (arma) { show('Armando su itinerario', barHTML('Ordeno cada día por cercanía, horario y comidas')); await shown(); if (!IDX) await loadIdx(); }
  let days = Array.from({ length: n }, (_, i) => ({ title: '', at: hrs[i][0], stops: arma ? [] : must.filter(m => m.day === i).sort((a, b) => (a.fix ?? 720) - (b.fix ?? 720)).map(m => ({ ...ref(m), ...(m.fix != null ? { fix: m.fix } : {}) })) }));
  if (arma) days = PL.generate({ start: d.start, days: n, base: d.base, zones: d.zones, likes: d.likes, pace: d.pace, free: d.free, must, meals: d.meals, asks: dDates(d).map(x => d.asks[x]), cap: capOf(d.stay, n, hrs[0][1]), list: d.list, hrs }).map(x => ({ ...x, stops: x.stops.map(s => ({ id: uid(), ...s })) }));
  else days.forEach(x => { if (x.stops.length) x.title = PL.full(x.stops[0]).n; });
  days.forEach((x, i) => { if (hrs[i][1] !== d.till) x.till = hrs[i][1]; if (hrs[i][0] !== 540) x.fx = true; });
  const old = d.bring && trip() ? [...(trip().saved || []), ...trip().days.flatMap(x => x.stops)].filter(s => { const p = PL.full(s); return p.t !== 'h' && p.t !== 'a' && (p.t === 'c' || (trip().saved || []).includes(s)); }).map(({ fix, eat, go, lead, ...s }) => ({ ...s, id: uid() })) : [];
  const seen = new Set(days.flatMap(x => x.stops.map(sid))), saved = [...d.list.map(ref), ...(arma ? [] : must.filter(m => m.day == null).map(ref)), ...old].filter(s => !seen.has(sid(s)) && seen.add(sid(s)));
  const t = applyStay({ id: uid(), name: d.name || 'Nueva York', start: d.start, base: d.base, stay: d.stay, meals: d.meals, ...(d.till !== 1320 ? { till: d.till } : {}), days, saved });
  wish = new Set([...d.list.map(p => PL.by[p.id] ? p.id : p.n), ...old.map(sid)]); const keep = new Set(must.map(p => PL.by[p.id] ? p.id : p.n)); if (arma) for (let i = 0; i < n; i++) { await work(arrangeG(t, i, keep, d.asks[addDays(d.start, i)] === 'rest')); bar((i + 1) / (n + 1)); await tick(); } else days.forEach((_, i) => real(days[i]).length && PL.settle(t, i, keep));
  // lo que pidieron sin día se queda en el viaje: si un día no da, primero sale lo que puse yo, y si no basta lo pedido pasa a otro día
  if (arma) {
    const dated = new Set(must.filter(m => m.day != null).map(m => PL.by[m.id] ? m.id : m.n)), sick = i => { const L = PL.load(t, i); return L.over || L.bad; }, take = R => { t.days = R.T.days; t.saved = R.T.saved; };
    for (let i = 0; i < n; i++) for (const k of [keep, dated]) if (sick(i)) take(await work(PL.relieveG(t, i, k)));
    for (const s of t.saved.filter(s => keep.has(sid(s)))) for (const f of PL.fitDays(t, s).slice(0, 5)) { const X = PL.test({ ...t, saved: t.saved.filter(x => x !== s) }, f.i, s).T, R = await work(PL.relieveG(X, f.i, keep)), L = PL.load(R.T, f.i); if (!L.over && !L.bad && !R.moves.some(m => keep.has(sid(m.s)))) { take(R); break; } }
  }
  close(); draft = null; openDay = null; tab = 'viaje';
  change('Itinerario creado', () => { store.trips[t.id] = t; store.cur = t.id; }); toTop(true);
}

/* ---------- búsqueda ---------- */
const inNYC = ([a, b]) => a > 40.48 && a < 40.95 && b > -74.3 && b < -73.65;
const local = q => { const w = norm(q).split(/\s+/).filter(Boolean); if (!w.length) return []; return CAT.P.map(p => { const n = norm(p.n), all = norm([p.n, p.a, CAT.Z[p.z], p.g.join(' '), T[p.t][1], p.d, p.o, p.as, ...(lang === 'es' ? [] : [tr(p.n), tr(p.d), tr(p.o || '')])].join(' ')); return [p, w.every(x => all.includes(x)) ? (n.startsWith(w[0]) ? 3 : 0) + w.filter(x => n.includes(x)).length * 2 + 1 : 0]; }).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0]); };
const J = (u, ms = 9000) => fetch(u, { signal: AbortSignal.timeout(ms) }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
const kind = p => { const v = p.osm_value, k = p.osm_key; return /hotel|hostel|guest_house|apartment/.test(v) ? 'h' : /restaurant|cafe|fast_food|bar|pub|food_court|ice_cream|bakery|deli/.test(v) ? 'c' : /theatre|cinema|arts_centre|stadium/.test(v) ? 'e' : k === 'aeroway' ? 'a' : 'v'; };
const ph2 = f => { const p = f.properties, st = [p.housenumber, p.street].filter(Boolean).join(' '); return { n: p.name || st, a: [p.name ? st : '', p.district || p.city].filter(Boolean).join(', ') || p.city || 'Nueva York', ll: [+f.geometry.coordinates[1].toFixed(5), +f.geometry.coordinates[0].toFixed(5)], t: kind(p) }; };
// índice propio: hoteles, comida y atracciones de OpenStreetMap. Se carga aparte para no frenar el arranque.
let IDX = null, idxP = null;
const SAME = { 'Museo Metropolitano de Arte': 'met', 'Museo Guggenheim': 'gugg', 'Colleción Frick': 'frick', 'Museo de Arte America Whitney': 'whitney', 'Nuevo Museo': 'newmuseum', 'Museo Intrepid-Spacemuseum': 'intrepid', 'USS Intrepid': 'intrepid', 'Museo Americano de Historia Natural': 'amnh', 'Lower East Side Tenement Museum': 'tenement', '9/11 Memorial & Museum': 'museum911', 'The Morgan Library & Museum': 'morgan', 'Edificio Empire State': 'esb', 'Edificio Flatiron': 'flat', "Catedral St Patrick's": 'stpat', 'Saint Patrick’s Cathedral': 'stpat', 'Biblioteca Pública de Nueva York': 'nypl', 'Friends Building': 'friends', 'Catedral de San Juan el Divino': 'stjohn', 'Union Square Green Market': 'union', 'Statue of Liberty': 'statue', "Macy's": 'macys', 'Best Buy': 'bestbuy' };
// otros nombres con los que la gente los busca
const ALT = { met: 'Metropolitan Museum of Art museo metropolitano', gugg: 'Solomon Guggenheim museo', amnh: 'AMNH museo de historia natural', moma: 'Museum of Modern Art museo de arte moderno', esb: 'Empire State', nypl: 'biblioteca publica', stpat: 'catedral san patricio', topr: 'mirador Rockefeller', rock: 'arbol de navidad', summit: 'mirador', statue: 'Statue of Liberty Ellis Island', museum911: 'museo 11 de septiembre torres gemelas', memorial: 'memorial 11 de septiembre torres gemelas ground zero', bridge: 'puente de Brooklyn', cpsouth: 'Central Park', bethesda: 'Central Park' };
for (const k in ALT) if (own(PL.by, k)) PL.by[k].as = ALT[k];
const joinIdx = L => L.filter(o => { if (o.t === 'c' || o.t === 'h') return true; const p = CAT.P.find(p => p.t !== 'c' && p.t !== 'a' && dist(p.ll, o.ll) < 160 && (own(SAME, o.n) ? SAME[o.n] === p.id : norm(p.n) === o.q)); if (p && !(p.as || '').includes(o.n)) p.as = `${p.as || ''} ${o.n}`; return !p; });
const loadIdx = () => idxP ||= fetch('data/osm.json').then(r => r.json()).then(j => IDX = joinIdx(j.P.map(([n, a, y, x, t, g, nj], i) => ({ gr: t === 'c' && j.up === GRD.osm && GRD.idx[i] !== '-' ? [GRD.idx[i]] : undefined, n, a, ll: [(y + 4000000) / 1e5, (x - 7400000) / 1e5], t, k: g, nj, q: norm(n), w: norm(`${n} ${a} ${g}`) })))).catch(() => { idxP = null; });
const ES = { hamburguesa: 'burger', hamburguesas: 'burger', pollo: 'chicken', colombiana: 'colombian', colombiano: 'colombian', colombianos: 'colombian', italiana: 'italian', italiano: 'italian', china: 'chinese', chino: 'chinese', mexicana: 'mexican', mexicano: 'mexican', japonesa: 'japanese', japones: 'japanese', coreana: 'korean', coreano: 'korean', india: 'indian', francesa: 'french', peruana: 'peruvian', carne: 'steak', mariscos: 'seafood', helado: 'ice cream', helados: 'ice cream', postre: 'dessert', postres: 'dessert', panaderia: 'bakery', donas: 'donut', desayuno: 'breakfast', cafeteria: 'cafe', libreria: 'books', juguetes: 'toys', museo: 'museum', museos: 'museum', parque: 'park', teatro: 'theatre', cine: 'cinema', mirador: 'viewpoint', biblioteca: 'library', tacos: 'taco', restaurantes: '', restaurante: '', cerca: '', de: '', en: '', comida: '' };
const nearSt = ll => { let b = null, m = 1e9; for (const k in NET.S) { const d = dist(ll, stLL(k)); if (d < m) { m = d; b = NET.S[k][0]; } } return b; };
const withA = p => p.a ? p : { ...p, a: `Cerca de la estación ${nearSt(p.ll)}` };
function idxFind(q, act) {
  if (!IDX) return []; const w = norm(q).split(/\s+/).map(x => x in ES ? ES[x] : x).filter(Boolean); if (!w.length) return [];
  const c = trip()?.base?.ll || [40.7527, -73.9857], o = [];
  for (const p of IDX) { if (!w.every(x => p.w.includes(x))) continue; const nm = w.filter(x => p.q.includes(x)).length; o.push([p, nm * 3 + (p.q.startsWith(w[0]) ? 2 : 0) + (p.q === w.join(' ') ? 4 : 0) + (HOT.has(act) && p.t === 'h' ? 6 : 0) - Math.min(8, dist(c, p.ll) / 1500)]); }
  return o.sort((a, b) => b[1] - a[1]).slice(0, 10).map(x => withA(x[0]));
}
const title = s => s.toLowerCase().replace(/(^|[\s-])\w/g, x => x.toUpperCase());
const addresses = q => J(`https://geosearch.planninglabs.nyc/v2/autocomplete?size=5&text=${encodeURIComponent(q)}`, 6000).then(j => j.features.map(f => { const [n, ...r] = f.properties.label.replace(/, USA$/, '').split(', '); return { n: title(n), a: r.join(', '), ll: [+f.geometry.coordinates[1].toFixed(5), +f.geometry.coordinates[0].toFixed(5)], t: 'v' }; }).filter(x => /^\d/.test(x.n)));
// búsqueda más amplia en internet, solo cuando la persona la pide
const more = q => { const c = trip()?.base?.ll || [40.75, -73.985]; return J(`https://photon.komoot.io/api/?limit=12&lat=${c[0]}&lon=${c[1]}&zoom=13&location_bias_scale=0.3&bbox=-74.27,40.48,-73.68,40.93&q=${encodeURIComponent(q)}`, 5000).then(j => j.features.map(ph2))
  .catch(() => J(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=10&viewbox=-74.27,40.93,-73.68,40.48&bounded=1&q=${encodeURIComponent(q)}`, 9000).then(j => j.map(x => ({ n: x.name || x.display_name.split(',')[0], a: x.display_name.split(', ').slice(1, 4).join(', '), ll: [+(+x.lat).toFixed(5), +(+x.lon).toFixed(5)], t: kind({ osm_value: x.type, osm_key: x.category }) })))); };
// corrige una letra mal puesta: pastrani, brodway, estatua de la libertda
let VOC = null, vocN = 0;
const lev = (a, b, max) => { if (Math.abs(a.length - b.length) > max) return 9; let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; };
function spell(q) {
  const src = 1 + (IDX ? 1 : 0); if (vocN !== src) { VOC = new Map(); vocN = src; const add = (s, w) => norm(s).split(/[^a-z0-9ñ&]+/).forEach(x => x.length > 3 && VOC.set(x, (VOC.get(x) || 0) + w)); CAT.P.forEach(p => add(`${p.n} ${p.o || ''} ${p.d} ${p.as || ''}`, 40)); (IDX || []).forEach(p => add(p.n, 1)); Object.keys(ES).forEach(x => add(x, 20)); }
  const all = [...VOC.keys()].join(' ');
  return norm(q).split(/\s+/).filter(Boolean).map(w => { if (w.length < 5 || /\d/.test(w) || all.includes(w)) return w; const max = w.length > 7 ? 2 : 1; let b = null; for (const [v, f] of VOC) { const e = lev(w, v, max); if (e <= max) { const c = e * 100 - Math.log(f + 1) * 8 - (v[0] === w[0] ? 25 : 0); if (!b || c < b.c) b = { c, v }; } } return b ? b.v : w; }).join(' ');
}
let hits = []; const HOT = new Set(['pick-base', 'pick-gift']);
const uniq = L => { const o = []; for (const p of L) if (p.n && inNYC(p.ll) && !o.some(x => dist(x.ll, p.ll) < 120 && (norm(x.n).includes(norm(p.n).slice(0, 7)) || norm(p.n).includes(norm(x.n).slice(0, 7))))) o.push(p); return o; };
function searchInto(el, q, act, note) {
  const my = el._q = q; el._act = act; el._note = note; el._ext = null; el._ad = []; clearTimeout(el._t);
  if (q.trim().length < 2) { el.innerHTML = ''; return; }
  if (!IDX) loadIdx().then(() => el._q === my && drawHits(el));
  drawHits(el);
  if (/\d/.test(q)) el._t = setTimeout(async () => { try { const a = await addresses(q); if (el._q === my) { el._ad = a; drawHits(el); } } catch { /* quedan los demás resultados */ } }, 350);
}
function drawHits(el) {
  const q0 = el._q, q1 = spell(q0), q = q1 !== norm(q0).trim().replace(/\s+/g, ' ') ? q1 : q0, act = el._act, from = HOT.has(act) ? null : trip()?.base, num = /^\d/.test(q.trim());
  const base = [...(HOT.has(act) ? [] : local(q)), ...idxFind(q, act)], L = uniq(num ? [...el._ad, ...base] : [...base, ...el._ad]).slice(0, 12), ext = el._ext && el._ext !== 'wait' && el._ext !== 'err' ? uniq([...L, ...el._ext]).slice(L.length) : [];
  const row = p => { const i = hits.push(p) - 1, m = from ? `${(dist(from.ll, p.ll) / 1000).toFixed(1).replace('.', lang === 'en' ? '.' : ',')} km del hotel, ` : ''; if (act !== 'place' || !trip() || p.t === 'h' || p.t === 'a') return placeRow(p, m + h(p.a), `data-a="${act}" data-h="${i}"`); const has = inTrip(p), f = has.length ? null : addTo != null ? { i: addTo } : PL.fitDays(trip(), p, sched)[0]; return placeRow(p, m + h(p.a), `data-a="place" data-h="${i}"`, has.length ? `<span class="ab"><button class="b s x" data-a="unput" data-h="${i}">Quitar</button><button class="b s" data-a="again" data-h="${i}">Repetir</button></span>` : f ? `<span class="ab"><button class="b s" data-a="quick" data-h="${i}" data-i="${f.i}">Agregar<small>${dayName(addDays(trip().start, f.i))}</small></button></span>` : '', has.length ? `<span class="okk">Ya lo tienes el ${onDays(has)}</span>` : f?.m > 7000 ? 'Queda lejos de lo que ya tienen' : f?.s ? `Mejor el ${dayName(addDays(trip().start, f.i))}, a ${f.m > 2200 ? `${km(f.m)} km` : `${dur(f.m / 75)} a pie`} de ${h(f.s.n)}` : ''); };
  el.innerHTML = (q !== q0 && L.length ? `<p class="muted" style="padding:6px 0 0">Resultados de ${h(q)}</p>` : '') + L.map(row).join('') + (ext.length ? `<h3 class="sec" style="font-size:16px">En internet</h3>${ext.map(row).join('')}` : '')
    + (el._ext === 'wait' ? '<p class="muted" style="padding:10px 0">Buscando en internet…</p>' : el._ext === 'err' ? '<div class="msg bad">El buscador en internet no respondió. Prueba con la dirección o ábrelo en Google Maps.</div>' : el._ext && !ext.length ? '<p class="muted" style="padding:10px 0">Internet no trajo nada distinto.</p>' : '')
    + (!L.length && !el._ext ? `<p style="padding:10px 0">${IDX ? 'No lo tengo guardado. Prueba con la dirección o búscalo en internet.' : 'Cargando lugares…'}</p>` : '')
    + `<div class="btns" style="margin:12px 0">${el._ext ? '' : '<button type="button" class="b s" data-a="more">Buscar en internet</button>'}${el._note ? `<a class="b s" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q + ' New York')}">Google Maps</a><a class="b s" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(q + ' New York site:reddit.com')}">Reddit</a>` : ''}</div>`;
  refine(el);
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
  <div style="margin-top:12px">${pl.map(p => `<div class="plan"><h3>${h(p.n)}</h3><p>${h(p.d)}</p><div class="ps">${p.p.map(k => PL.by[k]).map(x => `<button data-a="place" data-h="${hits.push(x) - 1}">${thumb(x)}<small>${h(x.n)}</small></button>`).join('')}</div><div class="btns"><button class="b s p" data-a="plan" data-id="${p.id}">Usar este plan</button><button class="b s" data-a="plan-map" data-id="${p.id}">Ver en el mapa</button></div></div>`).join('')}</div>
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
  <h2 class="sec">Mapa del metro</h2><p>El mapa de arriba lo dibujé con los horarios que publica la MTA. Toca una estación para ver sus líneas.</p><div class="btns" style="margin-top:10px"><a class="b s" target="_blank" rel="noopener" href="https://www.mta.info/maps">Mapa de la MTA</a><a class="b s" target="_blank" rel="noopener" href="https://www.mta.info/alerts">Estado del servicio</a></div>
  <h2 class="sec">Avisos para esa fecha y hora</h2>${alertsAt ? `<p class="muted">Copia del ${alertDay()}. No es en tiempo real: antes de salir revisa el estado del servicio.</p>` : ''}${alertList()}`;
}
function metroOut() {
  gLegs.clearLayers(); gPick.clearLayers(); if (!mt.a || !mt.b) return '';
  const leg = PL.leg(mt.a.ll, mt.b.ll, mt.date, mt.at, 'auto'); legLines(leg, mt.a.ll, mt.b.ll);
  L.marker(mt.a.ll, { icon: icon('h') }).addTo(gPick); L.marker(mt.b.ll, { icon: icon('v') }).addTo(gPick);
  map.fitBounds(L.latLngBounds([mt.a.ll, mt.b.ll]).pad(.15), { maxZoom: 16 });
  return `<div style="margin-top:18px"><p style="font-size:20px;font-weight:700;margin-bottom:8px">${leg.mode === 'walk' ? 'A pie' : leg.rides.map(r => bullet(r.r)).join(' ')} ${dur(leg.min)}</p>${legSteps(leg, mt.b.n)}${warnHTML(leg)}<div class="btns"><button class="b s" data-a="gdir" data-x="${mt.a.ll}" data-y="${mt.b.ll}" data-w="${leg.mode === 'walk' ? 1 : ''}" data-n="${h(mt.b.n)}">Ver en Google Maps</button></div></div>`;
}
function alertList() {
  if (!alertsAt) return '<p class="muted">No pude cargar los avisos. Revisa el estado del servicio en la web de la MTA.</p>';
  const t = nyEpoch(mt.date, mt.at), A = R.alerts.filter(a => !/Extra Service|Station Notice|Boarding Change/i.test(a.type) && a.on.some(([s, e]) => t >= s && t <= e)), seen = new Set();
  const L2 = A.filter(a => !seen.has(a.text) && seen.add(a.text));
  return L2.length ? L2.slice(0, 40).map(a => `<div class="tip">${[...new Set(a.ent.map(e => e[0]))].slice(0, 8).filter(r => NET.R[r]).map(r => bullet(r)).join('')}<p>${h(a.text.replace(/\[(\w+)\]/g, '$1'))}</p></div>`).join('') : '<p>No hay cambios anunciados para ese momento.</p>';
}

/* ---------- pestaña Guía ---------- */
function viewGuia() {
  const t = trip(), ds = t ? dates(t) : [], g = {}; for (const x of CAT.tips) (g[x.k] ||= []).push(x);
  const dt = CAT.date.filter(x => ds.includes(x.d));
  const tip = x => `<div class="tip"><h3>${h(x.t)}</h3><p>${h(x.d && x.x ? x.x : x.d)}</p><a href="${h(x.u)}" target="_blank" rel="noopener">${h(x.s)}</a></div>`;
  return `${dt.length ? `<h2 class="sec">En tus fechas</h2>${dt.map(x => tip({ ...x, t: `${dayName(x.d)}: ${x.t}` })).join('')}` : ''}${Object.entries(g).map(([k, v]) => `<h2 class="sec">${h(k)}</h2>${v.map(tip).join('')}`).join('')}<h2 class="sec">Sobre esta app</h2><p>Lugares y horarios revisados el 26 de diciembre de 2026. Los festivos cambian: confirma en Google Maps antes de salir.</p><div class="btns" style="margin-top:12px"><button class="b p" data-a="contact">Escríbenos</button><button class="b" data-a="terms">Términos de uso</button><button class="b" data-a="privacy">Privacidad</button><button class="b" data-a="sources">Fuentes y licencias</button><button class="b" data-a="credits">Autores de las fotos</button></div>`;
}

/* ---------- hojas ---------- */
const sheet = $('#sheet');
function show(title, body, pre = '') { sheet.innerHTML = `<div class="sh"><header>${pre}<h2 id="sheet-t" tabindex="-1" autofocus>${title}</h2><button class="cl" data-a="close" aria-label="Cerrar">${I.x}</button></header>${body}</div>`; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
const close = () => { if (sheet.open) sheet.close(); };
sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
sheet.addEventListener('close', () => { job++; if (gift) { gift = null; history.replaceState(null, '', location.pathname); } });
const dayOpts = sel => trip().days.map((d, i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${dayName(addDays(trip().start, i))}${d.title ? ', ' + h(d.title) : ''}</option>`).join('');
function info(p) {
  const F = own(CAT.F, p.f) && CAT.F[p.f];
  return `${F ? `<figure class="fg"><img class="ph" src="${IMG(p.f, 1)}" data-k="${h(p.f)}" style="background-image:url(${IMG(p.f)})" alt="${h(p.o || p.n)}"><figcaption>${p.r ? '' : 'Foto de referencia del plato. '}Foto: <a href="https://commons.wikimedia.org/wiki/File:${F[0].slice(5)}" target="_blank" rel="noopener">${h(F[1])}</a>, ${licA(F[2])}</figcaption></figure>` : ''}${p.o ? `<p style="margin-bottom:6px"><strong>Lo que se pide:</strong> ${h(p.o)}</p>` : ''}${p.d ? `<p>${h(p.d)}</p>` : ''}${sheetFacts(p)}${p.v ? `<div class="msg">${h(p.v[2])}</div>` : ''}<div id="wiki"></div>`;
}
const EMB = window.RUTA?.mapsEmbedKey, gmCard = p => { const q = encodeURIComponent(`${p.n}, ${p.a}, New York`); return EMB ? `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(EMB)}&q=${q}&zoom=16&language=${lang}` : `https://maps.google.com/maps?q=${q}&z=16&hl=${lang}&output=embed`; };
const links = p => `<div class="btns" style="margin-top:14px"><a class="b s" target="_blank" rel="noopener" href="${gmPlace(p)}">${p.t === 'c' ? 'Fotos y reseñas en Google' : 'Abrir en Google Maps'}</a><a class="b s" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(p.n + ' New York site:reddit.com')}">Qué dicen en Reddit</a></div>${p.t === 'c' ? '<h3 class="sec">Puntaje en Google</h3>' : ''}<div class="gw"><iframe loading="lazy" title="Google Maps de ${h(p.n)}" src="${gmCard(p)}"></iframe></div>`;
// Google solo muestra el puntaje si el mapa mide al menos 400 por 300: en el celular se dibuja a ese tamaño y se reduce
const fitG = () => $$('.gw').forEach(w => { const k = Math.min(1, w.clientWidth / 400), f = w.firstElementChild; f.style.width = `${w.clientWidth / k}px`; f.style.height = '320px'; f.style.transform = `scale(${k})`; w.style.height = `${320 * k}px`; });
addEventListener('resize', fitG);
async function wiki(p) {
  fitG(); if (!['v', 'e'].includes(p.t) || own(CAT.F, p.f)) return;
  try {
    const j = await J(`https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=3&gsrsearch=${encodeURIComponent(p.n.replace(/,.*| y .*/, '') + ' New York City')}&prop=pageimages|coordinates|info&inprop=url&piprop=thumbnail|name&pithumbsize=720`, 7000);
    const g = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).find(x => x.thumbnail && x.coordinates && dist([x.coordinates[0].lat, x.coordinates[0].lon], p.ll) < 700), el = $('#wiki');
    if (g && el && /^https:\/\/en\.wikipedia\.org\//.test(g.fullurl) && /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(g.thumbnail.source)) el.innerHTML = `<figure class="fg" style="margin-top:12px"><img class="ph" src="${h(g.thumbnail.source)}" alt="${h(p.n)}"><figcaption><a href="${h(g.fullurl)}" target="_blank" rel="noopener">Historia en Wikipedia</a>. <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(g.pageimage || '')}" target="_blank" rel="noopener">Autor y licencia de la foto</a></figcaption></figure>`;
  } catch { /* la foto es opcional */ }
}
function stopSheet(i, j) {
  const s = trip().days[i].stops[j], p = PL.full(s);
  show(h(p.n), `<p class="muted" style="margin-bottom:8px">${h(p.a)}</p>${info(p)}
  <form id="sf" data-i="${i}" data-j="${j}"><div class="two"><label class="f">Hora fija<input id="sf-fix" type="time" value="${s.fix != null ? hhmm(s.fix) : ''}"></label><label class="f">Minutos ahí<input id="sf-m" type="number" min="0" max="720" step="5" value="${p.m}"></label></div>
  <p class="muted" style="margin-top:6px">Pon hora fija solo si tienes reserva. Lo demás se acomoda solo.</p>
  <div class="two"><label class="f">Día<select id="sf-d">${dayOpts(i)}</select></label><label class="f">Cómo llegar<select id="sf-go"><option value="">Lo más rápido</option><option value="walk"${s.go === 'walk' ? ' selected' : ''}>A pie</option><option value="metro"${s.go === 'metro' ? ' selected' : ''}>En metro</option></select></label></div>
  <label class="f"${p.t === 'c' ? '' : ' hidden'}>¿Qué comida es?<select id="sf-eat"><option value="">Según la hora</option>${Object.keys(MEAL).map(k => `<option value="${k}"${s.eat === k ? ' selected' : ''}>${MN[k][0]}</option>`).join('')}</select></label><label class="f">Nombre<input id="sf-n" value="${h(p.n)}" maxlength="80"></label><label class="f">Nota<textarea id="sf-note" placeholder="Número de reserva, qué pedir…">${h(s.note || '')}</textarea></label>
  <div class="btns" style="margin-top:16px"><button class="b p">Guardar</button><button type="button" class="b" data-a="near" data-i="${i}" data-j="${j}">Qué hay cerca</button><button type="button" class="b" data-a="up" data-i="${i}" data-j="${j}"${j ? '' : ' disabled hidden'}>Subir</button><button type="button" class="b" data-a="down" data-i="${i}" data-j="${j}"${j < trip().days[i].stops.length - 1 ? '' : ' disabled hidden'}>Bajar</button><button type="button" class="b" data-a="to-saved" data-i="${i}" data-j="${j}">Pasar a imperdibles</button><button type="button" class="b x" data-a="del" data-i="${i}" data-j="${j}">Quitar</button></div></form>${links(p)}`, tile(p.t)); wiki(p);
}
const noteSheet = (i, j) => { const d = trip().days[i], s = j == null ? null : d.stops[j], v = (s ? s.note : d.note) || ''; show(s ? h(PL.full(s).n) : 'Nota del día', `<form id="ntf" data-i="${i}"${s ? ` data-j="${j}"` : ''}><p class="muted">${dayName(addDays(trip().start, i))}</p><label class="f">Nota<textarea id="nt-t" maxlength="600" style="min-height:130px" placeholder="Número de reserva, qué pedir…">${h(v)}</textarea></label><div class="btns" style="margin-top:14px"><button class="b p">Guardar nota</button>${v ? '<button type="button" class="b x" data-a="note-del">Borrar nota</button>' : ''}</div></form>`, s ? tile(PL.full(s).t) : ''); $('#nt-t').focus(); };
const setNote = (i, j, v) => { close(); change(v ? 'Nota guardada' : 'Nota borrada', () => { const d = trip().days[i], o = j == null ? d : d.stops[j]; if (v) o.note = v; else delete o.note; }); };
const ref = p => PL.by[p.id] ? { id: uid(), p: p.id } : { id: uid(), n: p.n, a: p.a, ll: p.ll, t: p.t || 'v', m: p.t === 'c' ? 50 : p.t === 'h' ? 0 : 45 };
let cand = null;
// días donde un lugar cabe de verdad, contando horarios, trayectos y lo que ya tienen
const bestC = new Map(), far = x => x.m > 2200 ? `${km(x.m)} km` : `${dur(x.m / 75)} a pie`;
let bestV = 0;
async function bestDays(p, max) { const k = `${store.cur}|${pid(p)}|${max}`, v = bestV; if (bestC.has(k)) return bestC.get(k); const R = await work(PL.roomG(trip(), ref(p), inTrip(p).map(x => x.i), max)); if (v === bestV) bestC.set(k, R); return R; }
async function suggest() {
  const el = $('#sug'); if (!el) return fitTx(); const R = await bestDays(cand, 3); if (!el.isConnected) return; const f = R[0], wh = x => `${far(x)} de ${h(x.near.n)}`;
  el.innerHTML = f ? `<b>Te queda mejor el ${dayOf(f.i)}</b><span>Está a ${wh(f)}</span>${R.length > 1 ? `<div style="margin-top:8px">También sirve:</div><div class="btns" style="margin-top:6px">${R.slice(1).map(x => `<button class="b s dy" data-a="pick-day" data-i="${x.i}">${dayOf(x.i)}<small>a ${wh(x)}</small></button>`).join('')}</div>` : ''}` : `<b>Ningún día tiene espacio de sobra</b><span>${whyNot(ref(cand))}</span><br><span>Si lo agregan, les digo qué mover.</span>`;
  if (f && addTo == null && !$('#pd').dataset.u) $('#pd').value = f.i; fitTx();
}
// en la búsqueda, el botón Agregar propone un día con espacio
function refine(el) {
  clearTimeout(el._r); if (addTo != null || !trip()) return; const B = $$('[data-a=quick]', el); let n = 0;
  const next = async () => { const b = B[n++]; if (!b?.isConnected) return; const f = (await bestDays(hits[+b.dataset.h], 1))[0]; if (!b.isConnected) return; if (f && +b.dataset.i !== f.i) { b.dataset.i = f.i; b.innerHTML = `Agregar<small>${dayOf(f.i)}</small>`; const tp = b.closest('.row').querySelector('.tp'); if (tp) tp.textContent = `Mejor el ${dayOf(f.i)}, a ${far(f)} de ${f.near.n}`; } el._r = setTimeout(next, 8); }; el._r = setTimeout(next, 260);
}
// si cabe el día que está elegido, y si no, en qué falla
function fitTx() {
  const el = $('#fitx'); if (!el || !cand || !$('#pd')) return; const i = +$('#pd').value, t = trip(), s = ref(cand), v = $('#pt').value; if (v) s.fix = toMin(v);
  if (t.days[i].stops.some(x => sid(x) === sid(s))) return void (el.textContent = ''); const r = PL.test(t, i, s);
  el.className = `fitx ${r.ok ? 'okk' : 'al'}`; el.textContent = r.ok ? `Cabe ese día a las ${fmt(r.S.rows[r.k].beg)}` : r.over ? (r.load.flight ? 'Ese día no alcanza por el vuelo' : `Ese día se alargaría hasta las ${fmt(r.load.end)}`) : dot(r.why[0]?.[1] || 'Ese día no le cuadra la hora');
}
function placeSheet(p, savedId) {
  cand = p; const t = trip(), has = inTrip(p), F = t && p.t !== 'h' && p.t !== 'a' ? PL.fitDays(t, p, sched) : [], f = F[0], sel = addTo ?? (F.find(x => !has.some(y => y.i === x.i))?.i ?? f?.i ?? openDay ?? 0);
  show(h(p.n), `<p class="muted" style="margin-bottom:8px">${h(p.a)}</p>${info(p)}
  ${t ? `${has.length ? `<div class="msg"><b>Ya lo tienes el ${onDays(has)}</b><div class="btns" style="margin-top:8px"><button class="b s" data-a="see-day" data-i="${has[0].i}">Ver ese día</button><button class="b s x" data-a="unput">Quitarlo</button></div></div>` : f ? `<div class="msg" id="sug"><b>Buscando el mejor día…</b></div>` : ''}<div class="two"><label class="f">Día<select id="pd">${dayOpts(sel)}</select></label><label class="f">Hora<input id="pt" type="time"></label></div><p class="fitx" id="fitx" role="status"></p><p class="muted" style="margin-top:6px">Pon la hora solo si ya tienen reserva o boletas.</p><label class="f">Nota<textarea id="pn" maxlength="600" placeholder="Número de reserva, qué pedir…">${h(savedId ? p.note || '' : '')}</textarea></label><div class="btns" style="margin-top:12px"><button class="b p" data-a="put"${savedId ? ` data-id="${savedId}"` : ''}>Agregar al día</button>${savedId ? `<button class="b" data-a="sv-note" data-id="${savedId}">Guardar nota</button><button class="b x" data-a="sv-del" data-id="${savedId}">Quitar de imperdibles</button>` : '<button class="b" data-a="save">Guardar en imperdibles</button>'}<button class="b" data-a="around">Plan por esta zona</button><button class="b" data-a="mt-go">Cómo llegar</button>${savedId ? '' : '<button class="b" data-a="as-base">Es mi hotel</button>'}</div>` : ''}${links(p)}`, tile(p.t)); wiki(p); setTimeout(suggest, 60);
}
function baseSheet() {
  show('¿De dónde sales cada día?', `<p>Al cambiar el hotel se recalculan todas las rutas de metro del viaje.</p><label class="f">Hotel, Airbnb o dirección<input class="q" id="bs-q" type="search" autocomplete="off" placeholder="Nombre del hotel o dirección"></label><label class="ck" style="margin-top:8px"><input type="checkbox" id="bs-o" checked>Reordenar también las paradas según el nuevo hotel</label><div id="bs-res" class="res"></div>${trip().base ? `<p class="muted" style="margin-top:14px">Ahora: ${h(trip().base.n)}, ${h(trip().base.a)}</p>` : ''}`); $('#bs-q').focus();
}
function setBaseTo(p, reorder) {
  const t = trip(), b = { n: p.n, a: p.a, ll: p.ll }; let n = 0;
  change(null, () => { t.base = b; if (reorder) t.days.forEach((d, i) => { const o = PL.optimize(t, i); if (o) { d.stops = o; n++; } }); });
  close(); mt.a = null; toast(`Rutas recalculadas desde ${b.n}.${n ? ` ${n} ${n === 1 ? 'día reordenado' : 'días reordenados'}.` : ''}`, true); drawMap(true);
}
// dirección principal de la app. Si se abre desde otra, Mis itinerarios ofrece llevar el viaje a ella
const moveTo = window.RUTA.principal && new URL(window.RUTA.principal).host !== location.host ? window.RUTA.principal : '';
// se ofrece solo si el servidor tiene perfiles y la política dice quién responde por los datos
let conCuentas = !!acc.d, conCorreo = false; const enter = (n, c = 'b p w') => `<a class="${c}" data-enter href="api/entrar/google">${n}</a>${conCorreo ? '<br><a class="otra" data-enter href="entrar">No tengo cuenta de Google</a>' : ''}`;
document.addEventListener('click', e => { if (e.target.closest?.('[data-enter]')) try { localStorage.setItem(WAIT, JSON.stringify({ t: Date.now(), s: acc.d ? null : store, i: inv?.clave || null })); } catch {} }, true);
const accSay = () => ({ ok: 'Todo guardado en tu perfil', sinred: 'Sin internet. Se guarda en tu perfil al volver la señal', error: 'No se pudo guardar en tu perfil. Lo intento otra vez en un rato' })[acc.estado] || 'Guardando en tu perfil';
const conQuien = id => { const x = acc.de(id); return x?.de ? `Compartido por ${h(x.de)}` : x?.n ? plural(x.n, 'persona más en este viaje', 'personas más en este viaje') : ''; };
// k: t en Mis itinerarios, c en Mi perfil, w en el inicio, v arriba del viaje
function accBox(k) {
  const box = (c, x) => `<div class="acc${c}" data-k="${k}">${x}</div>`; if (!conCuentas) return box('', '');
  if (acc.activa) {
    if (k === 'v') return soloVer() ? box(' msg', `<b>Solo puedes ver este viaje</b><p>${conQuien(store.cur)}</p><button class="b" data-a="dup">Hacer mi copia</button>`) : box('', '');
    return k === 'w' ? box('', '') : box('', `<div class="row"><button class="g" data-a="cuenta"><b data-raw>${h(acc.d.correo)}</b><small${acc.estado === 'ok' ? ' class="okk"' : ''}>${accSay()}</small></button>${k === 'c' ? '' : '<button class="b s" data-a="cuenta">Mi perfil</button>'}</div>`);
  }
  if (acc.vencida) return box(' msg', `<b>Tu sesión se cerró</b><p>Entra otra vez para seguir guardando tus viajes en tu perfil.</p>${enter('Entrar con Google')}`);
  if (k === 'w') return box(' msg', `<b>¿Ya tienes perfil?</b><p>Entra para ver tus viajes.</p>${enter('Entrar con Google', 'b')}`); if (!Object.keys(store.trips).length) return box(' msg', `<b>Tu perfil</b><p>Entra o créalo para guardar tus viajes y verlos en cualquier teléfono.</p>${enter('Entrar con Google')}`);
  return box(' msg', viejo ? `<b>Este viaje solo está en este teléfono</b><p>Crea tu perfil para guardarlo, verlo en otros teléfonos y compartirlo.</p>${enter('Guardar en mi perfil')}` : `<b>Este viaje todavía no está guardado</b><p>Si cierras la página, se pierde. Crea tu perfil gratis para guardarlo y compartirlo.</p>${enter('Guardar en mi perfil')}`);
}
const accSheet = () => { if (!acc.d) return close(); const F = acc.d.fuera.map(id => store.trips[id]).filter(Boolean); show('Mi perfil', `${accBox('c')}${F.length ? `<h3 class="sec">No cupo en tu perfil</h3>${F.map(t => `<div class="row"><span class="g"><b data-raw>${h(t.name)}</b><small>${tripWhen(t)}</small></span></div>`).join('')}` : ''}
  <h3 class="sec">Tus datos</h3><p>Tu perfil tiene tu correo, tus viajes cifrados, con quién los compartes, tu número de Google si entras con Google, y las fechas en que aceptaste y entraste.</p><div class="btns" style="margin-top:12px"><button class="b" data-a="acc-file">Descargar mis datos</button><button class="b" data-a="acc-out">Cerrar sesión</button><button class="b x" data-a="acc-del">Borrar mi perfil</button></div>${docNav('')}`); };
const tripWhen = t => `${dayName(t.start)} a ${dayName(addDays(t.start, t.days.length - 1))}`;
const lnk = (k, n) => `<a href="#${k}" target="_blank" rel="noopener">${n}</a>`;
async function newAccSheet() {
  let n; try { n = (await acc.api('/cuenta/nueva')).j; } catch { return toast('No hay internet. Intenta entrar otra vez.'); } if (!n.correo) return toast('Pasó mucho tiempo. Entra otra vez.');
  newAccSheet.n = n; show('Crear tu perfil', `<form id="acf"><p>Entras con <b data-raw>${h(n.correo)}</b></p><p class="muted" style="margin-top:6px">Guardamos tu correo, tus viajes, con quién los compartes y lo mínimo para reconocerte: tu número de Google, si entras con Google, y cuándo aceptaste y entraste. Puedes borrar todo cuando quieras.</p>
  <label class="ck lk" style="margin-top:14px"><input type="checkbox" id="ac-t"><span>Acepto los ${lnk('terminos', 'Términos de uso')} y tengo 18 años o más</span></label><label class="ck lk" style="margin-top:6px"><input type="checkbox" id="ac-p"><span>Autorizo guardar mi correo y mis viajes, también fuera de Colombia, como explica la ${lnk('privacidad', 'Política de privacidad')}</span></label>
  <p class="al" id="ac-e" role="alert"></p><button class="b p w" style="margin-top:14px;min-height:52px;font-size:17px">Crear mi perfil</button><button type="button" class="b w" style="margin-top:8px" data-a="close">Ahora no</button></form>`);
}
async function logged() { // ya hay sesión: lo que haya en este teléfono pasa al perfil, y si venía de una invitación entra al viaje
  close(); toast('Abriendo tu perfil'); let c; try { c = (await acc.api('/cuenta')).j.cuenta; if (c) { conCuentas = true; await acc.entrar(c); } } catch { return toast('No se pudo entrar. Revisa tu internet e intenta otra vez.'); } if (!c) return toast('No se pudo entrar. Intenta otra vez.');
  if (!trip()) store.cur = Object.keys(store.trips)[0] || null; render(); if (waitInv) { inv = { clave: waitInv }; waitInv = null; return joinTrip(); } toast(acc.estado === 'ok' ? 'Listo, tus viajes están en tu perfil' : accSay());
}
const outSheet = () => show('Cerrar sesión', `<form id="aof"><p>Tus viajes siguen guardados en tu perfil. Se quitan de este teléfono hasta que vuelvas a entrar.</p><label class="ck lk" style="margin-top:10px"><input type="checkbox" id="ao-t"><span>Cerrar sesión en todos mis teléfonos</span></label><p class="al" id="ac-e" role="alert"></p><button class="b p w" style="margin-top:14px">Cerrar sesión</button></form>`);
const delSheet = () => show('¿Borrar tu perfil?', `<p>Se borran tu correo y todos tus viajes, también de tus teléfonos y de los perfiles con quienes los compartiste. No se puede deshacer.</p><p style="margin-top:8px">Si quieres conservarlos, descarga tus datos antes.</p><p class="al" id="ac-e" role="alert"></p><button class="b w" style="margin-top:14px" data-a="acc-file">Descargar mis datos</button><div class="nx"><button class="b p" data-a="cuenta">No, volver</button><button class="b x" data-a="acc-kill">Sí, borrar mi perfil</button></div>`);

/* ---------- viajar con otra persona ---------- */
let inv = null, ppl = null; const BAD = 'No se pudo. Revisa tu internet e intenta otra vez.';
const ROLES = { edita: 'Puede cambiarlo', mira: 'Solo puede verlo' };
const wa = u => `https://wa.me/?text=${encodeURIComponent(u)}`;
async function peopleSheet(link) { // quién está en el viaje y a quién se invita. Solo lo abre el dueño
  const t = trip(); if (!t || !acc.activa) return; if (acc.de(t.id)?.de) return; if (!link) show('Viajar con otra persona', barHTML('Un momento')); let r; try { if (!acc.de(t.id)) await acc.sync(); r = await acc.api(`/viajes/${t.id}/personas`); } catch {} if (r?.s !== 200) { close(); return toast(BAD); } ppl = { id: t.id, ...r.j, link };
  const url = link && `${location.origin}${location.pathname}#i=${link}`, msg = url && `${tr('Te invito a planear este viaje conmigo')}: ${t.name}\n${url}`; ppl.url = url; ppl.msg = msg;
  show('Viajar con otra persona', `<p>Quien invites ve este viaje en su propio perfil, siempre al día. Verá tu correo y tú el suyo.</p>${url ? `<div class="msg okm iv" role="status" style="margin-top:14px"><b>La invitación está lista</b><p style="margin-top:4px">Envíala solo a quien viaja contigo. Sirve por 7 días.</p></div><a class="b wa w" style="margin-top:12px" target="_blank" rel="noopener" href="${h(wa(msg))}">Enviar por WhatsApp</a><div class="btns" style="margin-top:10px"><button class="b" data-a="inv-copy">Copiar invitación</button>${navigator.share ? '<button class="b" data-a="inv-app">Otra app</button>' : ''}</div>`
    : `<form id="ivf" style="margin-top:14px"><fieldset><legend>¿Qué puede hacer?</legend><div class="chips seg">${Object.entries(ROLES).map(([k, n], i) => `<label><input type="radio" name="iv-r" value="${k}"${i ? '' : ' checked'}><span>${n}</span></label>`).join('')}</div></fieldset><p class="al" id="ac-e" role="alert"></p><button class="b p w" style="margin-top:14px;min-height:52px;font-size:17px">Crear invitación</button></form>`}
  <h3 class="sec">En este viaje</h3><div class="row"><span class="g"><b data-raw>${h(acc.d.correo)}</b><small>Tú, dueño del viaje</small></span></div>${r.j.personas.map(p => `<div class="row"><span class="g"><b data-raw>${h(p.correo)}</b><small>${ROLES[p.rol]}</small></span><button class="b s" data-a="ppl-rol" data-id="${h(p.id)}" data-r="${p.rol === 'edita' ? 'mira' : 'edita'}">${p.rol === 'edita' ? 'Dejar solo ver' : 'Dejar cambiar'}</button><button class="b s x" data-a="ppl-rm" data-id="${h(p.id)}">Quitar</button></div>`).join('') || '<p class="muted" style="margin-top:8px">Todavía no has invitado a nadie.</p>'}${r.j.abiertas && !url ? `<p class="muted" style="margin-top:14px">${plural(r.j.abiertas, 'invitación sigue activa', 'invitaciones siguen activas')}.</p><button class="b" style="margin-top:8px" data-a="inv-off">Desactivar invitaciones</button>` : ''}`);
}
async function invitedSheet(clave) { // alguien abrió un enlace de invitación
  inv = { clave }; let r; try { r = await acc.api('/invitacion', 'POST', { clave }); } catch { return toast('No hay internet. Abre la invitación cuando tengas señal.'); } if (r.s !== 200) return toast('Esta invitación ya no sirve. Pide una nueva.');
  if (r.j.mio && own(store.trips, r.j.mio)) { store.cur = r.j.mio; render(); return toast('Este viaje ya es tuyo.'); }
  show('Te invitaron a un viaje', `<h3 style="margin:0" data-raw>${h(r.j.nombre)}</h3>${okDate(r.j.inicio) ? `<p class="muted">${dayName(r.j.inicio)} a ${dayName(addDays(r.j.inicio, Math.max(1, +r.j.dias || 1) - 1))}</p>` : ''}<p style="margin-top:10px">Te invita <b data-raw>${h(r.j.de)}</b>. ${r.j.rol === 'edita' ? 'Los dos pueden cambiar el viaje y ven lo mismo.' : 'Puedes ver el viaje siempre al día, sin cambiarlo.'}</p><p class="muted" style="margin-top:8px">Al unirte, esa persona ve tu correo.</p>${acc.activa ? '<button class="b p w" style="margin-top:16px;min-height:52px;font-size:17px" data-a="join">Unirme al viaje</button>' : `<div style="margin-top:16px">${enter('Entrar con Google para unirme')}</div>`}`);
}
async function joinTrip() {
  let r; try { r = await acc.api('/invitacion/aceptar', 'POST', { clave: inv.clave }); } catch {} if (r?.s !== 200) return toast(r?.s === 404 ? 'Esta invitación ya no sirve. Pide una nueva.' : r?.s === 403 ? 'Este viaje ya tiene el máximo de personas.' : BAD);
  inv = null; close(); await acc.sync(); if (!own(store.trips, r.j.id)) return toast('Ya estás en el viaje. Aparece en Mis itinerarios en un momento.'); store.cur = r.j.id; openDay = null; tab = 'viaje'; persist(); render(); toTop(true); toast('Ya estás en el viaje');
}
const leaveSheet = () => show('¿Salir de este viaje?', `<p>Deja de aparecer en tu perfil. Los demás lo siguen viendo.</p><p class="al" id="ac-e" role="alert"></p><div class="nx"><button class="b p" data-a="trips">No, volver</button><button class="b x" data-a="leave-ok">Sí, salir</button></div>`);
const rmSheet = () => show('¿Eliminar este viaje?', `<p>Está compartido. Si lo eliminas, también desaparece para las otras personas.</p><div class="nx"><button class="b p" data-a="trips">No, volver</button><button class="b x" data-a="rm-ok">Sí, eliminar</button></div>`);
function tripsSheet() {
  const L = Object.values(store.trips);
  show('Mis itinerarios', `${accBox('t')}${L.map(t => `<div class="row"><button class="g" data-a="use" data-id="${h(t.id)}"><b>${h(t.name)}${t.id === store.cur ? ' (abierto)' : ''}</b><small>${dayName(t.start)} a ${dayName(addDays(t.start, t.days.length - 1))}${t.base ? ', ' + h(t.base.n) : ''}</small>${conQuien(t.id) ? `<small>${conQuien(t.id)}</small>` : ''}</button></div>`).join('') || '<p>Todavía no tienes itinerarios.</p>'}
  <div class="btns" style="margin:16px 0"><button class="b p" data-a="new">Crear otro</button><button class="b" data-a="import">Importar</button></div>
  ${trip() && acc.de(store.cur)?.de ? `<h3 class="sec" data-raw>${h(trip().name)}</h3><div class="btns"><button class="b" data-a="dup">Hacer mi copia</button><button class="b x" data-a="leave">Salir de este viaje</button></div>` : trip() ? `<h3 class="sec">Editar ${h(trip().name)}</h3><form id="tf"><label class="f">Nombre<input id="tf-n" value="${h(trip().name)}" maxlength="60" required></label><button type="button" class="b w" data-a="dates" style="margin-top:14px">Fechas, check in y vuelos</button><div class="two"><label class="f">Terminan a más tardar<input id="tf-till" type="time" value="${hhmm((trip().till ?? 1320) % 1440)}"></label><label class="f">Comidas al día<select id="tf-m">${[0, 1, 2, 3, 4].map(n => `<option${n === (trip().meals ?? 3) ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div><div class="btns" style="margin-top:14px"><button class="b p">Guardar</button><button type="button" class="b" data-a="dup">Duplicar</button><button type="button" class="b" data-a="file">Descargar copia</button><button type="button" class="b x" data-a="rm-trip">Eliminar</button></div></form>${moveTo ? '<h3 class="sec">Dirección nueva</h3><p>La app tiene una dirección nueva. Abre este viaje allá y guárdalo. Aquí también se queda, pero los cambios que hagas en una no pasan a la otra.</p><button class="b p w" style="margin-top:12px" data-a="move">Llevar este viaje</button>' : ''}` : ''}<h3 class="sec">Ayuda</h3><div class="btns"><button class="b s" data-a="contact">Escríbenos</button><button class="b s" data-a="terms">Términos de uso</button><button class="b s" data-a="privacy">Privacidad</button></div>`);
}
const datesSheet = () => { const t = trip(); show('Fechas, check in y vuelos', `<form id="dtf">${stayF(t.stay || { ci: 900, co: 660 }, t.start, addDays(t.start, t.days.length - 1))}<p class="muted" style="margin-top:8px">Si acortan el viaje, lo de los días que salen pasa a imperdibles.</p><button class="b p w" style="margin-top:16px;min-height:52px;font-size:17px">Guardar</button></form>`); };
const hoursSheet = () => { const t = trip(), n = t.days.length, A0 = t.days.map(d => d.at ?? 540), md = L => L.slice().sort((a, b) => L.filter(x => x === b).length - L.filter(x => x === a).length)[0]; show('Horario de cada día', `<form id="hrf"><p>¿De qué hora a qué hora van a estar afuera? Con eso organizo lo que cabe en cada día.</p>${hrAll(A0.filter(x => x === md(A0)).length > 1 ? md(A0) : 540, t.till ?? 1320)}${t.days.map((d, i) => { const x = addDays(t.start, i); return `<div class="qd"><span class="d"><span>${weekday(x, 'short').slice(0, 4)}</span><b>${+x.slice(8)}</b></span><div class="g"><small class="br">${h(d.title || 'Día libre')}</small>${hrIn(x, [d.at ?? 540, PL.till(t, d)], flyOf(t.stay, i, n))}</div></div>`; }).join('')}<label class="ck" style="margin-top:12px"><input type="checkbox" id="hr-fit" checked>Acomodar el itinerario a estas horas</label><button class="b p w" style="margin-top:14px;min-height:52px;font-size:17px">Guardar</button></form>`); };
// guarda las horas y, si algún día ya no da, lo acomoda
async function saveHours(f) {
  const t0 = trip(), H = readHrs(f), fitIt = $('#hr-fit').checked, my = ++job, T = JSON.parse(JSON.stringify(t0)); let bad = false;
  T.days.forEach((d, i) => { const [a, b] = H[addDays(T.start, i)] || []; if (a != null && a !== (d.at ?? 540)) { d.at = a; d.fx = true; } if (b != null && b !== PL.till(t0, t0.days[i])) d.till = b; if (b != null && b <= (d.at ?? 540)) bad = true; });
  if (bad) return toast('La hora de regreso debe ser después de la de salida.'); let X = T; const M = [];
  if (fitIt) { const D = T.days.map((_, i) => i).filter(i => { const L = PL.load(T, i), L0 = PL.load(t0, i); return L.over || L.bad > L0.bad; }); if (D.length) { show('Acomodando su itinerario', barHTML('Muevo lo que ya no cabe a un día con espacio')); await shown(); for (const [k, i] of D.entries()) { const R = await work(PL.relieveG(X, i), null, my); if (!R) return; X = R.T; M.push(...R.moves.map(m => ({ ...m, from: i }))); bar((k + 1) / D.length); await tick(); } } }
  close(); change(M.length ? null : 'Horario guardado', () => adopt(X)); if (!M.length) return;
  show('Listo, quedó con sus horas', `<div class="msg okm" role="status"><b>${plural(M.length, 'cosa cambió de lugar', 'cosas cambiaron de lugar')}</b><button class="b s" data-a="undo-x">Deshacer</button></div>${M.map(m => { const p = PL.full(m.s); return `<div class="row">${thumb(p)}<span class="g"><b>${h(p.n)}</b><small>${m.gone ? `Sale del ${dayOf(m.from)}` : m.to == null ? 'Queda en imperdibles' : `Del ${dayOf(m.from)} pasa al ${dayOf(m.to)}`}</small></span></div>`; }).join('')}<div class="nx"><button class="b" data-a="review">Revisar mi itinerario</button><button class="b p" data-a="close">Ver mi itinerario</button></div>`);
}
const langSheet = () => show('Idioma', `<div class="lgs">${Object.entries(LANGS).map(([k, n]) => `<button class="b w${k === lang ? ' p' : ''}" data-a="set-lang" data-l="${k}" lang="${k}" data-raw>${n}</button>`).join('')}</div><h3 class="sec">¿Otro idioma?</h3><p>Usa el traductor de tu navegador, traduce toda la app. En Safari toca el botón junto a la dirección y elige Traducir. En Chrome abre el menú y toca Traducir.</p>`);
/* términos, privacidad y contacto */
const VER = new URL(import.meta.url).searchParams.get('v') || '', onCF = !location.hostname.endsWith('github.io');
// el conteo de visitas nunca se carga si la página se abrió con un viaje dentro del enlace
const counting = !!window.RUTA.vistas && onCF && !/^#[vi]=/.test(location.hash);
const who = () => { const l = window.RUTA.legal || {}; return l.responsable && l.correo ? l : null; };
const doc = L => L.map(([a, b]) => `<h3 class="sec">${a}</h3><p>${b}</p>`).join('');
const docNav = k => `<h3 class="sec">También puedes ver</h3><div class="btns">${[['terms', 'Términos de uso'], ['privacy', 'Privacidad'], ['sources', 'Fuentes y licencias'], ['credits', 'Autores de las fotos'], ['contact', 'Escríbenos']].filter(x => x[0] !== k).map(([a, n]) => `<button class="b s" data-a="${a}">${n}</button>`).join('')}</div>`;
const since = `<p class="muted">Vigente desde el ${dayName(VIGE)} ${VIGE.slice(0, 4)}</p>`;
const termsSheet = () => show('Términos de uso', `${since}${doc(terms({ cuentas: conCuentas }))}${docNav('terms')}`);
const privacySheet = () => { const w = who(); show('Política de privacidad', `${since}<h3 class="sec">Quién responde por tus datos</h3>${w ? `<p data-raw>${[w.responsable, w.direccion, w.correo, w.telefono].filter(Boolean).map(h).join('<br>')}</p>` : '<p>El creador de Ruta NYC, una persona natural en Colombia. Para cualquier tema de datos, usa Escríbenos.</p>'}${doc(privacy({ who: w, stats: !!window.RUTA.vistas && onCF, cf: onCF, cuentas: conCuentas }))}${docNav('privacy')}`); };
const sourcesSheet = () => show('Fuentes y licencias', `<h3 class="sec">Metro</h3><p>Los horarios se obtuvieron de la MTA, vigentes del ${NET.from_.slice(6)}/${NET.from_.slice(4, 6)}/${NET.from_.slice(0, 4)} al ${NET.to.slice(6)}/${NET.to.slice(4, 6)}/${NET.to.slice(0, 4)}, y están guardados en este sitio. No se garantiza que estén completos o al día.</p>
  <h3 class="sec">Licencias</h3><ul class="lic"><li>Lugares y mapa: © colaboradores de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, licencia ODbL.</li><li>Fotos: Wikimedia Commons, cada una con su autor y licencia.</li><li>Puntajes y reseñas: los muestra Google dentro de su recuadro, la app no los copia.</li><li>Letras de sanidad: datos abiertos del Departamento de Salud de la ciudad de Nueva York, copia del ${dayName(GRD.at)} ${GRD.at.slice(0, 4)}. Pueden cambiar con cada inspección.</li><li>Precios: por adulto, revisados en diciembre de 2026. Los de restaurantes son un rango estimado.</li><li>Letras Jost y Figtree: licencia OFL.</li><li>Código de terceros: <a href="vendor/LICENSES.txt" target="_blank" rel="noopener">Leaflet, MapLibre y SortableJS</a>.</li></ul>
  <h3 class="sec">¿Algo por corregir?</h3><p>Si eres autor o dueño de algo que aparece aquí y quieres que lo cambie o lo quite, usa Escríbenos.</p>${docNav('sources')}`);
const accept = x => `<p class="lgl">${x} <a href="#terminos" target="_blank" rel="noopener">Términos de uso</a> y la <a href="#privacidad" target="_blank" rel="noopener">Política de privacidad</a></p>`;

let srv = false, ctDraft = '';
const KINDS = { error: 'Reportar un error', idea: 'Una idea', pregunta: 'Una pregunta', datos: 'Mis datos' };
async function contactSheet(kind = 'error') {
  show('Escríbenos', barHTML('Un momento'));
  if (!srv) srv = await fetch('api/estado', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => !!j?.mensajes).catch(() => false); if (!sheet.open) return;
  if (!srv) return show('Escríbenos', navigator.onLine ? `<p>Desde esta dirección los mensajes van por GitHub. Son públicos y piden una cuenta, así que no pongas datos personales.</p><a class="b p w" style="margin-top:14px" href="https://github.com/jgalba92/Ruta-nyc/issues/new" target="_blank" rel="noopener">Escribir en GitHub</a>${docNav('contact')}` : '<p>Ahora no tienes internet. Escríbenos cuando vuelvas a tener señal.</p>');
  const w = who(); show('Escríbenos', `<form id="ctf"><p>Cuéntanos qué falló, qué te gustaría o qué quieres saber de la app.</p><fieldset style="margin-top:12px"><legend class="vh">Tipo de mensaje</legend><div class="chips">${Object.entries(KINDS).map(([k, n]) => `<label><input type="radio" name="ct-k" value="${k}"${k === kind ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>
  <label class="f">Tu mensaje<textarea id="ct-t" required minlength="10" maxlength="1500" style="min-height:140px" placeholder="Al tocar Revisar mi itinerario, la pantalla quedó en blanco">${h(ctDraft)}</textarea></label><div class="vh" aria-hidden="true"><label>Deja esto vacío<input id="ct-w" tabindex="-1" autocomplete="off"></label></div>
  ${w ? '<label class="f">Tu correo, si quieres respuesta<input type="email" id="ct-m" maxlength="120" autocomplete="email"></label><label class="ck" style="margin-top:8px"><input type="checkbox" id="ct-a">Autorizo usar mi correo para responderme, aunque se guarde fuera de Colombia</label>' : ''}
  <p class="muted" style="margin-top:10px">También enviamos el idioma y la versión de la app, para encontrar el error. No pongas contraseñas, tarjetas ni datos de salud.</p>${w ? '' : '<p class="muted" style="margin-top:6px">Leemos todo, pero por ahora no podemos responder porque no pedimos tu correo.</p>'}
  <p class="al" id="ct-e" role="alert"></p><button class="b p w" style="margin-top:12px;min-height:52px;font-size:17px">Enviar mensaje</button></form>`);
}
const CERR = { espera: 'Llegaron muchos mensajes seguidos. Intenta en unos minutos.', corto: 'Cuéntanos un poco más, con al menos 10 letras.', correo: 'Revisa el correo y marca la autorización, o déjalo vacío.', largo: 'El mensaje es muy largo. Hazlo más corto.' };
async function sendContact(f) {
  const b = $('button.p', f), e = $('#ct-e'); if (b.classList.contains('wait')) return; const m = $('#ct-m')?.value.trim() || ''; ctDraft = $('#ct-t').value; e.textContent = ''; if (m && !$('#ct-a').checked) return void (e.textContent = CERR.correo);
  b.classList.add('wait'); const j = await fetch('api/mensaje', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tipo: $('input[name=ct-k]:checked', f)?.value, texto: ctDraft, correo: m, autoriza: !!m, web: $('#ct-w').value, idioma: lang, version: VER }) }).then(r => r.json()).catch(() => ({ error: 'red' })); b.classList.remove('wait');
  if (!j.ok) return void (e.textContent = CERR[j.error] || 'No se pudo enviar. Revisa tu internet e intenta otra vez.');
  ctDraft = ''; show('Gracias por escribirnos', `<p>Ya recibimos tu mensaje.${m ? ' Te respondemos al correo que dejaste.' : ''}</p><button class="b p w" style="margin-top:16px" data-a="close">Volver a la app</button>`);
}
const creditsSheet = () => { const m = {}; for (const p of CAT.P) if (own(CAT.F, p.f)) (m[p.f] ||= []).push(p); show('Autores de las fotos', `<p class="muted">Todas vienen de Wikimedia Commons. La app usa copias reducidas y las recorta para que quepan. Cada una conserva su licencia. Donde dice referencia, la foto es del plato y no de ese restaurante.</p><ul class="lic" style="margin-top:12px">${Object.entries(m).map(([k, L]) => { const f = CAT.F[k]; return `<li><b>${h(L.slice(0, 3).map(p => p.n).join(', '))}</b>${L.some(p => !p.r) && L[0].t === 'c' ? ' (referencia)' : ''}<br><a href="https://commons.wikimedia.org/wiki/File:${f[0].slice(5)}" target="_blank" rel="noopener" data-raw>${h(f[1])}</a>, ${licA(f[2])}</li>`; }).join('')}</ul>`); };
let shr = null;
const base0 = `${location.origin}${location.pathname}`;
function shareSheet(day) {
  shr = { one: day != null, day: day ?? openDay ?? 0, pub: false };
  const seg = (n, L, v) => `<div class="chips seg">${L.map(([k, x]) => `<label><input type="radio" name="${n}" value="${k}"${k === v ? ' checked' : ''}><span>${x}</span></label>`).join('')}</div>`;
  const S = acc.de(store.cur)?.de; show('Compartir', `${conCuentas && !shr.one ? `<div class="msg" style="margin-bottom:6px"><b>Viajar con otra persona</b>${S ? `<p style="margin-top:4px">${conQuien(store.cur)}. ${soloVer() ? 'Solo puedes verlo.' : 'Los cambios los ven todos.'}</p>` : acc.activa ? '<p style="margin:4px 0 12px">Invita a alguien para que vea o cambie este mismo viaje desde su perfil.</p><button type="button" class="b p w" data-a="people">Invitar a este viaje</button>' : `<p style="margin:4px 0 12px">Con tu perfil invitas a alguien y los dos ven y cambian el mismo viaje.</p>${enter('Crear mi perfil')}`}</div><h3 class="sec">Enviar una copia</h3>` : ''}<form id="shf">${seg('sh-w', [['all', 'Todo el viaje'], ['one', 'Un solo día']], shr.one ? 'one' : 'all')}<label class="f" id="sh-dl">Día<select id="sh-d">${dayOpts(shr.day)}</select></label>
  <fieldset><legend>¿Para quién es?</legend>${seg('sh-p', [['0', 'Viaja conmigo'], ['1', 'Otra persona']], '0')}</fieldset><p class="muted" id="sh-x" style="margin:8px 0 18px"></p>
  <a class="b wa w" id="sh-wa" target="_blank" rel="noopener">Enviar por WhatsApp</a>
  <div class="g2" style="margin-top:10px"><button type="button" class="b" data-a="sh-pdf">Descargar en PDF</button><button type="button" class="b" data-a="sh-img">Hacer una imagen</button><button type="button" class="b" data-a="sh-copy">Copiar enlace</button><button type="button" class="b" data-a="sh-text">Copiar como texto</button>${navigator.share ? '<button type="button" class="b" data-a="native">Otra app</button>' : ''}</div>
  <p class="muted" style="margin-top:16px">Quien abra el enlace recibe su propia copia y la puede editar. Si después cambias algo, envíalo otra vez.</p></form>`); upShare();
}
async function upShare() {
  const f = $('#shf'); if (!f) return; const g = shr;
  g.one = $('input[name=sh-w]:checked', f).value === 'one'; g.pub = $('input[name=sh-p]:checked', f).value === '1'; g.day = +$('#sh-d').value; $('#sh-dl').hidden = !g.one;
  $('#sh-x').textContent = g.pub ? 'Quita tu hotel, las fechas, las notas y las horas de tus reservas. La otra persona pone los suyos.' : 'Lleva todo: hotel, fechas, reservas y notas.';
  const t0 = g.one ? only(trip(), g.day) : trip(), t = g.t = g.pub ? publicCopy(t0, PL) : t0; g.url = `${base0}#v=${await pack(t, { pub: g.pub, one: g.one })}`;
  const n = t.days.length, ti = t.days[0].title;
  g.msg = g.pub ? (g.one ? `Te paso un plan para un día en Nueva York${ti ? `: ${ti}` : ''}. Ábrelo y súmalo a tu viaje:` : `Te paso mi itinerario de Nueva York, ${plural(n, 'día', 'días')}. Ábrelo, pon tu fecha y tu hotel, y las rutas se acomodan solas:`)
    : g.one ? `Este es el plan del ${dayName(t.start)}${ti ? `: ${ti}` : ''}. Ábrelo para ver el mapa y el metro:` : `Este es nuestro itinerario de Nueva York, del ${dayName(t.start)} al ${dayName(addDays(t.start, n - 1))}. Ábrelo para ver los días, el mapa y el metro:`;
  if ($('#sh-wa')) $('#sh-wa').href = `https://wa.me/?text=${encodeURIComponent(`${g.msg = tr(g.msg)} ${g.url}`)}`;
}
const shOpts = () => ({ PL, NET, T, dayName, pub: shr.pub });
async function clip(tx, ok) { try { await navigator.clipboard.writeText(tx); toast(ok); } catch { show('Cópialo desde aquí', `<label class="f" style="margin-top:0">Mantén presionado para copiar<textarea readonly style="min-height:200px">${h(tx)}</textarea></label>`); $('textarea', sheet).select(); } }
async function imgSheet() {
  toast('Haciendo la imagen…'); const g = shr, blob = await tripImage(g.t, shOpts()); if (!blob) return toast('No pude hacer la imagen en este navegador.');
  g.file = new File([blob], `${norm(g.t.name).replace(/[^a-z0-9]+/g, '-') || 'nueva-york'}.png`, { type: 'image/png' }); if (g.src) URL.revokeObjectURL(g.src); g.src = URL.createObjectURL(blob); $('#toast').classList.remove('on');
  show('Imagen del itinerario', `<img class="pv" src="${g.src}" alt="Itinerario en imagen"><div class="btns" style="margin-top:14px">${navigator.canShare?.({ files: [g.file] }) ? '<button class="b p" data-a="sh-file">Enviar imagen</button>' : ''}<a class="b" href="${g.src}" download="${g.file.name}">Guardar imagen</a><button class="b" data-a="sh-back">Volver</button></div>`);
}

async function pdfSheet() {
  toast('Haciendo el PDF…'); const g = shr; let blob; try { blob = await tripPDF(g.t, { ...shOpts(), maps: gmPlace }); } catch { return toast('No pude hacer el PDF en este navegador. Prueba en Safari o Chrome.'); }
  g.file = new File([blob], `${norm(g.one ? g.t.days[0].title || g.t.name : g.t.name).replace(/[^a-z0-9]+/g, '-') || 'nueva-york'}.pdf`, { type: 'application/pdf' }); if (g.src) URL.revokeObjectURL(g.src); g.src = URL.createObjectURL(g.file); $('#toast').classList.remove('on');
  show('Tu PDF está listo', `<p>${g.one ? 'Trae el día completo' : 'Trae todos los días'} con horas, direcciones, líneas de metro y enlaces a Google Maps. Sirve sin internet y para imprimir.</p><div style="display:grid;gap:8px;margin-top:16px">${navigator.canShare?.({ files: [g.file] }) ? '<button class="b p w" data-a="sh-file">Enviar PDF</button>' : ''}<a class="b w" href="${g.src}" download="${h(g.file.name)}">Guardar PDF</a><a class="b w" href="${g.src}" target="_blank" rel="noopener">Abrir PDF</a><button class="b w" data-a="sh-back">Volver</button></div><p class="muted" style="margin-top:14px">Si abriste la app desde WhatsApp y no se guarda, ábrela en Safari o Chrome.</p>`);
}
/* ---------- itinerario recibido ---------- */
let gift = null;
async function openGift({ trip: raw, pub = false, one = false }) {
  const t = cleanTrip({ ...raw, start: okDate(raw.start) ? raw.start : nyToday() }), mine = !pub && !one ? store.trips[t.id] : null;
  if (mine && await pack(mine) === await pack(t)) { store.cur = t.id; openDay = null; tab = 'viaje'; persist(); render(); close(); history.replaceState(null, '', location.pathname); return toast('Este itinerario ya lo tienes guardado.'); }
  gift = { t, pub, one, base: null }; const n = t.days.length, cur = trip(), same = cur ? dates(cur).indexOf(t.start) : -1, sum = t.days.reduce((a, d) => a + d.stops.length, 0);
  const save = one && cur ? `<label class="f" style="margin-top:18px">¿En qué día de tu viaje lo pones?<select id="gf-d">${dayOpts(!pub && same >= 0 ? same : openDay ?? 0)}</select></label><div class="btns" style="margin-top:12px"><button class="b p" data-a="gift-add">Sumar a ese día</button><button class="b" data-a="gift-add" data-r="1">Reemplazar ese día</button><button class="b" data-a="gift-new">Guardar aparte</button></div>`
    : `${pub ? `<label class="f" style="margin-top:18px">${n > 1 ? '¿Qué día llegas?' : '¿Para qué día?'}<input type="date" id="gf-s" value="${nyToday()}"></label><label class="f">¿Dónde te quedas?<input id="gf-b" class="q" type="search" autocomplete="off" placeholder="Nombre del hotel o dirección"></label><div id="gf-r" class="res"></div>` : ''}${mine ? `<p style="margin-top:18px">Ya tienes una versión de este itinerario y es distinta.</p><div class="btns" style="margin-top:12px"><button class="b p" data-a="gift-rep">Reemplazar la mía</button><button class="b" data-a="gift-new">Guardar las dos</button></div>` : `<button class="b p w" style="margin-top:18px;min-height:52px;font-size:17px" data-a="gift-new">${enPerfil() ? 'Guardar en mi perfil' : temporal() ? 'Abrir este viaje' : 'Guardar en mi teléfono'}</button>`}${accept('Al guardarlo aceptas los')}`;
  sheet.innerHTML = `<div class="sh"><div class="gift"><canvas class="sky" aria-hidden="true"></canvas><button class="cl" data-a="close" aria-label="Cerrar sin guardar">${I.x}</button><h2 id="sheet-t" tabindex="-1" autofocus>${h(one ? t.days[0].title || 'Plan para un día' : t.name)}</h2><p>${pub ? (one ? 'Plan para un día' : `${plural(n, 'día', 'días')}, ${plural(sum, 'parada', 'paradas')}`) : one ? dayName(t.start) : `${dayName(t.start)} a ${dayName(addDays(t.start, n - 1))}${t.base ? `, desde ${h(t.base.n)}` : ''}`}</p></div>${save}
  <div style="margin-top:14px">${t.days.map((d, i) => `<div class="gd"><small>${pub ? `Día ${i + 1}` : dayName(addDays(t.start, i))}</small><h3>${h(d.title || 'Día libre')}</h3><p>${d.stops.map(s => h(PL.full(s).n)).join(', ') || 'Sin paradas todavía'}</p></div>`).join('')}</div></div>`;
  if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; paint($('.gift .sky'), { snow: true, clear: 96, hold: .62 });
}
function giftSave(rep) {
  const { t, pub, base } = gift; if (!rep) t.id = store.trips[t.id] || pub ? uid() : t.id; const dup = Object.values(store.trips).some(x => x.name === t.name && x.id !== t.id); if (dup && !rep) t.name = str(`${t.name} (nuevo)`, 60);
  if (pub) { t.start = $('#gf-s')?.value || t.start; t.base = base; if (base) t.days.forEach((d, i) => { const o = PL.optimize(t, i); if (o) d.stops = o; }); }
  putTrip(t);
}
function daySheet(i) {
  const d = trip().days[i];
  show(dayName(addDays(trip().start, i)), `<form id="df" data-i="${i}"><label class="f" style="margin-top:0">Título<input id="df-t" value="${h(d.title || '')}" maxlength="80" placeholder="Día libre"></label><div class="two"><label class="f">Hora de salida<input id="df-at" type="time" value="${hhmm(d.at ?? 540)}" required></label><label class="f">Terminan a más tardar<input id="df-till" type="time" value="${hhmm(PL.till(trip(), d) % 1440)}"></label></div><label class="f">Nota del día<textarea id="df-n">${h(d.note || '')}</textarea></label><label class="ck" style="margin-top:10px"><input type="checkbox" id="df-o"${d.out !== false ? ' checked' : ''}>Empieza en el hotel</label><label class="ck"><input type="checkbox" id="df-b"${d.back !== false ? ' checked' : ''}>Termina en el hotel</label>${trip().days.length > 1 ? `<label class="f">Intercambiar con otro día<select id="df-sw"><option value="">Dejarlo en esta fecha</option>${trip().days.map((x, k) => k === i ? '' : `<option value="${k}">${dayName(addDays(trip().start, k))}${x.title ? ', ' + h(x.title) : ''}</option>`).join('')}</select></label>` : ''}<div class="btns" style="margin-top:14px"><button class="b p">Guardar</button><button type="button" class="b" data-a="rest" data-i="${i}">Agregar descanso en el hotel</button><button type="button" class="b x" data-a="rm-day" data-i="${i}">Eliminar día</button></div></form>`);
}
function planSheet(p) {
  const id = p.id, t = trip(); if (!t) { draft = freshDraft(); return newSheet(); }
  const free = t.days.findIndex(d => !real(d).length);
  show(h(p.n), `<p>${h(p.d)}</p><div style="margin-top:10px">${p.L.map(x => `<div class="row">${thumb(x)}<span class="g"><b>${h(x.n)}</b>${brief(x) ? `<small class="br">${h(brief(x))}</small>` : ''}<small>${h(x.a)}</small></span></div>`).join('')}</div><label class="f">¿Qué día?<select id="pl-d">${dayOpts(addTo ?? (free >= 0 ? free : openDay ?? 0))}</select></label><div class="btns" style="margin-top:14px"><button class="b p" data-a="pl-add" data-id="${id}">Sumar a ese día</button><button class="b" data-a="pl-rep" data-id="${id}">Reemplazar ese día</button></div>`);
}
// antes de repetir un sitio: dice en qué día está y deja repetirlo, moverlo o quitarlo
function dupSheet(p, i, fx = null, savedId, note = '') {
  const L = inTrip(p), t = trip(); cand = p; i ??= PL.fitDays(t, p, sched).find(x => !L.some(y => y.i === x.i))?.i ?? openDay ?? 0; dupSheet.o = { fx, savedId, note };
  show(h(p.n), `<p style="font-size:17px"><strong>Ya lo tienes el ${onDays(L)}.</strong> <span>¿Quieres repetirlo?</span></p><label class="f">¿En qué día?<select id="dp-d">${t.days.map((d, k) => `<option value="${k}"${k === i ? ' selected' : ''}>${dayOf(k)}${L.some(x => x.i === k) ? ', ya está ahí' : d.title ? ', ' + h(d.title) : ''}</option>`).join('')}</select></label>
  <div style="display:grid;gap:8px;margin-top:16px"><button class="b p w" data-a="dup-yes">Sí, repetirlo ese día</button><button class="b w" data-a="dup-move">No, mejor moverlo a ese día</button>${L.map(x => `<button class="b w x" data-a="unput" data-i="${x.i}">Quitarlo del ${dayOf(x.i)}</button>`).join('')}<button class="b w x2" data-a="close">Dejarlo como está</button></div>`, tile(p.t));
}
// lo mismo cuando se agrega un plan entero
let dupGo = null;
function askDup(L, i, title, go) {
  const D = L.map(x => [x, inTrip(x).filter(y => y.i !== i)]).filter(x => x[1].length); if (!D.length) return go(L);
  const rest = L.filter(x => !D.some(y => y[0] === x)); dupGo = all => go(all ? L : rest);
  show('Algunos ya los tienes', `<p>${h(title)}</p>${D.map(([x, y]) => `<div class="row">${thumb(x)}<span class="g"><b>${h(x.n)}</b><small class="okk">Ya lo tienes el ${onDays(y)}</small></span></div>`).join('')}<p style="margin-top:14px">¿Quieres repetirlos?</p><div style="display:grid;gap:8px;margin-top:12px">${rest.length ? `<button class="b p w" data-a="dup-new">No, agregar solo ${plural(rest.length, 'nuevo', 'nuevos')}</button>` : ''}<button class="b w" data-a="dup-all">Sí, agregarlos todos</button><button class="b w x2" data-a="close">No agregar nada</button></div>`);
}
// antes de agregar: si el día no aguanta, lo dice y propone qué hacer
const adopt = T => { const t = trip(); t.days = T.days; t.saved = T.saved; };
const movesTx = M => M.map(m => { const n = PL.full(m.s).n; return m.gone ? `${n} sale de ese día` : m.to == null ? `${n} queda en imperdibles` : `${n} pasa al ${dayOf(m.to)}`; });
let prop = null;
// B: el viaje sin lo que se va a poner. L: lo nuevo. go: qué hacer si cabe o si lo quieren igual
async function propose(B, i, L, msg, { T, after } = {}) {
  const one = L.length === 1 ? L[0] : null, r = one && !T ? PL.test(B, i, one) : null; T ||= r.T;
  const S = PL.schedule(T, i), a = PL.load(B, i), b = PL.load(T, i, S), long = b.over > a.over + 4, go = (X, m) => { close(); after?.(); change(m, () => adopt(X)); if (after) toTop(); };
  if (!long && b.bad <= a.bad) return go(T, b.act > 540 && b.act > a.act + 15 ? `${msg}. Ese día queda cargado` : msg);
  const had = new Set(PL.schedule(B, i).rows.flatMap((x, j) => x.w.some(w => w[0] === 'bad') ? [B.days[i].stops[j]] : [])), why = S.rows.flatMap((x, j) => had.has(T.days[i].stops[j]) ? [] : x.w.filter(w => w[0] === 'bad').map(w => [x.p.n, w[1]])), ids = new Set(L.map(sid)), O = [], n = one && PL.full(one).n;
  if (one && one.fix == null) for (const o of await work(PL.roomG(B, one, [i], 2))) O.push({ t: `Ponerlo el ${dayOf(o.i)}`, x: `Quedaría a las ${fmt(o.S.rows[o.k].beg)}, a ${dur(o.m / 75)} a pie de ${o.near.n}`, f: () => { openDay = after ? o.i : openDay; const A2 = after; after = A2 && (() => { A2(); openDay = o.i; }); go(o.T, `${n} quedó el ${dayOf(o.i)}`); } });
  const ok = R => { const z = PL.load(R.T, i); return R.moves.length < 5 && !z.over && z.bad <= a.bad; };
  let R = await work(PL.relieveG(T, i, one ? ids : new Set(B.days[i].stops.map(sid)))); if (!one && !ok(R)) R = await work(PL.relieveG(T, i));
  // si solo con otro orden cabe, no hay nada que preguntar
  if (ok(R) && !R.moves.length) { const at = R.T.days[i].at; return go(R.T, `${msg}. Cambié el orden para que cuadre${at !== B.days[i].at ? `. Saldrían a las ${fmt(at)}` : ''}`); }
  if (ok(R)) O.push({ t: one ? 'Hacerle espacio ese día' : 'Agregarlo y repartir lo que no quepa', x: movesTx(R.moves).join('. '), f: () => go(R.T, one ? `${n} quedó el ${dayOf(i)}. ${movesTx(R.moves).join('. ')}` : `Listo. ${movesTx(R.moves).join('. ')}`) });
  O.push({ t: one ? 'Agregarlo igual' : 'Agregar todo igual', x: b.flight ? 'Quedarían justos para el vuelo' : dot(`Terminarían a las ${fmt(b.end)}`), f: () => go(T, msg) });
  if (one) O.push({ t: 'Guardarlo en imperdibles', x: 'Queda en la lista para decidir después', f: () => go({ ...B, saved: [...(B.saved || []).filter(x => sid(x) !== sid(one)), one] }, 'Guardado en imperdibles') });
  prop = O; show(one ? `${h(n)} no cabe bien ese día` : 'Es mucho para ese día', `<p class="muted">${dayOf(i)}${B.days[i].title ? `, ${h(B.days[i].title)}` : ''}</p>${long ? `<div class="msg bad">${b.flight ? 'No alcanzarían a llegar a tiempo al aeropuerto.' : h(dot(`Terminarían a las ${fmt(b.end)} y su tope son las ${fmt(b.lim)}.`))}</div>` : ''}${why.map(([m, w]) => `<div class="msg bad"><b>${h(m)}</b><span>${h(dot(w))}</span></div>`).join('')}<h3 class="sec">¿Qué hacemos?</h3><div class="ops">${O.map((o, x) => `<button class="b w${x ? '' : ' p'}" data-a="prop" data-x="${x}">${h(o.t)}<small>${h(o.x)}</small></button>`).join('')}</div>`, one ? tile(PL.full(one).t) : '');
}
// el viaje sin una parada guardada o ya puesta
const lessSaved = s => ({ ...trip(), saved: (trip().saved || []).filter(x => sid(x) !== sid(s)) });

/* agregar varias cosas y repartirlas */
const putDraft = () => { const t = trip(); return draft = { add: true, sv: false, start: t.start, end: addDays(t.start, t.days.length - 1), must: [], list: [] }; };
function manySheet(keep) {
  const t = trip(); if (!keep || !draft?.add) putDraft(); const sv = (t.saved || []).length;
  show('Agregar cosas y repartirlas', `<form id="af"><p>Pongan todo lo que quieren hacer. Yo busco en qué día cabe cada cosa, por cercanía, horario y tiempo libre. Lo que ya tienen no se mueve.</p>
  <label class="f">Buscar un lugar o restaurante<input id="nf-must" class="q" type="search" autocomplete="off" placeholder="MoMA, Top of the Rock, ramen"></label><div id="nf-mres" class="res"></div><div id="nf-mlist">${mustList()}</div>
  <details class="mo"${draft.list.length ? ' open' : ''}><summary>Pegar una lista</summary><label class="f">Un nombre por línea<textarea id="nf-list" placeholder="MoMA&#10;Top of the Rock&#10;Joe's Pizza"></textarea></label><button type="button" class="b s" data-a="read-list" style="margin-top:8px">Buscar los de mi lista</button><div id="nf-miss"></div><div class="btns" id="nf-chips" style="margin-top:10px">${listChips()}</div></details>
  ${sv ? `<label class="ck" style="margin-top:12px"><input type="checkbox" id="af-sv"${draft.sv ? ' checked' : ''}>Repartir también mis imperdibles (${sv})</label>` : ''}<button class="b p w" style="margin-top:16px;min-height:52px;font-size:17px">Ver cómo quedarían</button></form>`);
}
// por qué algo no entró en ningún día
function whyNot(s) { const t = trip(), p = PL.full(s); if (t.days.every((_, i) => PL.hours(p, addDays(t.start, i)) === 0)) return 'Está cerrado en sus fechas'; if (p.t === 'c' && !t.days.some((_, i) => PL.forms(t, i, s).length)) return 'Ya tienen todas las comidas con sitio'; return p.t === 'c' ? 'Ya tienen esas comidas con sitio, o ese día no da más' : 'Ningún día tiene tiempo suficiente'; }
let spreadR = null;
async function manyPreview() {
  const t = trip(), has = new Set(t.days.flatMap(d => d.stops.map(sid))), its = [], old = [], seen = new Set(), push = s => { if (has.has(sid(s))) { if (!old.includes(sid(s))) old.push(sid(s)); } else if (!seen.has(sid(s))) { seen.add(sid(s)); its.push(s); } }, back = s => (t.saved || []).find(x => sid(x) === sid(s));
  draft.must.forEach(m => { const s = ref(m), b = back(s), day = m.date ? diffDays(t.start, m.date) : null; push({ ...(b || s), ...(m.fix != null ? { fix: m.fix } : {}), ...(day != null && day >= 0 && day < t.days.length ? { day } : {}) }); }); draft.list.forEach(p => { const s = ref(p); push(back(s) || s); }); if (draft.sv) (t.saved || []).forEach(s => push(s));
  if (!its.length) { manySheet(true); return toast('Agreguen al menos una cosa que todavía no esté en el viaje.'); }
  const my = ++job; show('Repartiendo en sus días', barHTML('Busco dónde cabe cada cosa')); await shown(); const R = spreadR = await work(PL.spreadG(t, its), bar, my); if (!R || my !== job) return; const mine = new Set([...draft.must, ...draft.list].map(p => sid(ref(p)))), left = R.left.filter(s => mine.has(sid(s))), other = R.left.length - left.length, days = [...new Set(R.put.map(x => x.i))].sort((a, b) => a - b);
  show('Así quedarían', `<p><strong>${R.left.length ? `Caben ${R.put.length} de ${its.length}` : plural(its.length, 'cosa cabe', 'cosas caben')}</strong></p>${days.map(i => { const S = PL.schedule(R.T, i), z = PL.load(R.T, i, S); return `<h3 class="sec">${dayOf(i)}</h3><p class="muted">${range(fmt(PL.at0(R.T.days[i])), fmt(S.end))}</p>${z.over ? `<div class="msg bad">${h(dot(`Terminarían a las ${fmt(z.end)} y su tope son las ${fmt(z.lim)}.`))}</div>` : ''}${R.T.days[i].stops.map((s, j) => { const p = PL.full(s), w = S.rows[j].w.find(w => w[0] === 'bad'); return R.put.some(x => x.i === i && sid(x.s) === sid(s)) ? `<div class="row">${thumb(p)}<span class="g"><b>${h(p.n)}</b><small class="okk">${fmt(S.rows[j].beg)}${s.eat ? `, ${MN[s.eat][0]}` : ''}</small>${w ? `<small class="al">${h(dot(w[1]))}</small>` : ''}</span></div>` : ''; }).join('')}`; }).join('')}
  ${left.length ? `<h3 class="sec">No encontré espacio</h3><p class="muted">Quedan en imperdibles. Desde ahí pueden abrirlos y hacerles espacio en un día.</p>${left.map(s => { const p = PL.full(s); return `<div class="row">${thumb(p)}<span class="g"><b>${h(p.n)}</b><small>${whyNot(s)}</small></span></div>`; }).join('')}` : ''}${old.length ? `<h3 class="sec">Ya estaban en el viaje</h3>${old.map(id => { const L = t.days.flatMap((d, i) => d.stops.filter(s => sid(s) === id).map(s => [i, s])); return `<div class="row">${thumb(PL.full(L[0][1]))}<span class="g"><b>${h(PL.full(L[0][1]).n)}</b><small>${[...new Set(L.map(x => dayOf(x[0])))].join(', ')}</small></span></div>`; }).join('')}` : ''}${other ? `<p class="muted" style="margin-top:12px">Los otros ${other} siguen en imperdibles.</p>` : ''}
  <div class="nx">${`<button type="button" class="b" data-a="many-back">Cambiar la lista</button>`}<button type="button" class="b p" data-a="many-ok">${R.put.length ? 'Agregar al itinerario' : 'Guardar en imperdibles'}</button></div>`);
}

/* trabajo largo: se hace por pedazos cortos para que la pantalla nunca se quede pegada */
let job = 0;
const tick = () => new Promise(f => setTimeout(f)), shown = () => new Promise(f => { const k = setTimeout(f, 90); requestAnimationFrame(() => setTimeout(() => { clearTimeout(k); f(); })); });
async function work(g, on, my) { let t0 = performance.now(); for (;;) { const r = g.next(); if (r.done) return r.value; if (performance.now() - t0 < 24) continue; if (r.value != null) on?.(r.value); await tick(); if (my != null && my !== job) return null; t0 = performance.now(); } }
const steps = L => `<ol class="ld" role="status">${L.map((x, i) => `<li${i ? '' : ' class="on"'}><span>${x}</span></li>`).join('')}</ol>`, step = k => $$('.ld li').forEach((x, i) => { x.className = i < k ? 'ok' : i === k ? 'on' : ''; });
const barHTML = x => `<div class="pb" role="status"><i><b></b></i><p>${x}</p></div>`, bar = k => { const b = $('.pb b'); if (b) b.style.transform = `scaleX(${Math.min(1, k)})`; };

/* revisar el itinerario */
const okey = () => new Set(trip().ok || []);
const revNear = i => IDX ? foodNear(i).map(withA) : [];
const ST = { bad: 'Hay que ajustarlo', heavy: 'Cargado', ok: 'Bien', room: 'Con espacio', free: 'Libre' };
let rv = null;
async function reviewSheet(day, said) {
  const my = ++job, keep = said ? 0 : sheet.open && rv ? sheet.scrollTop : 0;
  show(day == null ? 'Revisando su itinerario' : `Revisando el ${dayOf(day)}`, `${said ? `<div class="msg okm"><b>${h(said)}</b></div>` : ''}${steps(['Horarios y reservas', 'Trayectos', 'Comidas', 'Tiempo libre'])}<p class="muted">En algunos celulares tarda unos segundos.</p>`);
  await shown(); if (!IDX) await loadIdx(); if (my !== job) return;
  const t = trip(), R = await work(reviewG(PL, t, { name: dayOf, ref, foods: revNear, only: day }), step, my); if (my !== job) return; const no = okey(), L = R.list.filter(o => !no.has(o.key) && (day == null || o.i === day)), hid = R.list.filter(o => no.has(o.key) && (day == null || o.i === day)).length; rv = { day, L };
  const bad = L.filter(o => o.sev === 3).length, line = ([a, b], o) => { const tx = o.meals ? b.map(k => MN[k][0]).join(', ') : h(dot(b)); return a ? `<li><b>${h(a)}</b> <span>${tx}</span></li>` : `<li><span>${tx}</span></li>`; };
  show(day == null ? 'Revisión del itinerario' : `Revisión del ${dayOf(day)}`, `${said ? `<div class="msg okm" role="status"><b>${h(said)}</b><button class="b s" data-a="rv-undo">Deshacer</button></div>` : ''}<p style="font-size:17px"><strong>${!L.length ? 'No le cambiaría nada' : bad ? `${plural(bad, 'cosa', 'cosas')} por arreglar${L.length > bad ? ` y ${plural(L.length - bad, 'sugerencia', 'sugerencias')}` : ''}` : plural(L.length, 'sugerencia', 'sugerencias')}</strong></p>
  ${L.map((o, x) => `<section class="fd s${o.sev}"><h3>${h(o.title)}</h3><ul>${o.x.map(l => line(l, o)).join('')}</ul>${o.hint ? `<p class="muted">${h(o.hint)}</p>` : ''}${o.f.map((f, k) => `<button class="b w${k ? '' : ' p'}" data-a="rv-do" data-x="${x}" data-k="${k}">${h(f.label)}${f.note?.length ? `<small>${h(f.note.join('. '))}</small>` : ''}</button>`).join('')}${o.act ? `<button class="b w p" data-a="${o.act[0]}">${o.act[1]}</button>` : ''}<div class="btns">${o.i != null ? `<button class="b s" data-a="see-day" data-i="${o.i}">Ver ese día</button>` : ''}<button class="b s x2" data-a="rv-no" data-x="${x}">Dejarlo así</button></div></section>`).join('')}
  ${day == null ? `<h3 class="sec">Cómo va cada día</h3>${R.load.map((a, i) => { const k = dayState(a); return `<button class="dl" data-a="see-day" data-i="${i}">${dTile(i, false, 'span')}<span><h3>${h(t.days[i].title || 'Día libre')}</h3><small class="k-${k}">${ST[k]}</small>${a.n ? `<small>${dur(a.act)} entre visitas y trayectos, ${dur(a.walk)} caminando. Termina ${fmt(sched(i).end)}</small>` : ''}</span></button>`; }).join('')}` : ''}${hid ? `<button class="b w x2" style="margin-top:12px" data-a="rv-all">Volver a mostrar ${plural(hid, 'sugerencia descartada', 'sugerencias descartadas')}</button>` : ''}<p class="muted" style="margin-top:14px">Son cálculos con tiempos promedio. Ustedes deciden.</p>`);
  sheet.scrollTop = keep;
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
const ll2 = v => Array.isArray(v) && v.length === 2 && v.every(x => ['number', 'string'].includes(typeof x) && x !== '' && Number.isFinite(+x)) && Math.abs(v[0]) <= 85 && Math.abs(v[1]) <= 180 ? [+v[0], +v[1]] : null; // fuera de ese rango el mapa se daña
function cleanStop(s) {
  const o = { id: /^[\w-]{1,20}$/.test(s?.id) ? s.id : uid() }, k = typeof s?.p === 'string' && PL.by[s.p] ? s.p : null, L2 = ll2(s?.ll); if (!k && !(s?.n && L2)) return null;
  if (k) o.p = k; else Object.assign(o, { a: str(s.a, 160), ll: L2, t: own(T, s.t) ? s.t : 'v' });
  if (s.n) o.n = str(s.n, 80); if (s.m != null) o.m = num(s.m, 0, 720) ?? 45; if (s.fix != null) o.fix = num(s.fix, 0, 1439) ?? undefined;
  if (s.note) o.note = str(s.note, 600); if (['walk', 'metro'].includes(s.go)) o.go = s.go; if (own(MEAL, s.eat)) o.eat = s.eat; return o;
}
const cleanStay = y => { if (!y || typeof y !== 'object') return null; const m = v => v == null ? null : num(v, 0, 1439), a = v => AIR.includes(v) ? v : ''; return { ci: m(y.ci), co: m(y.co), at: m(y.at), al: a(y.al), dt: m(y.dt), dl: a(y.dl), intl: y.intl !== false }; };
const LIM = { days: 31, stops: 40, saved: 300 };
const cleanTrip = t => applyStay({ id: /^[a-z0-9][\w-]{0,39}$/i.test(t.id) ? t.id : uid(), name: str(t.name || 'Nueva York', 60), start: okDate(t.start) ? t.start : nyToday(), base: t.base && ll2(t.base.ll) ? { n: str(t.base.n, 100), a: str(t.base.a, 160), ll: ll2(t.base.ll) } : null, ...(t.meals != null ? { meals: num(t.meals, 0, 4) ?? 3 } : {}), ...(t.till != null ? { till: num(t.till, 0, 1800) ?? 1320 } : {}), ...(Array.isArray(t.ok) ? { ok: t.ok.slice(-80).map(x => str(x, 160)) } : {}), ...(t.notes ? { notes: str(t.notes, 4000) } : {}), ...(t.stay ? { stay: cleanStay(t.stay) } : {}),
  days: t.days.slice(0, LIM.days).map(d => d && typeof d === 'object' ? d : {}).map(d => ({ title: str(d.title, 80), at: num(d.at, 0, 1439) ?? 540, out: d.out !== false, back: d.back !== false, ...(d.fx ? { fx: true } : {}), note: str(d.note, 600), ...(d.meals != null ? { meals: num(d.meals, 0, 4) ?? 3 } : {}), ...(d.till != null ? { till: num(d.till, 0, 1800) ?? 1320 } : {}), stops: (Array.isArray(d.stops) ? d.stops : []).filter(s => !s?.role).slice(0, LIM.stops).map(cleanStop).filter(Boolean) })), saved: (Array.isArray(t.saved) ? t.saved : []).slice(0, LIM.saved).map(cleanStop).filter(Boolean) });
function putTrip(t) { close(); const ds = dates(t), k = ds.indexOf(nyToday()); openDay = k >= 0 ? k : null; tab = 'viaje'; change(enPerfil() ? `Itinerario ${t.name} guardado en tu perfil` : temporal() ? `Itinerario ${t.name} abierto` : `Itinerario ${t.name} guardado en este teléfono`, () => { store.trips[t.id] = t; store.cur = t.id; }); toTop(); }
function gSheet(a, b, w, n) { show(`Hasta ${h(n)}`, `<iframe class="gm" style="height:56vh;margin-top:0" title="Ruta en Google Maps" src="${gmEmb(a, b, w)}"></iframe><p class="muted" style="margin-top:8px">Google calcula con la hora actual. Para navegar en vivo abre la app.</p><div class="btns" style="margin-top:12px"><a class="b p" target="_blank" rel="noopener" href="${gmDir(a, b, w)}">Abrir la app de Google Maps</a></div>`); }

/* ---------- acciones ---------- */
// lo que se quita de un día nunca se pierde: pasa a imperdibles
const toSaved = (t, L) => { const has = new Set([...(t.saved ||= []), ...t.days.flatMap(d => d.stops)].map(sid)); for (const s of L) { const k = PL.full(s).t; if (k === 'h' || k === 'a' || has.has(sid(s))) continue; has.add(sid(s)); const { fix, eat, ...r } = s; t.saved.push(r); } };
function setDates(t, s, e) {
  const n = diffDays(s, e) + 1, old = t.days, D0 = dates(t), blank = () => ({ title: '', at: 540, stops: [] }); if (n === old.length) { t.start = s; return; }
  const by = D0.some(x => x >= s && x <= e), keep = Array.from({ length: n }, (_, i) => by ? old[D0.indexOf(addDays(s, i))] : old[i]); t.start = s; t.days = keep.map(d => d || blank()); toSaved(t, old.filter(d => !keep.includes(d)).flatMap(d => d.stops));
}
const stopsOf = i => trip().days[+i].stops;
const place = (i, s) => { const d = trip().days[i]; if (s.fix != null) { const R = PL.schedule(trip(), i).rows, k = R.findIndex(r => r.beg >= s.fix || r.p.t === 'a'); d.stops.splice(k < 0 ? d.stops.length : k, 0, s); return; } d.stops.splice(PL.slot(trip(), i, s), 0, s); };
const A = {
  undo() { if (!undoState) return; store = JSON.parse(undoState); store.trips = Object.assign(Object.create(null), store.trips); undoState = null; persist(); if (!trip() || (openDay != null && !trip().days[openDay])) openDay = null; $('#toast').classList.remove('on'); render(); },
  close, trips: tripsSheet, new() { draft = freshDraft(); if (trip()?.base) draft.base = trip().base; newSheet(); }, import: importSheet, share: () => shareSheet(), 'share-day': d => shareSheet(+d.i), base: baseSheet,
  tab(d) { const was = tab; tab = d.t; if (was !== tab) scrollTo(0, 0); if (tab !== 'explora') addTo = null; if (tab !== 'metro') gPick.clearLayers(); if (tab === 'metro') { if (!showNet) netAuto = showNet = true; } else if (netAuto) netAuto = showNet = false; document.body.classList.remove('big'); render(); toTop(); if (tab === 'metro' && !mt.b) map.setView([40.735, -73.965], 12); },
  day(d) { openDay = d.i === '' ? null : +d.i; render(); toTop(); },
  meals(d) { change(null, () => { trip().days[+d.i].meals = +d.n; }); $(`.stp [data-n="${+d.n}"], .stp button`)?.focus({ preventScroll: true }); },
  'meals-all'(d) { change(null, () => { trip().meals = +d.n; trip().days.forEach(x => delete x.meals); }); },
  near: d => nearSheet(+d.i, +d.j),
  'near-put'(d) { const { i, j, rows } = nearSheet.o, o = rows[+d.x], w = +d.w; close(); change(`${o.p.n} quedó ${w ? 'después' : 'antes'}, a las ${fmt(w ? o.after : o.before)}`, () => { const t = trip(), r = ref(o.p), k = (t.saved || []).findIndex(x => sid(x) === sid(r)); t.days[i].stops.splice(j + w, 0, k >= 0 ? t.saved.splice(k, 1)[0] : r); }); },
  'read-list': readList, 'rm-list'(d) { draft.list.splice(+d.x, 1); $('#nf-chips').innerHTML = listChips(); },
  meal: d => mealSheet(+d.i, d.k), 'meal-put'(d) { const o = mealSheet.o[+d.x]; close(); change(`${PL.full(o.s).n} quedó a las ${fmt(o.beg)}`, () => putMeal(trip(), +d.i, o)); },
  async 'meals-fill'(d) { const i = +d.i; if (!IDX) { toast('Buscando sitios para comer…'); await loadIdx(); } let got; const miss = PL.meals(trip(), i).miss; change(null, () => { got = fillMeals(trip(), i, foodNear(i)); }); toast(got.length === miss.length ? 'Comidas agregadas cerca de tu ruta' : got.length ? `Agregué ${got.map(k => MN[k][1]).join(' y ')}. Lo demás no cabe sin mover tus reservas.` : 'No encontré un sitio que quepa sin mover tus reservas.', got.length > 0); },
  'add-saved'() { addTo = null; tab = 'explora'; exq = ''; render(); toTop(); $('#ex-q').focus({ preventScroll: true }); toast('Busca un lugar y toca Guardar en imperdibles'); },
  'pick-must'(d) { const p = hits[+d.h], has = draft.add ? inTrip(p) : []; if (has.length) return toast(`Ya lo tienes el ${onDays(has)}`); if (!draft.must.some(x => x.n === p.n)) draft.must.push({ ...p }); $('#nf-must').value = ''; $('#nf-mres').innerHTML = ''; drawAsk(); }, 'rm-must'(d) { draft.must.splice(+d.x, 1); drawAsk(); },
  'sh-img': imgSheet, 'sh-copy': () => clip(shr.url, 'Enlace copiado'), 'sh-text': () => clip(tripText(shr.t, shOpts()), 'Itinerario copiado como texto'), 'sh-back': () => shareSheet(shr.one ? shr.day : undefined), 'sh-file': () => navigator.share({ files: [shr.file] }).catch(() => {}),
  'pick-gift'(d) { const p = hits[+d.h]; gift.base = { n: p.n, a: p.a, ll: p.ll }; $('#gf-b').value = p.n; $('#gf-r').innerHTML = `<div class="msg">Sales desde ${h(p.n)}, ${h(p.a)}</div>`; },
  'gift-new'() { if (gift.pub && !gift.base && $('#gf-b')?.value.trim()) return toast('Elige tu hotel en la lista de resultados.'); giftSave(false); }, 'gift-rep': () => giftSave(true),
  'gift-add'(d) { const i = +$('#gf-d').value, x = gift.t.days[0], keep = !gift.pub; return askDup(real(x).map(s => PL.full(s)), i, x.title || 'Plan para un día', L => A._gift(d, i, { ...x, stops: L.map(p => real(x).find(s => s.id === p.id)) }, keep)); },
  _gift(d, i, x, keep) { if (!d.r) { return A._sum(i, real(x), x.title, 'Plan sumado a tu día', () => { openDay = i; tab = 'viaje'; }); } close(); openDay = i; tab = 'viaje'; change(d.r ? 'Día reemplazado' : 'Plan sumado a tu día', () => { const t = trip(), D = t.days[i], has = new Set(D.stops.map(s => s.p || s.n)); if (d.r) { const out = D.stops; D.stops = real(x); toSaved(t, out); D.title = x.title; if (keep) { D.at = x.at; D.note = x.note; } } else { real(x).filter(s => !has.has(s.p || s.n)).forEach(s => place(i, s)); D.title ||= x.title; const o = PL.optimize(t, i); if (o) D.stops = o; } }); toTop(); },
  'see-day'(d) { close(); openDay = +d.i; tab = 'viaje'; addTo = null; render(); toTop(); },
  again: d => dupSheet(hits[+d.h]), note: d => noteSheet(+d.i, d.j == null ? null : +d.j), 'note-del'() { const f = $('#ntf'); setNote(+f.dataset.i, f.dataset.j == null ? null : +f.dataset.j, ''); },
  'sv-note'(d) { const v = $('#pn').value.trim(); close(); change(v ? 'Nota guardada' : 'Nota borrada', () => { const s = trip().saved.find(x => x.id === d.id); if (v) s.note = v; else delete s.note; }); },
  unput(d) { const p = d.h != null ? hits[+d.h] : cand, L = inTrip(p), one = d.i != null ? L.find(x => x.i === +d.i) : L.length === 1 ? L[0] : null; if (!one) return L.length ? dupSheet(p) : null; close(); change(`Quitaste ${p.n} del ${dayOf(one.i)}`, () => trip().days[one.i].stops.splice(one.j, 1)); },
  'dup-yes'() { const i = +$('#dp-d').value, { fx, savedId, note } = dupSheet.o; return A._put(cand, i, fx, savedId, note); },
  'dup-move'() { const i = +$('#dp-d').value, { fx, savedId, note } = dupSheet.o, L = inTrip(cand), n = cand.n; if (L.length === 1 && L[0].i === i && fx == null) return toast('Ya está en ese día.'); const t = trip(), out = new Set(L.map(x => x.s)), B = { ...t, days: t.days.map(d => ({ ...d, stops: d.stops.filter(s => !out.has(s)) })), saved: savedId ? t.saved.filter(x => x.id !== savedId) : t.saved }, { eat, ...s } = L[0].s; if (note) s.note = note; if (fx != null) s.fix = fx; else if (L[0].i !== i) delete s.fix; return propose(B, i, [s], `${n} pasó al ${dayOf(i)}`); },
  'dup-new': () => dupGo(false), 'dup-all': () => dupGo(true),
  'pick-day'(d) { $('#pd').value = d.i; $('#pd').dataset.u = 1; $('#pd').focus({ preventScroll: true }); $$('.dy').forEach(b => b.classList.toggle('p', b.dataset.i === d.i)); fitTx(); },
  quick(d) { const p = hits[+d.h], i = +d.i; if (inTrip(p).length) return dupSheet(p, i); const s = ref(p); return propose(lessSaved(s), i, [(trip().saved || []).find(x => sid(x) === sid(s)) || s], `${p.n} quedó el ${dayOf(i)}`); },
  cuenta: accSheet, 'acc-out': outSheet, 'acc-del': delSheet, people: () => peopleSheet(), join: joinTrip, leave: leaveSheet,
  async 'acc-kill'() { let ok = false; try { ok = await acc.borrar(); } catch {} if (!ok) return void ($('#ac-e').textContent = BAD); toast('Tu perfil quedó borrado'); },
  async 'inv-off'() { let r; try { r = await acc.api(`/viajes/${ppl.id}/invitar`, 'DELETE'); } catch {} if (r?.s !== 200) return toast(BAD); await peopleSheet(); toast('Las invitaciones quedaron desactivadas'); },
  'inv-copy': () => clip(ppl.msg, 'Invitación copiada'), 'inv-app': () => navigator.share({ text: ppl.msg }).catch(() => {}),
  async 'ppl-rol'(d) { let r; try { r = await acc.api(`/viajes/${ppl.id}/personas`, 'POST', { id: d.id, rol: d.r }); } catch {} if (r?.s !== 200) return toast(BAD); await peopleSheet(); toast('Permiso cambiado'); },
  async 'ppl-rm'(d) { let r; try { r = await acc.api(`/viajes/${ppl.id}/personas`, 'POST', { id: d.id, rol: null }); } catch {} if (r?.s !== 200) return toast(BAD); await peopleSheet(); toast('Ya no puede ver este viaje'); acc.sync(); },
  async 'leave-ok'() { const id = store.cur; let r; try { r = await acc.api(`/viajes/${id}`, 'DELETE', {}); } catch {} if (r?.s !== 200) return void ($('#ac-e').textContent = BAD); delete acc.d.sync[id]; acc.save(); close(); acc.o.drop(id); toast('Saliste del viaje'); },
  'rm-ok'() { A['rm-trip']({ si: 1 }); },
  async 'acc-file'() { let r; try { r = await acc.api('/cuenta/datos'); } catch {} if (r?.s !== 200) return toast(BAD); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(r.j, null, 1)], { type: 'application/json' })); a.download = 'mis-datos.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  async move() { location.href = `${moveTo}#v=${await pack(trip())}`; }, legal: () => termsSheet(), terms: () => termsSheet(), privacy: () => privacySheet(), sources: () => sourcesSheet(), contact: d => contactSheet(d.k), credits: () => creditsSheet(), 'sh-pdf': () => pdfSheet(),
  dates: () => datesSheet(), lang: () => langSheet(),
  async 'set-lang'(d) { if ($('#nf')) readDraft($('#nf')); try { await setLang(d.l, true); } catch { return toast('No pude cargar ese idioma. Revisa tu conexión.'); } close(); cache.clear(); render.top = null; relabel(); render(); },
  'nf-back': () => nfStep(-1), 'nf-now'() { const f = $('#nf'); readDraft(f); const e = badForm(f); if (e) return toast(e); draft.how = 'arma'; createTrip(); }, 'nf-blank'() { const f = $('#nf'); readDraft(f); draft.how = 'vacio'; createTrip(); },
  prop: d => prop[+d.x].f(), many: () => manySheet(), 'many-back': () => manySheet(true),
  'many-ok'() { const R = spreadR; close(); draft = null; openDay = null; tab = 'viaje'; change(R.put.length ? `${plural(R.put.length, 'cosa agregada', 'cosas agregadas')} a tu itinerario` : 'Guardado en imperdibles', () => adopt(R.T)); toTop(); },
  hours: () => hoursSheet(), 'undo-x'() { close(); A.undo(); },
  review: d => { rv = null; reviewSheet(d.i == null ? null : +d.i); },
  'rv-do'(d) { const o = rv.L[+d.x], f = o.f[+d.k]; change(null, () => adopt(f.T)); reviewSheet(rv.day, `Listo: ${f.label[0].toLowerCase()}${f.label.slice(1)}`); }, 'rv-undo'() { A.undo(); reviewSheet(rv.day); },
  'rv-no'(d) { if (soloVer()) return change(null, () => { trip().ok = []; }); const k = rv.L[+d.x].key; trip().ok = [...okey(), k].slice(-80); persist(); reviewSheet(rv.day); }, 'rv-all'() { delete trip().ok; persist(); reviewSheet(rv.day); },
  async 'rv-meals'() {
    const day = rv.day, my = ++job; show('Poniendo las comidas', barHTML('Busco sitios cerca de su ruta')); await shown(); if (!IDX) await loadIdx(); const T = JSON.parse(JSON.stringify(trip())), got = [];
    for (let i = 0; i < T.days.length; i++) { if (real(T.days[i]).length) got.push(...await work(fillG(T, i, foodNear(i)), null, my) || []); if (my !== job) return; bar((i + 1) / T.days.length); await tick(); }
    change(null, () => adopt(T)); const left = trip().days.flatMap((d, i) => real(d).length ? PL.meals(trip(), i).miss : []).length; if (left) trip().ok = [...okey(), 'meals::'].slice(-80); persist();
    return reviewSheet(day, got.length ? `${plural(got.length, 'comida agregada', 'comidas agregadas')}${left ? '. Las demás no caben sin mover sus reservas' : ''}` : 'No encontré sitios que quepan sin mover sus reservas');
  },
  'till-ok'(d) { change('Listo, ese día puede ir hasta más tarde', () => { const L = loads(+d.i); trip().days[+d.i].till = Math.min(1800, Math.ceil(L.end / 15) * 15); }); },
  async fit(d) { const i = +d.i, a = loads(i), R = await work(PL.relieveG(trip(), i)), b = PL.load(R.T, i); if (b.over + 90 * b.bad >= a.over + 90 * a.bad) return toast('Lo que falta tiene hora fija o reserva. Cámbiala o quítala tú.'); change(null, () => adopt(R.T)); toast(`${R.moves.length ? movesTx(R.moves).join('. ') : 'Listo, el día quedó en orden.'}${b.over || b.bad ? '. Lo que falta tiene hora fija, revísalo tú.' : ''}`, true); },
  stop: d => stopSheet(+d.i, +d.j), 'day-set': d => daySheet(+d.i),
  'add-to'(d) { close(); addTo = +d.i; tab = 'explora'; exq = ''; render(); toTop(); $('#ex-q').focus({ preventScroll: true }); }, 'add-any'() { addTo = null; render(); },
  opt(d) { const i = +d.i, o = PL.optimize(trip(), i); if (!o) return toast('Ya está en el mejor orden que encuentro.'); const a = sched(i).travel; change(null, () => { trip().days[i].stops = o; }); const b = sched(i).travel; toast(b < a ? `Listo, ${dur(a - b)} menos de trayectos.` : 'Reordenado para respetar horarios y reservas.', true); },
  del(d) { close(); const n = PL.full(stopsOf(d.i)[d.j]).n; change(`Quitaste ${n}`, () => stopsOf(d.i).splice(+d.j, 1)); },
  'to-saved'(d) { close(); change('Pasó a imperdibles', () => { const [s] = stopsOf(d.i).splice(+d.j, 1); delete s.fix; (trip().saved ||= []).push(s); }); },
  up(d) { close(); change('Orden cambiado', () => { const s = stopsOf(d.i), j = +d.j; [s[j - 1], s[j]] = [s[j], s[j - 1]]; }); },
  down(d) { close(); change('Orden cambiado', () => { const s = stopsOf(d.i), j = +d.j; [s[j + 1], s[j]] = [s[j], s[j + 1]]; }); },
  place: d => placeSheet(hits[+d.h]), saved: d => { const s = trip().saved.find(x => x.id === d.id); if (s) placeSheet({ ...PL.full(s), id: s.p || s.id }, s.id); },
  put(d) { const i = +$('#pd').value, v = $('#pt').value, fx = v ? toMin(v) : null, note = $('#pn').value.trim(); if (inTrip(cand).length) return dupSheet(cand, i, fx, d.id, note); return A._put(cand, i, fx, d.id, note); },
  _put(p, i, fx, savedId, note) { const s = { ...((savedId && trip().saved.find(x => x.id === savedId)) || ref(p)) }; if (fx != null) s.fix = fx; if (note) s.note = note; else delete s.note; return propose(savedId ? { ...trip(), saved: trip().saved.filter(x => x.id !== savedId) } : trip(), i, [s], `${p.n} quedó el ${dayOf(i)}${fx != null ? ` a las ${fmt(fx)}` : ''}`, { after: () => { exq = ''; openDay = i; tab = 'viaje'; addTo = null; } }); },
  save() { if ((trip().saved || []).some(s => sid(s) === pid(cand))) return toast('Ya está en tus imperdibles.'); const note = $('#pn').value.trim(); close(); change('Guardado en imperdibles', () => (trip().saved ||= []).push({ ...ref(cand), ...(note ? { note } : {}) })); },
  'sv-del'(d) { close(); change('Quitado de imperdibles', () => { trip().saved = trip().saved.filter(x => x.id !== d.id); }); },
  'sv-add'(d) { const s = trip().saved.find(x => x.id === d.id); return propose(lessSaved(s), +d.i, [s], 'Agregado al día'); },
  'sv-pick': d => A.saved(d), 'as-base'() { setBaseTo(cand, true); },
  'pick-base'(d) { const p = hits[+d.h]; if (sheet.open && $('#bs-q')) return setBaseTo(p, $('#bs-o').checked); draft.base = { n: p.n, a: p.a, ll: p.ll }; $('#nf-base').value = p.n; $('#nf-res').innerHTML = `<div class="msg">Sales desde ${h(p.n)}, ${h(p.a)}</div>`; },
  plan: d => planSheet(planOf(d.id)), around: () => around(cand), more(d, e) { goMore(e.target.closest('.res')); },
  'plan-map'(d) { const p = CAT.plans.find(x => x.id === d.id); gPick.clearLayers(); gLegs.clearLayers(); gMk.clearLayers(); p.p.forEach((k, i) => { const x = PL.by[k]; L.marker(x.ll, { icon: icon(x.t, i + 1) }).bindPopup(`<b>${h(x.n)}</b>${h(x.a)}`).addTo(gPick); }); map.fitBounds(L.latLngBounds(p.p.map(k => PL.by[k].ll)).pad(.15)); },
  'pl-add': d => A._plan(d.id, false), 'pl-rep': d => A._plan(d.id, true),
  _plan(id, rep) { const p = planOf(id), i = +$('#pl-d').value; return askDup(p.L, i, p.n, L => A._plan2(p, L, i, rep)); },
  _plan2(p, L, i, rep) { const go = () => { openDay = i; tab = 'viaje'; addTo = null; gPick.clearLayers(); }; if (!rep) return A._sum(i, L.map(ref), p.n, 'Plan agregado', go); close(); go(); change('Día reemplazado. Lo que había pasó a imperdibles', () => { const t = trip(), D = t.days[i]; if (rep) { const out = D.stops.filter(s => s.fix == null && PL.full(s).t !== 'a'); D.stops = D.stops.filter(s => !out.includes(s)); toSaved(t, out); D.title = p.n; } if (!D.title) D.title = p.n; const has = new Set(D.stops.map(s => s.p || s.n)); L.filter(x => !has.has(PL.by[x.id] ? x.id : x.n)).forEach(x => place(i, ref(x))); const o = PL.optimize(t, i); if (o) D.stops = o; }); toTop(); },
  // suma varias paradas a un día que ya existe
  _sum(i, L, title, msg, go) { const t = trip(), has = new Set(t.days[i].stops.map(sid)), N = L.filter(s => !has.has(sid(s))), ids = new Set(N.map(sid)), B = { ...t, saved: (t.saved || []).filter(s => !ids.has(sid(s))), days: t.days.map((d, q) => q === i ? { ...d, title: d.title || title } : d) }; let T = B; for (const s of N) T = PL.test(T, i, s).T; const o = PL.optimize(T, i); if (o) T = PL.with(T, i, o); return propose(B, i, N.length ? N : [], msg, { T, after: go }); },
  'add-day'() { openDay = trip().days.length; change('Día agregado', () => trip().days.push({ title: '', at: 540, stops: [] })); },
  'rm-day'(d) { close(); openDay = null; change('Día eliminado. Sus lugares pasaron a imperdibles', () => { const t = trip(), [x] = t.days.splice(+d.i, 1); toSaved(t, x.stops); }); },
  rest(d) { const t = trip(); if (!t.base) return toast('Primero pon tu hotel.'); close(); change('Descanso agregado', () => place(+d.i, { id: uid(), n: 'Descanso en el hotel', a: t.base.a, ll: t.base.ll, t: 'h', m: 90 })); },
  use(d) { close(); store.cur = d.id; openDay = null; mt = { a: null, b: null, date: null, at: null }; persist(); render(); },
  dup() { close(); openDay = null; change('Copia creada', () => { const t = JSON.parse(JSON.stringify(trip())); t.id = uid(); t.name += ' (copia)'; store.trips[t.id] = t; store.cur = t.id; }); },
  'rm-trip'(d) { if (acc.de(store.cur)?.n && !d?.si) return rmSheet(); close(); openDay = null; acc.quitar(store.cur); change(acc.de(store.cur) ? 'Itinerario eliminado de tu perfil' : 'Itinerario eliminado', () => { delete store.trips[store.cur]; store.cur = Object.keys(store.trips)[0] || null; }); },
  file() { const t = trip(), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(t, null, 1)], { type: 'application/json' })); a.download = `${norm(t.name).replace(/[^a-z0-9]+/g, '-')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  native() { navigator.share({ title: shr.t.name, text: shr.msg, url: shr.url }).catch(() => {}); },
  gdir: d => gSheet(d.x, d.y, d.w, d.n), 'st-to'(d) { mt.b = { n: NET.S[d.id][0], ll: stLL(d.id) }; map.closePopup(); A.tab({ t: 'metro' }); mtShow(); },
  'mt-go'() { mt.b = { n: cand.n, ll: cand.v?.[0] || cand.ll }; close(); A.tab({ t: 'metro' }); mtShow(); },
  'mt-pick-a'(d) { mt.a = hits[+d.h]; mt.a = { n: mt.a.n, ll: mt.a.v?.[0] || mt.a.ll }; render(); mtShow(); }, 'mt-pick-b'(d) { mt.b = hits[+d.h]; mt.b = { n: mt.b.n, ll: mt.b.v?.[0] || mt.b.ll }; render(); mtShow(); },
  'mt-swap'() { [mt.a, mt.b] = [mt.b, mt.a]; render(); }, 'mt-me'() { locate(ll => { if (!inNYC(ll)) return toast('Todavía no estás en Nueva York, usa el hotel como origen.'); mt.a = { n: 'Mi ubicación', ll }; render(); }); },
  net() { showNet = !showNet; netAuto = false; mapCtl(); drawMap(); }, big() { document.body.classList.toggle('big'); mapCtl(); setTimeout(() => { map.invalidateSize(); }, 230); }, me() { locate(ll => { me?.remove(); me = L.circleMarker(ll, { radius: 9, color: '#fff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1 }).addTo(map); map.setView(ll, 15); }); },
  filt(d) { filter = d.t; filters(); drawMap(); }
};
const mtShow = () => { if (mt.a && mt.b) $('#mt-out').scrollIntoView({ block: 'start' }); };
const locate = ok => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok([+p.coords.latitude.toFixed(5), +p.coords.longitude.toFixed(5)]), () => toast('No pude leer tu ubicación. Revisa el permiso del navegador.'), { enableHighAccuracy: true, timeout: 9000 }) : toast('Este navegador no da la ubicación.');
// lo que calcula muestra de una vez que está trabajando, y no recibe otro toque mientras tanto
const SLOW = new Set(['put', 'quick', 'sv-add', 'dup-yes', 'dup-move', 'dup-new', 'dup-all', 'pl-add', 'pl-rep', 'gift-add', 'fit', 'opt', 'prop', 'meal', 'meal-put', 'meals-fill', 'near', 'near-put', 'around', 'acc-kill', 'acc-file', 'join', 'inv-off', 'ppl-rol', 'ppl-rm', 'leave-ok', 'people']);
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled || b.classList.contains('wait')) return; const f = A[b.dataset.a]; if (!f) return; if (!SLOW.has(b.dataset.a)) return void f(b.dataset, e);
  b.classList.add('wait'); b.setAttribute('aria-busy', 'true'); await shown(); try { await f(b.dataset, e); } finally { b.classList.remove('wait'); b.removeAttribute('aria-busy'); }
});
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'sf') { const i = +f.dataset.i, j = +f.dataset.j, ni = +$('#sf-d').value; const v = { fix: $('#sf-fix').value, m: +$('#sf-m').value, go: $('#sf-go').value, n: $('#sf-n').value.trim(), eat: $('#sf-eat').value, note: $('#sf-note').value.trim() }; let mv = null; close(); change(ni !== i ? null : 'Guardado', () => { const s = stopsOf(i)[j], p = PL.by[s.p]; if (v.fix) s.fix = toMin(v.fix); else delete s.fix; if (!p || v.m !== p.m) s.m = v.m; else delete s.m; if (v.go) s.go = v.go; else delete s.go; if (v.eat) s.eat = v.eat; else delete s.eat; if (v.note) s.note = v.note; else delete s.note; if (v.n && v.n !== p?.n) s.n = v.n; else if (p) delete s.n; if (ni !== i) mv = s; }); if (mv) { const u = undoState; openDay = i; await propose(PL.with(trip(), i, stopsOf(i).filter(s => s !== mv)), ni, [mv], `${PL.full(mv).n} pasó al ${dayOf(ni)}`, { after: () => { openDay = ni; } }); if (!sheet.open) undoState = u; } }
  if (f.id === 'df') { const v = { title: $('#df-t').value.trim(), at: toMin($('#df-at').value), till: tillOf($('#df-till').value, toMin($('#df-at').value)) ?? undefined, note: $('#df-n').value.trim(), out: $('#df-o').checked, back: $('#df-b').checked }, i = +f.dataset.i, w = $('#df-sw')?.value; close(); if (w) openDay = +w; change(w ? `Días intercambiados.${[trip().days[i], trip().days[+w]].some(d => d.stops.some(s => s.fix != null)) ? ' Revisa las reservas con hora fija.' : ''}` : 'Guardado', () => { const D = trip().days; if (v.till === PL.till(trip(), D[i])) v.till = D[i].till; if (v.at !== (D[i].at ?? 540)) v.fx = true; Object.assign(D[i], v); if (w) [D[i], D[+w]] = [D[+w], D[i]]; }); }
  if (f.id === 'tf') { const n = $('#tf-n').value.trim(), m = +$('#tf-m').value, tl = tillOf($('#tf-till').value) ?? 1320; close(); change('Guardado', () => { const t = trip(); t.name = n || 'Nueva York'; if (tl !== (t.till ?? 1320)) { t.till = tl; t.days.forEach(d => delete d.till); } if (m !== (t.meals ?? 3)) { t.meals = m; t.days.forEach(d => delete d.meals); } }); }
  if (f.id === 'nf') { if (draft.step < 3) return nfStep(1); readDraft(f); draft.how = 'arma'; createTrip(); }
  if (f.id === 'af') { draft.sv = !!$('#af-sv')?.checked; return manyPreview(); }
  if (f.id === 'hrf') return saveHours(f);
  if (f.id === 'ctf') return sendContact(f);
  if (f.id === 'acf' || f.id === 'aof' || f.id === 'ivf') {
    const b = $('button.p', f), e = $('#ac-e'), bad = BAD; if (b.classList.contains('wait')) return; if (e) e.textContent = '';
    if (f.id === 'acf' && !($('#ac-t').checked && $('#ac-p').checked)) return void (e.textContent = 'Para crear el perfil marca las dos casillas.');
    b.classList.add('wait'); try {
      if (f.id === 'acf') { const r = await acc.api('/cuenta/crear', 'POST', { acepta: true, autoriza: true, terminos: newAccSheet.n.terminos }); if (r.s === 200) return void await logged(); e.textContent = r.j.error === 'vencio' ? 'Pasó mucho tiempo. Entra otra vez.' : r.j.error === 'espera' ? 'Hoy se crearon muchos perfiles. Intenta mañana.' : bad; }
      else if (f.id === 'ivf') { const r = await acc.api(`/viajes/${ppl.id}/invitar`, 'POST', { rol: $('input[name=iv-r]:checked').value }); if (r.s === 200) await peopleSheet(r.j.clave); else e.textContent = r.j.error === 'muchas' ? 'Hay muchas invitaciones activas. Desactívalas y crea otra.' : bad; }
      else if (await acc.salir($('#ao-t').checked)) toast('Cerraste la sesión'); else e.textContent = 'Todavía hay cambios sin guardar en tu perfil. Revisa tu internet e intenta otra vez.';
    } catch { e.textContent = bad; } finally { b.classList.remove('wait'); } return;
  }
  if (f.id === 'ntf') { const v = $('#nt-t').value.trim(); if (!v && !$('[data-a=note-del]', f)) return close(); setNote(+f.dataset.i, f.dataset.j == null ? null : +f.dataset.j, v); }
  if (f.id === 'dtf') { const x = readStay(), e2 = badStay(x); if (e2) return toast(e2); close(); openDay = null; change('Fechas guardadas', () => { const t = trip(); setDates(t, x.s, x.e); t.stay = x.y; if (x.y.dt != null && x.y.dl) { const z = t.days.at(-1); z.stops = z.stops.filter(s => !(s.t === 'h' && /maletas/i.test(s.n || ''))); } }); toTop(); }
  if (f.id === 'im') { try { const file = $('#im-f').files[0], tx = $('#im-t').value.trim(); let t; if (file) { if (file.size > 2e6) throw 0; t = { trip: JSON.parse(await file.text()) }; if (!Array.isArray(t.trip.days) || !okDate(t.trip.start)) throw 0; } else t = await unpack((tx.split('#v=')[1] || tx).trim().split(/\s/)[0], uid); await openGift(t); } catch { toast('No pude leer ese itinerario. Copia el enlace completo.'); } }
});
function readDraft(f) { readPrefs(f, draft); if ($('#nf-name')) draft.name = $('#nf-name').value.trim(); if ($('#st-s')) readDates(); if ($('[data-hr]', f)) draft.hrs = { ...draft.hrs, ...readHrs(f) }; if ($('#nf-bring')) draft.bring = $('#nf-bring').checked; }
function nfStep(n) { const f = $('#nf'); readDraft(f); if (n > 0) { const e = badForm(f); if (e) return toast(e); } draft.step = Math.min(3, Math.max(0, draft.step + n)); drawForm(); }
const badForm = f => { if ($('#st-s', f)) { const e = badStay({ s: $('#st-s').value, e: $('#st-e').value, y: draft.stay }); if (e) return e; if (!draft.base && $('#nf-base').value.trim()) return 'Elige tu hotel en la lista de resultados.'; } return draft.must.some(m => m.fix != null && !m.date) ? 'A un lugar con hora le falta el día.' : ''; };
function readDates() { const { s, e, y } = readStay(); draft.stay = y; if (okDate(s)) draft.start = s; if (okDate(e)) draft.end = e; if (draft.end < draft.start) draft.end = draft.start; if (diffDays(draft.start, draft.end) > 30) draft.end = addDays(draft.start, 30); }
document.addEventListener('input', e => {
  const t = e.target, id = t.id;
  if (id === 'ex-q') { exq = t.value; $('#ex-plans').hidden = exq.trim().length > 1; searchInto($('#ex-res'), exq, 'place', true); }
  if (id === 'tn' && soloVer()) { t.value = trip().notes || ''; return toast('Este viaje es solo para ver. Haz tu copia si quieres cambiarlo.'); }
  if (id === 'tn') { trip().notes = t.value.slice(0, 4000); undoState = null; $('#tn-ok').textContent = ''; clearTimeout(t._k); t._k = setTimeout(() => { persist(); if ($('#tn-ok')) $('#tn-ok').textContent = enPerfil() ? 'Guardado en tu perfil' : temporal() ? '' : 'Guardado en este teléfono'; }, 500); }
  if (id === 'nf-must') searchInto($('#nf-mres'), t.value, 'pick-must');
  if (id === 'gf-b') { gift.base = null; searchInto($('#gf-r'), t.value, 'pick-gift'); }
  if (id === 'nf-base') { draft.base = null; searchInto($('#nf-res'), t.value, 'pick-base'); }
  if (id === 'bs-q') searchInto($('#bs-res'), t.value, 'pick-base');
  if (id === 'mt-a' || id === 'mt-b') searchInto($(`#${id}r`), t.value, `mt-pick-${id.slice(-1)}`);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'tn') { clearTimeout(t._k); persist(); }
  if (t.name === 'meals') $('#nf-mh').textContent = MEALS[t.value];
  if (t.closest('#shf')) upShare();
  if (t.id === 'pd' || t.id === 'pt') { if (t.id === 'pd') t.dataset.u = 1; fitTx(); }
  if (t.id === 'st-s') { const e = $('#st-e'), len = $('#nf') ? span(draft) : trip().days.length; if (okDate(t.value)) { e.min = t.value; if (!okDate(e.value) || e.value < t.value) e.value = addDays(t.value, len - 1); } }
  if (t.id === 'st-al' && !$('#st-dl').value) $('#st-dl').value = t.value;
  if (/^st-/.test(t.id) && $('#nf')) readDates();
  if (t.dataset.mu) { const m = draft.must[+t.dataset.x]; if (t.dataset.mu === 'date') m.date = t.value || null; else m.fix = t.value ? toMin(t.value) : null; }
  if (t.dataset.ask) draft.asks[t.dataset.ask] = t.value;
  if (t.dataset.hra && t.value) { const k = t.dataset.hra; $$(`[data-hr="${k}"]`, t.form).forEach(e => { e.value = t.value; }); if (t.form.id === 'nf') { if (k === '0') draft.at = toMin(t.value); else draft.till = tillOf(t.value, draft.at); } }
  if (t.id === 'ex-z') { zf = t.value; render(); }
  if (t.id === 'mt-d' && t.value) { mt.date = t.value; render(); }
  if (t.id === 'mt-t' && t.value) { mt.at = toMin(t.value); render(); }
});
document.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.target.type !== 'search') return; e.preventDefault(); const el = { 'ex-q': '#ex-res', 'nf-base': '#nf-res', 'bs-q': '#bs-res', 'mt-a': '#mt-ar', 'mt-b': '#mt-br', 'nf-must': '#nf-mres', 'gf-b': '#gf-r' }[e.target.id]; if (el && $(el)?._q) { goMore($(el)); e.target.blur(); } });
document.addEventListener('focusin', e => { if (e.target.type === 'search') loadIdx(); if (/^(mt-[ab]|nf-base)$/.test(e.target.id)) e.target.select(); });

/* ---------- pintar ---------- */
function mapCtl() { const b = document.body.classList.contains('big'), c = (a, i, t, p) => `<button data-a="${a}" aria-label="${t}" title="${t}"${p == null ? '' : ` aria-pressed="${p}"`}>${i}</button>`; $('#mapctl').innerHTML = c('big', b ? I.small : I.big, b ? 'Reducir el mapa' : 'Ampliar el mapa') + c('net', I.metro, 'Ver toda la red del metro', !!showNet) + c('me', I.me, 'Mi ubicación'); }
function filters() { $('#filters').innerHTML = `<button class="all" data-a="filt" data-t="all" aria-pressed="${filter === 'all'}">Todo</button>` + [['v', 'Lugares'], ['c', 'Comida'], ['m', 'Metro'], ['h', 'Hotel'], ['e', 'Eventos']].map(([k, v]) => `<button data-a="filt" data-t="${k}" aria-pressed="${filter === k}">${tile(k, 'xs')}${v}</button>`).join(''); $('#filters').hidden = tab === 'metro'; }
const winter = () => { const m = +(trip()?.start || nyToday()).slice(5, 7); return m === 12 || m < 3; };
const sky = () => { const c = $('#top .sky'); if (c) paint(c, trip() || tab !== 'viaje' ? { snow: winter(), clear: 82, tile: 5, hold: .6, hmax: 10, bridge: false, far: false } : { snow: winter(), clear: 230, hold: .5, hmax: 17 }); };
addEventListener('resize', sky);
const langBtn = x => Object.keys(LANGS).length > 1 ? `<button class="lng" data-a="lang" aria-label="Cambiar idioma">${I.globe}<span data-raw>${x}</span></button>` : '';
let sorter;
function render() {
  const t = trip(); document.body.dataset.tab = tab;
  document.body.classList.toggle('fresh', !t);
  const top = t ? `<div class="r"><button class="trip" data-a="trips" aria-label="Itinerario ${h(t.name)}, cambiar o editar"><span>${h(t.name)}</span>${I.down}</button><button class="sbtn" data-a="share">${I.share}Compartir</button></div><div class="r2"><button class="base" data-a="base"><span>Sales de <b>${h(t.base ? t.base.n : 'ningún hotel todavía')}</b></span><i>${t.base ? 'Cambiar' : 'Poner hotel'}</i></button>${langBtn(lang.toUpperCase())}</div>` : `<div class="r"><div class="trip"><span>Ruta NYC</span></div>${langBtn(LANGS[lang])}</div>${tab === 'viaje' ? '<h1>Armemos tu viaje a Nueva York</h1><p>Cuatro pasos cortos y sales con cada día planeado, desde tu hotel y con el metro calculado.</p>' : ''}`;
  if (render.top !== top) { render.top = top; $('#top').innerHTML = `<canvas class="sky" aria-hidden="true"></canvas>${top}`; sky(); }
  $('#tabs').innerHTML = [['viaje', 'Viaje'], ['explora', 'Explorar'], ['metro', 'Metro'], ['guia', 'Guía']].map(([k, v]) => `<button data-a="tab" data-t="${k}"${tab === k ? ' aria-current="page"' : ''}>${I[k]}${v}</button>`).join('');
  mapCtl(); filters(); const y = $('#panel').scrollTop, y0 = scrollY;
  map.invalidateSize({ animate: false }); drawMap();
  $('#panel').innerHTML = { viaje: viewViaje, explora: viewExplora, metro: viewMetro, guia: viewGuia }[tab](); $('#panel').scrollTop = y; if (!wide.matches && scrollY !== y0) scrollTo(0, y0);
  const bar = $('.days'), on = bar && $('[aria-pressed=true]', bar); if (on) bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.clientWidth) / 2;
  if (tab === 'explora' && exq.trim().length > 1) { $('#ex-plans').hidden = true; searchInto($('#ex-res'), exq, 'place', true); }
  sorter?.destroy(); sorter = null; const st = $('.strip');
  if (st && window.Sortable) sorter = Sortable.create(st, { handle: '.grip', draggable: '.st[data-j]:not([data-fixed])', animation: 120, onStart: () => $$('.lg,.nt', st).forEach(x => x.style.display = 'none'), onEnd: () => { const i = +st.dataset.i, o = $$('.st[data-j]', st).map(x => +x.dataset.j); if (o.every((v, k) => v === k)) return render(); change('Orden cambiado', () => { const s = stopsOf(i).slice(); trip().days[i].stops = o.map(k => s[k]); }); } });
}
const PAGES = { '#terminos': () => termsSheet(), '#privacidad': () => privacySheet(), '#fuentes': () => sourcesSheet(), '#escribenos': () => contactSheet(),
  '#cuenta': () => logged(), '#cuenta-nueva': () => newAccSheet(), '#entrar-cancelado': () => toast('No entraste. Puedes seguir usando la app sin cuenta.'), '#entrar-error': () => toast('No se pudo entrar. Intenta otra vez.'), '#entrar-espera': () => toast('Muchos intentos seguidos. Espera un minuto.'), '#entrar-codigo': () => toast('Ese correo ya tiene perfil. Toca No tengo cuenta de Google y entra con un código.'), '#entrar-pausa': () => toast('La app está en pausa. Tus viajes están a salvo, intenta más tarde.') };
async function fromHash() {
  if (own(PAGES, location.hash)) { const f = PAGES[location.hash]; history.replaceState(null, '', location.pathname); await f(); return; }
  const iv = location.hash.match(/^#i=([\w-]{32})$/); if (iv) { history.replaceState(null, '', location.pathname); return conCuentas ? void await invitedSheet(iv[1]) : toast('Esta invitación no se puede abrir aquí. Revisa tu internet e intenta otra vez.'); }
  const m = location.hash.match(/^#v=([\w-]+)/); if (!m) return; if (counting) history.replaceState(null, '', location.pathname);
  try { await openGift(await unpack(m[1], uid)); } catch { history.replaceState(null, '', location.pathname); toast('Ese enlace está incompleto. Pide que te lo envíen otra vez.'); }
}
// qué tiene este servidor: buzón de mensajes y cuentas. Solo se espera si lo que se va a abrir depende de eso
const estado = () => { if (!onCF) return; const p = fetch('api/estado', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => { if (!j) return; srv = !!j.mensajes; conCuentas = !!acc.d || !!(j.cuentas && who()); conCorreo = !!j.correo; if (temporal() && trip()) persist(); acc.o.draw(); }).catch(() => {}); return own(PAGES, location.hash) || location.hash.startsWith('#i=') ? p : location.hash.startsWith('#v=') ? Promise.race([p, new Promise(r => setTimeout(r, 1500))]) : undefined; };
let alertsOf = 0; const alertDay = () => alertsOf ? dayName(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(alertsOf * 1000))) : '';
async function loadAlerts() { try { const j = await J('data/alerts.json', 20000); if (!(j?.at > 0) || !Array.isArray(j.alerts) || j.at === alertsOf) return; alertsOf = j.at; R.setAlerts(j.alerts.filter(a => typeof a?.text === 'string' && typeof a.type === 'string' && Array.isArray(a.on) && a.on.every(Array.isArray) && Array.isArray(a.ent) && a.ent.every(Array.isArray))); alertsAt = Date.now(); cache.clear(); if (trip() && tab !== 'explora' && !sheet.open && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) render(); } catch { /* sin avisos: la app lo dice en Metro */ } }
if (trip()) { const k = dates(trip()).indexOf(nyToday()); openDay = k >= 0 ? k : null; }
const relabel = () => { document.title = tr('Ruta NYC'); for (const [q, v] of [['#mapwrap', 'Mapa'], ['#filters', 'Filtrar el mapa por tipo'], ['#tabs', 'Secciones']]) $(q).setAttribute('aria-label', v); };
Object.values(store.trips).forEach(applyStay); relabel(); watch(); render(); await estado(); await fromHash(); if (!acc.estado) acc.revisar(); loadAlerts(); setTimeout(loadIdx, 2500);
addEventListener('hashchange', fromHash);
let tick60 = 0; addEventListener('online', () => acc.sync()); addEventListener('visibilitychange', () => { if (!document.hidden) acc.sync(); }); sheet.addEventListener('close', () => { if (acc.espera) acc.touch(); }); setInterval(() => { if (!document.hidden && (acc.de(store.cur)?.n || acc.de(store.cur)?.de || ++tick60 % 3 === 0)) acc.sync(); }, 20000);
if (counting) { // Cloudflare Web Analytics, sin cookies
  const s = document.createElement('script'); s.type = 'module'; s.src = `https://static.cloudflareinsights.com/beacon.min.js?token=${encodeURIComponent(window.RUTA.vistas)}`; document.head.append(s); }
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
