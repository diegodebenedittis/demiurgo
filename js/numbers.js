// DEMIURGO – numeri in italiano a parole -> valori, e tokenizzazione della frase

const BASE = {
  zero: 0, un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6,
  sette: 7, otto: 8, nove: 9, dieci: 10, undici: 11, dodici: 12, tredici: 13,
  quattordici: 14, quindici: 15, sedici: 16, diciassette: 17, diciotto: 18,
  diciannove: 19, venti: 20, trenta: 30, quaranta: 40, cinquanta: 50,
  sessanta: 60, settanta: 70, ottanta: 80, novanta: 90, cento: 100, mille: 1000,
};

// prefissi delle decine (forma piena prima di quella elisa: "venti" prima di "vent")
const TENS = [
  ['venti', 20], ['vent', 20], ['trenta', 30], ['trent', 30],
  ['quaranta', 40], ['quarant', 40], ['cinquanta', 50], ['cinquant', 50],
  ['sessanta', 60], ['sessant', 60], ['settanta', 70], ['settant', 70],
  ['ottanta', 80], ['ottant', 80], ['novanta', 90], ['novant', 90],
];

export function stripAccents(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// Una singola parola (o cifra) -> numero, oppure null
export function wordToNumber(w) {
  if (!w) return null;
  if (/^\d+(\.\d+)?$/.test(w)) return parseFloat(w);
  if (w in BASE) return BASE[w];

  for (const key of ['mila', 'mille']) {
    const i = w.indexOf(key);
    if (i >= 0) {
      const l = w.slice(0, i), r = w.slice(i + key.length);
      const lv = l ? wordToNumber(l) : 1;
      const rv = r ? wordToNumber(r) : 0;
      if (lv == null || rv == null) return null;
      return lv * 1000 + rv;
    }
  }
  const c = w.indexOf('cento');
  if (c >= 0) {
    const l = w.slice(0, c), r = w.slice(c + 5);
    const lv = l ? BASE[l] : 1;
    const rv = r ? wordToNumber(r) : 0;
    if (lv == null || rv == null || lv > 9 || rv >= 100) return null;
    return lv * 100 + rv;
  }
  for (const [p, v] of TENS) {
    if (w.startsWith(p) && w.length > p.length) {
      const r = BASE[w.slice(p.length)];
      if (r != null && r >= 1 && r <= 9) return v + r;
    }
  }
  return null;
}

const UNIT_DIV = { centimetri: 100, centimetro: 100, cm: 100, millimetri: 1000, millimetro: 1000, mm: 1000 };
const UNIT_IGNORE = new Set(['metri', 'metro', 'm', 'gradi', 'grado']);

// Frase -> lista di token {t:'num', v} | {t:'w', v}
export function tokenize(text) {
  const raw = stripAccents(String(text).toLowerCase())
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/[^a-z0-9.\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const out = [];
  const last = () => out[out.length - 1];
  const lastNum = () => last() && last().t === 'num';

  for (let i = 0; i < raw.length; i++) {
    const w = raw[i];
    const n = wordToNumber(w);

    if (n == null) {
      if (lastNum() && UNIT_DIV[w]) { last().v /= UNIT_DIV[w]; continue; }
      if (lastNum() && UNIT_IGNORE.has(w)) continue;
      if (lastNum() && w === 'e' && raw[i + 1] === 'mezzo') { last().v += 0.5; i++; continue; }
      if (lastNum() && w === 'virgola') {
        // parte decimale: eventuali "zero" iniziali + un numero
        let j = i + 1, zeros = 0;
        while (raw[j] === 'zero') { zeros++; j++; }
        let d = wordToNumber(raw[j]);
        if (d != null && Number.isInteger(d)) {
          // "trenta cinque" dopo la virgola
          const d2 = wordToNumber(raw[j + 1]);
          if (d % 10 === 0 && d >= 20 && d < 100 && d2 != null && d2 > 0 && d2 < 10) { d += d2; j++; }
          last().v += d / Math.pow(10, String(d).length + zeros);
          i = j;
        } else {
          i = j - 1;
        }
        continue;
      }
      out.push({ t: 'w', v: w });
      continue;
    }

    // composti detti separati: "cento venti", "venti tre"
    const L = last();
    if (L && L.t === 'num' && L.word && /^[a-z]+$/.test(w)) {
      if ((L.v >= 100 && L.v % 100 === 0 && n < 100) ||
          (L.v >= 20 && L.v < 100 && L.v % 10 === 0 && n > 0 && n < 10)) {
        L.v += n;
        continue;
      }
    }
    out.push({ t: 'num', v: n, word: /^[a-z]+$/.test(w) });
  }
  return out;
}

// Parole numeriche 0..99 + centinaia (per la grammatica del riconoscitore)
export function numberWords() {
  const units = ['uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove'];
  const tens = ['venti', 'trenta', 'quaranta', 'cinquanta', 'sessanta', 'settanta', 'ottanta', 'novanta'];
  const words = new Set(Object.keys(BASE));
  for (const t of tens) {
    for (const u of units) {
      const stem = (u === 'uno' || u === 'otto') ? t.slice(0, -1) : t;
      words.add(stem + (u === 'tre' ? 'tré' : u));
    }
  }
  for (const u of units.slice(1)) words.add(u + 'cento');
  return [...words];
}
