// Consent Mode v2 + GDPR banner.
// The default-denied state is set inline in <head> before gtag.js loads.
// This script only renders the banner and updates consent on user choice.

(function () {
  'use strict';

  var STORAGE_KEY = 'erm_consent_v1';
  var TTL_MS = 1000 * 60 * 60 * 24 * 180; // 6 months

  var lang = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
  if (['en', 'de', 'nl', 'pt'].indexOf(lang) === -1) lang = 'en';

  var copy = {
    en: {
      body: 'We use cookies to measure traffic with Google Analytics and improve your experience.',
      accept: 'Accept', reject: 'Reject', learn: 'Learn more', learnHref: '/terms#privacy'
    },
    de: {
      body: 'Wir verwenden Cookies, um den Traffic mit Google Analytics zu messen und dein Erlebnis zu verbessern.',
      accept: 'Akzeptieren', reject: 'Ablehnen', learn: 'Mehr erfahren', learnHref: '/de/terms#privacy'
    },
    nl: {
      body: 'We gebruiken cookies om verkeer te meten met Google Analytics en je ervaring te verbeteren.',
      accept: 'Accepteren', reject: 'Weigeren', learn: 'Meer informatie', learnHref: '/nl/terms#privacy'
    },
    pt: {
      body: 'Utilizamos cookies para medir o tráfego com o Google Analytics e melhorar a tua experiência.',
      accept: 'Aceitar', reject: 'Recusar', learn: 'Saber mais', learnHref: '/pt/terms#privacy'
    }
  }[lang];

  function readStored() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.ts || Date.now() - parsed.ts > TTL_MS) return null;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function store(choice) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ choice: choice, ts: Date.now() }));
    } catch (e) {}
  }

  function applyConsent(choice) {
    if (typeof window.gtag !== 'function') return;
    var granted = choice === 'granted';
    window.gtag('consent', 'update', {
      ad_storage: granted ? 'granted' : 'denied',
      ad_user_data: granted ? 'granted' : 'denied',
      ad_personalization: granted ? 'granted' : 'denied',
      analytics_storage: granted ? 'granted' : 'denied'
    });
    if (granted) {
      window.gtag('event', 'page_view', {
        page_path: location.pathname + location.search,
        page_title: document.title,
        page_location: location.href
      });
    }
  }

  function fireBookingConversion() {
    if (typeof window.gtag !== 'function') return;
    if (!/booking-confirmed/.test(location.pathname)) return;
    window.gtag('event', 'generate_lead', {
      currency: 'EUR',
      value: 0,
      page_path: location.pathname
    });
  }

  function injectStyles() {
    if (document.getElementById('erm-consent-styles')) return;
    var s = document.createElement('style');
    s.id = 'erm-consent-styles';
    s.textContent =
      '.erm-consent{position:fixed;left:1rem;right:1rem;bottom:1rem;z-index:9999;' +
      'background:#FBF6EC;color:#2a2419;border:1px solid rgba(42,36,25,.18);' +
      'border-radius:12px;' +
      'box-shadow:0 -2px 24px rgba(42,36,25,.08),0 14px 40px rgba(0,0,0,.12);' +
      'padding:.7rem .9rem;display:flex;flex-wrap:wrap;align-items:center;' +
      'gap:.5rem .9rem;font-family:Inter,system-ui,sans-serif;font-size:.875rem;' +
      'line-height:1.4;max-width:48rem;margin:0 auto;}' +
      '.erm-consent__text{flex:1 1 16rem;min-width:0;margin:0;}' +
      '.erm-consent__link{color:#2a2419;text-decoration:underline;text-underline-offset:2px;}' +
      '.erm-consent__actions{display:flex;gap:.4rem;flex:0 0 auto;}' +
      '.erm-consent__btn{font:inherit;font-size:.875rem;padding:.55rem 1rem;min-height:40px;' +
      'min-width:5.5rem;border-radius:999px;border:1px solid #2a2419;' +
      'background:transparent;color:#2a2419;cursor:pointer;text-align:center;' +
      'transition:background .2s ease,color .2s ease,border-color .2s ease;}' +
      '.erm-consent__btn--primary{background:#2a2419;color:#F4ECDD;}' +
      '.erm-consent__btn:hover{background:#C18B72;color:#fff;border-color:#C18B72;}' +
      '.erm-consent__btn--primary:hover{background:#1a1510;color:#F4ECDD;border-color:#1a1510;}' +
      '.erm-consent__btn:focus-visible{outline:2px solid #C18B72;outline-offset:2px;}' +
      '@media (max-width:520px){.erm-consent{padding:.6rem .8rem;gap:.4rem .6rem;}' +
      '.erm-consent__text{flex:1 1 100%;font-size:.825rem;}' +
      '.erm-consent__actions{flex:1 1 100%;justify-content:flex-end;}' +
      '.erm-consent__btn{flex:0 1 auto;padding:.5rem .9rem;min-height:38px;min-width:5rem;}}';
    document.head.appendChild(s);
  }

  function buildBanner() {
    injectStyles();
    var bar = document.createElement('div');
    bar.className = 'erm-consent';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Cookie consent');
    bar.innerHTML =
      '<p class="erm-consent__text">' + copy.body +
      ' <a class="erm-consent__link" href="' + copy.learnHref + '">' + copy.learn + '</a></p>' +
      '<div class="erm-consent__actions">' +
      '<button type="button" class="erm-consent__btn" data-choice="denied">' + copy.reject + '</button>' +
      '<button type="button" class="erm-consent__btn erm-consent__btn--primary" data-choice="granted">' + copy.accept + '</button>' +
      '</div>';

    document.body.appendChild(bar);

    var prevPadding = document.body.style.paddingBottom || '';
    function reserveSpace() {
      document.body.style.paddingBottom = (bar.getBoundingClientRect().height + 16) + 'px';
    }
    reserveSpace();
    window.addEventListener('resize', reserveSpace);

    bar.addEventListener('click', function (e) {
      var target = e.target && e.target.closest ? e.target.closest('[data-choice]') : null;
      if (!target) return;
      var choice = target.getAttribute('data-choice');
      store(choice);
      applyConsent(choice);
      window.removeEventListener('resize', reserveSpace);
      document.body.style.paddingBottom = prevPadding;
      bar.remove();
      if (choice === 'granted') fireBookingConversion();
    });
  }

  function init() {
    var stored = readStored();
    if (stored) {
      applyConsent(stored.choice);
      if (stored.choice === 'granted') fireBookingConversion();
      return;
    }
    buildBanner();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
