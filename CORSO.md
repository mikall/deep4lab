# DEEP4IT — istruzioni per i partecipanti

Non serve installare nulla sul proprio computer: tutto gira su GitHub.

## Prima volta (una sola, ~5 minuti)

1. **Chiave del modello.** Vai su <https://aistudio.google.com/apikey>, crea una API key
   di Google Gemini e copiala.
2. **Salva la chiave su GitHub.** Apri
   <https://github.com/settings/codespaces> → *Codespaces secrets* → **New secret**:
   - Name: `GEMINI_API_KEY`
   - Value: la chiave copiata
   - Repository access: seleziona questo repository
3. **Avvia l'ambiente.** Torna sul repository → pulsante verde **Code** →
   scheda **Codespaces** → **Create codespace on main**.

La prima creazione impiega qualche minuto: sta installando il browser dell'agente,
le dipendenze e sta costruendo l'interfaccia.

**Al termine compare in basso a destra una notifica**: *"Your application running
on port 8000 is available"*. Premi il pulsante **Open in Browser** e DEEP4IT si
apre in una scheda nuova. Tienila a tutto schermo.

Se la notifica sparisce, l'indirizzo resta scritto nel terminale a fine avvio ed e'
sempre della forma `https://<nome-del-codespace>-8000.app.github.dev`.

## Le volte successive

Riapri il codespace dalla scheda **Codespaces**: l'ambiente e' gia' pronto e
l'applicazione riparte da sola in pochi secondi.

## Uso

Scrivi un obiettivo nella casella in basso e premi invio. L'agente lavora nella
cartella del progetto e nel pannello di destra trovi:

- **Files** — l'albero dei file, navigabile, con anteprima del contenuto
- **Browser** — cosa sta guardando l'agente mentre naviga
- **Terminal** — i comandi che esegue

Il pannello compare dopo il primo messaggio e richiede una finestra larga almeno
1024 pixel: se non lo vedi, allarga la finestra del browser.

## Dati di borsa (MCP Yahoo Finance)

L'ambiente arriva con un **server MCP** gia' collegato: da' all'agente strumenti
nativi per i dati di mercato (prezzo corrente, storici, dividendi, conto economico,
cash flow, date di earning, notizie, raccomandazioni degli analisti), senza bisogno
di una chiave API. Puoi chiedere direttamente, per esempio: *"qual e' il prezzo di
AAPL?"* oppure *"confronta l'andamento a un anno di ENEL e ENI e fammi un grafico"*.

E' l'occasione per vedere dal vivo cosa aggiunge un MCP: senza, l'agente
scriverebbe uno script Python; con l'MCP collegato chiama strumenti dedicati.
I dati Yahoo hanno lievi ritardi e non sono un feed professionale: vanno bene per
esercitazione, non per operativita' reale.

## Attenzione ai consumi

- **Codespaces**: la quota gratuita mensile e' di circa 60 ore su macchina a 2 core
  (30 ore su 4 core). **Ferma il codespace quando hai finito**: menu in basso a
  sinistra → *Stop Current Codespace*. Si ferma comunque da solo dopo 30 minuti
  di inattivita'.
- **Modello**: ogni richiesta all'agente ha un costo sulla tua chiave Gemini.
  Un compito semplice sta sotto i 10 centesimi, uno articolato puo' arrivare a qualche
  decina.

## Se qualcosa non parte

Apri un terminale nel codespace ed esegui:

```bash
bash .devcontainer/start.sh
```

Mostra il motivo dell'eventuale errore. Il registro completo e' in `/tmp/deep4it.log`.
