# DEMIURGO – modellazione a voce per Meta Quest 3

App WebXR (pagina web) che costruisce muri, stanze, solai, volumi, aperture e tetti
a partire da comandi vocali telegrafici in italiano. Riconoscimento vocale **offline**
(Vosk), nessuna chiave API, nessun costo.

- Target: Meta Quest Browser (Quest 3), Chrome/Edge su PC per le prove
- Dipendenze (da CDN, nessuna installazione): three.js 0.170.0, vosk-browser 0.0.8
- Modello vocale: `vosk-model-small-it-0.22` (~50 MB, da scaricare una volta)

## 1. Preparare il modello vocale
1. Scarica `vosk-model-small-it-0.22.zip` da https://alphacephei.com/vosk/models
2. Estrai lo zip: ottieni la cartella `vosk-model-small-it-0.22`
3. Ricomprimila in `.tar.gz` (Windows 10/11, dal Prompt dei comandi nella cartella che la contiene):
   `tar -czf vosk-model-small-it-0.22.tar.gz vosk-model-small-it-0.22`
4. Metti il file in `model/` accanto a `index.html`

## 2. Pubblicare (GitHub Pages, gratuito)
1. Crea un repository su GitHub (es. `demiurgo`)
2. Carica tutto il contenuto della cartella (index.html, js/, model/)
3. Settings → Pages → Branch `main` / root → Save
4. Dopo 1-2 minuti l'app è su `https://<utente>.github.io/demiurgo/`
   (HTTPS è obbligatorio per WebXR e microfono)

## 2bis. Provare senza pubblicare (PC e Quest in rete locale)
Dalla cartella dell'app: `python serve.py`
- PC: `http://localhost:8000/`
- Quest (stessa rete Wi-Fi): `https://<IP del PC>:8443/` (lo script stampa l'indirizzo).
  Il certificato è autofirmato: alla prima apertura "Avanzate" -> "Procedi".
  Alla prima esecuzione Windows può chiedere di consentire Python nel firewall: consentire per le reti private.

## 3. Uso
Nel browser del Quest apri l'indirizzo, poi:
1. **Attiva voce** (concedi il microfono, attendi il caricamento del modello)
2. **Entra in VR** oppure **Entra in MR** (passthrough)

| Controllo | Funzione |
|---|---|
| A / X tenuto premuto | parla (push-to-talk) |
| B / Y | annulla |
| Grilletto | seleziona l'elemento puntato |
| Grip tenuto | trascina l'elemento (snap 10 cm) |
| Pannello sul controller sinistro | ultimo comando ed esito |

Su PC: barra spaziatrice = push-to-talk, campo testo per digitare i comandi, click per selezionare.

## 4. Comandi
Numeri a parole o cifre; decimali con "virgola" ("tre virgola cinque"), "e mezzo",
"centimetri" ("ottanta centimetri"). Direzioni relative a dove guardi.

| Comando | Esempio |
|---|---|
| muro L [per H] | `muro 5 per 3` – il cursore avanza alla fine del muro |
| stanza A per B [alto H] | `stanza 5 per 4` – 4 muri chiusi verso sinistra |
| solaio [A per B] [sopra] | `solaio` = sotto i muri; `solaio sopra` = in testa |
| blocco A per B per H | `blocco 20 per 12 per 30` (massing) |
| porta [L per H] [a X] | `porta 0.9 per 2.1 a 1` (X dall'inizio del muro) |
| finestra [L per H] [quota S] | `finestra 1.2 per 1.4 quota 1` |
| tetto [falde/piano] [pendenza P] [sporgenza S] | `tetto falde pendenza 30` |
| gira destra/sinistra/indietro [gradi] | `gira sinistra` (90° predefiniti) |
| salta D / origine / livello Q | sposta il cursore senza disegnare / quota di lavoro |
| seleziona ultimo/prossimo/precedente/nessuno | |
| sposta dir D | `sposta destra 2`, `sposta su 3` |
| ruota [sinistra] G | `ruota 45` |
| alza / abbassa / allunga / accorcia V | `alza 0.5` |
| spessore V | sull'elemento selezionato o predefinito dei muri |
| copia [dir D] | `copia destra 6` |
| cancella [tutto] · annulla · rifai | |
| salva · carica · esporta [json] | GLB per Blender, JSON = scena parametrica |
| griglia · misura · aiuto | |

Le aperture vanno sul muro selezionato (o sull'ultimo creato).

## 5. Struttura
```
index.html          interfaccia, import map, librerie da CDN
js/config.js        valori predefiniti (altezze, spessori, colori, modello vocale)
js/numbers.js       numeri italiani a parole -> valori
js/parser.js        frase -> comando (sinonimi, parametri, grammatica vocale)
js/commands.js      logica dei comandi sul modello
js/model.js         stato parametrico, undo/redo
js/builders.js      elementi -> geometria three.js
js/view.js          renderer, scena, sessioni VR/MR
js/interaction.js   controller Quest e input da PC
js/voice.js         Vosk offline, push-to-talk
js/hud.js           pannello informativo
js/io.js            salvataggio locale, export GLB/JSON
serve.py            server di prova (HTTP localhost + HTTPS in LAN per il Quest)
```
