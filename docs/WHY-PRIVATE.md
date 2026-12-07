# Perché Avinox Calc ha un repository privato

> English summary: this repository is the MIT-licensed open-source base. The hosted app adds an
> optional Avinox cloud import and the related server/signing code, maintained in a private
> repository. The sections below explain the boundary, the reasons and how to self-host the base.

## Due parti, un'applicazione

Avinox Calc è fatto di due livelli:

- **base open source** (questo repository): Tuner, pianificazione, analisi dei file locali
  (`.gpx`, `.kml`, `.proto`), modello energetico, interfaccia, test;
- **overlay hosted** (repository privato): import cloud Avinox, firma delle richieste, gestione
  delle sessioni, deploy e runbook operativo.

La versione hosted è quella su https://avinox-calculator.lucad.cloud/. La base pubblica è
sufficiente per usare l'app con file locali.

## Perché l'overlay è privato

1. **Credenziali e sicurezza.** L'import cloud riceve email e password dell'account Avinox e
   gestisce chiavi di firma e token di sessione. Tenere quel codice separato riduce la superficie
   esposta e permette di ruotare le chiavi senza pubblicare il flusso.
2. **Licenza.** Dopo alcuni riutilizzi del codice che non conservavano il notice della licenza
   MIT, ho scelto di non pubblicare più le parti avanzate. La base pubblica resta MIT e il notice
   va mantenuto anche nei fork.
3. **Manutenzione.** L'overlay segue il backend Avinox e l'infrastruttura; tenerlo separato evita
   di legare la base open source a dettagli che cambiano spesso.

## Cosa resta pubblico

- modello energetico e API di calcolo;
- Tuner, Plan, Rides con file locali;
- parser `.proto`, GPX/KML, grafici, mappa, export;
- Knowledge Base e welcome page nella variante locale;
- test e documentazione di design.

## Cosa non è incluso

- `src/avinox-cloud.*` e le rotte `/api/cloud/*`;
- chiavi Avinox, sessioni cloud, deploy, compose e runbook;
- la documentazione operativa cloud.

## Self-hosting

La base pubblica si avvia con `npm start` e funziona con file caricati dal dispositivo. L'import
cloud non è disponibile in questa base: per usarlo serve la versione hosted, che resta gratuita.
Se vuoi contribuire a una funzione condivisa, apri una PR qui; le modifiche all'overlay restano
nel repository privato.

## Licenza

Il codice di questo repository è distribuito con licenza MIT (vedi `LICENSE`). Se lo riusi o lo
forki, conserva il copyright e il notice. Il nome e il logo Avinox Calc non sono coperti dalla
licenza.
