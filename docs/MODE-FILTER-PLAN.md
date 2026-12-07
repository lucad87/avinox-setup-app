# Modalità selezionabili — piano

> Copia pubblica del design. La funzione è nella versione hosted; il sync del codice condiviso
> nel repo pubblico è pianificato. L'import cloud non fa parte della base pubblica.

Ultimo aggiornamento: 7 dicembre 2026.
Stato: design della versione hosted; sync pubblico pianificato.
Base: `master` = `6fb9b10` (logo dark live).

## Obiettivo

Permettere all'utente di scegliere quali modalità di assistenza usare davvero — ECO, AUTO,
TRAIL, TURBO — e far sì che Tuner e Route mostrino solo quelle, ricalcolando autonomia,
durata e distribuzione sulle modalità scelte.

È una scelta di **pianificazione dentro Avinox Calc**, non una disattivazione sulla bici:
la bici continua ad avere tutte le modalità, l'app cambia solo ciò che assume e mostra.

## Cosa significa "escludere una modalità"

- Le quattro modalità regolari: ECO, AUTO, TRAIL, TURBO. Almeno una deve restare
  selezionata.
- Boost è separato: non è una delle quattro card, ha una durata propria e resta fuori
  dalla selezione. Se in futuro si vorrà escludere anche Boost, sarà un'altra scelta.
- Le modalità custom proposte dalla Route (`ROUTE ENDURANCE`, `CLIMB`, `RESERVE`,
  `TECH`) sono un altro livello: non sono le quattro modalità stock e non vengono
  filtrate dalla selezione. La selezione riguarda le quattro modalità base.
- "Escludere" significa: non usarla nel piano e nei grafici, non contarla nel mix.
  La card resta visibile in grigio, come riferimento: un click la rimette nel piano.

## Come funziona oggi il modello

Va detto chiaro, perché decide cosa può cambiare e cosa no.

- **Energia del percorso** — `terrainEnergy` / `estimateRouteEnergy` in
  `src/energy-model.ts`: dipende da distanza, dislivello, peso totale, superficie e
  steepness. **Non usa il mix delle modalità.** Quindi escludere TURBO non riduce il
  `usedWh` del percorso né cambia il verdetto batteria: il lavoro per superare il
  terreno resta lo stesso.
- **Mix delle modalità** — `modeMixFor(climbRatio)` restituisce una quota fissa per
  ECO/AUTO/TRAIL/TURBO in base al rapporto salita/pianura. È usato in:
  - `/api/calculate-mission`, per la distribuzione percentuale dei modi sul percorso;
  - `tunerRanges`, per il mix di riferimento e per il **mix selezionato** che calcola
    il valore atteso della forbice.
- **Autonomia per modalità** — `tunerRanges` calcola
  `referenceWhPerKm × motorShare(mode) / anchorShare`. L'anchor resta il mix di
  riferimento: **le autonomie delle singole modalità non cambiano quando se ne esclude
  una**. Il filtro decide quali card mostrare e quale mix usare per il valore atteso.
  Esempio reale: con tutte le modalità la forbice è 77-144 km (atteso ~105 km); con
  ECO/AUTO è 103-144 km (atteso ~115 km). L'autonomia di ECO resta 144 km in entrambi
  i casi.
- **Durata** — `movingSpeedKmH` usa la potenza del motore: più assistenza significa più
  velocità e meno ore. Un'assistenza più bassa fa durare la batteria più a lungo in ore,
  ma il giro richiede più tempo.
- **Fattibilità del percorso** — resta terrain-based: la selezione non crea energia.
  L'autonomia stimata del piano può migliorare perché il mix selezionato usa modalità
  più leggere, ma il rider deve pedalare di più e andare più piano.

Conseguenza: l'aspettativa "escludo TURBO e la batteria dura di più" è **vera per
l'autonomia stimata del piano e per la durata**, non per l'energia del percorso. La UI
deve mostrarlo come forbice/valore atteso e spiegare l'assunzione, non come un numero
magico.

## Scelte di prodotto

1. **Click sulle card**: cliccare ECO, AUTO, TRAIL o TURBO include o esclude quella
   modalità. Almeno una resta attiva; la scelta è persistita con le impostazioni del
   Tuner.
2. **Tuner**: tutte le card restano visibili; le modalità attive sono normali, le escluse
   diventano grigie. Grafici e distribuzione usano solo le attive.
