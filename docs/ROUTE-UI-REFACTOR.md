# Routes & Calibration: pianificare un percorso e rivedere un giro

> Copia pubblica del design. La UI è nella versione hosted; il sync del codice condiviso è
> pianificato. L'import cloud è un overlay privato e non è descritto qui.

Stato: design della versione hosted; sync pubblico pianificato.
Data: 7 dicembre 2026.

## 1. Il problema

La tab Routes &amp; Calibration risponde oggi a tre domande diverse nella stessa pagina:

1. **"Questo percorso si può fare?"** — GPX/KML, energia, salite, modalità proposte.
2. **"Cosa è successo davvero in questo giro?"** — registrazioni `.proto`, mappa, grafici, telemetria.
3. **"Quanto è personale il modello?"** — calibrazione sui giri reali, che vale per Tuner e per tutti i percorsi.

Sono tre lavori diversi, ma la pagina li tratta come un unico flusso numerato: *1 Load a route*, *2 Ride data*, *3 Calibration*. Un percorso pianificato si ferma al passo 1; un giro registrato salta al 2 e al 3, e nel frattempo riceve anche l'analisi del percorso. Da qui la sensazione di mischione.

Sintomi concreti nel codice e nella UI attuali:

- la stessa dropzone accetta `.gpx`, `.kml` e `.proto`, ma porta a due pipeline diverse;
- `handleRouteFile()` chiama `clearRides()` e `handleProtoFiles()` chiama `clearRouteFile()`: percorso e giri non possono convivere, anche se sono dati indipendenti;
- `analyzeSelectedRide()` riempie il form del percorso e invia `missionForm`, quindi un giro diventa "il percorso analizzato";
- `measuredRideEnergy()` fa diventare il consumo misurato il numero principale della card energia, anche quando l'utente sta pianificando un percorso;
- la calibrazione è un'impostazione globale, ma sta in fondo alla tab come passo 3;
- il selettore "Ride" vive dentro "Load a route", quindi "quale percorso" e "quale giro" sembrano la stessa scelta;
- l'aiuto sui `.proto` sta nel caricatore dei percorsi;
- il dialogo "Rides analyzed" ripete informazioni che potrebbero stare nella scheda del giro.

## 2. Struttura proposta

Restano due tab principali. La tab **Routes & Calibration** contiene uno switch a due viste:

```
Tuner        Routes & Calibration
             [ Plan a route ]   [ Rides ]
```

- **Plan a route** = previsioni per un percorso pianificato.
- **Rides** = giri registrati, telemetria e calibrazione.

Una vista, una domanda. Lo switch non è una terza tab: sta in cima alla tab, è un segmented control e su mobile occupa tutta la larghezza.

La vista predefinita è **Plan a route**. Il cambio vista non ricarica la pagina, non azzera l'altra vista e non ricalcola nulla: si limita a mostrare/nascondere i due contenitori.

## 3. Vista Plan a route

Contenuto:

- **Load a route** — dropzone solo `.gpx` / `.kml`; in alternativa distanza e dislivello a mano.
- **File status**, geometrie del file, riepilogo del file.
- **Mission form** — distanza, dislivello, superficie, riserva.
- **Toolbar** — accanto allo switch c'è **Expand all / Collapse all**, che agisce
  sulle card della vista attiva: loader e analisi in Plan, caricatore/libreria/dati/
  calibrazione in Rides. Su Rides apre e chiude anche i grafici dei sensori.
- **Calibration chip** — riga compatta:
  - calibrato: `Calibrated on 3 rides · 14.4 Wh/km` con azione **Manage in Rides**;
  - non calibrato: `Generic model · calibrate it on your rides` con azione **Open Rides**.
  - Il chip sta sopra il caricatore, non dentro il corpo richiudibile: resta visibile
    anche quando il loader è collassato.
- **Risultati**:
  - Energy Feasibility Status;
  - Route analysis (grade, salite, discese);
  - Proposed route modes;
  - Route map;
  - Elevation profile;
  - Export GPX with mode alerts.

Non contiene:

- `.proto` o aiuto sui file `.proto`;
- selettore del giro;
- mappa/grafici della telemetria;
- la calibrazione come passo o come card estesa.

Regola: **l'headline del Plan è sempre il modello**, con il badge di calibrazione. Il consumo misurato di un giro non sostituisce il numero del Plan. Un eventuale confronto con un giro registrato sarà un'azione esplicita, non automatica.

## 4. Vista Rides

Contenuto, dall'alto:

