/* Рабочая семья: fixed 2.5D stage driven by scroll progress p (0..1). */
(() => {
  const params = new URLSearchParams(location.search);
  const screenshotMode = params.get('screenshot') === '1';
  const forcedReduced = params.get('reducedMotion') === '1';
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarseQuery = window.matchMedia('(pointer: coarse)');
  const mobileQuery = window.matchMedia('(max-width: 860px)');
  const reducedMotion = () => forcedReduced || reducedQuery.matches;
  const mobile = () => mobileQuery.matches;

  const stage = document.getElementById('stage');
  const track = document.getElementById('scroll-track');
  const loader = document.getElementById('stage-loader');
  const topbar = document.getElementById('topbar');
  const progressFill = document.getElementById('progress-fill');
  const finaleScrim = document.querySelector('.finale-scrim');
  const chapterScrim = document.querySelector('.chapter-scrim');

  const scenes = {
    s1: {
      el: document.getElementById('scene-s1'),
      from: 0, to: 0.38,
      base: { x0: -1.2, x1: 1.2, y0: -0.7, y1: 0.7, s0: 1.005, s1: 1.02, p: 0.28 },
      mid: { x0: -2.2, x1: 2.2, y0: -1.1, y1: 1.1, s0: 1.012, s1: 1.03, p: 0.55, cover: 26 },
      near: { x0: -5.2, x1: 3.0, y0: -1.5, y1: 1.5, s0: 1.02, s1: 1.04, p: 0.9, cover: 18, mobileX: -20 },
    },
    s2: {
      el: document.getElementById('scene-s2'),
      from: 0.32, to: 0.82,
      base: { x0: 1.6, x1: -1.6, y0: 0.7, y1: -0.7, s0: 1.01, s1: 1.035, p: 0.28 },
      mid: { x0: 2.6, x1: -2.4, y0: 0.9, y1: -0.9, s0: 1.02, s1: 1.045, p: 0.55 },
      near: { x0: 3.4, x1: -3.2, y0: 1.3, y1: -1.3, s0: 1.03, s1: 1.055, p: 0.9, mobileX: -16 },
    },
    s3: {
      el: document.getElementById('scene-s3'),
      from: 0.76, to: 1,
      base: { x0: -1.1, x1: 1.1, y0: 1, y1: -0.6, s0: 1.005, s1: 1.03, p: 0.28 },
      mid: { x0: -1.7, x1: 1.7, y0: 1.4, y1: -0.9, s0: 1.015, s1: 1.04, p: 0.55 },
      near: { x0: -2.4, x1: 2.4, y0: 2, y1: -1.3, s0: 1.025, s1: 1.055, p: 0.9, mobileX: -10 },
    },
  };

  const layers = {};
  for (const [key, scene] of Object.entries(scenes)) {
    layers[key] = {
      scene: scene.el,
      base: scene.el.querySelector('.plate-scene'),
      mid: scene.el.querySelector('.plate-mid'),
      near: scene.el.querySelector('.plate-near'),
    };
  }

  const beats = {
    cover: {
      el: document.querySelector('[data-beat="cover"]'),
      inA: -1, inB: -1, outA: 0.04, outB: 0.115,
    },
    one: {
      el: document.querySelector('[data-beat="one"]'),
      inA: 0.105, inB: 0.142, outA: 0.276, outB: 0.318,
    },
    two: {
      el: document.querySelector('[data-beat="two"]'),
      inA: 0.392, inB: 0.432, outA: 0.566, outB: 0.607,
    },
    three: {
      el: document.querySelector('[data-beat="three"]'),
      inA: 0.612, inB: 0.652, outA: 0.700, outB: 0.734,
    },
    finale: {
      el: document.querySelector('[data-beat="finale"]'),
      inA: 0.836, inB: 0.88, outA: 2, outB: 2,
    },
  };

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, v) => {
    if (a === b) return v < a ? 0 : 1;
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  let target = 0;
  let current = 0;
  let pointerX = 0;
  let pointerY = 0;
  const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const pFromScroll = () => clamp(window.scrollY / maxScroll(), 0, 1);

  const setSceneVisibility = (scene, visible) => {
    scene.el.style.visibility = visible ? 'visible' : 'hidden';
  };

  function renderScene(key, p) {
    const scene = scenes[key];
    const L = layers[key];
    const t = clamp((p - scene.from) / (scene.to - scene.from), 0, 1);
    const mobileScale = mobile() ? 1.06 : 1;
    const coverSettle = key === 's1' ? 1 - smoothstep(0.005, 0.105, p) : 0;

    for (const name of ['base', 'mid', 'near']) {
      const cfg = scene[name];
      const depth = cfg.p;
      let x = lerp(cfg.x0, cfg.x1, t);
      let y = lerp(cfg.y0, cfg.y1, t);
      x += cfg.mobileX && mobile() ? cfg.mobileX : 0;
      y += (cfg.cover || 0) * coverSettle;
      x += pointerX * 0.55 * depth * (name === 'near' ? -1 : 1);
      y += pointerY * 0.4 * depth * (name === 'near' ? -1 : 1);
      const s = lerp(cfg.s0, cfg.s1, t) * mobileScale;
      L[name].style.transform = `translate3d(${x.toFixed(3)}%, ${y.toFixed(3)}%, 0) scale(${s.toFixed(4)})`;
    }
  }

  function renderWipe1(p, t) {
    const e = t * t * (3 - 2 * t);
    layers.s1.scene.style.transform = `translate3d(${(-12 * e).toFixed(3)}%, 0, 0) scale(${(1 + 0.025 * e).toFixed(4)})`;
    layers.s2.scene.style.transform = `translate3d(${(16 * (1 - e)).toFixed(3)}%, 0, 0)`;
    layers.s2.scene.style.clipPath = `inset(0 0 0 ${(100 * (1 - e)).toFixed(3)}%)`;
  }

  function renderWipe2(p, t) {
    const e = t * t * (3 - 2 * t);
    layers.s2.scene.style.transform = `translate3d(0, ${(-9 * e).toFixed(3)}%, 0) scale(${(1 + 0.02 * e).toFixed(4)})`;
    layers.s3.scene.style.transform = `translate3d(0, ${(100 * (1 - e)).toFixed(3)}%, 0)`;
  }

  function renderBeats(p) {
    const ops = {};
    for (const [key, b] of Object.entries(beats)) {
      let op = 1;
      if (b.inA >= 0) op = smoothstep(b.inA, b.inB, p);
      if (b.outA <= 1) op = Math.min(op, 1 - smoothstep(b.outA, b.outB, p));
      op = clamp(op, 0, 1);
      ops[key] = op;
      const visible = op > 0.004;
      b.el.style.opacity = op.toFixed(4);
      b.el.style.visibility = visible ? 'visible' : 'hidden';
      if (key === 'cover') {
        const drift = smoothstep(0, 0.12, p);
        b.el.style.transform = `translate3d(0, ${(-3.4 * drift).toFixed(3)}dvh, 0)`;
      } else if (key === 'finale') {
        b.el.style.transform = `translate3d(0, ${((1 - op) * 2.4).toFixed(3)}dvh, 0)`;
      } else {
        b.el.style.transform = `translate3d(0, ${((1 - op) * 2.2).toFixed(3)}dvh, 0)`;
      }
    }
    chapterScrim.style.opacity = Math.max(ops.one || 0, ops.two || 0).toFixed(4);
    finaleScrim.style.opacity = (ops.finale || 0).toFixed(4);
  }

  function render(p) {
    const coverSettle = 1 - smoothstep(0.005, 0.105, p);

    // Scene activity: exact wipe windows, no pre-activation padding.
    const s1On = p < 0.3805;
    const s2On = p >= 0.3195 && p < 0.8205;
    const s3On = p >= 0.7595;
    setSceneVisibility(scenes.s1, s1On);
    setSceneVisibility(scenes.s2, s2On);
    setSceneVisibility(scenes.s3, s3On);

    if (s1On) renderScene('s1', p);
    if (s2On) renderScene('s2', p);
    if (s3On) renderScene('s3', p);

    if (p >= 0.32 && p < 0.38) {
      renderWipe1(p, (p - 0.32) / 0.06);
    } else if (p >= 0.38) {
      layers.s1.scene.style.transform = '';
      layers.s2.scene.style.transform = '';
      layers.s2.scene.style.clipPath = '';
    }

    if (p >= 0.76 && p < 0.82) {
      renderWipe2(p, (p - 0.76) / 0.06);
    } else if (p >= 0.82) {
      layers.s2.scene.style.transform = '';
      layers.s3.scene.style.transform = '';
      layers.s3.scene.style.clipPath = '';
    }
    if (p < 0.76) layers.s3.scene.style.clipPath = '';

    renderBeats(p);

    const live = p > 0.035;
    topbar.classList.toggle('is-live', live);
    topbar.inert = !live;
    topbar.setAttribute('aria-hidden', live ? 'false' : 'true');
    progressFill.style.transform = `scaleY(${p.toFixed(5)})`;

    stage.dataset.cover = coverSettle > 0.5 ? 'on' : 'off';
  }

  function loop() {
    const fps = reducedMotion() || screenshotMode ? 1 : 0.13;
    current += (target - current) * fps;
    if (Math.abs(target - current) < 0.0004) current = target;
    render(current);
    requestAnimationFrame(loop);
  }

  function syncFromScroll() {
    target = pFromScroll();
    if (screenshotMode || reducedMotion()) current = target;
  }

  window.addEventListener('scroll', syncFromScroll, { passive: true });
  window.addEventListener('resize', () => {
    syncFromScroll();
    if (screenshotMode || reducedMotion()) {
      current = target;
      render(current);
    }
  }, { passive: true });

  if (!coarseQuery.matches && !reducedMotion()) {
    window.addEventListener('pointermove', (e) => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  // dialogs
  document.querySelectorAll('[data-dialog]').forEach((btn) => {
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.addEventListener('click', () => {
      const dlg = document.getElementById(btn.dataset.dialog);
      if (dlg && !dlg.open) dlg.showModal();
    });
  });
  document.querySelectorAll('dialog.sheet').forEach((dlg) => {
    dlg.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => dlg.close()));
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  });

  const brand = document.querySelector('[data-scroll-top]');
  if (brand) {
    brand.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    });
  }

  function boot() {
    if (screenshotMode) {
      loader.style.display = 'none';
    }
    const waitImages = Promise.all(Array.from(document.images).map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise((resolve) => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        setTimeout(done, 12000);
      });
    }));

    Promise.all([
      waitImages,
      document.fonts ? document.fonts.ready : Promise.resolve(),
      new Promise((r) => setTimeout(r, 60)),
    ]).then(() => {
      const urlP = Number.parseFloat(params.get('p'));
      if (Number.isFinite(urlP)) {
        const p = clamp(urlP, 0, 1);
        window.scrollTo(0, Math.round(p * maxScroll()));
        target = p;
        current = p;
      } else {
        syncFromScroll();
        current = target;
      }
      render(current);
      // warm up offscreen plates
      for (const key of ['s2', 's3']) {
        for (const img of layers[key].scene.querySelectorAll('img')) {
          if (img.decode) img.decode().catch(() => {});
        }
      }
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (screenshotMode) document.body.id = 'screenshot-ready';
        if (!screenshotMode) {
          loader.classList.add('is-done');
          setTimeout(() => { loader.style.display = 'none'; }, 650);
        }
      }));
    });
  }

  requestAnimationFrame(loop);
  boot();
})();
