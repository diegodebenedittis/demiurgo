// DEMIURGO – avvio e collegamento dei moduli
import { Model } from './model.js';
import { View } from './view.js';
import { Hud } from './hud.js';
import { Voice } from './voice.js';
import { Interaction } from './interaction.js';
import { makeIO } from './io.js';
import { parse, grammarWords, HELP } from './parser.js';
import { execute } from './commands.js';

const $ = id => document.getElementById(id);

const model = new Model();
const view = new View($('app'));
const hud = new Hud($('hud'));
const io = makeIO(model, view, () => model.changed());

model.onChange(() => { view.rebuild(model); io.autosave(); });

// --- esecuzione di una frase (voce o testo) ---
function run(text) {
  const cmd = parse(text);
  try {
    const msg = execute(model, cmd, {
      yaw: view.getYaw(),
      io,
      griglia: () => (view.toggleGrid() ? 'Griglia visibile' : 'Griglia nascosta'),
      aiuto: lines => hud.set({ help: lines }),
    });
    if (cmd.cmd !== 'aiuto') hud.set({ help: null });
    hud.set({ heard: text, result: msg, ok: true, status: 'Pronto' });
  } catch (e) {
    hud.set({ heard: text, result: e.message, ok: false, status: 'Pronto', help: null });
  }
  model.changed();
}

// --- voce ---
const voice = new Voice({
  onResult: txt => run(txt),
  onPartial: p => hud.set({ heard: p }),
  onStatus: s => hud.set({ status: s }),
});

$('btnVoice').addEventListener('click', async () => {
  $('btnVoice').disabled = true;
  try { await voice.init(grammarWords()); $('btnVoice').textContent = 'Voce attiva'; }
  catch (e) { hud.set({ result: 'Voce: ' + e.message, ok: false }); $('btnVoice').disabled = false; }
});

// --- interazione ---
const inter = new Interaction(view, {
  onSelect: id => { model.selectedId = id; model.changed(); },
  onMove: (id, dx, dz) => {
    const e = model.get(id); if (!e) return;
    model.checkpoint();
    e.x += dx; e.z += dz;
    hud.set({ result: `Spostato di ${dx.toFixed(1)} / ${dz.toFixed(1)} m`, ok: true });
    model.changed();
  },
  onTalk: on => {
    if (!voice.ready) { if (on) hud.set({ result: 'Attiva prima la voce', ok: false }); return; }
    on ? voice.start() : voice.stop();
  },
  onUndo: () => run('annulla'),
  onLeftGrip: grip => hud.attachTo(grip),
});

// --- campo testo (prove da PC) ---
$('cmdForm').addEventListener('submit', ev => {
  ev.preventDefault();
  const t = $('cmd').value.trim();
  if (t) run(t);
  $('cmd').value = '';
});
$('btnHelp').addEventListener('click', () => hud.set({ help: hud.state.help ? null : HELP }));
$('fileIn').addEventListener('change', async ev => {
  const f = ev.target.files[0]; if (!f) return;
  hud.set({ result: await io.caricaFile(f), ok: true });
});

// --- WebXR ---
async function setupXR() {
  if (!navigator.xr) { $('xrInfo').textContent = 'WebXR non disponibile: modalità PC'; return; }
  const vr = await navigator.xr.isSessionSupported('immersive-vr');
  const ar = await navigator.xr.isSessionSupported('immersive-ar');
  $('btnVR').hidden = !vr; $('btnMR').hidden = !ar;
  const enter = mode => async () => {
    try {
      $('ui').classList.add('inxr');
      await view.enterXR(mode, () => $('ui').classList.remove('inxr'));
    } catch (e) {
      $('ui').classList.remove('inxr');
      hud.set({ result: 'XR: ' + e.message, ok: false });
    }
  };
  $('btnVR').addEventListener('click', enter('immersive-vr'));
  $('btnMR').addEventListener('click', enter('immersive-ar'));
}
setupXR();

// --- avvio ---
if (io.autoload()) hud.set({ result: 'Ripresa l\'ultima scena', ok: true });
view.rebuild(model);
view.start((t, frame) => inter.update(frame));
