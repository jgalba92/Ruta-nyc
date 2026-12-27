// Mapa base vectorial de OpenFreeMap (datos de OpenStreetMap) pintado con los colores de la app.
const LIGHT = { land: '#f3f4ef', res: '#eeefe9', park: '#cde2c1', wood: '#bfd8b3', water: '#a6cfe4', wline: '#8fc0da', bld: '#e3e6df', bldo: '#d5d9d0', minor: '#ffffff', major: '#ffffff', majorc: '#d9ddd3', mway: '#fff7ec', mwayc: '#e4d8c4', rail: '#c5ccd0', path: '#e2e5dc', air: '#e6e9ee', text: '#44546b', textw: '#3a7295', halo: '#ffffff' };
const DARK = { land: '#16243c', res: '#182742', park: '#1c3d3c', wood: '#1a3735', water: '#0a1424', wline: '#0f1d33', bld: '#1e2e4b', bldo: '#253858', minor: '#273b5c', major: '#344b72', majorc: '#14203a', mway: '#5b5a68', mwayc: '#1a2743', rail: '#33456a', path: '#22344f', air: '#1d2c47', text: '#b4c4dc', textw: '#7fa8c9', halo: '#101b2e' };
let src;
export async function mapStyle(dark) {
  src ||= await fetch('data/map-style.json').then(r => r.json());
  const s = structuredClone(src), c = dark ? DARK : LIGHT;
  for (const l of s.layers) {
    const id = l.id, p = l.paint ||= {};
    if (l.type === 'background') p['background-color'] = c.land;
    else if (l.type === 'symbol') { if (/shield/.test(id)) continue; p['text-color'] = /water/.test(id) ? c.textw : c.text; p['text-halo-color'] = c.halo; p['text-halo-width'] = 1.3; }
    else if (l.type === 'fill') { p['fill-color'] = /^park/.test(id) ? c.park : /wood/.test(id) ? c.wood : /water/.test(id) ? c.water : /building/.test(id) ? c.bld : /residential/.test(id) ? c.res : /aeroway/.test(id) ? c.air : c.land; if (/building/.test(id)) p['fill-outline-color'] = c.bldo; if (/^park/.test(id)) delete p['fill-pattern']; }
    else if (l.type === 'line') p['line-color'] = /waterway/.test(id) ? c.wline : /motorway.*casing/.test(id) ? c.mwayc : /motorway/.test(id) ? c.mway : /casing/.test(id) ? c.majorc : /major/.test(id) ? c.major : /minor/.test(id) ? c.minor : /path/.test(id) ? c.path : /rail/.test(id) ? c.rail : /aeroway/.test(id) ? c.air : /pier/.test(id) ? c.land : c.minor;
  }
  return s;
}
