// DEMIURGO – stato della scena: elementi parametrici, cursore, selezione, undo/redo
import { DEF, START } from './config.js';

export class Model {
  constructor() {
    this.reset();
    this.undoStack = [];
    this.redoStack = [];
    this.listeners = [];
  }

  reset() {
    this.elements = [];
    this.nextId = 1;
    this.cursor = { ...START };
    this.selectedId = null;
    this.defaults = { t: DEF.wallThickness, h: DEF.wallHeight };
  }

  // --- serializzazione ---
  toData() {
    return {
      app: 'DEMIURGO', version: 1,
      elements: this.elements, nextId: this.nextId, cursor: this.cursor,
      selectedId: this.selectedId, defaults: this.defaults,
    };
  }
  fromData(d) {
    this.elements = d.elements || [];
    this.nextId = d.nextId || (Math.max(0, ...this.elements.map(e => e.id)) + 1);
    this.cursor = d.cursor || { ...START };
    this.selectedId = d.selectedId ?? null;
    this.defaults = d.defaults || { t: DEF.wallThickness, h: DEF.wallHeight };
  }
  snapshot() { return JSON.stringify(this.toData()); }

  // --- undo / redo ---
  checkpoint() {
    this.undoStack.push(this.snapshot());
    if (this.undoStack.length > 200) this.undoStack.shift();
    this.redoStack = [];
  }
  undo() {
    if (!this.undoStack.length) return false;
    this.redoStack.push(this.snapshot());
    this.fromData(JSON.parse(this.undoStack.pop()));
    return true;
  }
  redo() {
    if (!this.redoStack.length) return false;
    this.undoStack.push(this.snapshot());
    this.fromData(JSON.parse(this.redoStack.pop()));
    return true;
  }

  // --- elementi ---
  add(el) {
    el.id = this.nextId++;
    this.elements.push(el);
    this.selectedId = el.id;
    return el;
  }
  get(id) { return this.elements.find(e => e.id === id) || null; }
  selected() { return this.get(this.selectedId); }
  last(type) {
    for (let i = this.elements.length - 1; i >= 0; i--) {
      if (!type || this.elements[i].type === type) return this.elements[i];
    }
    return null;
  }
  remove(id) {
    this.elements = this.elements.filter(e => e.id !== id);
    if (this.selectedId === id) this.selectedId = null;
  }

  // --- notifiche ---
  onChange(fn) { this.listeners.push(fn); }
  changed() { this.listeners.forEach(fn => fn(this)); }
}
