// Skyline de Nueva York en teselas, como los mosaicos de las estaciones del metro.
const SKY = ['#16305f', '#1a3b75', '#21508c', '#3b77a5', '#7fadb9', '#d2c0a8', '#f3b88f', '#f9d3a3'];
const rnd = s => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const RGB = SKY.map(hex), INK = hex('#11203d'), BACK = hex('#3f6d97');

// perfil de cada edificio: ancho por fila, de la punta a la base
const step = (...p) => H => { const o = []; for (const [w, n] of p) for (let i = 0; i < n && o.length < H; i++) o.push(w); while (o.length < H) o.push(p.at(-1)[0]); return o; };
const B = {
  esb: step([1, 2], [3, 1], [5, 3], [7, 1e3]), chr: step([1, 2], [3, 2], [5, 1e3]), wtc: step([1, 2], [3, 3], [5, 1e3]),
  van: step([1, 1], [2, 2], [4, 2], [5, 1e3]), tank: step([1, 1], [3, 2], [-3, 1], [6, 1e3]), f4: step([4, 1e3]), f5: step([5, 1e3]), f7: step([7, 1e3]), st: step([4, 2], [7, 1e3])
};
const ORDER = [['f5', .42], ['wtc', 1], ['f4', .55], ['tank', .5], ['st', .62], ['esb', 1], ['f5', .5], ['f4', .7], ['chr', .9], ['tank', .46], ['van', .96], ['f7', .5], ['f4', .66], ['tank', .55], ['f5', .38], ['st', .7]];

export function grid(cols, rows, hmax, { bridge = true, far = true, seed = 7 } = {}) {
  const g = Array.from({ length: rows }, () => new Uint8Array(cols)), R = rnd(seed), set = (x, y, v) => { if (x >= 0 && x < cols && y >= 0 && y < rows) g[y][x] = v; };
  if (far) for (let x = 0; x < cols;) { const w = 3 + Math.floor(R() * 4), H = Math.round(hmax * (.3 + R() * .42)); for (let c = 0; c < w; c++) for (let y = 0; y < H; y++) set(x + c, rows - 1 - y, 1); x += w; }
  let x = 0;
  if (bridge) {
    const H = Math.max(5, Math.round(hmax * .72)), deck = rows - 3, a = 5, b = 18, top = rows - H;
    for (let c = 0; c < 25; c++) for (let y = 0; y < rows; y++) g[y][c] = 0;
    for (const t of [a, b]) for (let y = top; y < rows; y++) for (let k = 0; k < 3; k++) if (!(k === 1 && y > top + 1 && y < deck)) set(t + k, y, 2);
    for (let c = 0; c < 25; c++) {
      set(c, deck, 2);
      const m = (a + b + 2) / 2, y = c < a ? top + (a - c) * (deck - top) / 6 : c > b + 2 ? top + (c - b - 2) * (deck - top) / 6 : top + (1 - ((c - m) / ((b - a) / 2)) ** 2) * (deck - top - 1);
      if (y < deck) set(c, Math.max(top, Math.round(y)), 2);
    }
    x = 25;
  }
  for (let i = 0; x < cols; i++) {
    const [k, h] = ORDER[i % ORDER.length], H = Math.max(3, Math.round(hmax * h)), P = B[k](H), W = Math.max(...P.map(Math.abs)), x0 = x;
    P.forEach((w, r) => { const y = rows - H + r, n = Math.abs(w), off = Math.floor((W - n) / 2); for (let c = 0; c < n; c++) { if (w < 0 && c === 1) continue; set(x0 + off + c, y, r > 2 && n > 3 && (c + 1) % 2 === 0 && c < n - 1 && y < rows - 1 && R() < .42 ? 3 : 2); } });
    x += W + (i % 3 === 1 ? 1 : 0);
  }
  for (let c = 0; c < cols; c++) g[rows - 1][c] = 2;
  return g;
}

export function paint(cv, o = {}) {
  const w = o.w || cv.clientWidth, h = o.h || cv.clientHeight; if (!w || !h) return;
  const dpr = o.dpr || Math.min(3, devicePixelRatio || 1), S = o.tile || 6, cols = Math.ceil(w / S), rows = Math.ceil(h / S), hmax = o.hmax || Math.round(rows * .4), hold = o.hold ?? .55;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const x = cv.getContext('2d'), R = rnd(o.seed || 11), G = grid(cols, rows, hmax, o); x.scale(dpr, dpr); x.fillStyle = '#122a55'; x.fillRect(0, 0, w, h);
  const gap = S > 10 ? 1.5 : 1, oy = h - rows * S;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const v = G[r][c]; let k;
    if (!v) { const y = (r + (R() - .5) * 1.4) / (rows - 1), t = y < hold ? Math.max(0, y) / hold * 2 : 2 + (y - hold) / (1 - hold) * 5.4, i = Math.min(6, Math.floor(t)); k = mix(RGB[i], RGB[i + 1], Math.min(1, t - i)); const fl = R(); if (o.snow && fl < .03 && oy + r * S > (o.clear || 0)) k = mix(k, [255, 255, 255], .38); }
    else k = v === 1 ? BACK : v === 3 ? (R() < .3 ? [255, 238, 196] : [249, 208, 112]) : INK;
    const j = (R() - .5) * (v === 3 ? 10 : v ? 12 : 15);
    x.fillStyle = `rgb(${k.map(q => Math.max(0, Math.min(255, Math.round(q + j)))).join()})`; x.fillRect(c * S, oy + r * S, S - gap, S - gap);
  }
}
