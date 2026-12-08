// DEMIURGO – da elemento parametrico a geometria Three.js
import * as THREE from 'three';
import { COLORS } from './config.js';

const R = d => d * Math.PI / 180;

function mat(color, selected, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: 0.85, metalness: 0.0,
    emissive: selected ? COLORS.selected : 0x000000,
    emissiveIntensity: selected ? 0.55 : 0,
    ...extra,
  });
}

function buildWall(e, sel) {
  const L = e.length, H = e.h, t = e.t;
  const shape = new THREE.Shape();
  const doors = e.openings.filter(o => o.type === 'porta').sort((a, b) => a.x - b.x);
  const wins = e.openings.filter(o => o.type !== 'porta');

  // contorno con le porte come tacche sul lato inferiore
  shape.moveTo(0, 0);
  for (const d of doors) {
    shape.lineTo(d.x, 0); shape.lineTo(d.x, d.h);
    shape.lineTo(d.x + d.w, d.h); shape.lineTo(d.x + d.w, 0);
  }
  shape.lineTo(L, 0); shape.lineTo(L, H); shape.lineTo(0, H); shape.lineTo(0, 0);

  // finestre come fori
  for (const w of wins) {
    const p = new THREE.Path();
    p.moveTo(w.x, w.sill); p.lineTo(w.x + w.w, w.sill);
    p.lineTo(w.x + w.w, w.sill + w.h); p.lineTo(w.x, w.sill + w.h); p.lineTo(w.x, w.sill);
    shape.holes.push(p);
  }

  const geo = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false });
  geo.translate(t / 2, 0, -t / 2); // asse del muro al centro dello spessore, inizio sfalsato di t/2
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, mat(COLORS.wall, sel)));

  // vetri
  const glass = mat(COLORS.glass, false, { transparent: true, opacity: 0.35, roughness: 0.1 });
  for (const w of wins) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w.w, w.h, 0.02), glass);
    m.position.set(t / 2 + w.x + w.w / 2, w.sill + w.h / 2, 0);
    g.add(m);
  }
  g.position.set(e.x, e.base, e.z);
  g.rotation.y = -R(e.angle);
  return g;
}

function buildSlab(e, sel) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(e.w, e.t, e.d), mat(COLORS.slab, sel));
  m.position.set(e.x, e.top - e.t / 2, e.z);
  m.rotation.y = -R(e.angle);
  return m;
}

function buildBlock(e, sel) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(e.w, e.h, e.d), mat(COLORS.block, sel));
  m.position.set(e.x, e.base + e.h / 2, e.z);
  m.rotation.y = -R(e.angle);
  return m;
}

function buildRoof(e, sel) {
  const o = e.overhang;
  let g;
  if (e.kind === 'piano') {
    const t = 0.30;
    g = new THREE.Mesh(new THREE.BoxGeometry(e.w + 2 * o, t, e.d + 2 * o), mat(COLORS.roof, sel));
    g.position.set(e.x, e.base + t / 2, e.z);
    g.rotation.y = -R(e.angle);
    return g;
  }
  // a due falde: colmo parallelo al lato lungo
  const long = Math.max(e.w, e.d), short = Math.min(e.w, e.d);
  const tan = Math.tan(R(e.pitch));
  const hw = long / 2 + o, hd = short / 2 + o;
  const ye = -o * tan, yr = (short / 2) * tan;
  const A = [-hw, ye, -hd], B = [hw, ye, -hd], C = [hw, yr, 0], D = [-hw, yr, 0];
  const E = [-hw, ye, hd], F = [hw, ye, hd];
  const tris = [A, B, C, A, C, D, D, C, F, D, F, E, A, D, E, B, F, C];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  geo.computeVertexNormals();
  g = new THREE.Mesh(geo, mat(COLORS.roof, sel, { side: THREE.DoubleSide }));
  g.position.set(e.x, e.base, e.z);
  g.rotation.y = -R(e.angle) + (e.d > e.w ? Math.PI / 2 : 0);
  return g;
}

export function buildElement(e, selected) {
  let o;
  switch (e.type) {
    case 'muro': o = buildWall(e, selected); break;
    case 'solaio': o = buildSlab(e, selected); break;
    case 'blocco': o = buildBlock(e, selected); break;
    case 'tetto': o = buildRoof(e, selected); break;
    default: return null;
  }
  o.userData.elId = e.id;
  o.traverse(c => { c.userData.elId = e.id; });
  return o;
}

export function disposeObject(o) {
  o.traverse(c => {
    if (c.geometry) c.geometry.dispose();
    if (c.material) (Array.isArray(c.material) ? c.material : [c.material]).forEach(m => m.dispose());
  });
}
