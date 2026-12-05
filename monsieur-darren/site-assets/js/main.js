/* Monsieur Darren v1.0.6 — vanilla JS, no dependencies */
(() => {
  const d = document, root = d.documentElement, $ = (s, c = d) => c.querySelector(s), $$ = (s, c = d) => [...c.querySelectorAll(s)];
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const raf = requestAnimationFrame;

  if (root.classList.contains('is-loading')) {
    const img = $('.hero__slide.is-active img'); let done = false;
    const lift = () => { if (done) return; done = true; root.classList.add('is-loaded'); setTimeout(() => root.classList.remove('is-loading', 'is-loaded'), 800); };
    setTimeout(lift, 1300);
    if (img) (img.complete ? Promise.resolve() : new Promise(r => { img.onload = img.onerror = r; })).then(() => setTimeout(lift, 650));
  }

  const header = $('.site-header'); let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY;
    header.classList.toggle('is-scrolled', y > 40);
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  const burger = $('.burger'), menu = $('#mobile-menu');
  const setMenu = open => {
    root.classList.toggle('menu-open', open); burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) { menu.hidden = false; menu.removeAttribute('inert'); d.body.style.overflow = 'hidden'; $('a', menu).focus({ preventScroll: true }); }
    else { menu.setAttribute('inert', ''); d.body.style.overflow = ''; }
  };
  menu.setAttribute('inert', '');
  burger.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  d.addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); burger.focus(); } });

  const hero = $('.hero'), slides = $$('.hero__slide'), dots = $$('.hero__dot'), nameEl = $('.hero__name');
  const DUR = 6500; let cur = 0, timer = 0, paused = false, busy = false;
  const loadSlide = s => $$('[data-srcset]', s).forEach(e => { e.srcset = e.dataset.srcset; e.removeAttribute('data-srcset'); }) || $$('img[data-src]', s).forEach(i => { i.src = i.dataset.src; i.removeAttribute('data-src'); });
  const splitName = txt => {
    nameEl.textContent = ''; let i = 0;
    txt.split(' ').forEach((word, wi) => {
      if (wi) nameEl.appendChild(d.createTextNode(' '));
      const w = d.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
      [...word].forEach(c => { const s = d.createElement('span'); s.className = 'ch'; s.style.setProperty('--i', i++); s.textContent = c; w.appendChild(s); });
      nameEl.appendChild(w);
    });
    const sr = d.createElement('span'); sr.className = 'sr-only'; sr.textContent = txt; nameEl.appendChild(sr);
  };
  const markDot = i => dots.forEach((b, k) => { b.setAttribute('aria-current', k === i); if (k === i) { const bar = $('i', b); bar.style.animation = 'none'; bar.offsetWidth; bar.style.animation = ''; } });
  /* v1.0.3: place the text block inside the slide's empty background (data-zone = x0 y0 x1 y1, % of the 3:2 photo).
     The zone is mapped through object-fit:cover, shrunk for Ken Burns zoom + pointer parallax, kept clear of the header,
     and the block is scaled down if it would not fit — so the text never sits on a pastry. */
  const content = $('.hero__content'), inner = $('.hero__inner');
  const overlayMQ = matchMedia('(min-width: 900px) and (min-aspect-ratio: 5/4)');
  const IMG_R = 1600 / 1067, KMAX = 1.045, PLX = 10;
  const place = slide => {
    if (!overlayMQ.matches) { content.removeAttribute('style'); inner.removeAttribute('style'); delete content.dataset.scale; return; }
    const media = $('.hero__media'), top0 = media.offsetTop, W = media.clientWidth, H = media.clientHeight, z = slide.dataset.zone.split(' ').map(Number);
    const iw = Math.max(W, H * IMG_R), ih = iw / IMG_R, ox = (W - iw) / 2, oy = (H - ih) / 2;
    const map = (p, k, len, off, half) => half + (off + p / 100 * len - half) * k;
    const ex = [z[0], z[2]].map(p => [map(p, 1, iw, ox, W / 2), map(p, KMAX, iw, ox, W / 2)]);
    const ey = [z[1], z[3]].map(p => [map(p, 1, ih, oy, H / 2), map(p, KMAX, ih, oy, H / 2)]);
    const padX = Math.max(20, Math.min(56, W * .04)), hdr = Math.max(14, header.offsetHeight + 14 - top0);
    const L = Math.max(Math.max(...ex[0]) + PLX, padX), R = Math.min(Math.min(...ex[1]) - PLX, W - padX);
    const T = Math.max(Math.max(...ey[0]) + PLX, hdr), B = Math.min(Math.min(...ey[1]) - PLX, H - 20);
    inner.style.transform = 'none'; inner.style.maxWidth = '';
    const w = inner.offsetWidth, h = inner.offsetHeight;
    const sc = Math.min(1, (R - L) / w, (B - T) / h), sw = w * sc, sh = h * sc;
    const right = (L + R) / 2 > W * .55;
    const x = right ? R - sw : L, y = T + ((B - T) - sh) / 2;
    const m = 34, cx = Math.max(L - 6, x - m), cy = Math.max(T - 6, y - m), cr = Math.min(R + 6, x + sw + m), cb = Math.min(B + 6, y + sh + m);
    Object.assign(content.style, { left: cx + 'px', top: (cy + top0) + 'px', width: (cr - cx) + 'px', height: (cb - cy) + 'px' });
    Object.assign(inner.style, { left: (x - cx) + 'px', top: (y - cy) + 'px', transform: `scale(${sc.toFixed(4)})` });
    content.dataset.scale = sc.toFixed(3);
  };
  const placeCur = () => place(slides[cur]);
  const go = (n, user) => {
    n = (n + slides.length) % slides.length; if (n === cur || busy) return;
    const from = slides[cur], to = slides[n]; loadSlide(to); busy = true;
    const img = $('img', to);
    const run = () => {
      to.classList.add('is-in'); to.setAttribute('aria-hidden', 'false');
      markDot(n);
      if (RM) { splitName(to.dataset.name); place(to); }
      else { content.classList.add('is-swap'); setTimeout(() => { splitName(to.dataset.name); place(to); content.classList.remove('is-swap'); }, 440); }
      setTimeout(() => { from.classList.remove('is-active'); from.setAttribute('aria-hidden', 'true'); to.classList.remove('is-in'); to.classList.add('is-active'); busy = false; }, RM ? 0 : 1250);
      cur = n;
    };
    (img.complete && img.naturalWidth) ? run() : (img.decode ? img.decode().then(run, run) : run());
    if (user) restart();
  };
  const restart = () => { clearTimeout(timer); if (!RM && !paused) timer = setTimeout(() => { go(cur + 1); restart(); }, DUR); };
  if (slides.length > 1) {
    slides.forEach((s, i) => i && s.setAttribute('aria-hidden', 'true'));
    splitName(slides[0].dataset.name); markDot(0); placeCur();
    addEventListener('resize', () => raf(placeCur)); overlayMQ.addEventListener('change', placeCur);
    d.fonts && d.fonts.ready.then(placeCur);
    dots.forEach((b, i) => b.addEventListener('click', () => go(i, true)));
    $$('.hero__arrow').forEach(b => b.addEventListener('click', () => go(cur + +b.dataset.dir, true)));
    const pause = p => { paused = p; hero.classList.toggle('is-paused', p); p ? clearTimeout(timer) : restart(); };
    hero.addEventListener('mouseenter', () => FINE && pause(true)); hero.addEventListener('mouseleave', () => FINE && pause(false));
    hero.addEventListener('focusin', () => pause(true)); hero.addEventListener('focusout', () => pause(false));
    d.addEventListener('visibilitychange', () => pause(d.hidden));
    hero.addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(cur + 1, true); if (e.key === 'ArrowLeft') go(cur - 1, true); });
    let sx = 0, sy = 0;
    hero.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    hero.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) go(cur + (dx < 0 ? 1 : -1), true); }, { passive: true });
    if (RM) dots.forEach(b => $('i', b).style.display = 'none');
    // warm up the next slides once the page is idle
    addEventListener('load', () => (window.requestIdleCallback || setTimeout)(() => slides.slice(1).forEach(loadSlide), { timeout: 2500 }));
    restart();
    // pointer parallax on the active pastry
    if (FINE && !RM) hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      hero.style.setProperty('--px', `${(-x * 16).toFixed(1)}px`); hero.style.setProperty('--py', `${(-y * 12).toFixed(1)}px`);
    });
  }

  const io = 'IntersectionObserver' in window && new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: .12 });
  $$('[data-reveal]').forEach(el => {
    const sib = $$('[data-reveal]', el.parentElement).filter(x => x.parentElement === el.parentElement), i = sib.indexOf(el);
    if (!el.style.getPropertyValue('--d') && i > 0) el.style.setProperty('--d', `${Math.min(i, 5) * 0.09}s`);
    io ? io.observe(el) : el.classList.add('in');
  });

  const gal = $('.gallery'), track = $('.gallery__track');
  const pinMQ = matchMedia('(min-width: 900px) and (hover: hover)');
  let pinned = false, maxX = 0;
  const prog = d.createElement('div'); prog.className = 'gallery__progress'; prog.innerHTML = '<i></i>'; track.after(prog);
  const pin = $('.gallery__pin'); let pan = 0, padT = 0;
  const measure = () => {
    // pin only where the photos can fill the screen under the bar (very tall portrait screens get the plain swipe row)
    pinned = pinMQ.matches && !RM && innerHeight - header.offsetHeight - 110 <= 1080; gal.classList.toggle('is-pinned', pinned);
    if (!pinned) { track.style.transform = ''; gal.style.removeProperty('--pin-h'); return; }
    gal.style.setProperty('--hdr', `${header.offsetHeight}px`);
    maxX = Math.max(0, track.scrollWidth - innerWidth); pan = Math.min(maxX * .55, innerHeight * 2.4);   // scroll distance spent panning
    const cs = getComputedStyle(gal); padT = parseFloat(cs.paddingTop);
    gal.style.setProperty('--pin-h', `${padT + pin.offsetHeight + pan + parseFloat(cs.paddingBottom)}px`);
  };
  const pan_ = () => {
    if (!pinned) { prog.style.setProperty('--p', track.scrollLeft / Math.max(1, track.scrollWidth - track.clientWidth)); return; }
    const r = gal.getBoundingClientRect(), p = Math.min(1, Math.max(0, (header.offsetHeight - r.top - padT) / Math.max(1, pan)));
    track.style.transform = `translate3d(${(-p * maxX).toFixed(1)}px,0,0)`; prog.style.setProperty('--p', p.toFixed(4));
  };
  track.addEventListener('scroll', () => raf(pan_), { passive: true });

  const plx = RM ? [] : $$('[data-parallax]');
  const parallax = () => plx.forEach(el => {
    const r = el.parentElement.getBoundingClientRect(); if (r.bottom < -100 || r.top > innerHeight + 100) return;
    const c = (r.top + r.height / 2 - innerHeight / 2) * +el.dataset.parallax; el.style.transform = `translate3d(0,${(-c).toFixed(1)}px,0)`;
  });
  let ticking = false;
  addEventListener('scroll', () => { if (ticking) return; ticking = true; raf(() => { pan_(); parallax(); ticking = false; }); }, { passive: true });
  addEventListener('resize', () => { measure(); pan_(); parallax(); });
  addEventListener('load', () => { measure(); pan_(); });
  measure(); pan_(); parallax();

  const bq = $('.band__quote');
  const placeBand = () => {
    if (!bq) return; const bg = $('.band__bg'), band = bq.parentElement;
    if (innerWidth <= 860) { bq.removeAttribute('style'); return; }
    const z = bq.dataset.zone.split(' ').map(Number), r = +bq.dataset.ratio, W = bg.offsetWidth, H = bg.offsetHeight;
    const iw = Math.max(W, H * r), ox = (W - iw) / 2, pad = Math.max(20, Math.min(56, innerWidth * .04));
    const L = Math.max(pad, ox + z[0] / 100 * iw), R = ox + z[2] / 100 * iw - 12;
    Object.assign(bq.style, { left: L + 'px', width: Math.max(0, R - L) + 'px' });
  };
  addEventListener('resize', placeBand); placeBand();

  if (FINE && !RM) $$('[data-tilt]').forEach(el => {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty('--ry', `${((x - .5) * 7).toFixed(2)}deg`); el.style.setProperty('--rx', `${((.5 - y) * 6).toFixed(2)}deg`);
      el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`); el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
  });

  const links = $$('.nav__list a[href^="#"]');
  const secIO = 'IntersectionObserver' in window && new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle('is-current', a.getAttribute('href') === '#' + e.target.id)); }), { rootMargin: '-45% 0px -50% 0px' });
  secIO && links.forEach(a => { const s = $(a.getAttribute('href')); s && secIO.observe(s); });

  const form = $('.form');
  if (form) form.addEventListener('submit', e => {
    e.preventDefault(); const status = $('.form__status', form); let ok = true; status.textContent = ''; status.className = 'form__status';
    $$('.field', form).forEach(f => {
      const el = $('input,textarea', f), err = $('.field__err', f); f.classList.remove('is-error'); err.textContent = '';
      if (el.required && !el.value.trim()) { ok = false; f.classList.add('is-error'); err.textContent = 'Please fill in this field.'; }
      else if (el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value)) { ok = false; f.classList.add('is-error'); err.textContent = 'Please enter a valid email address.'; }
    });
    if (!ok) { $('.is-error input,.is-error textarea', form).focus(); return; }
    const btn = $('button', form); btn.disabled = true;
    fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(form)) })
      .then(r => { if (!r.ok) throw 0; status.textContent = form.dataset.ok; status.classList.add('ok'); form.reset(); })
      .catch(() => { status.textContent = form.dataset.err; status.classList.add('err'); })
      .finally(() => { btn.disabled = false; });
  });

  $$('[data-year]').forEach(e => e.textContent = new Date().getFullYear());
})();
