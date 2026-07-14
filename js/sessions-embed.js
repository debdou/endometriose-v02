/* =============================================================
   ENDOMETRIOSIS RESET METHOD · sessions popup embed
   Wires the three paid-session CTAs on index/de/pt/nl pages to
   open the corresponding Cal.com event in a modal overlay.
   ============================================================= */

(() => {
  /* Cal.com embed bootstrap · loads embed.js lazily, identical pattern
     to booking.js so we don't fight with the existing namespace. */
  (function (C, A, L) {
    let p = function (a, ar) { a.q.push(ar); };
    let d = C.document;
    C.Cal = C.Cal || function () {
      let cal = C.Cal;
      let ar = arguments;
      if (!cal.loaded) {
        cal.ns = {};
        cal.q = cal.q || [];
        d.head.appendChild(d.createElement('script')).src = A;
        cal.loaded = true;
      }
      if (ar[0] === L) {
        const api = function () { p(api, arguments); };
        const namespace = ar[1];
        api.q = api.q || [];
        if (typeof namespace === 'string') {
          cal.ns[namespace] = cal.ns[namespace] || api;
          p(cal.ns[namespace], ar);
          p(cal, ['initNamespace', namespace]);
        } else p(cal, ar);
        return;
      }
      p(cal, ar);
    };
  })(window, 'https://app.cal.com/embed/embed.js', 'init');

  /* Page language → cal.com locale. Cal.com supports en/de/pt/nl directly. */
  const calLang = (() => {
    const raw = (document.documentElement.lang || 'en').toLowerCase();
    const base = raw.split('-')[0];
    return ['en', 'de', 'pt', 'nl'].includes(base) ? base : 'en';
  })();

  /* Three paid events per language · ns keys match data-pkg-book on each button. */
  const EVENT_LINKS = {
    en: {
      psychology:  'debora-dourado/womens-health-psychology',
      integrative: 'debora-dourado/integrative-session',
      reset:       'debora-dourado/reset-method-kickoff',
    },
    pt: {
      psychology:  'debora-dourado/womens-health-portugues',
      integrative: 'debora-dourado/integrative-session-portugues',
      reset:       'debora-dourado/reset-method-kickoff-portugues',
    },
    de: {
      psychology:  'debora-dourado/womens-health-deutsch',
      integrative: 'debora-dourado/integrative-session-deutsch',
      reset:       'debora-dourado/reset-method-kickoff-deutsch',
    },
    nl: {
      psychology:  'debora-dourado/womens-health-nederlands',
      integrative: 'debora-dourado/integrative-session-nederlands',
      reset:       'debora-dourado/method-kickoff-nederlands',
    },
  };
  const _links = EVENT_LINKS[calLang] || EVENT_LINKS.en;
  const EVENTS = [
    { ns: 'psychology',  link: _links.psychology },
    { ns: 'integrative', link: _links.integrative },
    { ns: 'reset',       link: _links.reset },
  ];

  /* Initialise the namespace the user is about to use, on demand.
     We previously initialised all three on page load, which lazy-loaded
     cal.com's embed.js even for readers who never click a CTA — extra
     JS sitting in memory that contributes to mobile Safari's tab-reload
     pressure. Now we only load embed.js on first CTA click. */
  const initialised = Object.create(null);
  const ensureInit = (ns) => {
    if (initialised[ns]) return;
    initialised[ns] = true;
    Cal('init', ns, { origin: 'https://app.cal.com' });
    Cal.ns[ns]('ui', {
      theme: 'light',
      styles: { branding: { brandColor: '#C18B72' } },
      hideEventTypeDetails: false,
      layout: 'month_view',
    });
  };

  /* Click handler · intercept the three session CTAs and open the modal.
     If JS fails or embed.js is blocked, the anchor's href is the natural
     fallback (cal.com opens in a new tab thanks to target="_blank"). */
  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-pkg-book]');
    if (!trigger) return;
    const ns = trigger.dataset.pkgBook;
    const entry = EVENTS.find((x) => x.ns === ns);
    if (!entry) return;
    event.preventDefault();
    ensureInit(ns);
    Cal.ns[ns]('modal', {
      calLink: entry.link,
      config: { layout: 'month_view', language: calLang, theme: 'light' },
    });
  });
})();
