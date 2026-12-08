// DEMIURGO – frase telegrafica -> comando strutturato
import { tokenize, numberWords } from './numbers.js';

// comando -> sinonimi (la prima parola-comando della frase decide il comando)
const COMMANDS = {
  muro: ['muro', 'parete'],
  stanza: ['stanza', 'vano', 'ambiente', 'locale'],
  solaio: ['solaio', 'pavimento', 'soletta', 'platea'],
  blocco: ['blocco', 'volume', 'massa', 'cubo'],
  porta: ['porta', 'portone'],
  finestra: ['finestra', 'vetrata'],
  tetto: ['tetto', 'copertura'],
  gira: ['gira', 'svolta'],
  salta: ['salta', 'avanza'],
  origine: ['origine'],
  livello: ['livello'],
  seleziona: ['seleziona', 'prendi'],
  sposta: ['sposta', 'muovi', 'trasla'],
  ruota: ['ruota'],
  alza: ['alza'],
  abbassa: ['abbassa'],
  allunga: ['allunga'],
  accorcia: ['accorcia'],
  spessore: ['spessore'],
  copia: ['copia', 'duplica'],
  cancella: ['cancella', 'elimina', 'togli'],
  annulla: ['annulla'],
  rifai: ['rifai', 'ripristina'],
  pulisci: ['pulisci', 'azzera'],
  salva: ['salva'],
  esporta: ['esporta', 'scarica'],
  carica: ['carica'],
  griglia: ['griglia'],
  aiuto: ['aiuto', 'comandi'],
  misura: ['misura', 'quote', 'info'],
};

// parametri nominati: parola seguita da numero
const PARAMS = {
  alto: 'h', alta: 'h', altezza: 'h',
  spessore: 't',
  quota: 'sill', davanzale: 'sill',
  a: 'at', da: 'at', distanza: 'at',
  pendenza: 'pitch',
  sporgenza: 'overhang',
};

const DIRS = {
  destra: 'destra', sinistra: 'sinistra', avanti: 'avanti', indietro: 'indietro',
  su: 'su', sopra: 'su', giu: 'giu', sotto: 'giu',
};

const FLAGS = ['piano', 'falde', 'tutto', 'ultimo', 'prossimo', 'successivo',
  'precedente', 'nessuno', 'json', 'modello'];

const LOOKUP = {};
for (const [cmd, syns] of Object.entries(COMMANDS)) for (const s of syns) LOOKUP[s] = cmd;

export function parse(text) {
  const tokens = tokenize(text);
  const res = { cmd: null, nums: [], p: {}, dir: null, flags: new Set(), text };

  for (let i = 0; i < tokens.length; i++) {
    const tk = tokens[i];
    if (tk.t === 'num') { res.nums.push(tk.v); continue; }
    const w = tk.v;

    if (!res.cmd && LOOKUP[w]) { res.cmd = LOOKUP[w]; continue; }

    const next = tokens[i + 1];
    if (PARAMS[w] && next && next.t === 'num') { res.p[PARAMS[w]] = next.v; i++; continue; }
    if (DIRS[w]) { res.dir = DIRS[w]; continue; }
    if (FLAGS.includes(w)) { res.flags.add(w === 'successivo' ? 'prossimo' : w); continue; }
    // "per", "x", "e", parole non riconosciute: ignorate
  }
  if (!res.cmd) res.error = 'Comando non riconosciuto';
  return res;
}

// Vocabolario per il riconoscitore vocale (grammatica chiusa)
export function grammarWords() {
  const w = new Set(['per', 'e', 'virgola', 'mezzo', 'metri', 'metro', 'centimetri',
    'gradi', 'giù', '[unk]']);
  Object.values(COMMANDS).flat().forEach(x => w.add(x));
  Object.keys(PARAMS).forEach(x => w.add(x));
  Object.keys(DIRS).forEach(x => w.add(x));
  FLAGS.forEach(x => w.add(x));
  numberWords().forEach(x => w.add(x));
  return [...w];
}

export const HELP = [
  'muro 5 [per 3]      stanza 5 per 4 [alto 3]',
  'solaio [6 per 4] [sopra]   blocco 4 per 4 per 9',
  'porta [0.9 per 2.1] [a 1]   finestra [1.2 per 1.4] [quota 1]',
  'tetto [falde|piano] [pendenza 30]   livello 3',
  'gira destra|sinistra [90]   salta 2   origine',
  'seleziona ultimo|prossimo|precedente|nessuno',
  'sposta destra 2   ruota 90   alza 0.5   allunga 1',
  'spessore 0.2   copia [destra 3]   cancella [tutto]',
  'annulla   rifai   salva   esporta [json]   griglia',
  'A/X tieni premuto = parla   B = annulla',
];
