// DEMIURGO – configurazione e valori predefiniti (unità: metri, gradi)

export const DEF = {
  wallHeight: 3.0,
  wallThickness: 0.30,
  door: { w: 0.90, h: 2.10 },
  window: { w: 1.20, h: 1.40, sill: 1.00 },
  slabThickness: 0.25,
  roof: { pitch: 30, overhang: 0.40, flatThickness: 0.30 },
  blockHeight: 3.0,
  copyOffset: 1.0,     // spostamento predefinito di "copia"
  snap: 0.10,          // passo di snap nel trascinamento con controller
  minGap: 0.10,        // distanza minima tra aperture e dai bordi del muro
};

// Cursore di disegno iniziale: 2.5 m davanti all'utente, direzione verso destra (+X)
export const START = { x: -2.0, z: -2.5, heading: 0, base: 0 };

export const VOSK = {
  // modello italiano ricompresso in .tar.gz (vedi README)
  modelUrl: 'model/vosk-model-small-it-0.22.tar.gz',
  useGrammar: true,     // limita il vocabolario ai comandi -> molti meno errori
  tailMs: 900,          // silenzio inviato al rilascio del tasto per chiudere la frase
  acceptMs: 3000,       // finestra per accettare il risultato dopo il rilascio
};

// Pannello informativo sul controller sinistro (offset in metri / gradi)
export const HUD = {
  width: 0.30, height: 0.15,
  offset: [0, 0.06, -0.08],
  tiltDeg: -55,
};

export const COLORS = {
  background: 0x1e2228,
  wall: 0xdcd6cc,
  slab: 0xa9a49c,
  block: 0xb9cde0,
  roof: 0x9c5a3c,
  glass: 0x88bbee,
  selected: 0x2a63c9,
  cursor: 0xffb020,
};
