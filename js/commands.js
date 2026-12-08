// DEMIURGO – esecuzione dei comandi sul modello
// ctx: { yaw (rad, direzione di vista), io: {salva, esporta, carica}, griglia(), aiuto() }
import { DEF, START } from './config.js';
import { HELP } from './parser.js';

const R = d => d * Math.PI / 180;
const r2 = v => Math.round(v * 100) / 100;
const dirOf = a => ({ x: Math.cos(R(a)), z: Math.sin(R(a)) });   // heading -> versore XZ
const leftOf = a => ({ x: Math.sin(R(a)), z: -Math.cos(R(a)) }); // perpendicolare a sinistra

class CmdError extends Error {}
const fail = m => { throw new CmdError(m); };

// direzione relativa alla vista (yaw arrotondato a 90°)
function viewDir(dir, yaw = 0) {
  const y = Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2);
  const fwd = { x: -Math.sin(y), z: -Math.cos(y) };
  const right = { x: Math.cos(y), z: -Math.sin(y) };
  switch (dir) {
    case 'avanti': return { ...fwd, y: 0 };
    case 'indietro': return { x: -fwd.x, z: -fwd.z, y: 0 };
    case 'sinistra': return { x: -right.x, z: -right.z, y: 0 };
    case 'su': return { x: 0, z: 0, y: 1 };
    case 'giu': return { x: 0, z: 0, y: -1 };
    default: return { ...right, y: 0 };
  }
}

// ingombro in pianta dei muri (asse-allineato)
function wallsBBox(model) {
  const walls = model.elements.filter(e => e.type === 'muro');
  if (!walls.length) return null;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, top = -Infinity, base = Infinity;
  for (const w of walls) {
    const d = dirOf(w.angle), l = leftOf(w.angle), h = w.t / 2;
    for (const s of [h, w.length + h]) {
      for (const p of [-h, h]) {
        const x = w.x + d.x * s + l.x * p, z = w.z + d.z * s + l.z * p;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
      }
    }
    top = Math.max(top, w.base + w.h);
    base = Math.min(base, w.base);
  }
  return { cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, w: maxX - minX, d: maxZ - minZ, top, base };
}

function addWall(model, L, H) {
  const c = model.cursor;
  const w = model.add({
    type: 'muro', x: c.x, z: c.z, base: c.base, angle: c.heading,
    length: L, h: H, t: model.defaults.t, openings: [],
  });
  const d = dirOf(c.heading);
  c.x += d.x * L; c.z += d.z * L;
  return w;
}

// rettangolo dal cursore: lato a lungo la direzione, lato b verso sinistra
function rectFromCursor(model, a, b) {
  const c = model.cursor, d = dirOf(c.heading), l = leftOf(c.heading);
  return { x: c.x + d.x * a / 2 + l.x * b / 2, z: c.z + d.z * a / 2 + l.z * b / 2, angle: c.heading };
}

// inserimento aperture
function addOpening(model, kind, cmd) {
  const sel = model.selected();
  const wall = (sel && sel.type === 'muro') ? sel : model.last('muro');
  if (!wall) fail('Nessun muro su cui aprire');
  const D = kind === 'porta' ? DEF.door : DEF.window;
  const w = cmd.nums[0] ?? D.w, h = cmd.nums[1] ?? D.h;
  const sill = kind === 'porta' ? 0 : (cmd.p.sill ?? D.sill);
  const g = DEF.minGap;
  const usable = wall.length - wall.t;   // l'ultimo tratto (spessore) è l'angolo con il muro successivo

  if (sill + h > wall.h - g) fail(`Apertura troppo alta per il muro (h ${r2(wall.h)} m)`);

  // intervalli occupati
  const occ = wall.openings.map(o => [o.x - g, o.x + o.w + g]).sort((p, q) => p[0] - q[0]);
  let x;
  if (cmd.p.at != null) {
    x = cmd.p.at;
  } else if (!occ.length) {
    x = (usable - w) / 2;
  } else {
    // centro dello spazio libero più ampio
    let best = null, prev = g;
    for (const [s, e] of [...occ, [usable - g, usable]]) {
      if (s - prev >= w && (!best || s - prev > best[1] - best[0])) best = [prev, s];
      prev = Math.max(prev, e);
    }
    if (!best) fail('Nessuno spazio libero sul muro');
    x = (best[0] + best[1] - w) / 2;
  }
  if (x < g || x + w > usable - g) fail('L\'apertura esce dal muro');
  if (occ.some(([s, e]) => x < e && x + w > s)) fail('Si sovrappone a un\'altra apertura');

  model.checkpoint();
  wall.openings.push({ type: kind, x: r2(x), w, h, sill });
  model.selectedId = wall.id;
  return `${kind} ${w} x ${h} m a ${r2(x)} m dall'inizio del muro`;
}

