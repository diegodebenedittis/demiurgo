# 2026-12-08 – Punto della situazione (passaggio al PC fisso)

## Fatto
- Repository git + GitHub (pubblico), sito su https://diegodebenedittis.github.io/demiurgo/
  (ogni push su `main` ripubblica in 1-2 minuti).
- `serve.py`: server di prova (http://localhost:8000 per il PC, https://<IP>:8443 in LAN per il Quest).
- Modello vocale `model/vosk-model-small-it-0.22.tar.gz` scaricato e committato: si carica in ~1,5 s
  e accetta la grammatica dei comandi (manca solo la parola "info" nel vocabolario).
- Provati da tastiera: "stanza 5 per 4", "porta", "tetto falde pendenza 30" (nessun errore).

## Non ancora provato
- Voce con il microfono vero.
- Quest: né il sito pubblicato né il server in LAN.

## Decisione in corso: nuovo obiettivo
L'obiettivo non è più solo la modellazione architettonica ma **creare mondi direttamente con la voce**
("metti una collina con un lago e un bosco di pini a nord"). Non serve per forza un'app standalone:
conta centrare l'obiettivo.

Conseguenza: la grammatica telegrafica non basta, serve un modello linguistico che traduca frasi
libere in operazioni sulla scena.

Impostazione proposta:
1. **Quest = finestra**: resta l'app WebXR (unica strada con MR, risposta immediata, senza cavi).
2. **Cervello** che traduce testo → operazioni JSON sulla scena ("crea terreno", "posa 40 pini
   nell'area", "sera nebbiosa"). Il parser attuale resta per i comandi rapidi (annulla, sposta 2).
3. **Scena come mondo**: terreno, acqua, vegetazione, cielo/luce, oggetti (librerie CC0 + procedurale), edifici.
4. **Blender facoltativo**: export, rifinitura, creazione di oggetti per la libreria (anche col connettore
   blender-mcp della comunità, da valutare). Non è il centro.

Opzioni per il cervello (da scegliere sul PC fisso):
- **Locale sulla RTX 5090**: LLM locale + Whisper, offline e gratuito (rispetta i vincoli iniziali).
- **Claude**: capisce meglio le richieste vaghe, ma serve internet, qualche secondo per comando e un
  collegamento senza chiave API (es. un connettore MCP DEMIURGO usato dall'app Claude).

Il portatile ha una RTX 3060 Laptop 6 GB: va bene solo per prove con modelli piccoli.

## Primo passo sul PC fisso
1. Controllare cosa c'è installato: driver NVIDIA, Python, Ollama o simili.
2. Scegliere il cervello (locale o Claude) e provare la latenza frase → operazioni su qualche esempio.
3. Definire il formato delle operazioni sulla scena (lo "schema del mondo").