3. **Autonomia e durata**: un riquadro **Selected plan** mostra due valori etichettati,
   **Expected range** (~115 km) e **Expected ride time** (~7,8 h) del mix scelto, più
   accanto la forbice migliore/peggiore tra le modalità attive. Con una sola modalità la
   forbice sparisce e restano i due valori.
4. **Route**: la distribuzione ECO/AUTO/TRAIL/TURBO usa solo le modalità selezionate;
   le modalità custom proposte restano. La fattibilità resta terrain-based.
5. **Avviso**: se il percorso ha tratti ripidi e la selezione esclude TRAIL/TURBO,
   dirlo: la stima assume che quei tratti si salgano con le modalità scelte. Non è un
   blocco, è un avviso.
6. **Nessun doppio conteggio**: non applicare il mix due volte all'energia del percorso.
   Il mix governa la ripartizione e la forbice, non il `usedWh` del terreno.
7. **Compatibilità**: un client vecchio che non manda `modes` continua a ricevere tutte
   le modalità, come oggi.
8. **Reset**: **Clear all data** riporta la selezione a tutte le modalità.

## API e modello

### Parametro `modes`

Nuovo parametro opzionale su:

- `POST /api/calculate`
- `POST /api/calculate-mission`
- `POST /api/route-modes`

Forme accettate: `modes: ["eco","auto"]` oppure `modes: "eco,auto"`.
Helper `readModes(value)`:

- assente → tutte le modalità (compatibilità);
- array/stringa valida con almeno una modalità → quelle, in ordine `MODE_KEYS`;
- stringa vuota o nessuna modalità valida → 400 con messaggio chiaro;
- duplicati ignorati.

### Mix filtrato

`modeMixFor(climbRatio, allowed = MODE_KEYS)`:

- calcola il mix attuale;
- tiene solo le chiavi in `allowed`;
- rinomina le quote rimaste a somma 1 (se una modalità è esclusa, la sua quota si
  ridistribuisce in proporzione tra le altre);
- se `allowed` ha una sola modalità, la quota è 1;
- se `allowed` è vuoto, il chiamante risponde 400 (non si inventa un fallback silenzioso).

### Tuner (`/api/calculate`)

- `stockModes` filtrate su `modes` per la risposta: il confronto stock mostra solo le
  modalità scelte. L'anchor del consumo resta il mix di riferimento completo.
- `stockTypical` calcolato come prima; `ranges.stock` resta la stessa formula.
- Le risposte `eco/auto/trail/turbo` contengono tutte le modalità (per il riferimento
  grigio) più `selectedModes`; la UI evidenzia le attive e spegne le escluse.
- La risposta include `selectedModes` e una `rangeBand` con
  `rangeMin/rangeMax/rangeExpected/runtimeMin/runtimeMax/runtimeExpected`, calcolata
  sulle modalità selezionate e sul loro mix.
- La formula `tunerRanges` non cambia: il mix selezionato serve per il valore atteso
  della forbice, non per alterare le autonomie delle singole modalità.

### Route (`/api/calculate-mission`)

- `distribution` usa il mix filtrato; le percentuali delle modalità escluse sono 0 o
  assenti.
- `usedWh`, `feasible`, `energy` restano terrain-based: non cambiano con la selezione.
- La risposta include `selectedModes` e la forbice di autonomia del piano.
- La distribuzione mostrata nel grafico del mix usa solo le modalità selezionate.

### Route modes (`/api/route-modes`)

- Le modalità custom proposte restano le stesse: non sono le quattro stock.
- La risposta include `selectedModes` e un avviso quando il percorso ha steep share
  alto e la selezione esclude TRAIL/TURBO. Riusare la soglia già usata per `TECH`
  (`steepShare >= 12`) o il `gradeDistribution.steep + extreme`.
- L'avviso non blocca l'analisi.

## UI

### Tuner

- Card cliccabili: un click include o esclude la modalità. Le attive restano normali, le
  escluse diventano grigie; almeno una resta attiva.
- Grafici range/runtime: solo le modalità attive; la legenda "DJI stock" usa le stock mode
  attive.
- **Selected plan**: un riquadro sopra le card con il valore atteso del mix (per esempio
  "~115 km · ~7,8 h") e la forbice best/worst tra le modalità attive.
- Il selettore del motore/pacco resta com'è; la selezione non cambia la bici.

