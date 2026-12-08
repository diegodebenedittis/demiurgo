# DEMIURGO – contesto per Claude Code

App WebXR per Meta Quest 3: modellazione architettonica con comandi vocali telegrafici in italiano
("muro 5 per 3", "stanza 5 per 4", "porta", "tetto falde pendenza 30").

**Obiettivo (dal 2026-12-08): creare mondi direttamente con la voce**, con frasi libere.
Non serve per forza un'app standalone. Stato, decisioni aperte e primo passo:
`piani/2026-12-08_passaggio-pc-fisso.md` (leggerlo all'inizio di una nuova sessione).

## Vincoli
- Nessuna chiave API né servizio a pagamento: voce offline con Vosk (vosk-browser 0.0.8, modello vosk-model-small-it-0.22 in `model/`).
- three.js 0.170.0 da CDN tramite import map, senza build step: file statici pubblicati su GitHub Pages (serve HTTPS).
- Target: Meta Quest Browser; per le prove Chrome su PC (campo testo e barra spaziatrice = push-to-talk).
- Fase 2 prevista: Whisper su PC fisso (RTX 5090) in rete LAN come riconoscitore alternativo, più un "cervello" (LLM locale o Claude) che traduce frasi libere in operazioni sulla scena. Il portatile ha solo una RTX 3060 6 GB.

## Architettura
- Scena = elementi parametrici in JSON (`model.js`), rigenerati come geometria da `builders.js`.
- Flusso: voce/testo → `parser.js` (frase → comando) → `commands.js` (modifica il modello) → `view.rebuild`.
- Muri: x,z = inizio dell'asse, angle = heading in gradi (0 = +X, +90 = verso +Z, quindi "destra"); geometria sfalsata di t/2 lungo l'asse per avere angoli puliti. Le aperture hanno x misurata dall'inizio della geometria.
- Prove: `python serve.py` (http://localhost:8000 per il PC, https://<IP>:8443 in LAN per il Quest, certificato autofirmato in `certs/`, escluso da git).
- Test logici: `node` sui moduli puri (numbers, parser, model, commands).

## Utente
- Rispondere in italiano, in modo conciso. Commenti nel codice in italiano.
- Restituire file completi dei moduli modificati e dire quali sostituire. Prima di una modifica importante, riassumere in 2-3 righe cosa cambia e perché.
