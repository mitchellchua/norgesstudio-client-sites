/* BREF v1.5.7 (production) — vanilla JS, no dependencies */
(() => {
  'use strict';
  const root = document.documentElement;
  const body = document.body;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduce = mqReduce.matches;
  const finePointer = window.matchMedia('(pointer: fine) and (hover: hover)').matches;
  const raf = fn => requestAnimationFrame(fn);

  /* pause SVG (SMIL) logo sheen for reduced motion */
  if (reduce) $$('svg').forEach(s => { try { s.pauseAnimations?.(); s.setCurrentTime?.(0); } catch (e) {} });

  /* v1.3.0: no intro loader — the page is usable on first paint */
  const idle = (fn, t = 2000) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: t }) : setTimeout(fn, 200));
  const afterLoad = fn => (document.readyState === 'complete' ? fn() : window.addEventListener('load', fn, { once: true }));

  /* year */
  $$('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });

  /* ============ Header: always visible, shrinks on scroll ============ */
  const header = $('.site-header');
  let lastY = window.scrollY;
  const onHeader = () => {
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 40);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    header.style.setProperty('--sp', max > 0 ? (y / max).toFixed(4) : 0);
    lastY = y;
  };

  /* ============ Mobile menu ============ */
  const burger = $('.burger');
  const mobileMenu = $('#mobile-menu');
  const setMenu = open => {
    body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    mobileMenu.setAttribute('aria-hidden', String(!open));
    if (open) { setTimeout(() => $('a', mobileMenu)?.focus({ preventScroll: true }), 400); }
  };
  burger.addEventListener('click', () => setMenu(!body.classList.contains('menu-open')));
  $$('a', mobileMenu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && body.classList.contains('menu-open')) { setMenu(false); burger.focus(); } });
  window.addEventListener('resize', () => { if (window.innerWidth > 900 && body.classList.contains('menu-open')) setMenu(false); });

  /* ============ Hero slider: slide 1 eager; 2–6 after load/idle; next slide decoded before each crossfade ============ */
  const hero = $('.hero');
  const slides = $$('.hero__slide');
  const DUR = 6500, FADE = 1500;
  const KB = [
    [{ transform: 'translate3d(1.2%,0.8%,0) scale(1.14)' }, { transform: 'translate3d(-1%,-0.6%,0) scale(1.03)' }],
    [{ transform: 'translate3d(-1%,0,0) scale(1.03)' }, { transform: 'translate3d(1.2%,-0.8%,0) scale(1.14)' }],
  ];
  const kbAnims = new Map();
  let idx = 0, timer = null, busy = false, heroVisible = true, started = false;
  const pad = n => String(n).padStart(2, '0');
  const startKB = i => {
    if (reduce) return;
    const img = $('img', slides[i]);
    kbAnims.get(i)?.cancel();
    // runs through the full on-screen life of the slide: fade-in + hold + fade-out
    const a = img.animate(KB[i % 2], { duration: DUR + FADE * 2 + 400, easing: 'linear', fill: 'forwards' });
    kbAnims.set(i, a);
  };
  const resetKB = i => { kbAnims.get(i)?.cancel(); kbAnims.delete(i); };
  const schedule = () => {
    clearTimeout(timer);
    if (reduce || !started || document.hidden || !heroVisible) return;
    timer = setTimeout(() => go(idx + 1), DUR);
  };
  // lazily attach a slide's sources, then wait for load + decode (memoised)
  const ready = new Map();
  const prepare = i => {
    if (ready.has(i)) return ready.get(i);
    const img = $('img', slides[i]);
    $$('source[data-srcset]', slides[i]).forEach(s => { s.srcset = s.dataset.srcset; s.removeAttribute('data-srcset'); });
    if (img.dataset.src) { img.src = img.dataset.src; img.removeAttribute('data-src'); }
    const loaded = img.complete && img.naturalWidth ? Promise.resolve() : new Promise(r => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); });
    const p = loaded.then(() => (img.decode ? img.decode().catch(() => {}) : null));
    ready.set(i, p);
    return p;
  };
  const go = n => {
    if (busy || slides.length < 2) return;
    const fromI = idx, toI = (n + slides.length) % slides.length;
    if (fromI === toI) return;
    busy = true; clearTimeout(timer);
    prepare(toI).then(() => cross(fromI, toI));
  };
  const cross = (fromI, toI) => {
    const from = slides[fromI], to = slides[toI];
    idx = toI;
    startKB(toI);                        // incoming starts its zoom as it begins to fade in
    to.classList.add('is-incoming');     // on top, opacity 0, outgoing stays fully opaque beneath
    void to.offsetWidth;
    to.classList.add('is-on');
    const done = () => {
      to.classList.add('is-active');
      to.classList.remove('is-incoming', 'is-on');
      from.classList.remove('is-active'); // now hidden under the incoming slide
      setTimeout(() => resetKB(fromI), 60); // reset only once it is fully hidden
      busy = false;
      schedule();
    };
    if (reduce) { done(); return; }
    let fired = false;
    const fin = () => { if (!fired) { fired = true; done(); } };
    to.addEventListener('transitionend', e => { if (e.propertyName === 'opacity') fin(); }, { once: true });
    setTimeout(fin, FADE + 120);
  };
  if (slides.length) {
    prepare(0);
    startKB(0);
    started = true; schedule();       // autoplay starts now; each transition waits for its own slide
    // fetch the rest one by one once the page has loaded and the main thread is idle
    afterLoad(() => idle(() => slides.slice(1).reduce((p, _, k) => p.then(() => prepare(k + 1)), Promise.resolve())));
    $$('.hero__arrow').forEach(b => b.addEventListener('click', () => go(idx + Number(b.dataset.dir))));
    document.addEventListener('visibilitychange', () => {
      kbAnims.forEach(a => document.hidden ? a.pause() : a.play());
      schedule();
    });
    new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; schedule(); }).observe(hero);
    let sx = null;
    hero.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener('touchend', e => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 50) go(idx + (dx < 0 ? 1 : -1));
      sx = null;
    });
  }

  /* ============ v1.5.0 Hero gold dust: tiny canvas particles, started after load + idle, paused off-screen ============ */
  const dust = $('.hero__dust');
  if (dust && !reduce && dust.getContext) {
    afterLoad(() => idle(() => {
      const ctx = dust.getContext('2d');
      const small = window.innerWidth < 769;
      const DPR = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.25);
      // pre-rendered glow sprite
      const spr = document.createElement('canvas'); spr.width = spr.height = 64;
      const sc = spr.getContext('2d'); const g = sc.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,240,220,1)'); g.addColorStop(0.18, 'rgba(246,219,190,.85)'); g.addColorStop(0.45, 'rgba(214,170,136,.28)'); g.addColorStop(1, 'rgba(199,151,119,0)');
      sc.fillStyle = g; sc.fillRect(0, 0, 64, 64);
      let W = 0, H = 0, parts = [], on = false, last = 0, visible = true;
      const N = small ? 26 : 46, BOKEH = small ? 3 : 6;
      const mk = (bokeh, y) => ({ x: Math.random() * W, y: y ?? Math.random() * H, r: bokeh ? 10 + Math.random() * 18 : 1.2 + Math.random() * 3.2,
        a: bokeh ? 0.05 + Math.random() * 0.07 : 0.35 + Math.random() * 0.5, vy: -(bokeh ? 4 + Math.random() * 6 : 8 + Math.random() * 22),
        ph: Math.random() * 6.28, sp: 0.6 + Math.random() * 1.6, dx: (Math.random() - 0.5) * 10, b: bokeh });
      const size = () => {
        const r = dust.getBoundingClientRect(); W = r.width; H = r.height;
        dust.width = Math.round(W * DPR); dust.height = Math.round(H * DPR); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        parts = Array.from({ length: N }, (_, k) => mk(k < BOKEH));
      };
      const frame = t => {
        if (!on) return;
        const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
        ctx.clearRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter';
        for (const p of parts) {
          p.y += p.vy * dt; p.x += Math.sin(t / 1000 * p.sp * 0.5 + p.ph) * p.dx * dt;
          if (p.y < -40) Object.assign(p, mk(p.b, H + 30));
          const tw = p.b ? 1 : 0.55 + 0.45 * Math.sin(t / 1000 * p.sp * 2.2 + p.ph);
          const fade = Math.min(1, (H - p.y) / (H * 0.25) + 0.15) * Math.min(1, p.y / (H * 0.35) + 0.1);
          ctx.globalAlpha = Math.max(0, p.a * tw * fade);
          const d = p.r * 2 * (p.b ? 1 : 2.4);
          ctx.drawImage(spr, p.x - d / 2, p.y - d / 2, d, d);
        }
        requestAnimationFrame(frame);
      };
      const run = () => { const want = visible && !document.hidden; if (want && !on) { on = true; last = 0; requestAnimationFrame(frame); } else if (!want) on = false; };
      size(); dust.classList.add('is-on'); run();
      let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(size, 200); });
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(hero);
      document.addEventListener('visibilitychange', run);
    }, 1500));
  }

  /* ============ Split headings into masked words ============ */
  $$('[data-split]').forEach(el => {
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    let i = 0;
    const walk = node => {
      Array.from(node.childNodes).forEach(n => {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/( +)/); // regular spaces only; &nbsp; keeps word pairs together
          const frag = document.createDocumentFragment();
          parts.forEach(p => {
            if (!p) return;
            if (/^ +$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'split-word'; w.setAttribute('aria-hidden', 'true');
            const inner = document.createElement('span'); inner.textContent = p; inner.style.setProperty('--i', i++);
            w.appendChild(inner); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
  });

  /* ============ Reveal on scroll (reveal / split / curtain) ============ */
  const revealEls = $$('[data-reveal],[data-split],[data-curtain]');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealEls.forEach(el => io.observe(el));
  } else revealEls.forEach(el => el.classList.add('is-in'));

  /* ============ Parallax ============ */
  const pEls = $$('[data-parallax]');
  const parallax = () => {
    if (reduce) return;
    const vh = window.innerHeight;
    pEls.forEach(el => {
      const host = el.parentElement.getBoundingClientRect();
      if (host.bottom < -100 || host.top > vh + 100) return;
      const speed = parseFloat(el.dataset.parallax) || 0.2;
      const progress = (host.top + host.height / 2 - vh / 2) / (vh / 2 + host.height / 2);
      el.style.transform = `translate3d(0,${(-progress * speed * host.height * 0.6).toFixed(1)}px,0)`;
    });
  };

  /* ============ Active nav ============ */
  const navLinks = $$('.nav__list a');
  const navSections = navLinks.map(a => $(a.getAttribute('href'))).filter(Boolean);
  const sio = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) navLinks.forEach(a => a.classList.toggle('is-current', a.getAttribute('href') === '#' + e.target.id)); });
  }, { rootMargin: '-45% 0px -50% 0px' });
  navSections.forEach(s => sio.observe(s));

  /* ============ Story toggle ============ */
  const storyBtn = $('.story__toggle');
  storyBtn?.addEventListener('click', () => {
    const open = storyBtn.getAttribute('aria-expanded') !== 'true';
    $$('.story__more').forEach(p => { p.hidden = !open; });
    storyBtn.setAttribute('aria-expanded', String(open));
    storyBtn.textContent = open ? 'Show less' : 'Read the full letter';
    refreshPin();
  });

  /* ============ Menu tabs ============ */
  const tabs = $$('.menu-tabs [role="tab"]');
  const ink = $('.menu-tabs__ink');
  const moveInk = t => { if (!ink || !t) return; ink.style.width = t.offsetWidth + 'px'; ink.style.transform = `translateX(${t.offsetLeft}px)`; };
  const selectTab = (t, focus) => {
    tabs.forEach(x => {
      const on = x === t;
      x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1;
      const p = document.getElementById(x.getAttribute('aria-controls'));
      p.hidden = !on; p.classList.toggle('is-active', on);
      if (on) { p.querySelector('[data-curtain]')?.classList.add('is-in'); if (!reduce) { p.classList.remove('is-entering'); void p.offsetWidth; p.classList.add('is-entering'); } }
    });
    moveInk(t); if (focus) t.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectTab(t));
    t.addEventListener('keydown', e => {
      const map = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 };
      if (e.key in map) { e.preventDefault(); selectTab(tabs[map[e.key]], true); }
    });
  });
  const initInk = () => moveInk(tabs.find(t => t.getAttribute('aria-selected') === 'true'));
  window.addEventListener('resize', initInk); document.fonts?.ready.then(initInk); initInk();

  /* ============ PDF viewer ============ */
  const viewer = $('#pdf-viewer');
  const vFrame = $('#viewer-iframe');
  const canInlinePdf = () => !(window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 1024) && navigator.pdfViewerEnabled !== false && typeof viewer?.showModal === 'function';
  $$('[data-pdf]').forEach(btn => btn.addEventListener('click', () => {
    const url = btn.dataset.pdf, title = btn.dataset.title || 'Menu';
    window.fbq?.('trackCustom', 'ViewMenu', { menu: title });
    if (!canInlinePdf()) { window.open(url, '_blank', 'noopener'); return; }
    $('#viewer-title').textContent = title; $('#viewer-open').href = url; $('#viewer-dl').href = url;
    vFrame.src = url + '#view=FitH'; viewer.showModal();
  }));
  $('.viewer__close')?.addEventListener('click', () => viewer.close());
  viewer?.addEventListener('close', () => { vFrame.src = 'about:blank'; });
  viewer?.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });

  /* ============ Gallery: pinned horizontal scroll (desktop) / swipe slider (touch) ============ */
  const gallery = $('#gallery');
  const track = $('.gallery__track');
  const prog = $('.gallery__progress i');
  const items = $$('.gal-item', track);
  const navWrap = $('.gallery__nav');
  const counter = document.createElement('p');
  counter.className = 'gallery__count'; counter.setAttribute('aria-hidden', 'true');
  counter.innerHTML = `<span>01</span><small>/ ${pad(items.length)}</small>`;
  navWrap?.prepend(counter);
  navWrap && (navWrap.style.alignItems = 'center', navWrap.style.gap = '18px');
  const setCount = p => { const n = clamp(Math.round(p * (items.length - 1)) + 1, 1, items.length); counter.firstChild.textContent = pad(n); };
  const setProg = (p, visible) => { if (!prog) return; prog.style.width = (visible * 100) + '%'; prog.style.transform = `translate3d(${(p * (1 / visible - 1) * 100).toFixed(2)}%,0,0)`; };
  const pinMQ = window.matchMedia('(min-width: 901px) and (pointer: fine)');
  let pinned = false, pinDist = 0;
  const contentWidth = () => { const last = items[items.length - 1]; return last.offsetLeft + last.offsetWidth + parseFloat(getComputedStyle(track).paddingRight); };
  function refreshPin() {
    const want = pinMQ.matches && !reduce;
    if (want !== pinned) {
      pinned = want;
      gallery.classList.toggle('is-pinned', pinned);
      if (!pinned) { gallery.style.height = ''; track.style.transform = ''; }
    }
    if (pinned) {
      pinDist = Math.max(0, contentWidth() - window.innerWidth);
      gallery.style.height = (window.innerHeight + pinDist) + 'px';
    }
    updateGallery();
  }
  function updateGallery() {
    if (pinned) {
      const r = gallery.getBoundingClientRect();
      const p = pinDist ? clamp(-r.top / pinDist, 0, 1) : 0;
      track.style.transform = `translate3d(${(-p * pinDist).toFixed(1)}px,0,0)`;
      setProg(p, window.innerWidth / (window.innerWidth + pinDist)); setCount(p);
    } else {
      const max = track.scrollWidth - track.clientWidth;
      const p = max > 0 ? track.scrollLeft / max : 0;
      setProg(p, track.clientWidth / track.scrollWidth); setCount(p);
    }
  }
  const step = () => (items[0]?.offsetWidth || 400) + 22;
  const galleryBy = d => {
    if (pinned) {
      const top = gallery.getBoundingClientRect().top + window.scrollY;
      const cur = clamp(window.scrollY - top, 0, pinDist);
      let next = cur + d * step();
      if (d > 0 && cur >= pinDist - 4) next = 0;
      scrollToY(top + clamp(next, 0, pinDist));
    } else {
      const max = track.scrollWidth - track.clientWidth;
      if (d > 0 && track.scrollLeft >= max - 4) track.scrollTo({ left: 0, behavior: reduce ? 'auto' : 'smooth' });
      else track.scrollBy({ left: d * step(), behavior: reduce ? 'auto' : 'smooth' });
    }
  };
  $$('[data-gal]').forEach(b => b.addEventListener('click', () => { galleryBy(Number(b.dataset.gal)); stopAuto(); }));
  track.addEventListener('scroll', () => raf(updateGallery), { passive: true });
  track.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { galleryBy(1); stopAuto(); } if (e.key === 'ArrowLeft') { galleryBy(-1); stopAuto(); } });
  // touch/non-pinned autoplay
  let auto = null, autoOn = !reduce;
  const startAuto = () => { if (pinned || !autoOn || auto) return; auto = setInterval(() => galleryBy(1), 4200); };
  const stopAuto = () => { autoOn = false; clearInterval(auto); auto = null; };
  track.addEventListener('touchstart', stopAuto, { passive: true });
  new IntersectionObserver(([e]) => { if (e.isIntersecting) startAuto(); else { clearInterval(auto); auto = null; } }, { threshold: 0.4 }).observe(track);
  // lightbox
  const lb = $('#lightbox'), lbImg = $('img', lb);
  let li = 0;
  const show = i => { li = (i + items.length) % items.length; lbImg.src = items[li].dataset.full; lbImg.alt = $('img', items[li]).alt; };
  items.forEach((it, i) => it.addEventListener('click', () => { stopAuto(); show(i); lb.showModal(); }));
  $('.lightbox__close', lb).addEventListener('click', () => lb.close());
  $('.lightbox__prev', lb).addEventListener('click', () => show(li - 1));
  $('.lightbox__next', lb).addEventListener('click', () => show(li + 1));
  lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });
  lb.addEventListener('keydown', e => { if (e.key === 'ArrowRight') show(li + 1); if (e.key === 'ArrowLeft') show(li - 1); });
  pinMQ.addEventListener?.('change', refreshPin);
  window.addEventListener('resize', refreshPin);
  window.addEventListener('load', refreshPin);
  refreshPin();

  /* ============ v1.5.7 Gallery: warm up all photos ~1.5 screens before the gallery arrives ============ */
  // (lazy images inside the translated pinned track only load as each one nears the screen, so a fast
  //  jump to the end could show an empty slot; nothing is fetched at page start)
  if (items.length) {
    const warm = () => items.forEach(it => {
      const img = $('img', it);
      if (!img) return;
      img.loading = 'eager';
      const dec = () => img.decode?.().catch(() => {});
      img.complete && img.naturalWidth ? dec() : img.addEventListener('load', dec, { once: true });
    });
    if ('IntersectionObserver' in window) {
      const gio = new IntersectionObserver(([e]) => { if (e.isIntersecting) { warm(); gio.disconnect(); } }, { rootMargin: '150% 0px 150% 0px' });
      gio.observe(gallery);
    } else afterLoad(warm);
  }

  /* ============ Map: attach the iframe only as it approaches the viewport ============ */
  const mapFrame = $('.visit__map iframe[data-src]');
  if (mapFrame) {
    const loadMap = () => { if (!mapFrame.dataset.src) return; mapFrame.addEventListener('load', () => mapFrame.parentElement.classList.add('is-loaded'), { once: true }); mapFrame.src = mapFrame.dataset.src; mapFrame.removeAttribute('data-src'); };
    if ('IntersectionObserver' in window) {
      const mio = new IntersectionObserver(([e]) => { if (e.isIntersecting) { loadMap(); mio.disconnect(); } }, { rootMargin: '400px 0px' });
      mio.observe(mapFrame.parentElement);
    } else afterLoad(loadMap);
  }

  /* ============ Sketch: draws itself, then the original raster fades in ============ */
  const sketch = $('[data-sketch]');
  const SKETCH_SPEED = 1 / 1.5; // v1.2.0: 50% faster (≈3.5 s → ≈2.3 s total)
  if (sketch && !reduce && 'IntersectionObserver' in window && window.fetch) {
    const holder = $('.sketch__lines', sketch);
    let loaded = null;
    const load = () => loaded || (loaded = fetch(holder.dataset.src).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(txt => {
      holder.innerHTML = txt;
      const svg = $('svg', holder);
      const W = svg.viewBox.baseVal.width || 607;
      const paths = $$('path', svg);
      let end = 0;
      paths.forEach(p => {
        p.setAttribute('pathLength', '1');
        const b = p.getBBox();
        const size = Math.max(b.width, b.height);
        const isMark = size < 10;
        const delay = ((b.x / W) * 2.1 + (isMark ? 0.55 : 0) + ((b.y * 7) % 3) * 0.04) * SKETCH_SPEED;
        const dur = (isMark ? 0.35 : clamp(0.45 + size / 260, 0.5, 1.3)) * SKETCH_SPEED;
        p.style.setProperty('--delay', delay.toFixed(2) + 's');
        p.style.setProperty('--dur', dur.toFixed(2) + 's');
        end = Math.max(end, delay + dur);
      });
      sketch.dataset.total = end.toFixed(2);
      sketch.classList.add('is-armed');
    }).catch(() => { holder.remove(); }));
    const pre = new IntersectionObserver(([e]) => { if (e.isIntersecting) { load(); pre.disconnect(); } }, { rootMargin: '600px 0px' });
    pre.observe(sketch);
    const go2 = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      go2.disconnect();
      load().then(() => {
        if (!sketch.classList.contains('is-armed')) return;
        raf(() => raf(() => {
          sketch.classList.add('is-drawing');
          const total = parseFloat(sketch.dataset.total || '2') + 0.6 * SKETCH_SPEED;
          setTimeout(() => sketch.classList.add('is-done'), total * 1000);
        }));
      });
    }, { threshold: 0.35 });
    go2.observe(sketch);
  }

  /* ============ Desktop-only: custom cursor, magnetic buttons, card tilt ============ */
  if (finePointer && !reduce) {
    // cursor
    root.classList.add('has-cursor', 'cursor-hidden');
    $('.cursor').hidden = false;
    const dot = $('.cursor__dot'), ring = $('.cursor__ring');
    let mx = -100, my = -100, rx = -100, ry = -100, cursorOn = false;
    const loop = () => {
      rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
      dot.style.transform = `translate3d(${mx}px,${my}px,0)`;
      ring.style.transform = `translate3d(${rx.toFixed(2)}px,${ry.toFixed(2)}px,0)`;
      if (Math.abs(mx - rx) > 0.1 || Math.abs(my - ry) > 0.1) raf(loop); else cursorOn = false;
    };
    window.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY; root.classList.remove('cursor-hidden');
      if (!cursorOn) { cursorOn = true; raf(loop); }
    }, { passive: true });
    document.addEventListener('mouseleave', () => root.classList.add('cursor-hidden'));
    const hoverSel = 'a,button,[role="tab"],summary,.gal-item,[data-pdf]';
    document.addEventListener('mouseover', e => { root.classList.toggle('cursor-hover', !!e.target.closest(hoverSel)); if (e.target.closest('iframe')) root.classList.add('cursor-hidden'); });

    // magnetic
    $$('.btn,.round-btn,.hero__arrow,.footer__social a').forEach(el => {
      el.setAttribute('data-magnetic', '');
      const strength = el.classList.contains('btn') ? 0.28 : 0.4;
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * strength;
        const dy = (e.clientY - (r.top + r.height / 2)) * strength;
        el.classList.add('is-magnet');
        el.style.transform = `translate3d(${clamp(dx, -14, 14).toFixed(1)}px,${clamp(dy, -10, 10).toFixed(1)}px,0)`;
      });
      el.addEventListener('pointerleave', () => { el.classList.remove('is-magnet'); el.style.transform = ''; });
    });

    // v1.5.0 spotlight: a soft gold glow follows the cursor over the dark sections
    const spot = $('.spot');
    if (spot) {
      spot.hidden = false;
      const darkSel = '.hero,.band,.gallery,.menu-card,.footer';
      let sx2 = -999, sy2 = -999, tx = -999, ty = -999, spotRun = false;
      const spotLoop = () => {
        sx2 += (tx - sx2) * 0.14; sy2 += (ty - sy2) * 0.14;
        spot.style.transform = `translate3d(${sx2.toFixed(1)}px,${sy2.toFixed(1)}px,0)`;
        if (Math.abs(tx - sx2) > 0.3 || Math.abs(ty - sy2) > 0.3) raf(spotLoop); else spotRun = false;
      };
      window.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        if (sx2 < -900) { sx2 = e.clientX; sy2 = e.clientY; }
        tx = e.clientX; ty = e.clientY;
        root.classList.toggle('spot-on', !!(e.target.closest && e.target.closest(darkSel)) && !document.querySelector('dialog[open]'));
        if (!spotRun) { spotRun = true; raf(spotLoop); }
      }, { passive: true });
      document.addEventListener('mouseleave', () => root.classList.remove('spot-on'));
      // re-check what is under the cursor after scrolling (content moves under a still mouse)
      let st = null;
      window.addEventListener('scroll', () => { if (st) return; st = setTimeout(() => { st = null; const el = tx > -900 && document.elementFromPoint(tx, ty); root.classList.toggle('spot-on', !!(el && el.closest(darkSel))); }, 120); }, { passive: true });
    }

    // v1.5.0 gallery photos: gentle 3D tilt (sheen is CSS)
    $$('.gal-item').forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        card.classList.add('is-tilting');
        card.style.transform = `rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 9).toFixed(2)}deg) scale(1.02)`;
      });
      card.addEventListener('pointerleave', () => { card.classList.remove('is-tilting'); card.style.transform = ''; });
    });

    // tilt
    $$('[data-tilt]').forEach(card => {
      const photo = $('.chef__photo', card);
      const glare = document.createElement('span'); glare.className = 'chef__glare'; photo?.appendChild(glare);
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        card.classList.add('is-tilting');
        card.style.transform = `translate3d(0,-8px,0) rotateX(${(-py * 6).toFixed(2)}deg) rotateY(${(px * 7).toFixed(2)}deg)`;
        card.style.setProperty('--gx', ((px + 0.5) * 100).toFixed(1) + '%');
        card.style.setProperty('--gy', ((py + 0.5) * 100).toFixed(1) + '%');
      });
      card.addEventListener('pointerleave', () => { card.classList.remove('is-tilting'); card.style.transform = ''; });
    });
  }

  /* ============ Inertia scroll (desktop wheel only) ============ */
  let target = window.scrollY, current = window.scrollY, driving = false;
  const inertia = finePointer && !reduce;
  const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;
  const tick = () => {
    current += (target - current) * 0.12;
    if (Math.abs(target - current) < 0.4) current = target;
    window.scrollTo(0, current);
    if (current !== target) raf(tick); else driving = false;
  };
  function scrollToY(y) {
    y = clamp(y, 0, maxScroll());
    if (!inertia) { window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' }); return; }
    target = y; current = window.scrollY;
    if (!driving) { driving = true; raf(tick); }
  }
  if (inertia) {
    root.classList.add('has-inertia');
    window.addEventListener('wheel', e => {
      if (e.ctrlKey || e.defaultPrevented) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (e.target.closest('dialog,.mobile-menu,iframe,.visit__map') || document.querySelector('dialog[open]') || body.classList.contains('menu-open')) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
      if (!driving) current = window.scrollY, target = window.scrollY;
      target = clamp(target + e.deltaY * unit, 0, maxScroll());
      if (!driving) { driving = true; raf(tick); }
    }, { passive: false });
  }
  // smooth anchor navigation for all modes
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    const el = id.length > 1 ? $(id) : null;
    if (!el) return;
    e.preventDefault();
    const offset = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    scrollToY(el.getBoundingClientRect().top + window.scrollY - offset);
    history.replaceState(null, '', id);
  }));

  /* ============ Single scroll handler ============ */
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    if (!driving) { target = current = window.scrollY; }
    onHeader(); parallax(); if (pinned) updateGallery();
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; raf(onScroll); } }, { passive: true });
  window.addEventListener('resize', () => raf(onScroll));
  onScroll();
})();