### Route

- La distribuzione del mix mostra solo le modalità selezionate.
- Le card dei modi proposti restano; l'avviso sui tratti ripidi compare vicino al
  verdetto o alla distribuzione.
- La forbice di autonomia del piano usa le modalità selezionate.
- Se l'utente cambia la selezione mentre un'analisi è in corso, il guard di sequenza
  già presente ignora la risposta vecchia.

### Persistenza

- Chiave nella form salvata (`avinox-form`) o nuova chiave dedicata; meglio dentro la
  form per il reset e l'export.
- `Clear all data` riporta a tutte.
- Default: tutte, così un utente esistente non vede cambiare nulla.

### Mobile

- Le card restano leggibili e cliccabili; il riquadro Selected plan non deve occupare
  mezza pagina.

## Test

### Unit

- `modeMixFor` con tutte, con un sottoinsieme, con una sola modalità: somma 1 e quote
  corrette.
- `modeMixFor` con modalità sconosciute o vuote: comportamento deciso.
- `tunerRanges`: le autonomie delle singole modalità restano le stesse quando si
  filtra; il `selectedMix` è zero sulle modalità escluse e somma 1 sulle altre; il
  `referenceWhPerKm` resta lo stesso.
- `estimateRouteEnergy`: invariato al variare di `modes` (test esplicito: la selezione
  non cambia il `usedWh`).
- `rangeBand`: best/worst/expected coerenti; una sola modalità → stessi valori.
- Compatibilità: senza `modes` tutto come prima.

### Server

- `/api/calculate` con `modes` assente, tutte, sottoinsieme, una, vuoto.
- `/api/calculate-mission`: distribuzione filtrata, `usedWh` invariato.
- `/api/route-modes`: avviso con selezione ridotta e percorso ripido; nessun avviso con
  tutte le modalità.
- Vecchi client: risposta invariata.

### Browser / E2E

- Clicca TRAIL/TURBO: le card diventano grigie, i grafici mostrano solo ECO/AUTO.
- Clicca di nuovo TURBO: torna attiva e il riquadro Selected plan cambia.
- Refresh: la selezione resta.
- Clear all data: torna a tutte.
- Route con un percorso ripido e selezione senza TRAIL/TURBO: avviso visibile.
- Route con tutte le modalità: nessun avviso.
- Mobile: card e Selected plan leggibili.
- L'ultima card attiva non si può spegnere: toast.

## Fasi e stime

| Fase | Cosa | Stima |
|---|---|---|
| 1 | Modello e server: `readModes`, `modeMixFor` filtrato, forbice, risposte | 1 giorno |
| 2 | UI Tuner: card cliccabili, persistenza, grafici, Selected plan | 1-1,5 giorni |
| 3 | Route: distribuzione, avviso steep, forbice | 0,5-1 giorno |
| 4 | Test, documentazione, verifica E2E | 0,5 giorno |

Totale: **3-4 giorni**. La parte server è piccola; la UI e la coerenza dei numeri sono
la parte che richiede attenzione.

## Decisioni aperte

- **Nascondere o solo escludere?** Risolto: card cliccabili, le escluse restano visibili
  in grigio come riferimento; il calcolo usa solo le attive.
- **Forbice o numero unico?** Risolto: **Selected plan** mostra il valore atteso del mix,
  con la forbice best/worst; con una sola modalità, valore unico.
- **Stock comparison**: usa le stock mode attive; le card escluse sono il riferimento.
- **Fattibilità**: resta terrain-based. Non cambiare la formula dell'energia del percorso
  per far "crescere" il verdetto: sarebbe un doppio conteggio e una promessa falsa.
- **Boost**: fuori dalla selezione; la durata Boost resta un'impostazione a parte.
- **Free o premium**: funzione base, gratuita. È una scelta di pianificazione, non un
  servizio cloud.
- **Modalità custom della Route**: restano fuori dal filtro; se in futuro si vorrà
  selezionare anche quelle, è un secondo passo.

## Fuori perimetro

- Disattivare le modalità sulla bici o scriverle via BLE: è il progetto separato già
  escluso dalla roadmap.
- Cambiare la formula dell'energia del terreno per far apparire un'autonomia maggiore.
- Applicare il mix due volte (una all'energia del percorso, una alla ripartizione).
- Filtrare le modalità custom della Route come se fossero le quattro stock.