0. **Toolbar** — lo switch e **Expand all / Collapse all** per le card di Rides.
1. **Load rides** — dropzone solo `.proto`, "Where are the .proto files?".
   Dopo il caricamento la card si richiude e resta l'intestazione con `1 ride · 14 km`
   e **Clear rides**.
2. **Ride library** — elenco dei giri caricati:
   - data, km, dislivello, Wh/km misurato;
   - badge **excluded** se il giro non ha una misura utilizzabile;
   - clic su una riga per selezionare il giro da guardare.
3. **Selected ride** — dettaglio del giro selezionato:
   - scheda **Measured vs model**: Wh misurati, Wh del modello, differenza, batteria rimasta, distribuzione reale dei modi;
   - mappa con selettore del canale (velocità, assist, quota, pendenza, potenza, cadenza, marcia, batteria, frequenza cardiaca);
   - grafici dei sensori;
   - **Use this riding style in Tuner**.
4. **Calibrazione** — ultima card, richiusa di default: l'intestazione dice già
   `14.4 Wh/km · this ride`; il corpo (consumo, giri usati, **Remove calibration**,
   report dei giri usati/esclusi) si apre con un click.
   - se non calibrato: spiegazione breve e invito a caricare i `.proto`.
   - niente pulsante **Use ride averages**: la calibrazione energetica è automatica
     e l'unica azione "usa il mio stile" vive nel dettaglio del giro selezionato.
   - il chip di Plan e il CTA del Tuner portano qui con uno scroll diretto.

Non contiene:

- Energy Feasibility Status intesa come previsione;
- Proposed route modes;
- il form distanza/dislivello/superficie del Plan;
- Export GPX with mode alerts.

La scheda del giro sostituisce il dialogo "Rides analyzed": dopo il caricamento il giro viene selezionato e mostrato inline, senza modale.

## 5. Tuner

Il Tuner resta com'è. La card **Calibration** in fondo alla pagina mostra il fattore
o `not calibrated` ed è interamente cliccabile: porta alla card **Calibration** in
Routes &amp; Calibration → Rides, la apre e ci scorre sopra. Quando è calibrata, il testo dice che la
misura viene dai giri e che si può rivedere o rimuovere. I suggerimenti per card
(`scaled by your rides (×…)`) restano.

## 6. Regole di comportamento

### File nel posto giusto e nel posto sbagliato

| File caricato in | Cosa succede |
|---|---|
| Plan, `.gpx`/`.kml` | Carica il percorso nella vista Plan. |
| Plan, `.proto` | Passa a Rides, carica il giro, mostra un toast "Ride loaded in Rides". |
| Rides, `.proto` | Carica il giro nella vista Rides. |
| Rides, `.gpx`/`.kml` | Passa a Plan, carica il percorso, mostra un toast "Route loaded in Plan". |
| Drop misto | I percorsi vanno in Plan, i giri in Rides; se ci sono giri la vista finisce su Rides, altrimenti su Plan. |

Il file picker di ogni vista filtra già il tipo giusto (`accept`), quindi il caso "sbagliato" nasce soprattutto dal drag and drop.

### Coesistenza

- Caricare un percorso **non** cancella i giri caricati.
- Caricare un giro **non** cancella il percorso caricato.
- Le due viste mantengono il proprio stato; la calibrazione è condivisa.
- Cambiare vista non ricalcola nulla e non perde la selezione del giro.

### Calibrazione

- Usa tutti i giri caricati con una misura utilizzabile, come oggi.
- Il giro selezionato serve solo a scegliere cosa guardare, non a scegliere cosa calibra.
- I giri esclusi restano nell'elenco con il badge e il motivo.
- Quando la calibrazione cambia, il badge di Plan si aggiorna; se un percorso è già analizzato, i risultati si ricalcolano.
- **Remove calibration** riporta il modello a generico e aggiorna Plan e Tuner.

### Persistenza

- Percorso e giri sono entrambi salvati su questo dispositivo e ripristinati al refresh.
- `restoreStoredFiles()` non deve più scegliere tra percorso e giri: ripristina entrambi.
- La selezione del giro resta quella salvata.
- **Clear all data** continua a cancellare percorso, giri, calibrazione e impostazioni.

## 7. Mappa dei blocchi

| Blocco attuale | Nuova casa |
|---|---|
| Dropzone `.gpx/.kml/.proto` | Plan: `.gpx/.kml` · Rides: `.proto` |
| Aiuto `.proto` | Rides |
| Distanza, dislivello, superficie, riserva | Plan |
| Energy Feasibility Status | Plan |
| Route analysis, proposed modes, route map, elevation | Plan |
| Ride picker | Rides, come elenco |
| Ride map e sensor graphs | Rides |
| Calibrazione (step 3) | Rides, in fondo |
| Export GPX with mode alerts | Plan, tra i risultati |
| Dialogo "Rides analyzed" | Rimosso; la scheda del giro è la pagina |
| Giro misurato come headline del Plan | Rides; in Plan solo con confronto esplicito |

