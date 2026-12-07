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
            'theme.ariaLight': 'Switch to light mode'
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
            'theme.ariaLight': 'Passa al tema chiaro'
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
