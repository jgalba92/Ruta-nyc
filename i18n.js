// Idiomas. La app está escrita en español; aquí se cambia el texto justo antes de mostrarlo.
// Cada idioma es un archivo data/<código>.json: { "frase en español": "traducción" }. «{}» marca lo que cambia y «{n}» un número.
export const LANGS = { es: 'Español', en: 'English', pt: 'Português', fr: 'Français' };
const LOC = { es: 'es-CO', en: 'en-US', pt: 'pt-BR', fr: 'fr-FR' };
export let lang = 'es';
// estas solo se usan al final, porque calzan con casi cualquier texto
const LOOSE = ['{} ({n})', '{}: {}', '{} y {}'];
let D = null, P = [], Q = [], memo = new Map();
const day = iso => new Date(iso + 'T12:00:00Z'), F = {};
const intl = o => { const k = lang + JSON.stringify(o); return F[k] ||= new Intl.DateTimeFormat(LOC[lang], { ...o, timeZone: 'UTC' }); };
// «a» entre dos fechas u horas
export const range = (a, b) => `${a} ${{ en: 'to', fr: 'à' }[lang] || 'a'} ${b}`;
export const weekday = (iso, w = 'long') => intl({ weekday: w }).format(day(iso)).replace(/\.$/, '');
export const shortDate = iso => intl({ weekday: 'short', day: 'numeric', month: 'short' }).format(day(iso)).replace(/^(\p{L}+)\./u, '$1').replace(/\.$/, '');
export const firstLang = () => { let s; try { s = localStorage.getItem('ruta-nyc-lang'); } catch {} if (Object.hasOwn(LANGS, s ?? '')) return s; const b = (navigator.languages || [navigator.language || 'es']).map(x => x.slice(0, 2)); return Object.hasOwn(LANGS, b[0]) ? b[0] : 'en'; };
export async function setLang(l, save) {
  if (!Object.hasOwn(LANGS, l)) l = 'es';
  const d = l === 'es' ? null : await fetch(`data/${l}.json`).then(r => { if (!r.ok) throw 0; return r.json(); });
  lang = l; D = d; memo = new Map(); document.documentElement.lang = l; if (save) try { localStorage.setItem('ruta-nyc-lang', l); } catch {}
  D = d && new Map(Object.entries(d));
  const rx = E => E.filter(([k]) => k.includes('{')).map(([k, v]) => [new RegExp('^' + k.split(/(\{n?\})/).map(x => x === '{}' ? '(.+?)' : x === '{n}' ? '([\\d.,]+)' : x.replace(/[.*+?^$()|[\]\\]/g, '\\$&')).join('') + '$', 's'), v]);
  P = d ? rx(Object.entries(d).filter(([k]) => !LOOSE.includes(k))) : []; Q = d ? rx(Object.entries(d).filter(([k]) => LOOSE.includes(k))) : [];
}
export function tr(s) {
  if (!D || !s) return s; const c = memo.get(s); if (c != null) return c;
  let o = one(s); if (o == null) { o = parts(s); if (o === s) o = pat(s, Q) ?? s; } if (memo.size > 6000) memo.clear(); memo.set(s, o); return o;
}
function one(s) {
  if (D.has(s)) return D.get(s);
  if (s.endsWith('.') && D.has(s.slice(0, -1))) return D.get(s.slice(0, -1)) + '.';
  return pat(s, P);
}
function pat(s, L) {
  for (const [re, v] of L) { const m = re.exec(s); if (m) { let i = 1; return v.replace(/\{(\d?)n?\}/g, (_, n) => tr(m[n ? +n : i++])); } }
  return null;
}
// sin frase exacta: prueba por partes, porque varias líneas se arman uniendo datos con puntos o comas
function parts(s) { for (const sep of ['. ', ', ']) if (s.includes(sep)) { const a = s.split(sep), b = a.map(x => x ? tr(x) : x); if (b.some((x, i) => x !== a[i])) return b.join(sep); } return s; }
const ATTR = ['placeholder', 'aria-label', 'title', 'alt'], done = new WeakMap();
const text = n => { const v = n.nodeValue; if (!v.trim() || done.get(n) === v || n.parentElement?.closest('[data-raw],textarea,script,style')) return; const [, a, b, c] = /^(\s*)(.*?)(\s*)$/s.exec(v), o = a + tr(b.replace(/\s*\n\s*/g, ' ')) + c; done.set(n, o); if (o !== v) n.nodeValue = o; };
const attrs = e => { for (const k of ATTR) if (e.hasAttribute?.(k)) { const v = e.getAttribute(k), o = tr(v); if (o !== v) e.setAttribute(k, o); } };
const walk = r => { if (r.nodeType === 3) return text(r); if (r.nodeType !== 1) return; attrs(r); const w = document.createTreeWalker(r, 5); while (w.nextNode()) w.currentNode.nodeType === 3 ? text(w.currentNode) : attrs(w.currentNode); };
export function watch() {
  walk(document.body);
  new MutationObserver(L => { if (!D) return; for (const m of L) m.type === 'childList' ? m.addedNodes.forEach(walk) : m.type === 'attributes' ? attrs(m.target) : text(m.target); }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
}
