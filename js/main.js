/* =============================================================
   ENDOMETRIOSIS RESET METHOD · main script
   Cursor · smooth scroll · nav · reveals · parallax · magnetic
   Vanilla JS, no build step. Lenis loaded via CDN in HTML.
   ============================================================= */

(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Touch devices (iOS Safari especially) are RAM- and GPU-constrained. The
  // ambient canvas + continuous RAF loops were tipping iPad into GPU process
  // restarts (screen blackout + recover) and iPhone into full tab reloads
  // (scroll resets to top of page). Heavy decorative work is desktop-only.
  const isTouch = matchMedia('(hover: none) and (pointer: coarse)').matches
    || 'ontouchstart' in window;

  // Mobile Safari (and to a lesser extent desktop Safari) kills + reloads the
  // foreground tab under memory pressure. Symptom: page silently reloads after
  // ~1-2 min of reading, scroll resets to 0. We take ownership of scroll
  // restoration: save scrollY per-path while the page is open, and on the
  // next pageshow restore it if the save is RECENT (≤60 s) — that recency
  // window is the signal "Safari just killed and reloaded this tab", since
  // sessionStorage survives a process restart but is empty in a brand-new tab.
  //
  // We deliberately do NOT gate on performance.getEntriesByType(...).type
  // because Safari's process-restart reload often reports 'navigate' rather
  // than 'reload', and our prior gating let those slip through (= user lands
  // at top, the very symptom we're trying to fix). Stale entries (>60 s)
  // are ignored, so a brand-new visit that happens to share a path with an
  // old saved entry still lands at the top normally.
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (_) {}
  const SCROLL_KEY = 'erm_scroll_v4';
  // Save TTL (we drop these from storage so the blob doesn't grow forever).
  const SCROLL_SAVE_TTL = 10 * 60 * 1000; // 10 min
  // Restore window — only restore if the save is fresher than this. The 3-min
  // window covers iPhone Auto-Lock + Safari resume cycles (default Auto-Lock
  // is 1-2 min) without falsely restoring on a brand-new visit minutes later.
  // The 15 s heartbeat below keeps actively-read pages' timestamps fresh.
  const SCROLL_RESTORE_TTL = 180 * 1000; // 3 min
  // Mirror writes into BOTH sessionStorage (per-tab, normal case) AND
  // localStorage (cross-tab, survives every iOS Safari reload scenario
  // including the case where Safari kills the WebContent process and
  // wipes sessionStorage). On read, prefer sessionStorage and fall back
  // to localStorage so a normal same-tab restore is not polluted by an
  // older tab's position. TTL filtering still applies to both.
  const readMap = () => {
    try {
      const s = sessionStorage.getItem(SCROLL_KEY);
      if (s) {
        const parsed = JSON.parse(s);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (_) {}
    try {
      const l = localStorage.getItem(SCROLL_KEY);
      if (l) {
        const parsed = JSON.parse(l);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (_) {}
    return {};
  };
  const writeMap = (m) => {
    const s = JSON.stringify(m);
    try { sessionStorage.setItem(SCROLL_KEY, s); } catch (_) {}
    try { localStorage.setItem(SCROLL_KEY, s); } catch (_) {}
  };
  const saveScroll = () => {
    const m = readMap();
    const now = Date.now();
    Object.keys(m).forEach((k) => { if (now - (m[k] && m[k].t || 0) > SCROLL_SAVE_TTL) delete m[k]; });
    m[location.pathname] = { y: window.scrollY, t: now };
    writeMap(m);
  };
  const restoreScroll = (e) => {
    if (location.hash) return; // anchor link wins
    const entry = readMap()[location.pathname];
    if (!entry) return;
    const age = Date.now() - entry.t;
    // bfcache restore is always safe to honor (page is being put back exactly
    // where the user left it); for everything else require a fresh save so we
    // don't restore on a brand-new visit that happens to share the same path.
    if (!(e && e.persisted) && age > SCROLL_RESTORE_TTL) return;
    if (entry.y > 0) window.scrollTo(0, entry.y);
  };
  window.addEventListener('pageshow', restoreScroll);
  // Save on scroll (throttled), pagehide, and visibility-hidden so we always
  // have a recent timestamp even if iOS skips pagehide when killing the tab.
  let scrollSaveTimer = 0;
  window.addEventListener('scroll', () => {
    if (scrollSaveTimer) return;
    scrollSaveTimer = setTimeout(() => { scrollSaveTimer = 0; saveScroll(); }, 300);
  }, { passive: true });
  window.addEventListener('pagehide', saveScroll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveScroll(); });
  // Heartbeat: keep the timestamp fresh even when the user is reading without
  // scrolling, so the 60-second restore window starts from "now" rather than
  // from the last scroll. Without this, a long pause + Safari reload lands
  // outside the window and we wrongly don't restore.
  setInterval(() => { if (!document.hidden) saveScroll(); }, 15 * 1000);

  /* -----------------------------------------------------
     CUSTOM CURSOR  ·  dot follower + lagging halo
     ----------------------------------------------------- */
  const initCursor = () => {
    if (matchMedia('(hover: none)').matches || reduced) {
      document.body.classList.add('no-cursor');
      return;
    }

    const dot = document.createElement('div');
    const halo = document.createElement('div');
    dot.className = 'cursor-dot';
    halo.className = 'cursor-halo';
    document.body.append(dot, halo);

    let mx = window.innerWidth / 2,
        my = window.innerHeight / 2,
        dx = mx, dy = my,   // dot position
        hx = mx, hy = my;   // halo position

    // RAF · pauses when both dot+halo have settled within 0.4px of target.
    // Restarts when the mouse moves. Saves an idle 60fps loop running forever.
    let rafId = 0;
    const tick = () => {
      // dot · quick
      dx += (mx - dx) * 0.55;
      dy += (my - dy) * 0.55;
      // halo · lagging
      hx += (mx - hx) * 0.14;
      hy += (my - hy) * 0.14;

      dot.style.transform  = `translate3d(${dx}px, ${dy}px, 0) translate(-50%, -50%)`;
      halo.style.transform = `translate3d(${hx}px, ${hy}px, 0) translate(-50%, -50%)`;

      // Stop when nothing is moving · halo lerps slower so it's the gate
      const settled =
        Math.abs(mx - dx) < 0.4 && Math.abs(my - dy) < 0.4 &&
        Math.abs(mx - hx) < 0.4 && Math.abs(my - hy) < 0.4;
      if (settled) { rafId = 0; return; }
      rafId = requestAnimationFrame(tick);
    };
    const wake = () => { if (!rafId) rafId = requestAnimationFrame(tick); };

    const move = (e) => { mx = e.clientX; my = e.clientY; wake(); };
    window.addEventListener('mousemove', move, { passive: true });

    document.addEventListener('mouseleave', () => {
      dot.classList.add('cursor-hidden');
      halo.classList.add('cursor-hidden');
    });
    document.addEventListener('mouseenter', () => {
      dot.classList.remove('cursor-hidden');
      halo.classList.remove('cursor-hidden');
      wake();
    });
    // Initial position render (no animation needed)
    dot.style.transform  = `translate3d(${dx}px, ${dy}px, 0) translate(-50%, -50%)`;
    halo.style.transform = `translate3d(${hx}px, ${hy}px, 0) translate(-50%, -50%)`;

    // Hover states via delegation
    const hoverSelectors = 'a, button, [data-cursor="hover"], .faq-q, input, textarea, select, label';
    const imageSelectors = '[data-cursor="image"]';
    const textSelectors  = '[data-cursor="text"], p, h1, h2, h3, h4, .lede, blockquote, .pullquote';

    document.addEventListener('mouseover', (e) => {
      const t = e.target;
      if (t.closest(imageSelectors)) {
        halo.classList.add('is-image');
        halo.classList.remove('is-hover', 'is-text');
      } else if (t.closest(hoverSelectors)) {
        halo.classList.add('is-hover');
        halo.classList.remove('is-image', 'is-text');
      } else if (t.closest(textSelectors)) {
        halo.classList.add('is-text');
        halo.classList.remove('is-hover', 'is-image');
      } else {
        halo.classList.remove('is-hover', 'is-image', 'is-text');
      }
    });
  };

  /* -----------------------------------------------------
     SMOOTH SCROLL  ·  Lenis on desktop, native on touch

     Lenis is great for smoothing mouse-wheel scrolling on desktop, but
     on touch devices it was actively harmful:
       - smoothTouch was already false, so Lenis wasn't even smoothing
         touch scroll — it was just running a permanent RAF loop and
         intercepting anchor clicks with a 1.4s programmatic scroll
         (which felt laggy when tapping nav/footer links)
       - combined with the canvas particle field + cursor tracking,
         the extra RAF + listeners pushed Chromium mobile into memory
         pressure, causing random tab reloads
     On touch we now skip Lenis entirely and fall back to native
     window.scrollTo({behavior:'smooth'}) for in-page anchors — snappy,
     no JS scroll animation, no extra memory.
     ----------------------------------------------------- */
  const initSmoothScroll = () => {
    if (reduced) return null;

    // Shared anchor-click handler. Native scroll on touch, Lenis on desktop.
    const bindAnchors = (scrollFn) => {
      document.querySelectorAll('a[href^="#"]').forEach((a) => {
        a.addEventListener('click', (e) => {
          const href = a.getAttribute('href');
          if (!href || href === '#') return;
          const tgt = document.querySelector(href);
          if (!tgt) return;
          e.preventDefault();
          scrollFn(tgt);
        });
      });
    };

    if (isTouch) {
      bindAnchors((tgt) => {
        const y = tgt.getBoundingClientRect().top + window.scrollY - 80;
        window.scrollTo({ top: y, behavior: 'smooth' });
      });
      return null;
    }

    if (!window.Lenis) return null;
    const lenis = new window.Lenis({
      duration: 0.85,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      smoothTouch: false,
      wheelMultiplier: 1.0,
    });
    let lenisRaf = 0;
    const raf = (time) => { lenis.raf(time); lenisRaf = requestAnimationFrame(raf); };
    const startRaf = () => { if (!lenisRaf) lenisRaf = requestAnimationFrame(raf); };
    const stopRaf  = () => { if (lenisRaf) { cancelAnimationFrame(lenisRaf); lenisRaf = 0; } };
    startRaf();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopRaf(); else startRaf();
    });

    bindAnchors((tgt) => lenis.scrollTo(tgt, { offset: -80, duration: 1.4 }));
    return lenis;
  };

  /* -----------------------------------------------------
     NAV  ·  scrolled state + brand mark micro-anim
     ----------------------------------------------------- */
  const initNav = () => {
    const nav = document.querySelector('.nav');
    if (!nav) return;
    const onScroll = () => {
      const y = window.scrollY || window.pageYOffset;
      nav.classList.toggle('is-scrolled', y > 30);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    // --- Mobile hamburger / drawer toggle ----------------------------
    const toggle = nav.querySelector('.nav-toggle');
    const drawer = nav.querySelector('nav');
    const backdrop = document.querySelector('.nav-backdrop');
    if (!toggle || !drawer) return;
    // Localised aria-labels for the toggle's open/close states
    const navLangCode = (document.documentElement.lang || 'en').toLowerCase().split('-')[0];
    const NAV_TOGGLE_LABELS = {
      en: { open: 'Open menu',    close: 'Close menu' },
      de: { open: 'Menü öffnen',  close: 'Menü schließen' },
      pt: { open: 'Abrir menu',   close: 'Fechar menu' },
      nl: { open: 'Menu openen',  close: 'Menu sluiten' },
    };
    const navToggleLabels = NAV_TOGGLE_LABELS[navLangCode] || NAV_TOGGLE_LABELS.en;
    const setOpen = (open) => {
      document.body.classList.toggle('nav-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? navToggleLabels.close : navToggleLabels.open);
    };
    toggle.addEventListener('click', () => {
      setOpen(!document.body.classList.contains('nav-open'));
    });
    // Close when a link is tapped (drawer dismisses, navigation proceeds)
    drawer.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => setOpen(false));
    });
    // Backdrop tap closes
    if (backdrop) backdrop.addEventListener('click', () => setOpen(false));
    // Escape closes
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('nav-open')) setOpen(false);
    });
  };

  /* -----------------------------------------------------
     SCROLL REVEALS  ·  IntersectionObserver · bidirectional
     Elements fade IN when entering the viewport and fade OUT
     when leaving · scrolling back and forth re-triggers them.
     ----------------------------------------------------- */
  const initReveals = () => {
    const items = document.querySelectorAll('[data-reveal]');
    if (!items.length) return;

    // On touch devices use a one-shot reveal: as soon as an element enters
    // the viewport, mark it visible and stop observing. The bidirectional
    // fade-in/out variant we use on desktop keeps thousands of transitions
    // alive across the page, each carrying its own compositor layer — that
    // GPU bookkeeping is part of what tipped iOS Safari into killing the
    // tab after a couple of minutes of scrolling.
    if (isTouch) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add('is-visible');
            io.unobserve(en.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });
      items.forEach((el) => io.observe(el));
      return;
    }

    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('is-visible');
        } else {
          en.target.classList.remove('is-visible');
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });

    items.forEach((el) => io.observe(el));
  };

  /* -----------------------------------------------------
     SPLIT WORDS  ·  for staggered text reveals
     <h1 data-split> .. </h1>  → wraps each word
     ----------------------------------------------------- */
  const initSplitWords = () => {
    const targets = document.querySelectorAll('[data-split]');
    targets.forEach((el) => {
      // Only split top-level text nodes, preserve nested tags (<em>, <span>, <br>)
      const out = [];
      let i = 0;
      const walk = (node) => {
        node.childNodes.forEach((child) => {
          if (child.nodeType === Node.TEXT_NODE) {
            const words = child.textContent.split(/(\s+)/);
            const frag = document.createDocumentFragment();
            words.forEach((w) => {
              if (/^\s+$/.test(w)) {
                frag.appendChild(document.createTextNode(w));
              } else if (w.length) {
                const wrap = document.createElement('span');
                wrap.className = 'split-word';
                const inner = document.createElement('span');
                inner.style.setProperty('--word-i', i++);
                inner.textContent = w;
                wrap.appendChild(inner);
                frag.appendChild(wrap);
              }
            });
            child.replaceWith(frag);
          } else if (child.nodeType === Node.ELEMENT_NODE) {
            // Wrap an inline element's text the same way (e.g., <em>) —
            // splitting each WORD inside it, not the whole element.
            // Wrapping a multi-word <em> as a single split-word caused the
            // em to render as one tall inline-block (overflow:hidden +
            // vertical-align:bottom) that overlapped the line above.
            if (['EM', 'STRONG', 'SPAN', 'I', 'B'].includes(child.tagName)) {
              const tagName = child.tagName.toLowerCase();
              const inlineClass = child.className || '';
              const words = child.textContent.split(/(\s+)/);
              const frag = document.createDocumentFragment();
              words.forEach((w) => {
                if (/^\s+$/.test(w)) {
                  frag.appendChild(document.createTextNode(w));
                } else if (w.length) {
                  const wrap = document.createElement('span');
                  wrap.className = 'split-word';
                  const inner = document.createElement('span');
                  inner.style.setProperty('--word-i', i++);
                  const tag = document.createElement(tagName);
                  tag.textContent = w;
                  if (inlineClass) tag.className = inlineClass;
                  inner.appendChild(tag);
                  wrap.appendChild(inner);
                  frag.appendChild(wrap);
                }
              });
              child.replaceWith(frag);
            } else {
              walk(child);
            }
          }
        });
      };
      walk(el);
      el.setAttribute('data-reveal', el.getAttribute('data-reveal') || 'fade');
    });
  };

  /* -----------------------------------------------------
     PARALLAX  ·  data-parallax="0.2" on any element
     Scroll-driven · only runs in response to scroll events (which Lenis
     fires during its smooth animation), throttled to one rAF per scroll
     tick. Was running every frame regardless · ~10x cheaper now.
     ----------------------------------------------------- */
  const initParallax = () => {
    if (reduced) return;
    // Parallax uses translate3d, which forces a permanent compositor layer
    // per element. On touch devices that compositor pressure is part of why
    // iOS Safari kills + reloads the tab after ~1-2 min of reading. Drop the
    // effect on touch — the layout still reads, only the depth illusion is
    // gone — to free GPU memory for the rest of the page.
    if (isTouch) return;
    const items = [...document.querySelectorAll('[data-parallax]')].map((el) => ({
      el,
      speed: parseFloat(el.dataset.parallax) || 0.2,
    }));
    if (!items.length) return;

    let ticking = false;
    const update = () => {
      ticking = false;
      const vh = window.innerHeight;
      items.forEach(({ el, speed }) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        const center = r.top + r.height / 2 - vh / 2;
        el.style.transform = `translate3d(0, ${(-center * speed).toFixed(1)}px, 0)`;
      });
    };
    const onScroll = () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    update();
  };

  /* -----------------------------------------------------
     MAGNETIC HOVER  ·  data-magnetic on buttons
     ----------------------------------------------------- */
  const initMagnetic = () => {
    if (reduced) return;
    // Magnetic-hover pull only fires from a real cursor — on touch we just
    // attach listeners that never trigger. Skip the wiring entirely so the
    // page allocates less on mobile.
    if (isTouch) return;
    document.querySelectorAll('[data-magnetic]').forEach((el) => {
      const strength = parseFloat(el.dataset.magnetic) || 0.25;
      el.addEventListener('mousemove', (e) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - (r.left + r.width / 2);
        const y = e.clientY - (r.top + r.height / 2);
        el.style.transform = `translate(${x * strength}px, ${y * strength}px)`;
      });
      el.addEventListener('mouseleave', () => {
        el.style.transform = 'translate(0, 0)';
      });
    });
  };

  /* -----------------------------------------------------
     COUNT UP  ·  data-count="92"
     ----------------------------------------------------- */
  const initCountUp = () => {
    const items = document.querySelectorAll('[data-count]');
    if (!items.length) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        const target = parseFloat(el.dataset.count);
        const decimals = (el.dataset.count.split('.')[1] || '').length;
        const dur = parseInt(el.dataset.countDur || '1800', 10);
        const start = performance.now();
        const ease = (t) => 1 - Math.pow(1 - t, 3);
        const step = (now) => {
          const t = Math.min(1, (now - start) / dur);
          const v = target * ease(t);
          el.textContent = decimals
            ? v.toFixed(decimals)
            : Math.round(v).toLocaleString();
          if (t < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
        io.unobserve(el);
      });
    }, { threshold: 0.5 });
    items.forEach((el) => { el.textContent = '0'; io.observe(el); });
  };

  /* -----------------------------------------------------
     DRAW SVG ON SCROLL  ·  measure path lengths
     ----------------------------------------------------- */
  const initDrawSvg = () => {
    document.querySelectorAll('.draw-on-scroll').forEach((svg) => {
      const lines = svg.querySelectorAll('path, circle, ellipse');
      lines.forEach((l) => {
        try {
          const len = l.getTotalLength ? l.getTotalLength() : 1000;
          l.style.setProperty('--draw-len', len);
          l.setAttribute('stroke-dasharray', len);
          l.setAttribute('stroke-dashoffset', len);
        } catch (_) { /* circle in some browsers */ }
      });
    });
  };

  /* -----------------------------------------------------
     FAQ ACCORDION
     ----------------------------------------------------- */
  const initFaq = () => {
    document.querySelectorAll('.faq-item').forEach((item) => {
      const q = item.querySelector('.faq-q');
      const a = item.querySelector('.faq-a');
      if (!q || !a) return;
      q.addEventListener('click', () => {
        const open = item.classList.toggle('is-open');
        a.style.maxHeight = open ? a.scrollHeight + 'px' : '0';
      });
    });
  };

  /* -----------------------------------------------------
     TERMS · TOC active link highlight
     ----------------------------------------------------- */
  const initTermsToc = () => {
    const toc = document.querySelector('.terms-toc');
    if (!toc) return;
    const links = toc.querySelectorAll('a');
    const sections = [...document.querySelectorAll('.terms-section')];
    if (!sections.length) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          const id = en.target.id;
          links.forEach((l) => {
            l.classList.toggle('is-active', l.getAttribute('href') === '#' + id);
          });
        }
      });
    }, { rootMargin: '-30% 0px -55% 0px' });
    sections.forEach((s) => io.observe(s));
  };

  /* -----------------------------------------------------
     BOOKING FORM · UI-only success state
     ----------------------------------------------------- */
  const initBookingForm = () => {
    const form = document.querySelector('.book-form');
    if (!form) return;
    const success = document.querySelector('.form-success');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      // Frontend-only for now. Backend will be wired later.
      form.style.display = 'none';
      if (success) {
        success.classList.add('show');
        success.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  };

  /* -----------------------------------------------------
     YEAR  ·  populate any [data-year]
     ----------------------------------------------------- */
  const initYear = () => {
    document.querySelectorAll('[data-year]').forEach((el) => {
      el.textContent = new Date().getFullYear();
    });
  };

  /* -----------------------------------------------------
     GLOBAL BREATH  ·  4-second sinusoidal cycle, 0..1
     Ambient elements subscribe via var(--breath).
     A 4-second period doesn't need 60fps updates — we step at ~10Hz
     via setInterval so we don't burn a permanent RAF loop on mobile.
     ----------------------------------------------------- */
  const initBreath = () => {
    if (reduced) {
      document.documentElement.style.setProperty('--breath', '0.5');
      return;
    }
    // On touch devices the breath effect is barely perceptible and the
    // continuous setInterval + CSS-variable write was forcing style recalc
    // every 100 ms on every consumer of var(--breath) — a small per-tick
    // cost that adds up when iOS Safari is already deciding whether to
    // kill the tab for memory. Freeze it at the midpoint on touch.
    if (isTouch) {
      document.documentElement.style.setProperty('--breath', '0.5');
      return;
    }
    const period = 4000; // ms · close to a slow inhale-exhale
    const step = () => {
      if (document.hidden) return;
      const phase = (Math.sin((performance.now() / period) * Math.PI * 2 - Math.PI / 2) + 1) / 2;
      document.documentElement.style.setProperty('--breath', phase.toFixed(3));
    };
    step();
    setInterval(step, 100);
  };

  /* -----------------------------------------------------
     AMSTERDAM CLOCK  ·  live time, updates every 30s
     ----------------------------------------------------- */
  const initAmsterdamClock = () => {
    const el = document.querySelector('.amsterdam-clock');
    if (!el) return;
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Amsterdam',
      hour: '2-digit', minute: '2-digit', hour12: false,
    });
    const update = () => { el.textContent = fmt.format(new Date()); };
    update();
    setInterval(update, 30 * 1000);
  };

  /* -----------------------------------------------------
     DAY WARMTH  ·  nudge the bone palette by Amsterdam hour
     Adds data-warmth on <html>. CSS does the colour shift.
     ----------------------------------------------------- */
  const initDayWarmth = () => {
    const update = () => {
      const hourStr = new Date().toLocaleString('en-US', {
        timeZone: 'Europe/Amsterdam',
        hour: 'numeric', hour12: false,
      });
      const h = parseInt(hourStr, 10);
      let warmth = 'midday';
      if (h >= 5 && h < 9)        warmth = 'dawn';
      else if (h >= 9 && h < 16)  warmth = 'midday';
      else if (h >= 16 && h < 20) warmth = 'afternoon';
      else                         warmth = 'evening';
      document.documentElement.setAttribute('data-warmth', warmth);
    };
    update();
    setInterval(update, 30 * 60 * 1000);
  };

  /* VESICA WANDER removed — the --wx/--wy/--wr CSS variables it set
     are not consumed anywhere in styles.css, so the loop was firing
     ~60 times per second on every device for no visible effect. */

  /* -----------------------------------------------------
     CURSOR-RUBBED PHOTO  ·  data-rub elements
     The cursor "rubs" a soft circle clear of an obscuring
     scrim. Radius eases in/out; centre tracks the cursor.
     ----------------------------------------------------- */
  const initRubPhotos = () => {
    if (reduced) return;
    // The rub effect is cursor-only; on touch the photo just sits behind a
    // scrim with no reveal. Skip wiring so we don't allocate listeners and
    // RAF state for an effect the user will never see.
    if (isTouch) return;
    const targets = document.querySelectorAll('[data-rub]');
    if (!targets.length) return;
    targets.forEach((el) => {
      const state = { mx: 50, my: 50, r: 0, targetR: 0 };

      const update = () => {
        // Ease radius toward target so it grows/shrinks softly
        state.r += (state.targetR - state.r) * 0.18;
        el.style.setProperty('--mx', state.mx + '%');
        el.style.setProperty('--my', state.my + '%');
        el.style.setProperty('--rub-r', state.r.toFixed(1) + 'px');
        if (Math.abs(state.targetR - state.r) > 0.5) requestAnimationFrame(update);
      };

      el.addEventListener('pointerenter', () => {
        // Radius = ~30% of the larger dimension · feels like a hand-sized window
        const rect = el.getBoundingClientRect();
        state.targetR = Math.max(rect.width, rect.height) * 0.32;
        el.classList.add('is-rubbing');
        requestAnimationFrame(update);
      });
      el.addEventListener('pointermove', (e) => {
        const rect = el.getBoundingClientRect();
        state.mx = ((e.clientX - rect.left) / rect.width) * 100;
        state.my = ((e.clientY - rect.top) / rect.height) * 100;
        el.style.setProperty('--mx', state.mx + '%');
        el.style.setProperty('--my', state.my + '%');
      });
      el.addEventListener('pointerleave', () => {
        state.targetR = 0;
        el.classList.remove('is-rubbing');
        requestAnimationFrame(update);
      });
    });
  };

  /* SCROLL VELOCITY removed — the --title-scale-y CSS variable it wrote
     is not consumed anywhere in styles.css. Like vesica wander, this
     was a permanent ~60fps RAF loop with no visible effect. */

  /* -----------------------------------------------------
     AMBIENT BACKGROUND  ·  canvas particle field in the hero
     A dense field of small editorial glyphs · dots, vesicas,
     asterisks, arcs, petals, crosses, rings · drifting on
     individual sine waves. Two cursor interactions:
       1. REPULSION · motes flee a 24% radius around cursor
       2. WAKE-UP · motes inside 18% radius gain brightness,
          scale, and rotate faster (the 'cursor passes through
          them and they wake')
     A warm radial halo follows the cursor underneath everything.
     Opacity breathes with --breath. Reduced motion = static.
     ----------------------------------------------------- */
  const initAmbientBackground = () => {
    const canvas = document.querySelector('.amb-canvas');
    if (!canvas) return;
    // On touch devices there's no cursor, so the canvas's two cursor
    // interactions (repulsion + wake-up) never fire — only the passive
    // drift remains, barely visible. The cost (100 motes drawn at 30-60fps
    // for the entire time the hero is in view) was triggering iPad GPU
    // process restarts and iPhone tab reloads. Hide the canvas entirely
    // on touch; the hero still has its other ornaments.
    if (isTouch) { canvas.style.display = 'none'; return; }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));

    let w = 0, h = 0;
    const COLORS = {
      clay:  '193, 139, 114',
      blush: '221, 184, 166',
      taupe: '169, 151, 132',
    };

    // --- Build a varied field of editorial glyphs (140 motes total) -------
    // Size buckets: most dust, fewer seeds, a small handful of larger marks.
    // Shape distribution shifts by size: tiny stay as dots; small/medium
    // pick from the full glyph vocabulary.
    const SHAPES_SMALL  = ['dot', 'dot', 'vesica', 'asterisk', 'cross', 'ring'];
    const SHAPES_MEDIUM = ['vesica', 'arc', 'petal', 'asterisk', 'ring', 'cross'];

    const motes = [];
    for (let i = 0; i < 100; i++) {
      const sizeRoll = Math.random();
      let size;
      if (sizeRoll < 0.55) {
        size = 0.7 + Math.random() * 1.5;     // dust
      } else if (sizeRoll < 0.88) {
        size = 2.2 + Math.random() * 3.2;     // seeds
      } else {
        size = 5.5 + Math.random() * 7.5;     // a few larger glyphs
      }
      const shape =
        size < 1.7
          ? 'dot'
          : (size < 4
              ? SHAPES_SMALL[Math.floor(Math.random() * SHAPES_SMALL.length)]
              : SHAPES_MEDIUM[Math.floor(Math.random() * SHAPES_MEDIUM.length)]);
      motes.push({
        bx: Math.random(),
        by: Math.random(),
        size,
        phase: Math.random() * Math.PI * 2,
        freq: 0.04 + Math.random() * 0.16,
        ampX: 6 + Math.random() * 24,
        ampY: 4 + Math.random() * 16,
        color: Math.random() < 0.6 ? 'clay' : (Math.random() < 0.85 ? 'blush' : 'taupe'),
        filled: shape === 'dot' ? Math.random() > 0.35 : Math.random() > 0.6,
        shape,
        rotBase:  Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.4,   // slow ambient rotation
      });
    }

    let mx = 0.5, my = 0.5;       // smoothed cursor (0..1)
    let tmx = 0.5, tmy = 0.5;     // target cursor
    let lastMoveAt = 0;           // ms · last time the cursor moved over the canvas

    const onMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / Math.max(1, rect.width);
      const y = (e.clientY - rect.top) / Math.max(1, rect.height);
      tmx = Math.max(-0.1, Math.min(1.1, x));
      tmy = Math.max(-0.1, Math.min(1.1, y));
      lastMoveAt = performance.now();
    };
    window.addEventListener('mousemove', onMove, { passive: true });

    // Render gating · pause when hero is off-screen or tab is hidden
    let inView = true;
    let visible = !document.hidden;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { inView = en.isIntersecting; });
      if (inView && visible) wake();
    }, { threshold: 0 });
    io.observe(canvas);
    document.addEventListener('visibilitychange', () => {
      visible = !document.hidden;
      if (inView && visible) wake();
    });

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const nw = Math.max(1, r.width);
      const nh = Math.max(1, r.height);
      // Only repaint the backing store when dimensions actually changed —
      // otherwise we lose the current frame for no reason.
      if (nw === w && nh === h) return;
      w = nw;
      h = nh;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
    };
    resize();
    // ResizeObserver fires when the canvas's CSS box changes for ANY reason
    // (window resize, font load, image load, parent reflow, mobile URL-bar
    // toggle). Plain window.resize misses some of these and the canvas ends
    // up with a stale backing store that CSS then stretches to fit.
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => resize());
      ro.observe(canvas);
    } else {
      window.addEventListener('resize', resize, { passive: true });
    }
    // Belt-and-braces: orientation change can fire before the layout settles.
    window.addEventListener('orientationchange', () => {
      requestAnimationFrame(resize);
    }, { passive: true });

    const getBreath = () => {
      const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--breath'));
      return Number.isFinite(v) ? v : 0.5;
    };

    // --- Shape drawers · all draw at (0,0) when called inside save/translate
    //     so they can be rotated cleanly. -----------------------------------
    const drawDot = (s) => { ctx.beginPath(); ctx.arc(0, 0, s, 0, Math.PI * 2); };
    const drawRing = (s) => { ctx.beginPath(); ctx.arc(0, 0, s, 0, Math.PI * 2); };
    const drawVesica = (s) => {
      const w2 = s * 0.45, h2 = s;
      ctx.beginPath();
      ctx.moveTo(0, -h2);
      ctx.bezierCurveTo(-w2, -h2 * 0.4, -w2, h2 * 0.4, 0, h2);
      ctx.bezierCurveTo( w2,  h2 * 0.4,  w2, -h2 * 0.4, 0, -h2);
      ctx.closePath();
    };
    const drawAsterisk = (s) => {
      // 6-pointed star · short lines radiating from center
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        ctx.moveTo(ca * s * 0.25, sa * s * 0.25);
        ctx.lineTo(ca * s,        sa * s);
      }
    };
    const drawCross = (s) => {
      ctx.beginPath();
      ctx.moveTo(-s * 0.7, 0); ctx.lineTo(s * 0.7, 0);
      ctx.moveTo(0, -s * 0.7); ctx.lineTo(0, s * 0.7);
    };
    const drawArc = (s) => {
      // A gentle crescent
      ctx.beginPath();
      ctx.arc(0, 0, s, Math.PI * 0.2, Math.PI * 0.8);
    };
    const drawPetal = (s) => {
      // Single bloom petal · elongated teardrop
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo( s * 0.5, -s * 0.4,  s * 0.5, s * 0.4, 0, s);
      ctx.bezierCurveTo(-s * 0.5,  s * 0.4, -s * 0.5,-s * 0.4, 0,-s);
      ctx.closePath();
    };
    const SHAPE_FN = {
      dot: drawDot, ring: drawRing, vesica: drawVesica,
      asterisk: drawAsterisk, cross: drawCross,
      arc: drawArc, petal: drawPetal,
    };
    // 'dot' and filled 'vesica' use fill; everything else strokes
    const isFillShape = (sh) => sh === 'dot' || sh === 'vesica';

    // --- Reduced motion · single static render ----------------------------
    if (reduced) {
      const drawStatic = () => {
        const breath = getBreath();
        ctx.clearRect(0, 0, w, h);
        motes.forEach((m) => {
          const x = m.bx * w, y = m.by * h;
          const a = (0.22 + breath * 0.10) * (m.size < 2 ? 0.7 : 1);
          const c = COLORS[m.color];
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(m.rotBase);
          SHAPE_FN[m.shape](m.size);
          if (isFillShape(m.shape) && m.filled) {
            ctx.fillStyle = `rgba(${c}, ${a.toFixed(3)})`;
            ctx.fill();
          } else {
            ctx.strokeStyle = `rgba(${c}, ${a.toFixed(3)})`;
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
          ctx.restore();
        });
      };
      drawStatic();
      // ResizeObserver will fire resize() which clears the backing store;
      // re-render the static frame whenever the canvas box changes.
      if (typeof ResizeObserver === 'function') {
        const roStatic = new ResizeObserver(() => drawStatic());
        roStatic.observe(canvas);
      } else {
        window.addEventListener('resize', drawStatic, { passive: true });
      }
      return;
    }

    // --- Animated tick · adaptive fps --------------------------------------
    const REP_RADIUS  = 0.24;     // 24% cursor-repulsion radius
    const REP_STRENGTH = 110;     // px push at closest range
    const WAKE_RADIUS = 0.18;     // 18% cursor wake-up radius (alpha+scale+rot)

    let rafId = 0;
    let lastFrameAt = 0;
    const wake = () => { if (!rafId) rafId = requestAnimationFrame(tick); };

    const tick = (now) => {
      // Pause when off-screen or tab hidden · saves the entire ~50k canvas ops/sec
      if (!inView || !visible) { rafId = 0; return; }

      // Adaptive framerate · 60fps when cursor recently moved, 30fps when idle
      const sinceMove = now - lastMoveAt;
      const interval = sinceMove > 2500 ? 33 : 16;
      if (now - lastFrameAt < interval) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      lastFrameAt = now;

      mx += (tmx - mx) * 0.10;
      my += (tmy - my) * 0.10;

      ctx.clearRect(0, 0, w, h);

      // Warm candle halo behind everything · follows the cursor
      const orbR = Math.max(220, Math.min(w, h) * 0.32);
      const cxPx = mx * w, cyPx = my * h;
      const grad = ctx.createRadialGradient(cxPx, cyPx, 0, cxPx, cyPx, orbR);
      grad.addColorStop(0,    'rgba(193, 139, 114, 0.13)');
      grad.addColorStop(0.55, 'rgba(193, 139, 114, 0.04)');
      grad.addColorStop(1,    'rgba(193, 139, 114, 0.00)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const t = performance.now() / 1000;
      const breath = getBreath();
      const baseAlpha = 0.28 + breath * 0.16;

      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        const bxPx = m.bx * w;
        const byPx = m.by * h;

        // Slow per-mote drift
        const dX = Math.cos(t * m.freq + m.phase)         * m.ampX;
        const dY = Math.sin(t * m.freq + m.phase + 1.3)   * m.ampY;

        // Distance to cursor in normalized space
        const ddx = mx - m.bx;
        const ddy = my - m.by;
        const dist = Math.sqrt(ddx * ddx + ddy * ddy);

        // 1. Repulsion · squared falloff
        let rX = 0, rY = 0;
        if (dist < REP_RADIUS) {
          const k = (1 - dist / REP_RADIUS);
          const force = k * k;
          rX = -ddx * force * REP_STRENGTH;
          rY = -ddy * force * REP_STRENGTH;
        }

        // 2. Wake-up · alpha boost + scale boost + rotation acceleration
        let wakeAlpha = 0, wakeScale = 1, wakeRot = 1;
        if (dist < WAKE_RADIUS) {
          const w0 = 1 - dist / WAKE_RADIUS;
          const w1 = w0 * w0;
          wakeAlpha = w1 * 0.55;
          wakeScale = 1 + w1 * 0.4;     // up to 1.4x
          wakeRot   = 1 + w1 * 14;       // spin much faster when very close
        }

        const x = bxPx + dX + rX;
        const y = byPx + dY + rY;
        const size = m.size * wakeScale;

        const c = COLORS[m.color];
        const a = Math.min(1, baseAlpha * (m.size < 2 ? 0.75 : 1) + wakeAlpha);

        // Skip save/translate/rotate for symmetric shapes · ~half the field.
        // Saves 4 canvas state ops per dot/ring per frame.
        const symmetric = m.shape === 'dot' || m.shape === 'ring';
        if (symmetric) {
          ctx.beginPath();
          ctx.arc(x, y, size, 0, Math.PI * 2);
        } else {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(m.rotBase + t * m.rotSpeed * wakeRot);
          SHAPE_FN[m.shape](size);
        }

        if (isFillShape(m.shape) && m.filled) {
          ctx.fillStyle = `rgba(${c}, ${a.toFixed(3)})`;
          ctx.fill();
        } else {
          ctx.strokeStyle = `rgba(${c}, ${a.toFixed(3)})`;
          ctx.lineWidth = m.shape === 'asterisk' || m.shape === 'cross' ? 0.55 : 0.7;
          ctx.stroke();
        }

        if (!symmetric) ctx.restore();
      }

      rafId = requestAnimationFrame(tick);
    };
    wake();
  };

  /* -----------------------------------------------------
     CURSOR-TRACKED SPOTLIGHTS  ·  pipe cursor position into
     --mx/--my on any element that wants a radial-gradient
     spotlight that follows the cursor. CSS owns the visual.
     ----------------------------------------------------- */
  const wireCursorSpotlight = (selector) => {
    document.querySelectorAll(selector).forEach((el) => {
      let raf = 0;
      let pendingX = 50;
      let pendingY = 50;
      const flush = () => {
        raf = 0;
        el.style.setProperty('--mx', pendingX + '%');
        el.style.setProperty('--my', pendingY + '%');
      };
      el.addEventListener('pointermove', (e) => {
        const rect = el.getBoundingClientRect();
        pendingX = ((e.clientX - rect.left) / rect.width) * 100;
        pendingY = ((e.clientY - rect.top)  / rect.height) * 100;
        if (!raf) raf = requestAnimationFrame(flush);
      });
      el.addEventListener('pointerleave', () => {
        // Reset to center so the next entry doesn't snap from the last exit
        pendingX = 50;
        pendingY = 50;
        if (!raf) raf = requestAnimationFrame(flush);
      });
    });
  };
  const initStatsHover = () => {
    if (isTouch) return; // pointer-driven spotlight is a cursor-only flourish
    wireCursorSpotlight('.stats-line');
    wireCursorSpotlight('.cred-pill');
  };

  /* -----------------------------------------------------
     CAL.COM POPUP TRIGGER  ·  any [data-cta="book"] CTA opens
     the calendar in a modal overlay instead of navigating.
     If CAL_LINK is the env placeholder, leaves the CTAs as
     plain links (they fall back to booking.html#book-form).
     ----------------------------------------------------- */
  const PLACEHOLDER_CAL_LINK = 'endometriosis-reset-method/discovery-call';
  const isValidCalLink = (s) =>
    typeof s === 'string' &&
    s.length > 0 &&
    s !== PLACEHOLDER_CAL_LINK &&
    /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(s);

  // The official Cal.com embed bootstrap (lazy-loads embed.js on first call).
  // Safe to invoke from multiple files · guarded by C.Cal = C.Cal || ...
  const installCalBootstrap = () => {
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
  };

  /* -----------------------------------------------------
     LANGUAGE SWITCHER  ·  inject a globe + dropdown into the
     nav-drawer so any page can hop between EN / DE / PT / NL.
     The destination URL is computed from the current path so the
     visitor stays on the same page she was looking at, just in a
     different language.
     ----------------------------------------------------- */
  const initLangSwitcher = () => {
    const navList = document.querySelector('#nav-drawer .nav-links');
    if (!navList) return;

    const LANGS = [
      { code: 'en', label: 'English',    short: 'EN' },
      { code: 'de', label: 'Deutsch',    short: 'DE' },
      { code: 'pt', label: 'Português',  short: 'PT' },
      { code: 'nl', label: 'Nederlands', short: 'NL' },
    ];

    // Detect current language from <html lang="...">. Falls back to en.
    const htmlLang = (document.documentElement.lang || 'en').toLowerCase();
    const currentCode = htmlLang.split('-')[0]; // "pt-pt" → "pt"

    // Determine the *base* path · stripping any language prefix.
    const rawPath = window.location.pathname || '/';
    const langPrefixRe = /^\/(de|pt|nl)(?=\/|$)/;
    let basePath = rawPath.replace(langPrefixRe, '');
    if (!basePath) basePath = '/';
    // Strip trailing index.html or .html (Vercel cleanUrls handles both)
    basePath = basePath.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
    if (!basePath.startsWith('/')) basePath = '/' + basePath;

    const urlFor = (code) => {
      if (code === 'en') return basePath;
      if (basePath === '/') return '/' + code + '/';
      return '/' + code + basePath;
    };

    // Build the switcher list item
    const li = document.createElement('li');
    li.className = 'nav-lang';

    const button = document.createElement('button');
    button.className = 'lang-toggle';
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'true');
    button.setAttribute('aria-expanded', 'false');
    const LANG_BUTTON_LABELS = {
      en: 'Choose language',
      de: 'Sprache wählen',
      pt: 'Escolher idioma',
      nl: 'Taal kiezen',
    };
    button.setAttribute('aria-label', LANG_BUTTON_LABELS[currentCode] || LANG_BUTTON_LABELS.en);
    button.innerHTML = ''
      + '<svg class="lang-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      +   '<circle cx="12" cy="12" r="9"/>'
      +   '<path d="M3 12h18"/>'
      +   '<path d="M12 3a13 13 0 0 1 0 18a13 13 0 0 1 0 -18"/>'
      + '</svg>'
      + '<span class="lang-current">' + currentCode.toUpperCase() + '</span>';

    const menu = document.createElement('ul');
    menu.className = 'lang-menu';
    menu.setAttribute('role', 'menu');
    menu.hidden = true;

    LANGS.forEach(function (lang) {
      const item = document.createElement('li');
      item.setAttribute('role', 'menuitem');
      const a = document.createElement('a');
      a.href = urlFor(lang.code);
      a.setAttribute('hreflang', lang.code);
      a.lang = lang.code;
      a.innerHTML = '<span class="lang-short">' + lang.short + '</span>'
                  + '<span class="lang-label">' + lang.label + '</span>';
      if (lang.code === currentCode) {
        a.setAttribute('aria-current', 'true');
        item.classList.add('is-current');
      }
      // Persist manual choice so auto-detect on the English root never overrides it.
      a.addEventListener('click', function () {
        try { localStorage.setItem('preferredLang', lang.code); } catch (e) {}
      });
      item.appendChild(a);
      menu.appendChild(item);
    });

    li.appendChild(button);
    li.appendChild(menu);

    // Place the switcher just before the booking CTA (so the CTA stays last)
    const cta = navList.querySelector('.nav-cta');
    if (cta) {
      navList.insertBefore(li, cta);
    } else {
      navList.appendChild(li);
    }

    const close = function () {
      menu.hidden = true;
      button.setAttribute('aria-expanded', 'false');
      li.classList.remove('is-open');
    };
    const open = function () {
      menu.hidden = false;
      button.setAttribute('aria-expanded', 'true');
      li.classList.add('is-open');
    };

    button.addEventListener('click', function (e) {
      e.stopPropagation();
      if (menu.hidden) open(); else close();
    });

    document.addEventListener('click', function (e) {
      if (!li.contains(e.target)) close();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
    });
  };

  const initCalCTAs = async () => {
    const ctas = document.querySelectorAll('[data-cta="book"]');
    if (!ctas.length) return;

    // Débora's real Cal.com slug · used when /api/config isn't reachable
    // (file:// preview, network blip). The endpoint will override this in
    // production when CAL_LINK env var is set in Vercel.
    let calLink = 'debora-dourado/discovery-call';
    try {
      const r = await fetch('/api/config');
      if (r.ok) {
        const cfg = await r.json();
        if (cfg && typeof cfg.calLink === 'string') calLink = cfg.calLink;
      }
    } catch (_) { /* keep default */ }

    if (!isValidCalLink(calLink)) {
      // No real Cal link configured · let the CTAs navigate normally to
      // booking.html#book-form (where the fallback panel will show).
      return;
    }

    // Localise Cal.com modal to match the page language.
    // Cal.com supports en, de, pt (European), pt-BR, nl among many others.
    const rawLang = (document.documentElement.lang || 'en').toLowerCase();
    const baseLang = rawLang.split('-')[0];
    const calLang = ['en', 'de', 'pt', 'nl'].includes(baseLang) ? baseLang : 'en';

    // Override with language-specific discovery call event
    const DISCOVERY_LINKS = {
      pt: 'debora-dourado/discovery-call-portugues',
      de: 'debora-dourado/discovery-call-deutsch',
      nl: 'debora-dourado/discovery-call-nederlands',
    };
    if (DISCOVERY_LINKS[calLang]) calLink = DISCOVERY_LINKS[calLang];

    // Defer cal.com embed.js load until first CTA click — eagerly initialising
    // it on every page load was holding ~50 KB of third-party JS in memory
    // for readers who never click, contributing to mobile Safari's tab-reload
    // pressure. Bootstrap happens lazily on the first real click below.
    let ready = false;
    const ensureReady = () => {
      if (ready) return;
      ready = true;
      installCalBootstrap();
      window.Cal('init', 'discovery-call', { origin: 'https://app.cal.com' });
      window.Cal.ns['discovery-call']('ui', {
        theme: 'light',
        styles: { branding: { brandColor: '#C18B72' } },
        hideEventTypeDetails: false,
        layout: 'month_view',
      });
    };

    ctas.forEach((cta) => {
      cta.addEventListener('click', (e) => {
        // Respect modifier-clicks (open in new tab/window stays a normal navigation)
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        ensureReady();
        window.Cal.ns['discovery-call']('modal', {
          calLink,
          config: { layout: 'month_view', language: calLang },
        });
      });
    });
  };

  /* -----------------------------------------------------
     INIT
     ----------------------------------------------------- */
  document.addEventListener('DOMContentLoaded', () => {
    initSplitWords();      // must run before reveals so words exist
    initCursor();
    initSmoothScroll();
    initNav();
    initReveals();
    initParallax();
    initMagnetic();
    initCountUp();
    initDrawSvg();
    initFaq();
    initTermsToc();
    initBookingForm();
    initYear();
    // "Slow return" ambient systems
    initBreath();
    initAmsterdamClock();
    initDayWarmth();
    initRubPhotos();
    initAmbientBackground();
    // Stats rows · cursor-tracked spotlight
    initStatsHover();
    // Cal.com popup wiring
    initCalCTAs();
    // Language switcher · inject EN/DE/PT/NL menu into the nav
    initLangSwitcher();
  });
})();
