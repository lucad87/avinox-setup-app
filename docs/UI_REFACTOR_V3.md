# Avinox Calc — Piano di refactoring UI/UX v3 (mobile-first)

Data: 2026-12-06 · Stato: **pianificazione, nessuna modifica al repo**
Sostituisce `docs/UI_REFACTOR_PLAN.md` e `docs/UI_REFACTOR_V2.md` (settembre 2026):
di quel piano sono già live i due tab Tuner/Route, la KB come dialog, la energy card
a 4 blocchi e i blocchi analisi collassabili. Questo piano parte dallo stato attuale
(`master` = 35bdb5e, SW v12, e2e 163/167).

---

## 0. Vincoli non negoziabili

- **Workflow** (skill `avinox-repo-workflow`): branch → `npm test` verde → PR col
  `gh` di Windows → **merge manuale dell'utente dalla UI** → pull + deploy
  (`/home/lucad/vps-deploy.sh`) + verifica live. Mai push su master (ruleset 24078029).
- **Strategia epic** (richiesta dell'utente, 2026-12-06): le fasi NON atterrano su
  master una alla volta. Convergono nel branch epic **`refactor/ui-ux-v3`**: ogni
  fase è un branch figlio con PR **base = epic**. Come da regola del progetto,
  **le mergi tu dalla UI** (sia le PR di fase sull'epic, sia quella finale
  epic → master); io le apro col gh e ti passo i link. Solo a epic completo e
  verificato la PR epic → master passa da draft a ready. Deploy e bump SW live
  avvengono una sola volta, dopo quel merge.
- **Niente dipendenze nuove, niente build**: JS puro, moduli UMD stile
  `public/route-file.js`. Chart.js / MapLibre / axios restano pinnati da CDN.
- **Privacy invariata**: parsing e file sul dispositivo; rete solo per i numeri del
  modello e per il click esplicito OSM. Nessun telemetry, nessun upload nuovo.
- **Parser, modello, API (`src/`) non toccati** nelle fasi UI. Il contratto è:
  stessi ID DOM, stessi endpoint, stessi payload.
- **Service worker**: bump di `CACHE` + `ASSETS` a ogni cambiamento di shell
  (nuovo script in index.html, markup nuovo).
- **e2e**: baseline `D:\openwork\e2e-route.js` = 163/167. I 4 check che fissano
  comportamenti superati si aggiornano **nella stessa branch** che cambia quel
  comportamento, dichiarandolo nel commit.
- **Evidenze**: screenshot prima/dopo in `D:\openwork\shots\ui-refactor\<fase>\`
  per ogni proposta visiva (desktop 1440×950 + mobile 390×844, light e dark).
  Prove con file reali: `amflow-1013.proto`, `pr34-route.gpx`, `pr34-ride.gpx`.

---

## 1. Mappa delle schermate e degli stati (stato attuale)

Shell comune: header sticky (logo, tab Tuner/Route, azioni Export / Import /
Clear all data / ? / tema / Install su mobile), footer con crediti + Donate.
Temi light/dark via `html[data-theme]`; breakpoint 1280 / 1024 / 768 / 640.

| # | Schermata / stato | Dove | Contenuto chiave |
|---|---|---|---|
| 1 | **Tuner** (default al boot) | `index.html:78-272` | sidebar 360px: Rider Variables (motore, pacco, boost, pesi, cadenza, potenza), Riding Style (3 preset + slider W/kg avanzati), link Tour/KB. Workspace: welcome card primo visita, summary bar peso totale, warning, 4 mode card, grafici Range & Duration vs DJI stock, card stato calibrazione + CTA "Load a .proto ride" |
| 2 | **Route vuota** | `index.html:275-419` | step 1 "Load a route" espanso: dropzone, 2 `<details>` di aiuto, chip setup, distanza/dislivello/superficie/Composition/reserve; empty state centrale |
| 3 | **Route manuale** (senza file) | submit `app.js:3797` | energy card 4 blocchi + 4 blocchi collassati: Route analysis, Proposed route modes (con tabella "On the trail"), Route map, Elevation profile |
| 4 | **Route con GPX/KML** | `handleRouteFile` `app.js:2935` | loader **richiuso da `collapseAfterLoad`** + notice 9s; file summary, geometry picker se >1 segmento; stessi risultati di 3 |
| 5 | **Route con registrazione .proto** | `handleProtoFiles` `app.js:2256` | selettore Ride in testata step 1; step 2 Ride data (mappa sticky + select canale + 9 grafici collassati); step 3 Calibration; dialog "Rides analyzed"; energy card con headline misurato |
| 6 | **Calibrazione salvata** (giri non caricati) | `renderCalibrationState` `app.js:751` | step 3 senza numero ("Saved calibration"), nota standalone, Remove calibration |
| 7 | **Knowledge Base** | dialog `index.html:643-1140` | 8 sezioni in modale 1100px, head sticky |
| 8 | **Grafico ingrandito** | dialog `index.html:616-624` | modale 100vw, body fisso 300px |
| 9 | **Welcome / tour** | `welcome.html` + `welcome.css/js` | landing pubblica: hero, 3 feature, 3 step, 4 use case con mock, trust, FAQ, footer |

Stati trasversali: primo visita (welcome card), calibrated / not calibrated /
anomalous measurement, route-vs-ride mutuamente esclusivi, notice di collasso,
toast export/import, install PWA (Android prompt / iOS hint).

---

## 2. Diagnosi: i problemi concreti (con file:riga)

Priorità P1 = dolore utente quotidiano, P3 = debito strutturale.

### P1 — Il loader si ricollassa da solo e il feedback sparisce
`collapseAfterLoad()` `app.js:4438-4451` chiude load + calibration + tutti i blocchi
analisi a ogni caricamento; `showRouteNotice` `app.js:4416-4424` mostra l'avviso per
**9 secondi** poi lo nasconde. L'utente ritrova la sezione chiusa proprio quando
deve cambiare reserve/superficie, e l'unica via d'uscita ("Show all") spegne
l'automatismo per tutta la sessione. Il dialog riepilogo (`app.js:4040`) può
riaprirsi sopra il lavoro in corso.

### P2 — I campi Route sembrano inerti
Reserve, superficie, Composition, distanza e dislivello aggiornano **solo la riga
di testata** (`app.js:4513-4516` → `updateRouteLoadState`): il ricalcolo parte solo
col submit (`app.js:3797`). Nel Tuner invece ogni campo ricalcola in debounce
(`scheduleFromTuner` `app.js:4718-4728`). Stessa app, due comportamenti: l'utente
non sa se il reserve "ha fatto qualcosa".

### P3 — Tooltip Gear mostra la media, non la marcia
`downsampleRide` usa `gearMean` (`app.js:1755`) e il grafico lo plotta
(`app.js:1842`): nel tooltip compare 3.7 invece della marcia dominante.
Incoerenza interna: `assist` usa l'ultimo valore del bucket (`app.js:1745`),
gear la media. Per una quantità categoriale la media non significa nulla.

### P4 — Mobile: il Tuner mostra due schermate di form prima dei numeri
`styles.css:1848-1855`: su ≤767px la sidebar (form + preset + slider) va in
`order: 1` e il workspace (risultati) in `order: 2`. Per vedere le mode card su un
telefono si scorre ~800-1000px di input. Nessuna summary sticky, nessun salto
rapido ai risultati.

### P5 — Touch target e interazioni solo-mouse
- `.mini-btn` = 24px (`styles.css:1272`): sono i bottoni 📌 pin e ⤢ enlarge dei
  grafici, e le ✕ dei dialog. Sotto i 44px consigliati, su mobile non c'è override.
- Riordino grafici = drag & drop mouse (`app.js:2004-2018`): su touch non esiste.
- Cursore sincronizzato grafici↔mappa = solo `mousemove`/`mouseleave`
  (`app.js:1697-1714`, `1587-1596`): su touch non c'è alcun modo di leggere un punto.
- Export/Import su mobile restano icona sola con `title` (`styles.css:1873`):
  il tooltip non esiste su touch.

### P6 — Header mobile affollato, page Route lunghissima
Header ≤767px: logo + 6 azioni + tab che vanno a capo (`styles.css:1822-1846`,
con regola `.tabs` duplicata a 1825/1826). Route con registrazione: mappa sticky
260px + 9 grafici da 130-180px + tabelle = pagina da ~6000px (vedi
`shots/route/05-route-proto.png`). Il layer dei grafici pinnati (`position: fixed`,
`app.js:2031-2068`) su schermi piccoli mangia mezzo viewport.

### P7 — Contrasto hint sotto AA (light)
`--faint: #857A6A` su `--bg: #F2F0E8` = **~3.7:1**, usato per tutti gli `.hint`
a 12px (`styles.css:471-474`): sotto i 4.5:1 richiesti. In dark invece passa
(~4.6:1). È il testo che spiega reserve, superficie, privacy OSM: proprio quello
che deve leggersi.

### P8 — Azioni ridondanti e semantica confusa
"Generate Custom Setup" (`index.html:141-143`) esiste ancora benché tutto ricalcoli
live; due submit nascosti (`index.html:137`, `409`) tengono in piedi la validazione
nativa. Il bottone primario suggerisce un'azione che non serve più.

### P9 — Allineamenti tenuti insieme da hack
`.step-actions .btn { align-self: stretch }` (`styles.css:1583`) incolla l'altezza
dei bottoni a quella della select (37px desktop / 40 mobile): qualsiasi cambio di
padding rompe l'allineamento che l'utente nota. Stili inline nel markup generato
da JS (`app.js:329-334`) e nell'HTML (`index.html:392-397`) duplicano i token.

### P10 — Accessibilità e stato dell'URL
- Tab con `role=tablist` ma **nessuna navigazione con frecce**, né `tabindex`
  roaming (`index.html:58-65`, `switchTab` `app.js:4760-4777`); handler `onclick`
  inline in 7 punti.
- **Niente stato nell'URL**: refresh o link condiviso atterrano sempre sul Tuner,
  anche se l'utente stava analizzando una route.
- KB: modale da 1100px con 8 sezioni, su mobile è un muro di testo senza indice
  visibile (`.kb-nav` esiste nel CSS ma non nel markup corrente).

### P11 — Debito di codice che rende ogni fix rischioso
`app.js` = 4777 righe, stato globale mutabile, due lettori di tema duplicati
(`chartTheme` 2650 vs `rideTheme` 1716), logica di collasso sparsa.
`styles.css` = 1955 righe con regole morte (`.segmented` 594-620, `.ride-picker`
118, `.kb-nav` 1361-1376 senza markup) e blocchi reduced-motion duplicati
(87-89 e 1885-1888).

### P12 — e2e che fissano il comportamento vecchio
4 check su 167 falliscono perché fissano collassi/notice superati (baseline
163/167). Vanno riscritti nella branch che cambia quel comportamento (F1).

### Onboarding e comprensibilità: l'utente medio non sa cosa fare

#### P13 — Il primo paint non spiega niente
La summary bar del Tuner dice "Copy these exact values into your DJI Avinox
mobile application" (`index.html:226-227`): dà per scontato che tu sappia già a
cosa serve l'app. La welcome card (`app.js:24-50`) è un banner one-shot:
dismissibile per sempre, e nascosta ai "returning visitor" anche se non hanno
mai completato nulla. Dopo il dismiss non resta **nessuna guida al passo
successivo**: niente checklist, niente "adesso fai questo".

#### P14 — Le mode card nascondono i tre numeri che contano
La welcome promette "three numbers per mode" (`welcome.html:80-81`), ma ogni
card ne mostra 8 righe alla pari: Assist Bound, Power Limit, Max Torque,
Consumption, Max Overrun, Assist Start, Continued Assist, Max Acceleration
(`app.js:2856-2866`). I tre da copiare nell'app DJI sono sepolti in mezzo a
righe da esperto. Nessuna gerarchia, nessun bottone Copy per card (esiste solo
per i route modes, `app.js:3285-3300`).

#### P15 — Gergo senza aiuto inline
"Assist Bound", "Max Overrun", "Continued Assist", W/kg, reserve: termini da
esperto senza spiegazione accanto. Le risposte esistono nella KB, e il
meccanismo `data-open-kb` con target (`app.js:52-67`) è già pronto — ma nessuno
di questi termini lo usa. L'unico ingresso è "?" (`index.html:72`), che l'utente
medio legge come "punto interrogativo", non come "guida".

#### P16 — Route vuota = muro di parametri prima della scelta
Con niente caricato, lo step 1 mostra subito distanza, dislivello, superficie,
Composition, reserve + 2 help + chip (`index.html:363-410`), con Analyze in
testata lontano dai campi. Manca la domanda vera: **cosa vuoi analizzare?**
(file route / registrazione / piano a mano). L'empty state che lo spiegarebbe
sta sotto la card (`index.html:414-419`), su mobile lontano dallo sguardo.

#### P17 — Non si può provare senza file propri
L'app non offre alcun esempio caricabile: l'unico "See an example" porta fuori
su `/welcome#case-route` (`index.html:418`). L'utente medio senza GPX o .proto
non vede mai il payoff (verdict, salite, modi proposti, waypoint): vede solo
form e numeri generici. Manca un "Try an example" che carichi dati dimostrativi
locali attraverso lo stesso percorso di parse.

#### P18 — Nomi che driftano
"Assist Bound" nel Tuner (`app.js:2857`) vs "Assist Level" nei route modes e in
KB (`app.js:3264`, `index.html:882`); "Engine Tuner" nel chip (`app.js:4325`) vs
"Tuner" nel tab; due cose chiamate "calibration" con la KB che deve ammettere
la confusione (`index.html:721-722`). Stesso concetto, tre etichette.

#### P19 — Verdict criptico, nessuna mossa successiva
"FEASIBLE / CRITICAL MARATHON" (`app.js:4577`) è simpatico ma non dice cosa
fare: manca una frase in lingua naturale ("con il 15% di reserve non arrivi:
riduci il reserve o cambia pacco") e manca il "next step" dopo ogni risultato
(copia i modi / esporta il GPX / carica un giro).

---

## 3. Principi del redesign

1. **Uno schermo = un compito.** Tuner configura, Route pianifica/ripercorre,
   KB spiega. Niente terzo tab: i giri vivono dentro Route (scelta già live).
2. **Lo stato è sempre visibile.** Una context bar sticky (file caricato, km,
   dislivello, superficie, reserve, badge calibrazione) sostituisce la riga di
   testata che oggi sparisce col collasso.
3. **Il collasso è dell'utente, mai dell'app.** Le sezioni remembering la scelta
   manuale; il caricamento non chiude nulla che l'utente aveva aperto.
   Progressive disclosure sì, automatismi contro l'utente no.
4. **Ogni input che cambia un numero dà feedback entro 400ms** (debounce, stesso
   pattern del Tuner) oppure marca i risultati "stale" con azione esplicita.
5. **Mobile-first vero**: bottom tab bar, target ≥44px, alternative touch per
   hover e drag, risultati raggiungibili senza scrollare il form.
6. **Una sola libreria di componenti**: una scala di bottoni (sm 32 / md 40 /
   touch 44), una card, un pattern collassabile, un lettore di tema.
7. **AA ovunque**: hint ≥4.5:1 in entrambi i temi, focus visibile, tab da
   tastiera, reduced-motion rispettato.
8. **Plain language first, gergo on demand**: ogni schermata dice in lingua
   naturale cosa mostra e cosa farne; i termini da esperto (W/kg, Assist Bound,
   reserve) restano disponibili ma dietro aiuto inline o disclosure, mai come
   unica etichetta di un'azione primaria.
9. **Un passo successivo sempre visibile**: dopo ogni risultato, una frase
   dice la mossa dopo (copia i modi / esporta il GPX / carica un giro). Al primo
   utilizzo, una checklist persistente sostituisce il banner one-shot.
10. **Provare prima di possedere**: dati di esempio locali caricabili con un
    click, così chi non ha ancora GPX o .proto vede il payoff completo senza
    cercare file sul telefono. Nessun dato personale negli esempi.
11. **Snello = profondità nascosta, non funzionalità tolte**: ogni riga da
    esperto, ogni pannello avanzato resta a un click (disclosure remembered),
    ma il primo paint mostra solo il necessario per decidere e agire.

---

## 4. Architettura target (proposta, da confermare fase per fase)

### Shell mobile (≤767px)
- **Bottom tab bar** fissa: Tuner · Route · ? (KB come sheet). I tab in header
  spariscono su mobile; l'header resta logo + tema + menu "⋯" con Export /
  Import / Clear / Install (voci con etichetta, non solo title).
- Context bar sticky sotto l'header: sorgente + parametri + badge calibrazione;
  tap → apre il pannello parametri (lo step 1 attuale).

### Tuner mobile
- Ordine invertito: **summary sticky + mode card prima**, form in sezione
  "Your setup" collassabile (aperta al primo uso, remembered dopo).
- Mode card: scroll orizzontale snap con bottone Copy per card (il copy esiste
  già per i route modes, `app.js:3285-3300`: stesso componente).
- Via il bottone "Generate Custom Setup": il ricalcolo è live, resta solo
  "Reset" nei Rider Variables.

### Route
- Step 1 non si autocollassa; la testata mostra lo stato e i parametri sono
  **live** (debounce 400ms, stesso endpoint, nessun cambio di modello).
- Risultati: verdict + energy card sticky in versione compatta su mobile
  (una riga: uso / usable / verdict), dettagli sotto.
- Grafici: su mobile 3 grafici di default (elevation, power, battery) +
  "Show all (9)"; cursore con **tap/drag** sul grafico; riordino con bottoni
  ↑/↓ in testata (drag resta su desktop).
- "On the trail" esce dal blocco modes collassato: diventa blocco proprio con
  la sua testata riassuntiva (n cambi · batteria attesa), perché è l'output
  che l'utente porta in bici.

### Primo utilizzo e chiarezza (layer trasversale, fase F0)

- **Coach checklist al posto del banner one-shot**: tre passi persistenti
  ("1 Tell it your rider · 2 Copy your three numbers · 3 Load a ride or route"),
  ognuno un bottone che porta al punto giusto; si spuntano da soli quando
  l'azione succede (form salvato, primo Copy, primo file/esempio caricato).
  Dismissibile, ma torna alla visita dopo finché i passi non sono completi.
  Riusa `WELCOME_KEY`/localStorage, nessun blocking modal.
- **Mode card a due livelli**: blocco primario = i tre numeri da copiare
  (Assist level / Max power / Max torque) grandi + bottone **Copy** per card;
  le righe da esperto (overrun, start, continued, acceleration) in un
  `<details>` "More numbers" chiuso di default, remembered per dispositivo.
  Nessuna funzionalità rimossa: solo profondità spostata.
- **Route source-first**: con niente caricato, lo step 1 chiede prima
  "cosa vuoi analizzare?" — tre tile (Route file / Ride recording / Type by
  hand) + tile **Try an example**; i parametri appaiono dopo la scelta (il tile
  manuale li apre subito). La dropzone resta in alto per il drag&drop sempre.
  Il testo dell'empty state si fonde nell'intro del chooser: una sola
  spiegazione, above the fold.
- **Esempi locali onesti**: `public/assets/example-route.gpx` (loop sintetico
  con salite vere nella forma) e `example-ride.proto` (simulato, generato con
  `gen-proto.js`, etichettato "Example ride — simulated"). Caricati dallo stesso
  percorso di parse con flag `example`: **niente salvataggio in IndexedDB e
  niente calibrazione** da dati dimostrativi (il fattore personale resta
  intatto). L'analisi dice "Analysis source: example".
- **Frase "next step" dopo ogni risultato**: sotto i risultati Tuner ("copy
  these into the DJI app, then load a ride to make them yours"); sotto la
  energy card una frase in lingua naturale accanto al badge (che resta
  FEASIBLE/CRITICAL per continuità): feasible → "export the GPX with mode
  alerts"; critical → "with 15% reserve you won't make it: lower the reserve
  or pick a bigger pack", con i due controlli a un click.
- **Gergo con aiuto inline**: i termini (Assist level, W/kg, reserve,
  calibration) diventano piccoli bottoni `data-open-kb` con target alla sezione
  KB giusta — il meccanismo esiste già (`app.js:52-67`), va solo usato.
  "?" in header diventa **Guide** su desktop (aria-label invariato).
- **Glossario unico**: "Assist level" ovunque (via "Assist Bound"); chip
  "Tuner" (via "Engine Tuner"); in UI "Your consumption" (misurato) vs
  "Riding style" (medie), come la KB già distingue.

### Componenti e codice
- Un helper UMD `ui-sections.js` per tutti i collassabili (button + aria-expanded
  + remembering in localStorage), usato da step, blocchi analisi e grafici.
- `app.js` spezzato in moduli UMD: `ui-shell.js` (tab/header/tema),
  `ui-tuner.js`, `ui-route.js`, `ui-ride-graphs.js`, `ui-dialogs.js`;
  `app.js` resta boot + stato condiviso. **Stessi ID DOM**, stesso ordine di
  caricamento in index.html, SW aggiornato.
- CSS: purge regole morte, token per le scale bottoni, hint con colore AA,
  eliminazione stili inline.

---

## 5. Fasi di lavoro (ogni fase = 1 PR piccola, base = epic)

### 5.0 Branch epic e flusso PR

- **Epic**: `refactor/ui-ux-v3`, tagliato da `master` (35bdb5e). È l'unico branch
  che accumula il refactoring; master resta intoccato fino alla fine.
- **Fasi**: ogni fase è un branch figlio dell'epic (`fix/route-live-feedback`,
  `feat/mobile-shell-touch`, …), ribasato sull'epic man mano che questo avanza.
  La PR di fase ha **base = `refactor/ui-ux-v3`**, mai master.
- **PR epic → master**: aperta come **draft** alla creazione dell'epic, così la
  convergenza è visibile e reviewabile da subito; passa a ready solo quando tutte
  le fasi sono dentro e verificate. **Quella la mergi tu dalla UI.**
- **Merge delle PR di fase sull'epic**: come da regola del progetto, **li fai tu
  dalla UI**; io apro la PR col gh e ti passo il link. L'epic non è protetto, ma
  la convenzione "merge manuale dell'owner" resta valida anche qui.
- **Verifica locale**: il working tree sta sul branch di fase (o sull'epic) durante
  le prove; a fine sessione torna su master, così il server locale serve master.
- **SW**: i bump si accumulano sull'epic (v13, v14…); il sito live resta su v12
  finché l'epic non mergia: un solo salto di cache al deploy finale.

| Fase | PR proposta (base = epic) | Risolve | File toccati | Stima |
|---|---|---|---|---|
| **F0** | `feat/first-run-clarity` | P13-P19 | `index.html`, `styles.css`, `app.js`, `public/assets/example-*`, `sw.js` | 4-5h |
| **F1** | `fix/route-live-feedback` | P1, P2, P3, P12 | `public/app.js`, `e2e-route.js` (workspace) | 2-3h |
| **F2** | `feat/mobile-shell-touch` | P4, P5, P6 | `index.html`, `styles.css`, `app.js`, `sw.js` | 4-6h |
| **F3** | `refactor/ui-components-modules` | P7, P8, P9, P10, P11 | tutti i public + `sw.js` | 4-6h |
| **F4** (opz.) | `feat/url-state-dialogs` | P10 (URL), dialog reopen | `app.js`, `sw.js` | 1-2h |

### F0 — Primo utilizzo e chiarezza (la richiesta "l'utente medio non capisce")
Contenuto (tutto in §4 "Primo utilizzo e chiarezza"):
1. Coach checklist a 3 passi al posto della welcome card one-shot, con
   auto-completamento e deep-link al punto giusto.
2. Mode card a due livelli: tre numeri + Copy in evidenza, righe da esperto in
   disclosure remembered. Nessun dato rimosso.
3. Route source-first: chooser a tile (route / recording / manuale / esempio)
   prima dei parametri; empty state fuso nell'intro.
4. Esempi locali (`example-route.gpx`, `example-ride.proto` simulato) caricati
   dal parse path esistente con flag `example`: niente IndexedDB, niente
   calibrazione da dati dimostrativi.
5. Frase "next step" + verdict in lingua naturale accanto al badge (badge
   invariato: FEASIBLE/CRITICAL, così gli e2e esistenti restano validi).
6. Aiuto inline sui termini via `data-open-kb`; "?" → "Guide"; glossario unico
   (Assist level, Tuner, Your consumption vs Riding style).
7. Hint light → colore AA (spostato qui da F3: la chiarezza dipende dal
   leggere gli hint).
Impatto e2e: nuovi check first-run (context fresco, storage vuoto); aggiornati
nella stessa branch i check che assumono la welcome card o i parametri Route
sempre visibili senza scelta della sorgente. Il badge verdict non cambia testo.
Verifica: walkthrough first-run scriptato (vedi §6.5b); screenshot primo paint
1440 e 390 light/dark prima/dopo; i tre numeri visibili senza scroll su 390px;
esempio caricato produce verdict + salite + modi senza toccare la calibrazione.

### F1 — Feedback e controllo sulla Route (il dolore più grande, diff minimo)
Contenuto:
1. `collapseAfterLoad` non chiude più `load` (e non chiude ciò che l'utente ha
   aperto manualmente); i blocchi analisi restano collassati di default.
   Il notice diventa persistente finché non è dismissed, o sparisce del tutto
   a favore della context bar (decisione in fase di review degli screenshot).
2. Reserve / superficie / Composition / distanza / dislivello: debounce 400ms →
   submit esistente (riuso di `scheduleFromTuner`, nessun endpoint nuovo).
   Badge "updating…" sulla energy card durante il ricalcolo.
3. Gear: aggregazione per **marcia dominante** nel bucket (moda), tooltip
   "Gear 4 (dominant)" invece di 3.7; solo display, nessun cambio al parser.
4. Aggiornati i 4 check e2e superati + nuovi check: loader resta aperto dopo
   load, reserve modifica il verdict senza Analyze, tooltip gear intero.
Verifica: `npm test` verde; `e2e-route.js` ≥167/167; prove con `amflow-1013.proto`
e `pr34-route.gpx`; screenshot prima/dopo del loader e della energy card
(1440 e 390, light+dark). Nessun cambio a parser/API/privacy.

### F2 — Shell mobile e touch
Contenuto: bottom tab bar + header menu; context bar sticky; Tuner mobile
results-first con form collassabile; target ≥44px (mini-btn → 40, header 44);
grafici mobile subset + tap-cursor + riordino ↑/↓; Export/Import con etichetta
nel menu. Desktop invariato tranne i target.
Verifica: e2e in viewport 390×844 e 768×1024 oltre al 1440 baseline; screenshot
prima/dopo di Tuner e Route con proto su mobile; misura touch target con
script dedicato (tutti i controlli interattivi ≥44px su mobile); tap-cursor
verificato con touchscreen emulato. SW bump.

### F3 — Componenti, moduli, accessibilità
Contenuto: helper collassabili unico; scala bottoni tokenizzata; via Generate
Custom Setup e submit nascosti (validazione esplicita con messaggi inline);
hint AA in light; tab da tastiera (frecce + Home/End); purge CSS morto;
split di app.js in moduli UMD; stili inline → classi.
Verifica: npm test + e2e completi; audit contrasto scriptato (tutti i testi
≥4.5:1, ≥3:1 per i large); keyboard walkthrough dei due tab e dei dialog;
screenshot di confronto allineamenti (testata step 1, bottoni 30→scala unica);
SW bump con i nuovi moduli in ASSETS.

### F4 (opzionale) — Stato nell'URL e dialog
Contenuto: `#route` / `#tuner` nell'URL (hash, nessun router), restore del tab
al boot; guardia sul reopen del rideSummaryDialog (non riapre se l'utente lo ha
chiuso e non è arrivato un nuovo file); chart modal con altezza viewport-aware.
Verifica: e2e refresh/deep-link; screenshot dialog su mobile landscape.

### Ordine e perché
**F0 prima**: la comprensibilità è il cancello d'ingresso di ogni altra
funzione — se l'utente medio non capisce cosa fare, il feedback live e il
mobile ottimo non vengono nemmeno raggiunti. F0 tocca il primo paint e la
gerarchia dei risultati, quindi va stabilizzato prima di F1 (che tocca le
stesse aree di `app.js`: sequenza obbligata per evitare conflitti). F1 poi
perché è il dolore quotidiano degli utenti reali e sistema i 4 check e2e che
oggi sporcano ogni run. F2 perché il mobile è la richiesta esplicita. F3 infine
perché il split in moduli è sicuro solo dopo che il comportamento è stabilizzato
e coperto da e2e verdi. F4 è polish indipendente.

---

## 6. Protocollo di verifica (per ogni fase)

1. `npm start` su 3080 (working tree sulla branch della fase).
2. `npm test` — verde, **senza pipe su tail** (il pipeline nasconde i fallimenti).
3. `node D:\openwork\e2e-route.js http://127.0.0.1:3080/` — baseline rispettata
   o migliorata; i check aggiornati dichiarati nel commit.
4. Script mirati: `osm-button-verify.js`, `pr34-verify.js`, `pack-refresh-check.js`,
   `climbs-verify.js` (accettano URL in argv).
5. Prove con file reali: `amflow-1013.proto`, `pr34-route.gpx`, `pr34-ride.gpx`;
   per il collasso/dialog: click programmatico o richiusura prima dei click.
5b. **First-run walkthrough** (F0, e ogni fase che tocca il primo paint):
    context browser fresco, localStorage e IndexedDB vuoti. Assert: coach
    checklist visibile con 3 passi; "Try an example" produce verdict + salite +
    modi senza scrivere calibrazione né libreria; il primo Copy completa il
    passo 2; a 390px i tre numeri e la frase next-step sono visibili senza
    scroll; l'aiuto inline su un termine apre la KB alla sezione giusta.
6. Screenshot prima/dopo in `shots/ui-refactor/<fase>/` (1440×950, 390×844,
   light e dark) + measure di allineamento e touch target.
7. PR di fase col gh di Windows, **base = `refactor/ui-ux-v3`**, body da file;
   link all'utente; **attesa del merge sull'epic** (lo fai tu dalla UI).
   Dopo il merge: pull dell'epic, rebase del branch della fase successiva.
8. A epic completo e verificato: PR epic → master da draft a ready; **merge tuo
   dalla UI**; solo dopo: pull master, deploy con `vps-deploy.sh`, verifica live
   (curl + script puntati all'URL pubblico), working tree di nuovo su master.

---

## 7. Fuori ambito

Tuner M1 (mancano dati reali), parser/modello/API, nuove dipendenze o build,
redesign della welcome (al massimo ritocchi di coerenza), i18n, offline completo
dei calcoli. Il piano non tocca la logica di calibrazione né le regole privacy.

---

## 8. Quick win indipendenti (se serve un PR "riscaldamento")

- Hint light → colore AA (una riga di token, screenshot prima/dopo).
- `.mini-btn` mobile → 40px (una regola media query).
- Tooltip gear dominante (display-only, ~10 righe).
Ognuno è una PR da 15 minuti se si vuole partire con qualcosa di minuscolo.
Anche i quick win passano dall'epic: branch figlio + PR base `refactor/ui-ux-v3`.