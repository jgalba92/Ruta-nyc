// Lo que comparten los mensajes y las cuentas
const HEAD = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; frame-ancestors 'none'", 'referrer-policy': 'no-referrer', 'strict-transport-security': 'max-age=31536000; includeSubDomains', 'cross-origin-resource-policy': 'same-origin' };
export const json = (o, status = 200) => { const r = new Response(JSON.stringify(o), { status, headers: HEAD }); r.codigo = o.error; return r; }; // codigo lo lee la vigilancia
// de dónde viene, solo para limitar la velocidad. En IPv6 una casa tiene millones de direcciones, así que cuenta su red (/64)
export function red(req) { const ip = req.headers.get('cf-connecting-ip') || 'x'; if (!ip.includes(':')) return ip; const [a, b] = ip.split('::'), A = a.split(':').filter(Boolean), B = (b || '').split(':').filter(Boolean); return [...A, ...Array(Math.max(0, 8 - A.length - B.length)).fill('0'), ...B].slice(0, 4).join(':'); }
export const mismoSitio = (req, url) => req.headers.get('origin') === url.origin;
export async function leer(req, max) { // corta apenas pasa el tamaño, sin confiar en lo que diga el encabezado
  const r = req.body?.getReader(); if (!r) return ''; let n = 0; const L = [];
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { await r.cancel(); return null; } L.push(value); }
  const b = new Uint8Array(n); let i = 0; for (const x of L) { b.set(x, i); i += x.length; } return new TextDecoder().decode(b);
}
