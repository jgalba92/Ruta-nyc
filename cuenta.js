// Cuenta opcional: guarda los viajes que la persona elige y los mantiene iguales en sus teléfonos.
// El teléfono manda: todo funciona sin internet y se pone al día al volver la señal. Nunca se pisa un cambio:
// si el mismo viaje se editó en dos teléfonos a la vez, quedan las dos versiones.
const KEY = 'ruta-nyc-cuenta';
// huella corta para saber si un viaje cambió desde la última vez que se guardó
const huella = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
const H = t => huella(JSON.stringify(t));

export class Cuenta {
  // o: { trips(), clean(viaje), put(id, viaje), drop(id), copy(viaje), idle(), say(texto), draw() }
  constructor(o) { this.o = o; this.estado = ''; this.vencida = false; try { this.d = JSON.parse(localStorage.getItem(KEY)); } catch {} if (!this.d?.id || typeof this.d.sync !== 'object' || !Array.isArray(this.d.fuera)) this.d = null; }
  get activa() { return !!this.d && !this.vencida; }
  save() { try { this.d ? localStorage.setItem(KEY, JSON.stringify(this.d)) : localStorage.removeItem(KEY); } catch {} }
  async api(p, m = 'GET', b) { const r = await fetch(`api${p}`, { method: m, cache: 'no-store', ...(m === 'GET' ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(b || {}) }) }); return { s: r.status, j: await r.json().catch(() => ({})) }; }
  esta(id) { return this.activa && own(this.d.sync, id); }

  // al volver de Google o al abrir la app. Devuelve los viajes de este teléfono que todavía no están en la cuenta
  async entrar(c) {
    if (this.d?.id !== c.id) this.d = { id: c.id, correo: c.correo, sync: {}, fuera: [] }; this.d.correo = c.correo; this.vencida = false;
    const r = await this.api('/viajes'); if (r.s !== 200) throw new Error('viajes'); const far = new Set(r.j.viajes.filter(x => !x.x).map(x => x.id));
    this.d.fuera = Object.keys(this.o.trips()).filter(id => !far.has(id) && !own(this.d.sync, id)); this.save(); this.sync(); return this.d.fuera;
  }
  async revisar() { if (!this.d) return; try { const r = await this.api('/cuenta'); if (r.s === 200) { if (r.j.cuenta?.id === this.d.id) { this.d.correo = r.j.cuenta.correo; return void this.sync(); } this.vence(); } } catch { this.estado = 'sinred'; } }
  vence() { this.vencida = true; this.estado = ''; this.o.draw(); }
  subirTambien(ids) { this.d.fuera = this.d.fuera.filter(x => !ids.includes(x)); this.save(); return this.sync(); }

  touch() { if (!this.activa) return; clearTimeout(this.k); this.k = setTimeout(() => this.sync(), 2000); }
  async sync(vuelta = 0) {
    if (!this.activa) return false; if (this.busy) { this.again = true; return false; } if (!navigator.onLine) { this.estado = 'sinred'; return false; }
    this.busy = true; this.estado ||= 'va'; this.again = false; this.espera = false; let bien = false;
    try {
      const r = await this.api('/viajes'); if (r.s === 401) this.vence(); else if (r.s !== 200) throw 0; else {
        const far = new Map(r.j.viajes.map(x => [x.id, x]));
        for (const id of new Set([...Object.keys(this.o.trips()), ...far.keys(), ...Object.keys(this.d.sync)])) { if (!this.activa) break; await this.uno(id, far.get(id)); }
        this.d.fuera = this.d.fuera.filter(id => own(this.o.trips(), id)); this.estado = this.espera ? this.estado : 'ok'; bien = true;
      }
    } catch { this.estado = navigator.onLine ? 'error' : 'sinred'; } finally { this.busy = false; if (this.d) this.save(); this.o.draw(); }
    if (this.again && vuelta < 4) return this.sync(vuelta + 1); if (this.espera) { clearTimeout(this.k); this.k = setTimeout(() => this.sync(), 4000); } return bien;
  }
  // ¿hay algo de este teléfono que la cuenta todavía no tenga?
  falta() { const T = this.o.trips(); return Object.keys(T).some(id => !this.d.fuera.includes(id) && this.d.sync[id]?.h !== H(T[id])); }
  async alDia() { for (let i = 0; i < 20 && navigator.onLine && this.activa; i++) { if (!this.busy && await this.sync() && !this.falta()) return true; if (this.estado === 'error') break; await new Promise(r => setTimeout(r, 300)); } return false; }
  // t: el viaje aquí. s: lo último que quedó igual en los dos lados. f: lo que hay en la cuenta
  async uno(id, f) {
    if (this.d.fuera.includes(id)) return; const T = this.o.trips(), t = own(T, id) ? T[id] : null, s = own(this.d.sync, id) ? this.d.sync[id] : null;
    if (!t) { if (!f || f.x) return void delete this.d.sync[id]; if (!s || s.v !== f.v) return this.bajar(id, null); const r = await this.api(`/viajes/${id}`, 'DELETE', { base: f.v }); if (r.s === 200) delete this.d.sync[id]; else this.again = true; return; }
    const h = H(t), nuevo = !s || s.h !== h; if (!f) return this.subir(id, t, h, 0); if (s && s.v === f.v) return nuevo ? this.subir(id, t, h, f.v) : undefined;
    if (!f.x) return this.bajar(id, h, nuevo); if (nuevo) return this.subir(id, t, h, f.v); if (!this.o.idle()) return void (this.espera = true); this.o.drop(id); delete this.d.sync[id];
  }
  async subir(id, t, h, base) {
    const r = await this.api(`/viajes/${id}`, 'PUT', { base, viaje: t }); if (r.s === 200) { this.d.sync[id] = { v: r.j.v, h }; const x = this.o.trips()[id]; if (x && H(x) !== h) this.again = true; }
    else if (r.s === 409 || r.s === 404) this.again = true; else if (r.s === 401) this.vence(); else if (r.s === 403 || r.s === 413) { this.d.fuera.push(id); this.o.say(r.s === 413 ? `${t.name} es muy grande y queda solo en este teléfono` : 'Tu cuenta ya tiene 40 viajes. Este queda solo en este teléfono'); } else throw 0;
  }
  async bajar(id, h, nuevo) {
    if (!this.o.idle()) return void (this.espera = true); // hay algo abierto en la pantalla: se espera para no moverle nada a la persona
    const r = await this.api(`/viajes/${id}`); if (r.s !== 200 || !r.j.viaje) return void (this.again = true); let v; try { v = this.o.clean(r.j.viaje); } catch { return; } if (v.id !== id) return;
    if (!this.o.idle()) return void (this.espera = true); const t = this.o.trips()[id]; if ((t ? H(t) : null) !== h) return void (this.again = true); // cambió mientras llegaba
    if (t && nuevo && H(this.o.clean(JSON.parse(JSON.stringify(t)))) !== H(v)) { this.o.copy(t); this.o.say(`${t.name} también cambió en otro teléfono. Quedaron las dos versiones`); this.again = true; }
    this.o.put(id, v); this.d.sync[id] = { v: r.j.v, h: H(this.o.trips()[id]) };
  }

  async salir({ todos = false, quitar = false } = {}) {
    if (quitar && this.activa && !await this.alDia()) return false; // si falta algo por guardar, no se quita nada
    const mios = Object.keys(this.d?.sync || {}); clearTimeout(this.k); if ((await this.api('/cuenta/salir', 'POST', { todos })).s !== 200) return false; this.d = null; this.vencida = false; this.save(); if (quitar) mios.forEach(id => this.o.drop(id)); this.o.draw(); return true;
  }
  async borrar() { const r = await this.api('/cuenta/borrar', 'POST', { confirmo: this.d.correo }); if (r.s !== 200) return false; this.d = null; this.save(); this.o.draw(); return true; }
}
const own = (o, k) => Object.hasOwn(o, k);
