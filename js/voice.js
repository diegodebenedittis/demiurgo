// DEMIURGO – riconoscimento vocale offline (Vosk nel browser), push-to-talk
import { VOSK } from './config.js';

export class Voice {
  constructor({ onResult, onPartial, onStatus }) {
    this.onResult = onResult;
    this.onPartial = onPartial || (() => {});
    this.onStatus = onStatus || (() => {});
    this.ready = false;
    this.listening = false;
    this.acceptUntil = 0;
  }

  // da chiamare da un click (serve il gesto utente per microfono e audio)
  async init(grammar) {
    if (!window.Vosk) throw new Error('Libreria Vosk non caricata');
    this.onStatus('Carico modello vocale (~50 MB)…');
    this.model = await window.Vosk.createModel(VOSK.modelUrl);

    this.ctx = new AudioContext();
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
    });

    const sr = this.ctx.sampleRate;
    try {
      this.rec = VOSK.useGrammar
        ? new this.model.KaldiRecognizer(sr, JSON.stringify(grammar))
        : new this.model.KaldiRecognizer(sr);
    } catch (e) {
      console.warn('Grammatica non accettata, uso vocabolario completo', e);
      this.rec = new this.model.KaldiRecognizer(sr);
    }

    this.rec.on('result', m => {
      const txt = (m.result && m.result.text || '').trim();
      if (!txt) return;
      if (this.listening || Date.now() < this.acceptUntil) {
        this.acceptUntil = 0;
        this.onResult(txt);
      }
    });
    this.rec.on('partialresult', m => {
      if (this.listening) this.onPartial((m.result && m.result.partial) || '');
    });

    const src = this.ctx.createMediaStreamSource(this.stream);
    const node = this.ctx.createScriptProcessor(4096, 1, 1);
    node.onaudioprocess = ev => {
      if (!this.listening) return;
      try { this.rec.acceptWaveform(ev.inputBuffer); } catch (e) { /* buffer scartato */ }
    };
    src.connect(node);
    node.connect(this.ctx.destination);

    // buffer di silenzio per chiudere la frase al rilascio del tasto
    this.silence = new AudioBuffer({ length: 4096, numberOfChannels: 1, sampleRate: sr });
    this.ready = true;
    this.onStatus('Voce pronta');
  }

  start() {
    if (!this.ready || this.listening) return;
    if (this.ctx.state !== 'running') this.ctx.resume();
    this.listening = true;
    this.onStatus('Ascolto…');
  }

  stop() {
    if (!this.listening) return;
    this.listening = false;
    this.acceptUntil = Date.now() + VOSK.acceptMs;
    const n = Math.ceil((VOSK.tailMs / 1000) * this.ctx.sampleRate / 4096);
    for (let i = 0; i < n; i++) {
      try { this.rec.acceptWaveform(this.silence); } catch (e) { break; }
    }
    this.onStatus('Elaboro…');
  }
}