## 8. Modifiche al codice

### `public/index.html`

- Aggiungere lo switch `routeViewPlanBtn` / `routeViewRidesBtn` con `aria-selected`.
- Avvolgere i contenuti in `routePlanView` e `routeRidesView`.
- Dividere `routeLoadCard` in:
  - `planLoadCard`: dropzone `.gpx/.kml`, stato file, geometrie, riepilogo, mission form;
  - `ridesLoadCard`: dropzone `.proto`, aiuto `.proto`.
- Spostare `missionResults` in Plan; `ridesCalibration`, la libreria e `rideInsights` in Rides.
- Eliminare i numeri di passo 1/2/3 dai titoli.
- Separare gli input file: `planFileInput` accetta `.gpx,.kml`; `ridesFileInput` accetta `.proto`.
- Mettere `planCalibrationChip` sopra il caricatore, fuori dal corpo richiudibile, con link a Rides.
- Aggiungere `rideSummary` in cima a Ride data e `rideLibrary` nella card Rides.
- Rimuovere `rideSummaryDialog` e il relativo markup.

### `public/app.js`

- `switchRouteView(view)`, stato `routeView`, sincronizzazione dei pulsanti; nessuna persistenza della vista, il default è Plan.
- `initRouteInput()` diviso in `initPlanInput()` e `initRidesInput()`:
  - ognuno accetta il proprio tipo;
  - il tipo sbagliato passa alla vista giusta e carica il file con un toast.
- `handleRouteFile()`:
  - rimuove `clearRides()`;
  - non chiude più il dialogo dei giri (rimosso);
  - aggiorna solo lo stato di Plan.
- `handleProtoFiles()`:
  - rimuove `clearRouteFile()`;
  - non riempie più il form del percorso e non invia `missionForm`;
  - seleziona il giro appena caricato e chiama `renderRideDetail()`.
- `analyzeSelectedRide()` sostituito da `renderRideDetail(index)` e `renderRideSummary(...)`:
  - niente scrittura su `targetKm` / `targetH_m`;
  - la proiezione del modello per il giro usa una richiesta dedicata a `/api/calculate-mission` con km, dislivello, superficie, riserva, grade distribution e modi correnti;
  - il risultato alimenta la scheda "Measured vs model"; non tocca `missionResults`.
- `energyHeadlineWh()` restituisce sempre `res.energy.estimated`; `renderEnergyCard()` non ha più il ramo "measured"; `measuredRideEnergy()` sparisce.
- `selectRide(index)` sceglie il giro da guardare, salva l'indice, ridisegna libreria, grafici, mappa e dettaglio.
- `renderRideInsights()` costruisce la libreria (`#rideLibrary`), mostra/nasconde `ridesEmpty`, `ridesLibrary` e `rideInsights`, e aggiorna `updateRidesLoadState()`.
- `renderCalibrationState()` e `renderCalibrationReport()`:
  - target della card in Rides, richiusa di default;
  - nuova `renderPlanCalibrationChip()` per il chip in Plan, con `Manage in Rides`.
- `toggleAllRouteSections()` e `updateExpandAllButton()`: Expand all / Collapse all
  sulla vista attiva; `setRouteSection()` e `setGraphsOpen()` aggiornano l'etichetta.
- `openRidesCard(id, expand)`: porta in Routes &amp; Calibration → Rides, apre la card richiesta e ci
  scorre sopra; usata dal chip di Plan e dalla card Calibration del Tuner.
- `initTunerCalibrationCard()`: rende cliccabile l'intera card Calibration del Tuner
  (click, Enter e Spazio).
- `updateRouteLoadState()` resta per Plan; nuova `updateRidesLoadState()` per la card Rides.
- `resetRouteSections()` resetta le sezioni di Plan e i grafici di Rides; il cambio vista non resetta.
- `restoreStoredFiles()`: ripristina percorso e giri, non uno dei due; mantiene l'indice del giro.
- `clearRides()` e `clearRouteFile()`: niente più chiamate incrociate; `resetApp()` continua a chiamarle entrambe.
- `analysedTrackPoints()` e `surfaceOsmPoints()` usano solo `routePoints`: un giro non alimenta l'export o la superficie del Plan.
- Il notice "Rides loaded: the loader and the calibration are collapsed…" sparisce; restano i collapse delle sezioni e il nuovo **Expand all / Collapse all** per la vista corrente.

