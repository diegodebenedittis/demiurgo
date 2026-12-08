// DEMIURGO – controller Quest (selezione, trascinamento, push-to-talk) e input da PC
import * as THREE from 'three';
import { DEF } from './config.js';

// handlers: onSelect(id|null), onMove(id, dx, dz), onTalk(bool), onUndo(), onLeftGrip(grip)
export class Interaction {
  constructor(view, handlers) {
    this.view = view;
    this.h = handlers;
    this.ray = new THREE.Raycaster();
    this.grab = null;
    this.prevButtons = {};
    this.talking = false;
    this.setupControllers();
    this.setupDesktop();
  }

  setupControllers() {
    const xr = this.view.renderer.xr;
    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]);
    for (let i = 0; i < 2; i++) {
      const ctrl = xr.getController(i);
      const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff }));
      line.scale.z = 6;
      ctrl.add(line);
      this.view.scene.add(ctrl);

      const grip = xr.getControllerGrip(i);
      grip.add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x333a44 })));
      this.view.scene.add(grip);

      ctrl.addEventListener('connected', ev => {
        ctrl.userData.hand = ev.data.handedness;
        if (ev.data.handedness === 'left') this.h.onLeftGrip && this.h.onLeftGrip(grip);
      });
      ctrl.addEventListener('selectstart', () => this.h.onSelect(this.hitFrom(ctrl)));
      ctrl.addEventListener('squeezestart', () => this.startGrab(ctrl));
      ctrl.addEventListener('squeezeend', () => this.endGrab(ctrl));
    }
  }

  // oggetto colpito dal raggio del controller
  hitFrom(ctrl) {
    const m = new THREE.Matrix4().extractRotation(ctrl.matrixWorld);
    this.ray.ray.origin.setFromMatrixPosition(ctrl.matrixWorld);
    this.ray.ray.direction.set(0, 0, -1).applyMatrix4(m);
    return this.firstHit();
  }

  firstHit() {
    const hits = this.ray.intersectObjects(this.view.world.children, true);
    return hits.length ? hits[0].object.userData.elId ?? null : null;
  }

  startGrab(ctrl) {
    const id = this.hitFrom(ctrl);
    if (id == null) return;
    this.h.onSelect(id);
    const obj = this.view.world.children.find(o => o.userData.elId === id);
    if (!obj) return;
    this.grab = {
      ctrl, id, obj,
      p0: new THREE.Vector3().setFromMatrixPosition(ctrl.matrixWorld),
      o0: obj.position.clone(), dx: 0, dz: 0,
    };
  }

  endGrab(ctrl) {
    if (!this.grab || this.grab.ctrl !== ctrl) return;
    const { id, dx, dz } = this.grab;
    this.grab = null;
    if (dx || dz) this.h.onMove(id, dx, dz);
  }

  // da chiamare a ogni frame
  update(frame) {
    if (this.grab) {
      const p = new THREE.Vector3().setFromMatrixPosition(this.grab.ctrl.matrixWorld);
      const s = DEF.snap;
      // moltiplicatore 2x: piccoli movimenti della mano spostano di più
      const dx = Math.round(((p.x - this.grab.p0.x) * 2) / s) * s;
      const dz = Math.round(((p.z - this.grab.p0.z) * 2) / s) * s;
      this.grab.dx = dx; this.grab.dz = dz;
      this.grab.obj.position.set(this.grab.o0.x + dx, this.grab.o0.y, this.grab.o0.z + dz);
    }

    const session = this.view.renderer.xr.getSession();
    if (!session) return;
    let talk = false;
    for (const src of session.inputSources) {
      const gp = src.gamepad;
      if (!gp) continue;
      const key = src.handedness;
      const a = gp.buttons[4] && gp.buttons[4].pressed;   // A / X
      const b = gp.buttons[5] && gp.buttons[5].pressed;   // B / Y
      if (a) talk = true;
      if (b && !this.prevButtons[key]) this.h.onUndo();
      this.prevButtons[key] = b;
    }
    if (talk !== this.talking) { this.talking = talk; this.h.onTalk(talk); }
  }

  setupDesktop() {
    const el = this.view.renderer.domElement;
    let down = null;
    el.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    el.addEventListener('pointerup', e => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return; // era un'orbita
      const r = el.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.ray.setFromCamera(ndc, this.view.camera);
      this.h.onSelect(this.firstHit());
    });
    // barra spaziatrice = push-to-talk su PC (se il focus non è nel campo testo)
    window.addEventListener('keydown', e => {
      if (e.code === 'Space' && !e.repeat && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); this.h.onTalk(true); }
    });
    window.addEventListener('keyup', e => {
      if (e.code === 'Space' && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); this.h.onTalk(false); }
    });
  }
}
