# Allineamento tra repo pubblico e hosted

## Regola

**Public-first per il codice condiviso; overlay privato per il cloud.**

- Una funzione condivisa nasce nel repo pubblico, con PR e test.
- Il repo privato fa merge del pubblico e aggiunge solo l'overlay cloud/deploy.
- Una modifica solo cloud non entra nel pubblico.

## Confine

Pubblico:

- `src/energy-model.ts`, `src/server.ts` senza blocco cloud;
- `public/app.js`, `public/index.html`, `public/styles.css` senza UI cloud;
- parser, grafici, mappa, export, KB/welcome nella variante locale;
- design docs e test condivisi.

Privato:

- `src/avinox-cloud.ts` e test;
- rotte `/api/cloud/*`, sessioni, chiavi;
- dialog/riga cloud e test cloud;
- deploy, compose, `.env`, runbook.

## Checklist di sync pubblico

1. Parti dal branch pubblico aggiornato.
2. Copia solo i file e i blocchi condivisi.
3. Verifica che non compaiano marker privati:
   - `avinox-cloud`
   - `/api/cloud`
   - `x-cloud-session`
   - `cloudDialog`, `cloudImportRow`
   - `AVINOX_MC_KEY`, `AVINOX_WK_`
4. Aggiorna le varianti pubbliche di README, KB e welcome (niente cloud).
5. Bump del service worker.
6. `npm test`, `npx tsc --noEmit`, `node --check`.
7. PR nel pubblico; il merge lo fa il maintainer.

## Stato attuale

La documentazione e il sync del codice condiviso sono completati. La base pubblica include M1,
modalità selezionabili e Routes & Calibration; l'import cloud resta nell'overlay privato. Le
prossime funzioni condivise seguono il flusso public-first descritto sopra.
