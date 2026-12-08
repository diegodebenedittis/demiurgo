// DEMIURGO – pannello informativo: in VR sul controller sinistro, su PC nella pagina
import * as THREE from 'three';
import { HUD as CFG } from './config.js';

export class Hud {
  constructor(domEl) {
    this.dom = domEl;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024; this.canvas.height = 512;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(CFG.width, CFG.height),
      new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false }),
    );
    this.mesh.renderOrder = 999;
    this.mesh.position.set(...CFG.offset);
    this.mesh.rotation.x = CFG.tiltDeg * Math.PI / 180;
    this.state = { status: 'Pronto', heard: '', result: '', ok: true, help: null };
    this.draw();
  }

  attachTo(obj) { obj.add(this.mesh); }

  set(patch) { Object.assign(this.state, patch); this.draw(); }

  draw() {
    const c = this.ctx, s = this.state, W = 1024, H = 512;
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(20,24,30,0.88)';
    c.beginPath(); c.roundRect(0, 0, W, H, 36); c.fill();

    if (s.help) {
      c.fillStyle = '#ffd27a'; c.font = 'bold 34px sans-serif';
      c.fillText('COMANDI', 32, 52);
      c.fillStyle = '#e8ecf2'; c.font = '27px monospace';
      s.help.forEach((l, i) => c.fillText(l, 32, 100 + i * 40));
    } else {
      c.fillStyle = s.status.startsWith('Ascolto') ? '#ff6b6b' : '#8fd18f';
      c.font = 'bold 40px sans-serif';
      c.fillText(s.status, 32, 64);
      c.fillStyle = '#c9d2dc'; c.font = '36px sans-serif';
      wrap(c, s.heard ? `«${s.heard}»` : '', 32, 150, W - 64, 46, 3);
      c.fillStyle = s.ok ? '#ffffff' : '#ff8a80'; c.font = 'bold 40px sans-serif';
      wrap(c, s.result, 32, 330, W - 64, 52, 3);
    }
    this.tex.needsUpdate = true;

    if (this.dom) {
      this.dom.innerHTML = s.help
        ? `<b>Comandi</b><br>${s.help.join('<br>')}`
        : `<b>${esc(s.status)}</b><br>${s.heard ? '«' + esc(s.heard) + '»<br>' : ''}<span style="color:${s.ok ? '#fff' : '#ff8a80'}">${esc(s.result)}</span>`;
    }
  }
}

function wrap(c, text, x, y, maxW, lh, maxLines) {
  const words = String(text).split(' ');
  let line = '', n = 0;
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (c.measureText(t).width > maxW && line) {
      c.fillText(line, x, y + n * lh); line = w; n++;
      if (n >= maxLines) return;
    } else line = t;
  }
  if (line) c.fillText(line, x, y + n * lh);
}

const esc = s => String(s).replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
