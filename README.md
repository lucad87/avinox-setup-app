# Avinox Setup Calculator

Strumento per configurare l'assistenza delle e-bike **DJI Avinox M1/M2/M2S** e per capire
quanto costa un percorso: stima i parametri dei modi ECO, AUTO, TRAIL e TURBO dal rapporto
potenza/peso (ciclista + bici) e dalla cadenza, e analizza un percorso pianificato (`.gpx` /
`.kml`) o una registrazione reale (`.proto`) per dire se la batteria basta, che pendenze e
salite ha, e come impostare le modalità su misura.

**Live:** https://avinox-calculator.lucad.cloud/ · **Tour:** https://avinox-calculator.lucad.cloud/welcome

> **Repo pubblico e versione hosted.** Questo repository è la base open source di Avinox Calc.
> La versione hosted include in più l'import cloud Avinox e alcune parti server, mantenute in un
> repository privato. La base pubblica resta MIT e funziona con file locali. Motivi e confine:
> [docs/WHY-PRIVATE.md](docs/WHY-PRIVATE.md) · regole di allineamento:
> [docs/PUBLIC-SYNC.md](docs/PUBLIC-SYNC.md).
>
> **Stato del codice pubblico:** la base include M1, modalità selezionabili e Routes &
> Calibration; l'import cloud Avinox resta un overlay privato disponibile nella versione hosted.

## Le due schede

**Tuner — come si configura la bici.** Bici e pacco batteria, peso ciclista e bici, cadenza e
potenza del rider; un profilo di guida pronto (o gli slider W/kg avanzati). Per ogni modo escono
**tre numeri da inserire nell'app DJI Avinox**: livello di assistenza, potenza massima e coppia
massima. I grafici di autonomia e durata si aggiornano con i valori impostati.

**Route — quanto costa un percorso.** Una sola zona di caricamento accetta:
- una **route pianificata** (`.gpx` / `.kml`): fattibilità energetica, distribuzione delle
  pendenze, salite e discese rilevate, il **mix di superfici** (sei voci a percentuali —
  compilabile a mano o con un click da OpenStreetMap), profilo altimetrico, i modi che quel
  terreno richiede e il **tracciato su mappa colorato per pendenza** (6 bande: Descent, Flat,
  Rolling, Climb, Steep, Extreme);