function describe(e) {
  if (!e) return 'Nessun elemento selezionato';
  switch (e.type) {
    case 'muro': return `Muro #${e.id}: L ${r2(e.length)} H ${r2(e.h)} sp ${r2(e.t)} m, ${e.openings.length} aperture, quota ${r2(e.base)}`;
    case 'solaio': return `Solaio #${e.id}: ${r2(e.w)} x ${r2(e.d)} sp ${r2(e.t)} m, estradosso ${r2(e.top)}`;
    case 'blocco': return `Blocco #${e.id}: ${r2(e.w)} x ${r2(e.d)} x ${r2(e.h)} m`;
    case 'tetto': return `Tetto #${e.id} ${e.kind}: ${r2(e.w)} x ${r2(e.d)} m, pendenza ${e.pitch}°`;
    default: return `#${e.id}`;
  }
}

function needSel(model) {
  const s = model.selected();
  if (!s) fail('Seleziona prima un elemento');
  return s;
}

export function execute(model, cmd, ctx = {}) {
  if (cmd.error) fail(cmd.error);
  const n = cmd.nums, c = model.cursor;

  switch (cmd.cmd) {
    case 'muro': {
      if (n[0] == null) fail('Serve la lunghezza: "muro 5"');
      const H = n[1] ?? cmd.p.h ?? model.defaults.h;
      model.checkpoint();
      addWall(model, n[0], H);
      return `Muro ${n[0]} x ${H} m`;
    }
    case 'stanza': {
      if (n[0] == null || n[1] == null) fail('Serve "stanza 5 per 4"');
      const H = n[2] ?? cmd.p.h ?? model.defaults.h;
      model.checkpoint();
      const start = { ...c };
      for (const L of [n[0], n[1], n[0], n[1]]) { addWall(model, L, H); c.heading -= 90; }
      Object.assign(c, start);
      return `Stanza ${n[0]} x ${n[1]} x ${H} m`;
    }
    case 'solaio': {
      const t = cmd.p.t ?? DEF.slabThickness;
      let el;
      if (n[0] != null && n[1] != null) {
        el = { ...rectFromCursor(model, n[0], n[1]), w: n[0], d: n[1], top: c.base };
      } else {
        const b = wallsBBox(model);
        if (!b) fail('Nessun muro: indica le misure, "solaio 6 per 4"');
        const top = (cmd.dir === 'su') ? b.top + t : b.base;
        el = { x: b.cx, z: b.cz, angle: 0, w: b.w, d: b.d, top };
      }
      model.checkpoint();
      model.add({ type: 'solaio', ...el, t });
      return `Solaio ${r2(el.w)} x ${r2(el.d)} m`;
    }
    case 'blocco': {
      if (n[0] == null || n[1] == null) fail('Serve "blocco 4 per 4 per 9"');
      const h = n[2] ?? cmd.p.h ?? DEF.blockHeight;
      model.checkpoint();
      model.add({ type: 'blocco', ...rectFromCursor(model, n[0], n[1]), base: c.base, w: n[0], d: n[1], h });
      return `Blocco ${n[0]} x ${n[1]} x ${h} m`;
    }
    case 'porta': return addOpening(model, 'porta', cmd);
    case 'finestra': return addOpening(model, 'finestra', cmd);
    case 'tetto': {
      const b = wallsBBox(model);
      if (!b) fail('Nessun muro da coprire');
      const kind = cmd.flags.has('piano') ? 'piano' : 'falde';
      const pitch = cmd.p.pitch ?? n[0] ?? DEF.roof.pitch;
      if (kind === 'falde' && (pitch <= 0 || pitch >= 75)) fail('Pendenza fuori campo (1-74°)');
      model.checkpoint();
      model.add({
        type: 'tetto', kind, x: b.cx, z: b.cz, angle: 0, w: b.w, d: b.d, base: b.top,
        pitch, overhang: cmd.p.overhang ?? DEF.roof.overhang,
      });
      return `Tetto ${kind}${kind === 'falde' ? ' ' + pitch + '°' : ''}`;
    }
    case 'gira': {
      const a = n[0] ?? 90;
      model.checkpoint();
      if (cmd.dir === 'indietro') c.heading += 180;
      else c.heading += (cmd.dir === 'sinistra' ? -a : a);
      c.heading = ((c.heading % 360) + 360) % 360;
      return `Direzione ${c.heading}°`;
    }
    case 'salta': {
      const L = n[0] ?? 1;
      model.checkpoint();
      const v = cmd.dir ? viewDir(cmd.dir, ctx.yaw) : { ...dirOf(c.heading), y: 0 };
      c.x += v.x * L; c.z += v.z * L; c.base += (v.y || 0) * L;
      return `Cursore spostato di ${L} m`;
    }
    case 'origine': {
      model.checkpoint();
      Object.assign(c, { ...START, base: c.base });
      return 'Cursore all\'origine';
    }
    case 'livello': {
      let b = n[0];
      if (b == null && cmd.dir === 'su') b = c.base + model.defaults.h;
      if (b == null && cmd.dir === 'giu') b = Math.max(0, c.base - model.defaults.h);
      if (b == null) fail('Serve la quota: "livello 3"');
      model.checkpoint();
      c.base = b;
      return `Livello di lavoro ${r2(b)} m`;
    }
    case 'seleziona': {
      const els = model.elements;
      if (cmd.flags.has('nessuno')) { model.selectedId = null; return 'Selezione annullata'; }
      if (!els.length) fail('Scena vuota');
      let i = els.findIndex(e => e.id === model.selectedId);
      if (cmd.flags.has('prossimo')) i = (i + 1) % els.length;
      else if (cmd.flags.has('precedente')) i = (i - 1 + els.length) % els.length;
      else i = els.length - 1;
      model.selectedId = els[i].id;
      return describe(els[i]);
    }
    case 'sposta': {
      const s = needSel(model);
      if (n[0] == null) fail('Serve la distanza: "sposta destra 2"');
      const v = viewDir(cmd.dir || 'destra', ctx.yaw);
      model.checkpoint();
      s.x += v.x * n[0]; s.z += v.z * n[0];
      if (v.y) { if (s.type === 'solaio') s.top += v.y * n[0]; else s.base += v.y * n[0]; }
      return `Spostato di ${n[0]} m`;
    }
    case 'ruota': {
      const s = needSel(model);
      const a = n[0] ?? 90;
      model.checkpoint();
      s.angle = (((s.angle + (cmd.dir === 'sinistra' ? -a : a)) % 360) + 360) % 360;
      return `Ruotato a ${s.angle}°`;
    }
    case 'alza': case 'abbassa': {
      const s = needSel(model);
      if (n[0] == null) fail('Serve il valore: "alza 0.5"');
      if (!('h' in s)) fail('Elemento senza altezza');
      const nh = s.h + (cmd.cmd === 'alza' ? n[0] : -n[0]);
      if (nh < 0.2) fail('Altezza troppo bassa');
      if (s.openings && s.openings.some(o => o.sill + o.h > nh - DEF.minGap)) fail('Le aperture non ci stanno più');
      model.checkpoint();
      s.h = nh;
      return `Altezza ${r2(nh)} m`;
    }
    case 'allunga': case 'accorcia': {
      const s = needSel(model);
      if (n[0] == null) fail('Serve il valore: "allunga 1"');
      const k = cmd.cmd === 'allunga' ? n[0] : -n[0];
      const key = s.type === 'muro' ? 'length' : 'w';
      const nv = s[key] + k;
      if (nv < 0.2) fail('Dimensione troppo piccola');
      if (s.openings && s.openings.some(o => o.x + o.w > nv - s.t - DEF.minGap)) fail('Le aperture non ci stanno più');
      model.checkpoint();
      s[key] = nv;
      return `Lunghezza ${r2(nv)} m`;
    }
    case 'spessore': {
      if (n[0] == null) fail('Serve il valore: "spessore 0.2"');
      const s = model.selected();
      model.checkpoint();
      if (s && ('t' in s)) { s.t = n[0]; return `Spessore elemento ${n[0]} m`; }
      model.defaults.t = n[0];
      return `Spessore muri predefinito ${n[0]} m`;
    }
    case 'copia': {
      const s = needSel(model);
      const v = viewDir(cmd.dir || 'destra', ctx.yaw);
      const d = n[0] ?? DEF.copyOffset;
      model.checkpoint();
      const cp = JSON.parse(JSON.stringify(s));
      cp.x += v.x * d; cp.z += v.z * d;
      if (v.y) { if (cp.type === 'solaio') cp.top += v.y * d; else cp.base += v.y * d; }
      model.add(cp);
      return `Copia #${cp.id}`;
    }
    case 'cancella': {
      if (cmd.flags.has('tutto')) { model.checkpoint(); model.reset(); return 'Scena svuotata'; }
      const s = model.selected() || model.last();
      if (!s) fail('Niente da cancellare');
      model.checkpoint();
      model.remove(s.id);
      return `Cancellato #${s.id}`;
    }
    case 'pulisci': {
      if (!cmd.flags.has('tutto')) fail('Per sicurezza: "pulisci tutto"');
      model.checkpoint(); model.reset();
      return 'Scena svuotata';
    }
    case 'annulla': return model.undo() ? 'Annullato' : 'Niente da annullare';
    case 'rifai': return model.redo() ? 'Ripristinato' : 'Niente da ripristinare';
    case 'misura': return describe(model.selected());
    case 'salva': return ctx.io?.salva() ?? 'Salvataggio non disponibile';
    case 'esporta': return ctx.io?.esporta(cmd.flags.has('json') ? 'json' : 'glb') ?? 'Export non disponibile';
    case 'carica': return ctx.io?.carica() ?? 'Caricamento non disponibile';
    case 'griglia': return ctx.griglia?.() ?? 'Griglia';
    case 'aiuto': ctx.aiuto?.(HELP); return 'Comandi';
    default: fail('Comando non gestito');
  }
}

export { CmdError };
