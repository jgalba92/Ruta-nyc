// Perfil: los viajes viven en la cuenta de la persona. El teléfono solo lleva una copia mientras la sesión está abierta,
// para que la app sirva sin internet, y la borra al salir. Un viaje puede tener varias personas.
// Nunca se pisa un cambio: si dos teléfonos editan a la vez se unen los cambios, y si tocaron lo mismo quedan las dos versiones.
const KEY = 'ruta-nyc-cuenta';
const own = (o, k) => Object.hasOwn(o, k), copia = o => JSON.parse(JSON.stringify(o)), ajeno = id => id.startsWith('c_');
const texto = t => JSON.stringify(t, (k, v) => k === 'id' ? undefined : v), igual = (a, b) => texto(a) === texto(b); // los números internos de las paradas no cuentan
// huella corta para saber si un viaje cambió desde la última vez que se guardó
const huella = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
const H = t => huella(texto(t));

// une dos versiones que salieron de la misma (b). Devuelve null si las dos cambiaron lo mismo de forma distinta
const elegir = (b, m, t) => igual(m, b) || igual(m, t) ? [t] : igual(t, b) ? [m] : null;
const campos = (b, m, t, otro) => { const r = {}; for (const k of new Set([...Object.keys(t), ...Object.keys(m)])) { const x = otro?.(k) || elegir(b[k], m[k], t[k]); if (!x) return null; if (x[0] !== undefined) r[k] = x[0]; } return r; };
export function unir(b, m, t) {
  return campos(b, m, t, k => {
    if (k === 'id') return [t.id]; if (k === 'ok') return [m.ok ?? t.ok];
    // imperdibles: lo que cada uno agregó o quitó
    if (k === 'saved') { const has = (L, s) => L.some(x => igual(x, s)); return [[...t.saved.filter(s => has(m.saved, s) || !has(b.saved, s)), ...m.saved.filter(s => !has(t.saved, s) && !has(b.saved, s))]]; }
    // cada día por separado, si las fechas no se movieron
    if (k === 'days' && b.start === m.start && b.start === t.start && b.days.length === m.days.length && b.days.length === t.days.length) { const D = b.days.map((d, i) => campos(d, m.days[i], t.days[i])); return D.every(Boolean) ? [D] : null; }
  });
}