- una **registrazione** (`.proto` dell'app DJI): analisi con i **numeri propri del giro**
  (distanza dall'odometro della bici, consumo misurato su quel file) più mappa, 9 gruppi di
  grafici dei sensori e calibrazione;
- oppure valori inseriti a mano.

I dettagli dell'analisi (pendenze, salite e discese, superfici, mappa, profilo altimetrico, modi proposti) stanno in
blocchi richiudibili con la cifra chiave nell'intestazione; verdetto e consumo restano sempre
visibili. L'analisi legge i valori del Tuner e li segue: se cambi peso, cadenza o potenza nel
Tuner, viene ricalcolata da sola.

### Funzioni condivise e hosted

- Supporto al motore **M1** e stime aggiornate per il pacco da **700 Wh** (in questa base).
- **Modalità di assistenza selezionabili**: cliccando le card si include o esclude una modalità,
  con almeno una attiva; stime e distribuzione del percorso si adattano (in questa base). Design
  in [docs/MODE-FILTER-PLAN.md](docs/MODE-FILTER-PLAN.md).
- **Routes & Calibration**: due viste, **Plan a route** e **Rides**, con **Expand all /
  Collapse all**; la calibrazione è in fondo a Rides e il dettaglio del giro mostra misurato vs
  modello (in questa base). Design in [docs/ROUTE-UI-REFACTOR.md](docs/ROUTE-UI-REFACTOR.md).
- **Import cloud Avinox opzionale**: solo nella versione hosted, nell'overlay privato; la base
  pubblica non lo include.

Le funzioni condivise sono già in questa base; l'import cloud resta nell'overlay privato. Regole
in [docs/PUBLIC-SYNC.md](docs/PUBLIC-SYNC.md).

### Affidabilità dei numeri

- **Consumo reale:** dai giri caricati l'app misura il Wh/km del motore e ne ricava un fattore
  personale applicato a ogni stima di autonomia, durata ed energia. Per una registrazione il
  numero principale è l'energia **effettivamente usata** in quel giro.
- **Guardia di plausibilità:** una misura fuori scala (fattore molto lontano da 1, o consumo
  sotto 2,5 Wh/km) **non viene applicata**: le cifre restano quelle del modello generico e la
  scheda lo dice, invece di scalare in silenzio.
- **Tratti tratteggiati sulla mappa:** se la registrazione perde il fix GPS, i campi di posizione
  non esistono nel file. L'app disegna quei tratti **tratteggiati** (posizione ignota) invece di
  unirli con una linea retta mai percorsa, e dice quanti sono e quanto lunghi sono. Distanza e
  consumo non ne sono toccati: l'odometro continua a contare.

### Dati e privacy

Nella base pubblica tutto viene elaborato **sul dispositivo**: i file non vengono mai caricati da
nessuna parte. Unica eccezione, che avvii tu: il pulsante **Read the surface from OpenStreetMap**
invia a OpenStreetMap le coordinate campionate del percorso o della registrazione caricati (non il
file), per la singola richiesta che legge il fondo delle vie lungo la traccia.

La versione hosted aggiunge l'**import cloud Avinox opzionale**, mantenuto nell'overlay privato:
quando lo usi, email e password vengono inviate al server e inoltrate ad Avinox, senza essere
salvate. Questa base pubblica non include quella funzione.
Percorsi e registrazioni caricati restano sul dispositivo (IndexedDB) e vengono ripristinati alla
visita successiva. Nell'header: **Export** (un file JSON con i file caricati e la calibrazione),
**Import** (per rimetterli, anche su un altro browser) e **Clear all data** (cancella tutto:
file, calibrazione e impostazioni salvate).

### Cache delle risposte OpenStreetMap

Le risposte di Overpass restano in memoria (mai su disco) per evitare richieste duplicate quando
la stessa traccia viene analizzata più volte. La chiave è la **query Overpass esatta**: due
tracce con gli stessi campioni condividono la risposta. La cache dura **5 minuti** e tiene al
massimo **32 voci**; quando è piena esce la voce usata meno di recente. Vengono salvate solo le
risposte riuscite: un errore di rete o HTTP non entra mai in cache. Le opzioni sono `ttlMs`,
`maxEntries` e il clock `now` in `AvinoxOsm.createCache({ ttlMs, maxEntries, now })`;
`AvinoxOsm.clearCache()` svuota la cache condivisa. Chi passa un proprio `fetch` può passare
anche `cache: <istanza>` per usare una cache dedicata.

La guida integra è nel **?** in alto a destra (Knowledge Base).

## Stack

- **Backend:** TypeScript + Express
- **Frontend:** HTML/CSS/JS statico (nessun framework, nessun Tailwind), Chart.js, MapLibre GL,
  Axios — tutti da CDN
- **Build:** TypeScript compiler
- **Deploy:** Docker (build multi-stage su Alpine), servito dietro Cloudflare

## Script

| Comando | Descrizione |
|---|---|
| `npm start` | Avvia in sviluppo con ts-node |
| `npm run build` | Compila TypeScript in `dist/` |
| `npm run serve` | Avvia la versione compilata |
| `npm test` | Test del modello energetico, delle API e dell'energia dei giri |
| `npm run test:e2e` | Suite Playwright locale (avvia l'app su `127.0.0.1:3080`) |
| `npm run test:e2e:prod` | Smoke test read-only sull'app deployata |

## Docker

```bash
docker build -t avinox-setup-app .
docker run -p 3080:3080 avinox-setup-app
```

L'applicazione ascolta sulla porta **3080**. Il container gira con l'utente non privilegiato `node`
e si ferma subito su `docker stop`.

## Test

```bash
npm install
npm test
```

`npm test` usa il test runner integrato di Node (`node:test`), senza dipendenze aggiuntive:

- `src/energy-model.test.ts` — il modello energetico (stima della route, fattore personale,
  autonomie del Tuner);
- `src/server.test.ts` — le API, avviate su una porta libera;
- `test/*.test.js` — i moduli del browser: energia dei giri e rendimento, parser `.proto` (con un
  generatore di registrazioni sintetiche), pendenze, salite e discese, superfici (mix e lettore
  OpenStreetMap).

### Test end-to-end (Playwright)

Prerequisiti: Node 20+, dipendenze installate (`npm ci` o `npm install`) e un Chromium
utilizzabile da Playwright.

```bash
npm run test:e2e        # suite locale, avvia l'app su http://127.0.0.1:3080
npm run test:e2e:prod   # smoke test read-only su https://avinox-calculator.lucad.cloud
```

La suite locale (`e2e/local.spec.ts`, config `playwright.config.ts`) avvia `npm start` con
`webServer` (riusa un server già in ascolto), carica `/` e `/welcome`, verifica status, titolo,
heading e navigazione, cambia scheda Tuner / Routes & Calibration, attiva e disattiva il tema
scuro, e controlla il layout a 1440x900 e 390x844 senza overflow orizzontale. Ogni test
fallisce sui console error. Non vengono caricate route, non si lanciano analisi né chiamate OSM.

La suite di produzione (`e2e/prod.spec.ts`, config `playwright.prod.config.ts`) non ha
`webServer` e fa solo controlli read-only: status, titolo, heading, link principali e
responsive sulle stesse due pagine. Non è eseguita in CI.

Screenshot e trace finiscono in `test-results/` (gitignored); Playwright salva screenshot e
trace anche in caso di errore.

**Chromium.** Le due config usano il Chromium pinnato del container
(`/opt/hermes/tools/chromium-1254/chrome-linux64/chrome`) tramite `executablePath`, perché
`PLAYWRIGHT_BROWSERS_PATH` punta a `/opt/hermes/tools`, non scrivibile. Se il file non esiste,
Playwright usa il browser installato nella cache standard. Per installarne uno in una cache
scrivibile:

```bash
PLAYWRIGHT_BROWSERS_PATH=/opt/data/cache/ms-playwright npx playwright install chromium
```

Per puntare un altro binario: `E2E_CHROMIUM_PATH=/percorso/chrome npm run test:e2e`. I test
passano `--no-sandbox` (necessario in container senza user namespace). In CI il job `e2e`
esegue `npx playwright install --with-deps chromium` e solo `npm run test:e2e`.

---

# English Version

## Overview

A tool to configure the assist of **DJI Avinox M1/M2/M2S** e-bikes and to understand what a route
costs: it estimates the ECO, AUTO, TRAIL and TURBO parameters from the system power-to-weight ratio
(rider + bike) and cadence, and analyses a planned route (`.gpx` / `.kml`) or a real recording
(`.proto`) to say whether the battery is enough, what the gradients and climbs are, and which
modes the terrain calls for.

**Live:** https://avinox-calculator.lucad.cloud/ · **Tour:** https://avinox-calculator.lucad.cloud/welcome

> **Public repo and hosted app.** This repository is the open-source base of Avinox Calc. The
> hosted app adds the Avinox cloud import and some server-side pieces, maintained in a private
> repository. The public base remains MIT and works with local files. Reasons and boundary:
> [docs/WHY-PRIVATE.md](docs/WHY-PRIVATE.md) · sync rules:
> [docs/PUBLIC-SYNC.md](docs/PUBLIC-SYNC.md).
>
> **Public code status:** the base includes M1, selectable modes and Routes & Calibration; the
> Avinox cloud import remains a private overlay available in the hosted app.

## The two tabs

**Tuner — how the bike is set up.** Bike and battery pack, rider and bike weight, cadence and rider
power; a ready riding style (or the advanced W/kg sliders). Each mode outputs **three numbers to
enter in the official DJI Avinox app**: assist level, max power and max torque. The range and
runtime charts follow what you set.

**Route — what a route costs.** A single drop zone accepts:
- a **planned route** (`.gpx` / `.kml`): energy feasibility, grade distribution, detected climbs
  and descents, the **surface mix** (six voices in percentages — typed by hand or read from
  OpenStreetMap with one click), elevation profile, the modes the terrain calls for and the
  **track on a map coloured by gradient** (six bands: Descent, Flat, Rolling, Climb, Steep,
  Extreme);
- a **recording** (`.proto` from the DJI app): analysed with **its own numbers** (distance from the
  bike's odometer, consumption measured on that file) plus its map, nine sensor graph groups and
  the calibration;
- or values typed by hand.

The analysis details (grades, climbs and descents, surfaces, map, elevation profile, proposed modes) sit in collapsible
blocks whose header carries the key figure; the verdict and the consumption stay visible. The
analysis reads the Tuner's values and refreshes when they change. The route's total energy follows
the terrain and the system weight; Rider Power and cadence change the proposed modes and the
Tuner's per-mode ranges, not that total. The riding style changes the Tuner's base modes and ranges
only: the Plan proposes its own route modes.

### Shared features and hosted

- **M1** motor support and updated estimates for the **700 Wh** pack (in this base).
- **Selectable assist modes**: click a card to include or exclude a mode, with at least one active;
  the estimates and the route distribution follow the selection (in this base). Design in
  [docs/MODE-FILTER-PLAN.md](docs/MODE-FILTER-PLAN.md).
- **Routes & Calibration**: two views, **Plan a route** and **Rides**, with **Expand all /
  Collapse all**; calibration sits at the bottom of Rides and the selected ride shows measured vs
  model (in this base). Design in [docs/ROUTE-UI-REFACTOR.md](docs/ROUTE-UI-REFACTOR.md).
- **Optional Avinox cloud import**: hosted only, in the private overlay; the public base does not
  include it.

The shared features are already in this base; the cloud import remains in the private overlay.
Rules in [docs/PUBLIC-SYNC.md](docs/PUBLIC-SYNC.md).

### How trustworthy the numbers are

- **Real consumption:** from the loaded rides the app measures the motor Wh/km and derives a
  personal factor applied to every range, runtime and energy estimate. For a recording the headline
  is the energy that ride **actually used**.
- **Plausibility guard:** a measurement out of scale (a factor far from 1, or a consumption under
  2.5 Wh/km) is **not applied**: the figures stay those of the generic model and the card says so,
  instead of scaling in silence.
- **Dashed stretches on the map:** when a recording loses its GPS fix the position fields are simply
  absent from the file. Those stretches are drawn **dashed** (unknown position) instead of being
  joined by a straight line the bike never rode, and the app reports how many and how long. Distance
  and consumption are unaffected: the odometer keeps counting.

### Data and privacy

In this public base, everything is processed **on the device**: the files are never uploaded
anywhere. One exception, started by you: the **Read the surface from OpenStreetMap** button sends
the sampled coordinates of the loaded route or recording (not the file) to OpenStreetMap, for the
single request that reads the surface of the ways along the track.

The hosted app adds an **optional Avinox cloud import**, maintained in the private overlay: when
used, the email and password go to the server and are forwarded to Avinox without being stored.
This public base does not include that feature.
Loaded routes and recordings stay on the device (IndexedDB) and are restored on the next visit. In the header:
**Export** (one JSON file with the loaded files plus the calibration), **Import** (to restore them,
on another browser too) and **Clear all data** (removes files, calibration and saved settings).

### OpenStreetMap response cache

Overpass answers stay in memory (never on disk) so the same track analysed twice is not fetched
twice. The key is the **exact Overpass query**: two tracks with the same samples share the answer.
The cache lives **5 minutes** and holds at most **32 entries**; when full, the least recently used
entry goes. Only successful answers are stored: a network or HTTP error is never cached. The
options are `ttlMs`, `maxEntries` and the `now` clock in
`AvinoxOsm.createCache({ ttlMs, maxEntries, now })`; `AvinoxOsm.clearCache()` empties the shared
cache. A caller that supplies its own `fetch` can also pass `cache: <instance>` for a dedicated
cache.

The built-in guide is behind the **?** in the header (Knowledge Base).

## Stack

- **Backend:** TypeScript + Express
- **Frontend:** static HTML/CSS/JS (no framework, no Tailwind), Chart.js, MapLibre GL and Axios from
  CDN
- **Build:** TypeScript compiler
- **Deploy:** Docker (multi-stage build on Alpine), served behind Cloudflare

## Scripts

| Command | Description |
|---|---|
| `npm start` | Run in development mode with ts-node |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run serve` | Run the compiled production version |
| `npm test` | Tests for the energy model, the API and the ride energy |
| `npm run test:e2e` | Local Playwright suite (starts the app on `127.0.0.1:3080`) |
| `npm run test:e2e:prod` | Read-only smoke test against the deployed app |

## Docker

```bash
docker build -t avinox-setup-app .
docker run -p 3080:3080 avinox-setup-app
```

The app listens on port **3080**. The container runs as the unprivileged `node` user and stops
immediately on `docker stop`.

## Tests

```bash
npm install
npm test
```

`npm test` runs on Node's built-in test runner (`node:test`), with no extra dependency:

- `src/energy-model.test.ts` — the energy model (route estimate, personal factor, Tuner ranges);
- `src/server.test.ts` — the API, started on a free port;
- `test/*.test.js` — the browser modules: ride energy and efficiency, the `.proto` parser (with a
  synthetic recording builder), grades, climbs and descents, surfaces (the mix and the
  OpenStreetMap reader).

### End-to-end tests (Playwright)

Prerequisites: Node 20+, installed dependencies (`npm ci` or `npm install`) and a Chromium
that Playwright can launch.

```bash
npm run test:e2e        # local suite, starts the app on http://127.0.0.1:3080
npm run test:e2e:prod   # read-only smoke test against https://avinox-calculator.lucad.cloud
```

The local suite (`e2e/local.spec.ts`, config `playwright.config.ts`) starts `npm start` through
`webServer` (reusing an already listening server), loads `/` and `/welcome`, checks status,
title, headings and navigation, switches between the Tuner and Routes & Calibration tabs,
toggles the dark theme and checks the layout at 1440x900 and 390x844 with no horizontal
overflow. Any console error fails the test. No route is loaded and no analysis or OSM call is
made.

The production suite (`e2e/prod.spec.ts`, config `playwright.prod.config.ts`) has no
`webServer` and only performs read-only checks: status, title, headings, primary links and
responsive layout on the same two pages. It is not run in CI.

Screenshots and traces land in `test-results/` (gitignored); Playwright also saves screenshots
and traces on failure.

**Chromium.** Both configs use the container's pinned Chromium
(`/opt/hermes/tools/chromium-1254/chrome-linux64/chrome`) through `executablePath`, because
`PLAYWRIGHT_BROWSERS_PATH` points at the read-only `/opt/hermes/tools`. If that file is missing,
Playwright falls back to the browser installed in its standard cache. To install one in a
writable cache:

```bash
PLAYWRIGHT_BROWSERS_PATH=/opt/data/cache/ms-playwright npx playwright install chromium
```

To point at another binary: `E2E_CHROMIUM_PATH=/path/to/chrome npm run test:e2e`. The tests
pass `--no-sandbox` (required in containers without user namespaces). In CI the `e2e` job runs
`npx playwright install --with-deps chromium` and only `npm run test:e2e`.

## License

Released under the [MIT License](LICENSE) — © 2026 Luca Donnaloia.
If you reuse or fork this project, keep the copyright notice and consider crediting
[Avinox Calc](https://avinox-calculator.lucad.cloud/).

The MIT license covers this repository. The hosted cloud overlay is maintained separately and is
not part of the public code. The Avinox Calc name and logo are not covered by the license: forks
are welcome — under a different name.
