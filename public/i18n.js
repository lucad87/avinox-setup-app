/* Avinox Calc — minimal i18n layer (R0).
   The interface ships in English and Italian, chosen from the browser on the
   first visit and remembered afterwards. Screens are translated phase by
   phase: this file carries the shell and the strings marked data-i18n. */
(function (root) {
    'use strict';

    var KEY = 'avinox-lang';

    var DICT = {
        en: {
            'nav.stima': 'Estimate',
            'nav.percorso': 'Route',
            'nav.guide': 'Guide',
            'actions.install': 'Install',
            'actions.export': 'Export',
            'actions.import': 'Import',
            'actions.clear': 'Clear all data',
            'actions.clearShort': 'Clear',
            'actions.more': 'More actions',
            'summary.title': 'Your Avinox setup',
            'summary.subtitle': 'Copy these exact values into the DJI Avinox mobile application',
            'theme.dark': 'Dark',
            'theme.light': 'Light',
            'theme.ariaDark': 'Switch to dark mode',
            'theme.ariaLight': 'Switch to light mode',
            'nav.setup': 'Setup',
            'stima.title': 'Your estimate',
            'stima.updated': 'Updated now',
            'stima.totalWeight': 'Total weight',
            'stima.modes': 'Range by mode',
            'stima.battery': 'Battery available',
            'stima.charge': 'charge',
            'stima.initial': 'Initial estimate · bike setup',
            'stima.calibrated': 'Calibrated on your rides',
            'stima.addRoute': 'Add a route',
            'stima.distance': 'distance',
            'stima.climb': 'climbing',
            'stima.calibrate': 'Calibrate with your rides',
            'stima.rides': 'rides',
            'stima.hours': 'h',
            'stima.details': 'Details · Range & Duration',
            'stima.coach.title': 'First time?',
            'stima.coach.step1': '1 Set up your bike',
            'stima.coach.step2': '2 Copy the three numbers',
            'stima.coach.step3': '3 Load a ride',
            'actions.importGpx': 'Import GPX / KML',
            'actions.importProto': 'Import .proto',
            'mode.hint': 'What to copy into the DJI Avinox app for this mode.',
            'mode.level': 'Assist level',
            'mode.power': 'Max power',
            'mode.torque': 'Max torque',
            'mode.copy': 'Copy the three numbers',
            'mode.overrun': 'Max overrun',
            'mode.start': 'Assist start',
            'mode.continued': 'Continued assist',
            'mode.consumption': 'Consumption',
            'setup.title': 'Setup',
            'setup.subtitle': 'Bike, rider and riding style — everything the estimate is built on.'
        },
        it: {
            'nav.stima': 'Stima',
            'nav.percorso': 'Percorso',
            'nav.guide': 'Guida',
            'actions.install': 'Installa',
            'actions.export': 'Esporta',
            'actions.import': 'Importa',
            'actions.clear': 'Cancella tutto',
            'actions.clearShort': 'Cancella',
            'actions.more': 'Altre azioni',
            'summary.title': 'Il tuo setup Avinox',
            'summary.subtitle': "Copia questi valori esatti nell'app DJI Avinox",
            'theme.dark': 'Scuro',
            'theme.light': 'Chiaro',
            'theme.ariaDark': 'Passa al tema scuro',
            'theme.ariaLight': 'Passa al tema chiaro',
            'nav.setup': 'Setup',
            'stima.title': 'La tua stima',
            'stima.updated': 'Aggiornata ora',
            'stima.totalWeight': 'Peso totale',
            'stima.modes': 'Autonomia per modalità',
            'stima.battery': 'Batteria disponibile',
            'stima.charge': 'carica',
            'stima.initial': 'Stima iniziale · setup bici',
            'stima.calibrated': 'Calibrata sui tuoi giri',
            'stima.addRoute': 'Aggiungi un percorso',
            'stima.distance': 'distanza',
            'stima.climb': 'dislivello',
            'stima.calibrate': 'Calibra con i tuoi giri',
            'stima.rides': 'giri',
            'stima.hours': 'h',
            'stima.details': 'Dettagli · Autonomia e durata',
            'stima.coach.title': 'Prima volta?',
            'stima.coach.step1': '1 Imposta la bici',
            'stima.coach.step2': '2 Copia i tre numeri',
            'stima.coach.step3': '3 Carica un giro',
            'actions.importGpx': 'Importa GPX / KML',
            'actions.importProto': 'Importa .proto',
            'mode.hint': "Cosa copiare nell'app DJI Avinox, per questo modo.",
            'mode.level': 'Livello assistenza',
            'mode.power': 'Potenza massima',
            'mode.torque': 'Coppia massima',
            'mode.copy': 'Copia i tre numeri',
            'mode.overrun': 'Overrun massimo',
            'mode.start': 'Avvio assistenza',
            'mode.continued': 'Assistenza continua',
            'mode.consumption': 'Consumo',
            'setup.title': 'Setup',
            'setup.subtitle': 'Bici, rider e stile di guida — tutto ciò su cui si basa la stima.'
        }
    };

    var lang = 'en';

    function t(key) {
        return (DICT[lang] && DICT[lang][key]) || DICT.en[key] || key;
    }

    function apply() {
        document.documentElement.setAttribute('lang', lang);
        document.querySelectorAll('[data-i18n]').forEach(function (el) {
            var key = el.getAttribute('data-i18n');
            if (key) el.textContent = t(key);
        });
        document.querySelectorAll('[data-i18n-title]').forEach(function (el) {
            var key = el.getAttribute('data-i18n-title');
            if (key) el.setAttribute('title', t(key));
        });
        document.querySelectorAll('[data-lang-toggle]').forEach(function (btn) {
            btn.textContent = lang === 'it' ? 'English' : 'Italiano';
            btn.setAttribute('lang', lang === 'it' ? 'en' : 'it');
            btn.setAttribute('aria-label', lang === 'it' ? 'Switch to English' : 'Passa all\u2019italiano');
        });
        document.dispatchEvent(new CustomEvent('avinox:lang', { detail: lang }));
    }

    function set(next) {
        lang = next === 'it' ? 'it' : 'en';
        try { localStorage.setItem(KEY, lang); } catch (e) { /* private mode */ }
        apply();
    }

    function init() {
        var saved = null;
        try { saved = localStorage.getItem(KEY); } catch (e) { /* ignore */ }
        var fromBrowser = String(navigator.language || 'en').toLowerCase().indexOf('it') === 0;
        lang = (saved === 'it' || saved === 'en') ? saved : (fromBrowser ? 'it' : 'en');
        apply();
        document.querySelectorAll('[data-lang-toggle]').forEach(function (btn) {
            btn.addEventListener('click', function () { set(lang === 'it' ? 'en' : 'it'); });
        });
    }

    root.AvinoxI18n = {
        init: init,
        set: set,
        t: t,
        get lang() { return lang; }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})(window);
