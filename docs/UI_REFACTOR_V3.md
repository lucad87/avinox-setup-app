# Avinox Calc — UI/UX refactor plan v3 (public extract)

Date: 2026-12-06 · Status: planning, no implementation yet.
This is the **public, redacted extract** of the plan of record kept in the
development workspace. A private development companion carries additional
features (cloud import among them); its UI work is tracked in its own
repository and is deliberately not described here. Nothing from that
companion's code or documents belongs in this repository.

Supersedes `docs/UI_REFACTOR_PLAN.md` and `docs/UI_REFACTOR_V2.md`: the two
tabs Tuner/Route, the KB dialog, the four-block energy card and the collapsible
analysis blocks from those plans are already live.

## 0. Constraints

- Workflow: branch → `npm test` green → PR opened with the Windows `gh` →
  owner merges by hand from the GitHub UI → pull + deploy + live verify.
  Never push `master` (ruleset 24078029).
- Epic strategy: phases converge into the epic branch `refactor/ui-ux-v3`;
  phase PRs have **base = epic**; a single draft PR epic → master (#42) turns
  ready when the epic is complete and verified, and the owner merges it.
- No new dependencies, no build step: plain JS, UMD modules, pinned CDN libs.
- Privacy unchanged: files parsed and kept on device; network only for the
  model numbers and the explicit OpenStreetMap click.
- Parsers, energy model and `src/` API untouched by every phase.
- Service worker: this repository does not bump the cache on its own; the
  live leader (the development companion that the site deploys from) bumps
  once when it merges this refactor. Phase PRs here do not edit `sw.js`.
- e2e baseline `e2e-route.js` 163/167; checks pinning replaced behaviour are
  rewritten in the same branch that replaces it.
- Before/after screenshots for every visual proposal, desktop and mobile,
  light and dark.

## 1. Current public surface

Shell: sticky header (logo, Tuner/Route tabs, Export/Import/Clear/?/theme,
Install on mobile), footer. Light/dark themes; breakpoints 1280/1024/768/640.

1. Tuner: rider form + riding-style presets + advanced W/kg sliders in the
   sidebar; summary bar, four mode cards, Range & Duration charts vs DJI
   stock, calibration status card with a load-a-ride CTA.
2. Route empty: step 1 load card (dropzone, help disclosures, setup chip,
   distance/elevation/surface/composition/reserve), empty state below.
3. Route manual / with GPX: energy card + four collapsible analysis blocks
   (analysis, proposed modes with the "On the trail" table, map, elevation).
4. Route with a recording: ride selector, sticky ride map with channel
   selector, nine sensor graphs, calibration step, rides-analyzed dialog.
5. Saved calibration standalone; KB modal; enlarged-chart modal; welcome page.
6. New since the plan baseline: **Web Share Target** (a GPX shared from the
   phone lands in the same IndexedDB and is imported on open) and the share
   hint (a GPX can be shared, a .proto cannot).

## 2. Diagnosis (why it is hard to use today)

- P1 the load section auto-collapses after every load and the notice expires
  in 9 s: the user loses the controls exactly when they need them.
- P2 Route fields (reserve, surface, distance, elevation) only update the
  header line; recalculation waits for Analyze, while the Tuner recalculates
  live: two behaviours in one app.
- P3 the Gear tooltip shows a bucket mean (3.7) instead of the dominant gear.
- P4 on phones the Tuner shows two screens of form before any result.
- P5 touch: 24 px graph buttons, mouse-only drag reorder, hover-only cursor.
- P6 crowded mobile header; a ~6000 px Route page with a recording.
- P7 light-theme hints at ~3.7:1 contrast, below AA for 12 px text.
- P8 a redundant "Generate Custom Setup" button next to live recalculation.
- P9 alignment held by hacks (`.step-actions .btn { align-self: stretch }`).
- P10 tabs without arrow-key navigation; no tab state in the URL.
- P11 `app.js` monolith (4777 lines), duplicated theme readers, dead CSS.
- P12 four e2e checks pin superseded behaviour.
- P13-P19 first-run comprehension: the first paint assumes you know the
  purpose; mode cards bury the three copy-numbers among eight rows; jargon
  without inline help; Route shows a parameter wall before asking what you
  want to analyse; no way to try the app without your own files; drifting
  names ("Assist Bound" vs "Assist Level"); cryptic verdict with no next step.

## 3. Principles

One task per screen; state always visible; collapsing is the user's choice,
never the app's; every input that changes a number gives feedback within
400 ms; mobile-first with real touch alternatives; one component library;
AA everywhere; plain language first with jargon on demand; one visible next
step after every result; try before you own (local example files); slim means
depth hidden behind remembered disclosures, never functionality removed.

## 4. Target architecture (public part)

- Mobile shell: bottom tab bar, header overflow menu, sticky context bar.
- Tuner mobile: results first, setup in a remembered collapsible section;
  mode cards with the three numbers + Copy prominent, expert rows disclosed.
- Route: source-first chooser (route file / recording / type by hand / try an
  example) before parameters; the chooser exposes a **source registry**
  (`registerSource`) so the development companion can add its own sources
  without patching public modules — the boundary that keeps premium separate.
- First-run coach checklist (three auto-completing steps) replaces the
  one-shot welcome banner; it also covers the share-target arrival state
  ("imported from share") with explicit feedback.
- Plain-language next-step sentence after every result; verdict badge text
  unchanged (FEASIBLE / CRITICAL) so existing e2e assertions stay valid.
- Inline jargon help through the existing KB deep-link mechanism; one
  glossary; AA hints; keyboard tabs; one collapsible helper; UMD module split
  with the same DOM IDs.

## 5. Phases (each = one small PR, base = epic)

| Phase | Branch | Scope |
|---|---|---|
| F0 | `feat/first-run-clarity` | coach checklist, two-level mode cards + Copy, source-first chooser + local examples (synthetic assets, no calibration from examples), next-step sentences, inline jargon help, glossary, AA hints, share-arrival feedback |
| F1 | `fix/route-live-feedback` | no auto-collapse of the loader, live Route params (debounce), dominant-gear tooltip, the four outdated e2e checks rewritten |
| F2 | `feat/mobile-shell-touch` | bottom tab bar, header menu, sticky context bar, results-first Tuner on phones, ≥44 px targets, tap-cursor and button reorder for graphs |
| F3 | `refactor/ui-components-modules` | one collapsible helper, one button scale, keyboard tabs, dead CSS purge, UMD split with the source registry hook |
| F4 (optional) | `feat/url-state-dialogs` | tab in URL hash, dialog reopen guard, viewport-aware chart modal |

The private companion runs its own epic and its own phases (cloud-dialog
clarity, premium boundary); it merges this repository's master after each
public merge. Direction is public → companion only for shared UI.

## 6. Verification per phase

1. `npm start` on 3080, working tree on the phase branch.
2. `npm test` green, never piped through tail.
3. `e2e-route.js` baseline respected or improved; updated checks declared.
4. Targeted scripts (osm-button, pr34, pack-refresh, climbs) with URL argv.
5. Real files: the owner's recordings and GPX exports.
5b. First-run walkthrough in a fresh context: coach visible, example produces
    a verdict without touching personal calibration, three numbers visible
    without scroll at 390 px, jargon help opens the right KB section.
6. Before/after screenshots, desktop + mobile, light + dark.
7. Phase PR base = epic; owner merges; next phase rebased on the epic.
8. Epic complete: draft PR #42 ready; owner merges; deploy and live verify
   happen on the live leader afterwards, once.

## 0b. Approved direction (6/12, evening) — editorial redesign v3b

The owner approved the editorial direction as the base (tweaks may follow).
Source mockup lives in the development workspace only:
`mockups/avinox-ui-v3b-mockup.html`, screenshots in
`shots/ui-refactor/mockup-v3b/`.

Decisions:

- **Logo instead of the wordmark**: existing logo-full on the light rail,
  logo-mark on the dark rail and on mobile; white background of the PNGs made
  transparent. No new asset.
- **Bilingual IT/EN with an in-app switch**: initial language from the
  browser, choice remembered. i18n groundwork in R0; screen labels follow;
  KB and welcome long-form content get a dedicated translation pass in R5.
- **System serif headings** (Georgia stack), no downloaded font.
- **New IA**: Stima, Percorso, Dati, Setup, plus Guida. Desktop: left rail.
  Mobile: bottom bar Stima/Percorso/Dati, Setup and Guide behind the gear.
- **No feature removed**: the three numbers stay in a per-mode dialog with a
  single Copy and the expert rows listed below; Range & Duration charts move
  to a "Details" block on Stima; analysis blocks stay on Percorso; calibration
  becomes the Data home; the private companion's cloud import moves to Data.

Revised public phases (supersede the F0-F4 table above):

| Phase | Content | Est. |
|---|---|---|
| R0 | Foundation: paper/forest/lime tokens, Georgia serif, logo, desktop rail and mobile bottom bar, IT/EN switch, Guide | 3-4h |
| R1 | Stima: mode bars, battery gauge, action cards, first-run coach, "the three numbers" dialog with Copy, charts under Details | 4-6h |
| R2 | Percorso: source-first chooser, live parameters, no auto-collapse, estimate hero, reserve by mode, analysis blocks and On the trail | 5-7h |
| R3 | Dati and Setup: calibration home, rides used, file import, rider form/presets/sliders | 4-6h |
| R4 | Mobile and touch: sheets, targets ≥44px, graph subset, tap-cursor, arrow reorder | 3-5h |
| R5 | Hygiene: UMD modules, a11y, URL state, KB/welcome translation, final verification | 4-6h |

The private companion adapts the same boundaries in its own track (cloud import
in Data, dialog privacy note in V1, premium boundary in V2).

Extra verification: visual parity with the approved mockup (1440 and 390, light
and dark); language switch leaves no mixed strings on the active screen and
survives a refresh; logo renders without a white plate in both themes; the
three numbers, charts, analysis, waypoints, calibration and export all remain
reachable.