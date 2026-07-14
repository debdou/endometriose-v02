/* =============================================================
   ENDOMETRIOSIS RESET METHOD · booking page
   Cal.com handles the entire flow (time → form → Stripe → emails).
   This script:
     · loads price labels from /api/config
     · validates the configured CAL_LINK before mounting the embed
     · mounts the Cal.com inline embed if valid
     · falls back to a branded contact panel if the link is the
       env placeholder or otherwise invalid (so visitors never see
       Cal.com's raw 404 page when the env hasn't been set yet)
   ============================================================= */

(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* Cal.com official embed bootstrap · loads embed.js lazily */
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

  // The placeholder is a "not yet configured" sentinel · if it ever reaches the
  // embed, we show the branded fallback panel instead of Cal.com's raw 404.
  const PLACEHOLDER_CAL_LINK = 'endometriosis-reset-method/discovery-call';

  // Production fallback when /api/config can't be reached (file://, network blip).
  // Uses Débora's real Cal.com slug so the page still works.
  const FALLBACK_CFG = {
    priceLabel: 'Free',
    callLengthLabel: '15 minutes',
    calLink: 'debora-dourado/discovery-call',
  };

  const fetchConfig = async () => {
    if (location.protocol === 'file:' || location.search.includes('mock=1')) return FALLBACK_CFG;
    try {
      const r = await fetch('/api/config');
      if (!r.ok) throw new Error(String(r.status));
      return await r.json();
    } catch {
      return FALLBACK_CFG;
    }
  };

  const renderLabels = (cfg) => {
    $$('[data-price]').forEach((el) => { el.textContent = cfg.priceLabel; });
    $$('[data-call-length]').forEach((el) => { el.textContent = cfg.callLengthLabel; });
  };

  /** Cal.com handles are `{username}/{event-slug}` · two non-empty path segments separated by /  */
  const isValidCalLink = (link) => {
    if (!link || typeof link !== 'string') return false;
    if (link === PLACEHOLDER_CAL_LINK) return false;
    return /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(link);
  };

  const showFallback = (reason) => {
    const container = $('#cal-embed-container');
    const fallback = $('#cal-embed-fallback');
    const hint = $('#cal-embed-hint');
    if (container) container.hidden = true;
    if (fallback) fallback.hidden = false;
    if (hint) hint.hidden = true;
    console.info('[cal] Fallback shown · ' + reason);
  };

  /** Map this page's <html lang> to a Cal.com locale code.
   *  Cal.com supports: en, de, pt (European), pt-BR, nl, plus many others.
   *  We normalise pt-PT → pt and fall back to en for anything unknown. */
  const calLanguage = () => {
    const raw = (document.documentElement.lang || 'en').toLowerCase();
    const base = raw.split('-')[0];
    return ['en', 'de', 'pt', 'nl'].includes(base) ? base : 'en';
  };

  const initEmbed = (calLink) => {
    const container = $('#cal-embed-container');
    const direct = $('#cal-direct-link');
    if (!container) return;
    container.dataset.calLink = calLink;
    const lang = calLanguage();
    if (direct) {
      // Append ?cal.embed.language=xx so the deep-link page also opens
      // in the right language as a belt-and-braces fallback.
      direct.href = 'https://cal.com/' + calLink + '?cal.embed.language=' + lang;
    }

    Cal('init', 'discovery-call', { origin: 'https://app.cal.com' });
    Cal.ns['discovery-call']('ui', {
      theme: 'light',
      styles: { branding: { brandColor: '#C18B72' } },
      hideEventTypeDetails: false,
      layout: 'month_view',
    });
    Cal.ns['discovery-call']('inline', {
      elementOrSelector: '#cal-embed-container',
      calLink,
      config: { theme: 'light', layout: 'month_view', language: lang },
    });
  };

  const DISCOVERY_LINKS = {
    pt: 'debora-dourado/discovery-call-portugues',
    de: 'debora-dourado/discovery-call-deutsch',
    nl: 'debora-dourado/discovery-call-nederlands',
  };

  const init = async () => {
    if (!$('#cal-embed-container')) return;
    const cfg = await fetchConfig();
    renderLabels(cfg);

    const lang = calLanguage();
    if (DISCOVERY_LINKS[lang]) cfg.calLink = DISCOVERY_LINKS[lang];

    if (!isValidCalLink(cfg.calLink)) {
      showFallback('CAL_LINK is placeholder or invalid: ' + JSON.stringify(cfg.calLink));
      return;
    }

    initEmbed(cfg.calLink);
  };

  document.addEventListener('DOMContentLoaded', init);
})();