### `public/styles.css`

- `.route-switch`, `.route-view` (con `.route-view.hidden` a `display:none`), stato attivo, layout mobile a due colonne piene.
- `.plan-calibration-chip`.
- `.ride-library`, riga del giro, badge `excluded`.
- `.ride-summary` per la scheda misurato/modello e i chip delle modalità reali.
- Su mobile il form del Plan passa a una colonna, per dare spazio al mix di superfici.
- Riuso delle card e delle sezioni esistenti, senza nuovi token.

### `public/sw.js`

- Cache a **v22**: cambia lo shell (switch, markup spostato).

### `src/`

- Nessuna modifica prevista. Gli endpoint esistenti bastano; il modello resta com'è.

## 9. Casi limite

- **Solo percorso**: Plan mostra i risultati, Rides mostra l'empty state con l'invito a caricare i `.proto`.
- **Solo giri**: Rides mostra libreria e dettaglio, Plan mostra l'empty state con il caricatore GPX.
- **Percorso e giri insieme**: entrambe le viste popolate, nessuna interferenza.
- **Giro senza misura utilizzabile**: resta in libreria, badge `excluded`, non entra nella calibrazione.
- **Calibrazione rimossa**: badge Plan generico, card Rides in stato vuoto, Tuner senza badge.
- **Reload**: percorso, giri, indice del giro e calibrazione tornano insieme.
- **Drop misto**: percorsi in Plan, giri in Rides, vista sull'ultimo tipo; toast riassuntivo.
- **Export GPX**: disponibile solo in Plan e solo con un percorso caricato.
- **Mobile**: switch a tutta larghezza, libreria giri scrollabile, mappa e grafici come oggi.

## 10. Test e verifica

- `npm test`: 139/139 (nessuna modifica al server prevista).
- `npx tsc --noEmit`, `node --check public/app.js`, `node --check public/sw.js`.
- Playwright, locale e live:
  - Plan vuota: nessun riferimento a `.proto`.
  - Rides vuota: nessun riferimento a GPX/KML.
  - Drop `.proto` in Plan: passa a Rides e carica.
  - Drop `.gpx` in Rides: passa a Plan e analizza.
  - Percorso caricato, poi giro: il percorso resta e i risultati non cambiano.
  - Giro caricato, poi percorso: il giro resta in libreria.
  - Calibrazione: badge Plan, fattore, Remove calibration.
  - Dettaglio giro: mappa, grafici, misurato vs modello, "Use this riding style".
  - Export GPX solo in Plan.
  - Refresh: entrambe le viste ripristinate.
  - Expand all / Collapse all: apre e chiude loader, libreria, dati e calibrazione;
    in Rides apre anche i grafici.
  - Card Calibration del Tuner: click e tastiera portano alla card in Rides.
  - Mobile: switch, expand all e libreria leggibili.

## 11. Fasi e stima

| Fase | Cosa | Stima |
|---|---|---|
| 1 | Switch, markup diviso, stili di base | 0,5-1 giorno |
| 2 | Handler separati, coesistenza percorso/giri, restore | 0,5 giorno |
| 3 | Dettaglio giro, calibrazione, chip Plan, CTA del Tuner | 0,5-1 giorno |
| 4 | Test E2E, documentazione, service worker v22 | 0,5 giorno |

Totale: **2-3 giorni**. È soprattutto uno spostamento di markup e una separazione di stato; il motore di calcolo non cambia.

## 12. Fuori scope

- Cambiare il modello energetico o gli endpoint.
- Confrontare un GPX con i giri fatti sullo stesso tracciato: sarà un'azione esplicita successiva.
- Scegliere quali giri alimentano la calibrazione: per ora tutti quelli con una misura utilizzabile.
- Libreria giri condivisa tra dispositivi.
- Modifiche al repo pubblico.

## 13. Decisioni prese

- Due tab principali, con switch dentro Routes &amp; Calibration.
- "Ride data" = dettaglio del `.proto` selezionato.
- File del tipo sbagliato: passaggio automatico alla vista giusta con toast.
- Calibrazione dentro Rides, in fondo dopo il dettaglio del giro, globale per Tuner e Plan.
- Calibrazione energetica automatica al caricamento dei `.proto`; l'azione
  "use my riding style" resta solo nel dettaglio del giro selezionato.
- Expand all / Collapse all in entrambe le viste di Routes &amp; Calibration.
- La card Calibration del Tuner è cliccabile e porta alla card Calibration in Rides.
- Plan sempre basata sul modello; il misurato vive in Rides.
