// DEMIURGO – salvataggio locale, export JSON / GLB, caricamento
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const KEY = 'demiurgo.scena';

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');

export function makeIO(model, view, onLoaded) {
  return {
    salva() {
      try { localStorage.setItem(KEY, model.snapshot()); return 'Scena salvata nel visore'; }
      catch (e) { return 'Salvataggio locale non riuscito: usa "esporta json"'; }
    },
    carica() {
      let s = null;
      try { s = localStorage.getItem(KEY); } catch (e) { /* storage non disponibile */ }
      if (!s) return 'Nessuna scena salvata';
      model.checkpoint();
      model.fromData(JSON.parse(s));
      onLoaded();
      return 'Scena caricata';
    },
    esporta(fmt) {
      if (fmt === 'json') {
        download(new Blob([JSON.stringify(model.toData(), null, 1)], { type: 'application/json' }), `demiurgo-${stamp()}.json`);
        return 'JSON esportato';
      }
      new GLTFExporter().parse(view.world, glb => {
        download(new Blob([glb], { type: 'model/gltf-binary' }), `demiurgo-${stamp()}.glb`);
      }, err => console.error(err), { binary: true });
      return 'GLB esportato (Y in alto, metri)';
    },
    caricaFile(file) {
      return file.text().then(t => {
        model.checkpoint();
        model.fromData(JSON.parse(t));
        onLoaded();
        return 'File caricato';
      });
    },
    autoload() {
      try {
        const s = localStorage.getItem(KEY);
        if (s) { model.fromData(JSON.parse(s)); return true; }
      } catch (e) { /* ignora */ }
      return false;
    },
    autosave() { try { localStorage.setItem(KEY, model.snapshot()); } catch (e) { /* ignora */ } },
  };
}
