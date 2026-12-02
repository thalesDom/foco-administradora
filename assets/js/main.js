(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer:fine)').matches;

  if (window.lucide) lucide.createIcons();
  const yr = $('#yr'); if (yr) yr.textContent = new Date().getFullYear();

  /* ---------- Preloader ---------- */
  const pl = $('#preload');
  const seen = sessionStorage.getItem('foco_pl') === '1';
  const finishPreload = () => {
    pl.classList.add('done');
    document.body.classList.add('loaded');
    setTimeout(() => { pl.classList.add('gone'); startHero(); }, pl.classList.contains('quick') ? 650 : 1000);
    sessionStorage.setItem('foco_pl', '1');
  };
  if (!pl) { document.body.classList.add('loaded'); }
  else if (reduce) { pl.classList.add('gone'); document.body.classList.add('loaded'); }
  else {
    // 1ª visita da sessão: preload completo (~2,4s). Demais páginas: versão rápida (~1s).
    if (seen) pl.classList.add('quick');
    document.body.style.overflow = 'hidden';
    const num = $('#plNum'), bar = $('#plBar');
    const t0 = performance.now(), dur = seen ? 800 : 2400;
    const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    const tick = (t) => {
      const p = Math.min((t - t0) / dur, 1);
      const e = 1 - Math.pow(1 - p, 3);
      num.textContent = Math.round(e * 100);
      bar.style.transform = `scaleX(${e})`;
      if (p < 1) requestAnimationFrame(tick);
      else fontsReady.then(() => { document.body.style.overflow = ''; finishPreload(); });
    };
    requestAnimationFrame(tick);
  }

  /* ---------- Header ---------- */
  const hdr = $('#hdr');
  let lastY = 0;
  const prog = $('#progress'), topBtn = $('#top');
  const onScroll = () => {
    const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
    hdr.classList.toggle('scrolled', y > 30);
    hdr.classList.toggle('hide', y > 500 && y > lastY + 4 && !drawer.classList.contains('open'));
    if (y < lastY - 4) hdr.classList.remove('hide');
    lastY = y;
    prog.style.transform = `scaleX(${h > 0 ? y / h : 0})`;
    topBtn.classList.toggle('show', y > 900);
  };
  addEventListener('scroll', onScroll, { passive: true });
  topBtn.addEventListener('click', () => scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }));

  /* ---------- Drawer ---------- */
  const drawer = $('#drawer'), burger = $('#burger');
  const setDrawer = (o) => {
    drawer.classList.toggle('open', o);
    drawer.setAttribute('aria-hidden', !o);
    burger.setAttribute('aria-expanded', o);
    document.body.style.overflow = o ? 'hidden' : '';
  };
  burger.addEventListener('click', () => setDrawer(true));
  $('#closeDrawer').addEventListener('click', () => setDrawer(false));
  $$('#drawer a').forEach(a => a.addEventListener('click', () => setDrawer(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') setDrawer(false); });

  /* ---------- Hero carousel ---------- */
  let startHero = () => {};
  const hero = $('#hero');
  if (hero) {
  const slides = $$('[data-slide]'), dotsEl = $('#dots');
  let cur = 0, timer = null, started = false;
  slides.forEach((_, i) => {
    const b = document.createElement('button');
    b.setAttribute('role', 'tab'); b.setAttribute('aria-label', `Slide ${i + 1}`);
    b.addEventListener('click', () => go(i));
    dotsEl.appendChild(b);
  });
  const dots = $$('button', dotsEl);
  function go(i) {
    cur = (i + slides.length) % slides.length;
    slides.forEach((s, k) => { s.classList.toggle('on', k === cur); s.setAttribute('aria-hidden', k !== cur); });
    dots.forEach((d, k) => { d.classList.remove('on'); void d.offsetWidth; d.classList.toggle('on', k === cur); d.setAttribute('aria-selected', k === cur); });
    clearTimeout(timer);
    if (!reduce) timer = setTimeout(() => go(cur + 1), 8500);
  }
  startHero = () => { if (started) return; started = true; go(0); };
  $('#prev').addEventListener('click', () => go(cur - 1));
  $('#next').addEventListener('click', () => go(cur + 1));
  if (reduce) startHero();
  hero.addEventListener('mouseenter', () => clearTimeout(timer));
  hero.addEventListener('mouseleave', () => { if (started && !reduce) go(cur); });

  /* ---------- Holofote + parallax no hero ---------- */
  if (fine && !reduce) {
    hero.addEventListener('mousemove', e => {
      const r = hero.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      $$('.subject img', hero).forEach(i => i.style.transform = `translate(${x * -18}px,${y * -8}px)`);
      $$('.mega', hero).forEach(i => i.style.transform = `translate(${x * 16}px,${y * 8}px)`);
    });
  }
  }

  /* ---------- Faixa: duplica o conteúdo para o loop contínuo ---------- */
  const strip = $('#strip');
  if (strip) { const base = strip.innerHTML; strip.innerHTML = base.repeat(8); if (window.lucide) lucide.createIcons(); }

  /* ---------- Cursor personalizado ---------- */
  if (fine && !reduce) {
    const c = $('.cur'), d = $('.cur-dot');
    let cx = 0, cy = 0, tx = 0, ty = 0;
    addEventListener('mousemove', e => { tx = e.clientX; ty = e.clientY; document.body.classList.add('cur-on'); d.style.transform = `translate(${tx}px,${ty}px)`; }, { passive: true });
    (function loop() { cx += (tx - cx) * .16; cy += (ty - cy) * .16; c.style.transform = `translate(${cx}px,${cy}px)`; requestAnimationFrame(loop); })();
    document.addEventListener('mouseover', e => c.classList.toggle('big', !!e.target.closest('a,button,[data-magnet]')));
  }

  /* ---------- Reveal ---------- */
  const io = new IntersectionObserver((es) => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: .15, rootMargin: '0px 0px -6% 0px' });
  $$('.rv,.lines').forEach(el => io.observe(el));

  /* ---------- Contadores ---------- */
  const fmt = n => n.toLocaleString('pt-BR');
  const co = new IntersectionObserver((es) => es.forEach(e => {
    if (!e.isIntersecting) return;
    co.unobserve(e.target);
    const el = e.target, end = +el.dataset.count, pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    if (reduce) { el.textContent = pre + fmt(end) + suf; return; }
    const t0 = performance.now(), d = 1800;
    const f = t => { const p = Math.min((t - t0) / d, 1), v = Math.round(end * (1 - Math.pow(1 - p, 4)));
      el.textContent = pre + fmt(v) + suf; if (p < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }), { threshold: .6 });
  $$('[data-count]').forEach(el => co.observe(el));

  /* ---------- Botões magnéticos ---------- */
  if (fine && !reduce) {
    $$('[data-magnet]').forEach(b => {
      b.addEventListener('mousemove', e => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .22}px,${(e.clientY - r.top - r.height / 2) * .3}px)`;
      });
      b.addEventListener('mouseleave', () => b.style.transform = '');
    });
    /* tilt 3D */
    $$('[data-tilt]').forEach(c => {
      c.addEventListener('mousemove', e => {
        const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        c.style.transform = `perspective(900px) rotateY(${x * 10}deg) rotateX(${-y * 8}deg)`;
      });
      c.addEventListener('mouseleave', () => c.style.transform = '');
    });
  }

  /* ---------- Scroll suave p/ âncoras (offset do header) ---------- */
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href'); if (id.length < 2) return;
    const t = $(id); if (!t) return;
    e.preventDefault();
    scrollTo({ top: t.getBoundingClientRect().top + scrollY - 20, behavior: reduce ? 'auto' : 'smooth' });
  }));

  /* ---------- Cookies ---------- */
  const ck = $('#cookie');
  if (!localStorage.getItem('foco_cookie')) {
    const showCk = () => { ck.classList.add('show'); removeEventListener('scroll', onFirst); };
    const onFirst = () => { if (scrollY > 400) showCk(); };
    addEventListener('scroll', onFirst, { passive: true });
    setTimeout(showCk, 20000);
  }
  $$('[data-cookie]', ck).forEach(b => b.addEventListener('click', () => {
    localStorage.setItem('foco_cookie', b.dataset.cookie); ck.classList.remove('show');
  }));
})();

/* ===== Modo escuro ===== */
(function () {
  const root = document.documentElement, btn = document.getElementById('theme');
  if (!btn) return;
  const logos = () => document.querySelectorAll('img[src$="logo-dark.png"],img[src$="logo-night.png"]');
  function apply(dark) {
    if (dark) root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
    logos().forEach(i => { i.setAttribute('src', i.getAttribute('src').replace(/logo-(dark|night)\.png/, dark ? 'logo-night.png' : 'logo-dark.png')); });
    btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    btn.setAttribute('aria-label', dark ? 'Ativar modo claro' : 'Ativar modo escuro');
    btn.title = dark ? 'Modo claro' : 'Modo escuro';
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = dark ? '#08182b' : '#ffffff';
  }
  apply(root.getAttribute('data-theme') === 'dark');
  btn.addEventListener('click', () => {
    const dark = root.getAttribute('data-theme') !== 'dark';
    root.classList.add('theme-fade'); apply(dark);
    try { localStorage.setItem('foco_theme', dark ? 'dark' : 'light'); } catch (e) {}
    setTimeout(() => root.classList.remove('theme-fade'), 600);
  });
})();
