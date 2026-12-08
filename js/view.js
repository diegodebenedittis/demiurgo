// DEMIURGO – renderer, scena, sessioni WebXR (VR / MR passthrough)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { COLORS } from './config.js';
import { buildElement, disposeObject } from './builders.js';

export class View {
  constructor(container) {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.setSize(window.innerWidth, window.innerHeight);
    r.xr.enabled = true;
    r.xr.setReferenceSpaceType('local-floor');
    container.appendChild(r.domElement);

    const s = this.scene = new THREE.Scene();
    s.background = new THREE.Color(COLORS.background);

    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 300);
    this.camera.position.set(4, 9, 8);

    this.orbit = new OrbitControls(this.camera, r.domElement);
    this.orbit.target.set(0, 0, -3);
    this.orbit.update();

    s.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(8, 15, 6);
    s.add(sun);

    // griglia 1 m + griglia 5 m
    this.grid = new THREE.Group();
    const g1 = new THREE.GridHelper(40, 40, 0x556070, 0x3a424c);
    const g5 = new THREE.GridHelper(40, 8, 0x8090a0, 0x8090a0);
    g5.position.y = 0.002;
    this.grid.add(g1, g5);
    s.add(this.grid);

    this.world = new THREE.Group();
    s.add(this.world);

    // cursore di disegno (freccia)
    this.cursor = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 16),
      new THREE.MeshBasicMaterial({ color: COLORS.cursor }));
    cone.rotation.z = -Math.PI / 2; // punta verso +X locale
    cone.position.y = 0.05;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.2, 24),
      new THREE.MeshBasicMaterial({ color: COLORS.cursor, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01;
    this.cursor.add(cone, ring);
    s.add(this.cursor);

    this.isAR = false;
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  rebuild(model) {
    for (const c of [...this.world.children]) { this.world.remove(c); disposeObject(c); }
    for (const e of model.elements) {
      const o = buildElement(e, e.id === model.selectedId);
      if (o) this.world.add(o);
    }
    const c = model.cursor;
    this.cursor.position.set(c.x, c.base, c.z);
    this.cursor.rotation.y = -c.heading * Math.PI / 180;
  }

  toggleGrid() { this.grid.visible = !this.grid.visible; return this.grid.visible; }

  // yaw della vista (0 = verso -Z)
  getYaw() {
    const d = new THREE.Vector3();
    this.camera.getWorldDirection(d);
    return Math.atan2(-d.x, -d.z);
  }

  async enterXR(mode, onEnd) {
    const session = await navigator.xr.requestSession(mode, {
      requiredFeatures: ['local-floor'],
      optionalFeatures: ['hand-tracking'],
    });
    this.isAR = mode === 'immersive-ar';
    this.scene.background = this.isAR ? null : new THREE.Color(COLORS.background);
    this.orbit.enabled = false;
    await this.renderer.xr.setSession(session);
    session.addEventListener('end', () => {
      this.isAR = false;
      this.scene.background = new THREE.Color(COLORS.background);
      this.orbit.enabled = true;
      this.camera.position.set(4, 9, 8);
      this.orbit.update();
      onEnd && onEnd();
    });
    return session;
  }

  start(onFrame) {
    this.renderer.setAnimationLoop((time, frame) => {
      onFrame && onFrame(time, frame);
      this.renderer.render(this.scene, this.camera);
    });
  }
}
