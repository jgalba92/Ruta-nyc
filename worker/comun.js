// Lo que comparten los mensajes y las cuentas
const HEAD = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; frame-ancestors 'none'", 'referrer-policy': 'no-referrer' };
export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: HEAD });
export const mismoSitio = (req, url) => req.headers.get('origin') === url.origin;
export async function leer(req, max) { // corta apenas pasa el tamaño, sin confiar en lo que diga el encabezado
  const r = req.body?.getReader(); if (!r) return ''; let n = 0; const L = [];
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { await r.cancel(); return null; } L.push(value); }
  const b = new Uint8Array(n); let i = 0; for (const x of L) { b.set(x, i); i += x.length; } return new TextDecoder().decode(b);
}