export class Cuenta {
  // o: { trips(), clean(viaje), put(id, viaje), drop(id), copy(viaje), clear(), idle(), say(texto), draw() }
  constructor(o) { this.o = o; this.estado = ''; this.vencida = false; try { this.d = JSON.parse(localStorage.getItem(KEY)); } catch {} if (!this.d?.id || typeof this.d.sync !== 'object' || !Array.isArray(this.d.fuera) || !Array.isArray(this.d.quita)) this.d = null; }
  get activa() { return !!this.d && !this.vencida; }
  save() { try { this.d ? localStorage.setItem(KEY, JSON.stringify(this.d)) : localStorage.removeItem(KEY); } catch {} }
  async api(p, m = 'GET', b) { const r = await fetch(`api${p}`, { method: m, cache: 'no-store', ...(m === 'GET' ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(b || {}) }) }); return { s: r.status, j: await r.json().catch(() => ({})) }; }
  de(id) { return this.d && own(this.d.sync, id) ? this.d.sync[id] : null; } // { v, h, b, rol, de, n }
  mira(id) { return this.de(id)?.rol === 'mira'; }

  // al volver de Google: lo que haya en este teléfono pasa al perfil
  async entrar(c) { if (this.d?.id !== c.id) this.d = { id: c.id, correo: c.correo, sync: {}, fuera: [], quita: [] }; this.d.correo = c.correo; this.vencida = false; this.save(); this.o.moved(); await this.sync(); }
  async revisar() { if (!this.d) return; try { const r = await this.api('/cuenta'); if (r.s === 200) { if (r.j.cuenta?.id === this.d.id) { this.d.correo = r.j.cuenta.correo; return void this.sync(); } this.vence(r.j.cerrada); } } catch { this.estado = 'sinred'; } }
  // si la persona cerró la sesión desde otro teléfono, este quita su copia. Si solo venció, la conserva hasta que vuelva a entrar
  vence(cerrada) { this.estado = ''; if (cerrada) { this.d = null; this.vencida = false; this.save(); this.o.clear(); this.o.say('Tu sesión se cerró desde otro teléfono'); } else this.vencida = true; this.o.draw(); }
  // el viaje se quita del perfil. Solo así se borra: si falta en el teléfono por cualquier otra razón, se vuelve a bajar
  quitar(id) { if (this.activa && this.de(id) && !this.d.quita.includes(id)) { this.d.quita.push(id); this.save(); } }

  touch() { if (!this.activa) return; clearTimeout(this.k); this.k = setTimeout(() => this.sync(), 1500); }
  async sync(vuelta = 0) {
    if (!this.activa) return false; if (this.busy) { this.again = true; return false; } if (!navigator.onLine) { this.estado = 'sinred'; return false; }
    this.busy = true; this.estado ||= 'va'; this.again = false; this.espera = false; let bien = false;
    try {
      const r = await this.api('/viajes'); if (r.s === 401) this.vence(r.j.error === 'cerrada'); else if (r.s !== 200) throw 0; else {
        const far = new Map(r.j.viajes.map(x => [x.id, x]));
        for (const id of new Set([...Object.keys(this.o.trips()), ...far.keys(), ...Object.keys(this.d.sync)])) { if (!this.activa) break; await this.uno(id, far.get(id)); const s = this.de(id), f = far.get(id); if (s && f) { s.rol = f.rol; s.de = f.de; s.n = f.n; } }
        if (this.activa) { this.d.fuera = this.d.fuera.filter(id => own(this.o.trips(), id)); this.d.quita = this.d.quita.filter(id => own(this.d.sync, id)); this.estado = this.espera ? this.estado : 'ok'; bien = true; }
      }
    } catch { this.estado = navigator.onLine ? 'error' : 'sinred'; } finally { this.busy = false; if (this.d) this.save(); this.o.draw(); }
    if (this.again && vuelta < 5) return this.sync(vuelta + 1); if (this.espera) { clearTimeout(this.k); this.k = setTimeout(() => this.sync(), 4000); } return bien;
  }
  // ¿hay algo de este teléfono que el perfil todavía no tenga?
  falta() { const T = this.o.trips(); return Object.keys(T).some(id => !this.mira(id) && this.d.sync[id]?.h !== H(T[id])); }
  async alDia() { for (let i = 0; i < 20 && navigator.onLine && this.activa; i++) { if (!this.busy && await this.sync() && !this.falta()) return true; if (this.estado === 'error') break; await new Promise(r => setTimeout(r, 300)); } return false; }
  // t: el viaje aquí. s: lo último que quedó igual en los dos lados. f: lo que hay en el perfil
  async uno(id, f) {
    if (this.d.fuera.includes(id)) return; const T = this.o.trips(), t = own(T, id) ? T[id] : null, s = this.de(id), q = this.d.quita.includes(id);
    if (!t) { if (!f || f.x) return void delete this.d.sync[id]; if (!q) return this.bajar(id, null); const r = await this.api(`/viajes/${id}`, 'DELETE', { base: f.v }); if (r.s === 200) delete this.d.sync[id]; else this.again = true; return; }
    if (q) this.d.quita = this.d.quita.filter(x => x !== id); // deshizo el borrado
    const h = H(t), nuevo = !s || s.h !== h;
    if (!f && ajeno(id)) { if (!this.o.idle()) return void (this.espera = true); if (nuevo && s?.rol !== 'mira') this.o.copy(t); this.o.drop(id); delete this.d.sync[id]; return void this.o.say(`${t.name} ya no está compartido contigo`); }
    if (!f) return this.subir(id, t, h, 0); if (f.rol === 'mira' && nuevo) return this.bajar(id, h); if (s && s.v === f.v) return nuevo ? this.subir(id, t, h, f.v) : undefined;
    if (!f.x) return this.bajar(id, h, nuevo); if (nuevo) return this.subir(id, t, h, f.v); if (!this.o.idle()) return void (this.espera = true); this.o.drop(id); delete this.d.sync[id];
  }
  async subir(id, t, h, base) {
    const c = copia(t), r = await this.api(`/viajes/${id}`, 'PUT', { base, viaje: c }); if (r.s === 200) { this.d.sync[id] = { ...this.de(id), v: r.j.v, h, b: this.o.clean(c) }; const x = this.o.trips()[id]; if (x && H(x) !== h) this.again = true; }
    else if (r.s === 409 || r.s === 404 || r.j.error === 'mira') this.again = true; else if (r.s === 401) this.vence(r.j.error === 'cerrada'); else if (r.s === 403 || r.s === 413) { this.d.fuera.push(id); this.o.say(r.s === 413 ? `${t.name} es muy grande y no cabe en tu perfil` : 'Tu perfil ya tiene 40 viajes. Borra uno para guardar este'); } else throw 0;
  }
  async bajar(id, h, nuevo) {
    if (!this.o.idle()) return void (this.espera = true); // hay algo abierto en la pantalla: se espera para no moverle nada a la persona
    const r = await this.api(`/viajes/${id}`); if (r.s !== 200 || !r.j.viaje) return void (this.again = true); let v; try { v = this.o.clean(r.j.viaje); } catch { return; } if (v.id !== id) return;
    if (!this.o.idle()) return void (this.espera = true); const t = own(this.o.trips(), id) ? this.o.trips()[id] : null, s = this.de(id); if ((t ? H(t) : null) !== h) return void (this.again = true); // cambió mientras llegaba
    let x = v; if (t && nuevo) { const m = this.o.clean(copia(t)); if (!igual(m, v)) { const u = s?.b && unir(s.b, m, v); this.again = true; if (u) x = this.o.clean(u); else { this.o.copy(t); this.o.say(`${t.name} cambió en dos partes a la vez. Quedaron las dos versiones`); } } }
    this.o.put(id, x); this.d.sync[id] = { ...s, v: r.j.v, h: H(v), b: copia(v) };
  }

  async salir(todos) { // primero se asegura de que todo quedó en el perfil. Si falta algo, no borra nada
    if (this.activa && !await this.alDia()) return false; clearTimeout(this.k); if ((await this.api('/cuenta/salir', 'POST', { todos: !!todos })).s !== 200) return false; this.fin(); return true;
  }
  async borrar() { if ((await this.api('/cuenta/borrar', 'POST', { confirmo: this.d.correo })).s !== 200) return false; this.fin(); return true; }
  fin() { clearTimeout(this.k); this.d = null; this.vencida = false; this.save(); this.o.clear(); this.o.draw(); }
}
