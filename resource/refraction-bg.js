/**
 * Chat Memo 浅紫折光光学背景引擎（纯光影折射 + 顶栏同源连续收束 · 性能优化版）
 * - 缓存首屏高度（仅在 resize/ResizeObserver 更新），消除渲染帧内 offsetHeight 强制重排
 * - 离屏 / 后台 / 休眠 / prefers-reduced-motion 严格 0 fps 零主线程占用
 * - 首屏 Hero 与顶栏 Canopy 共享单一时钟与视差坐标，滚动无缝收束
 */
(function () {
  'use strict';

  const gaussian = Float32Array.from({ length: 2049 }, (_, i) => Math.exp(-((i / 512) ** 2)));
  function bell(value) {
    const sample = (Math.abs(value) * 512 + 0.5) | 0;
    return sample < gaussian.length ? gaussian[sample] : 0;
  }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smoothstep(v) { const t = clamp01(v); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  const shared = { time: 0.35, px: 0, py: 0, tx: 0, ty: 0, lastTick: null, heroHeight: 1120, scrolling: false };
  let scrollSettleTimer = null;
  window.addEventListener('scroll', () => {
    shared.scrolling = true;
    clearTimeout(scrollSettleTimer);
    scrollSettleTimer = setTimeout(() => { shared.scrolling = false; }, 110);
  }, { passive: true });

  function measureHeroHeight() {
    const heroEl = document.querySelector('.prism-hero-canvas');
    if (heroEl && heroEl.offsetHeight > 200) shared.heroHeight = heroEl.offsetHeight;
  }

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    shared.tx = Math.max(-1, Math.min(1, (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1));
    shared.ty = Math.max(-1, Math.min(1, (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1));
  }, { passive: true });
  window.addEventListener('pointerleave', () => { shared.tx = 0; shared.ty = 0; });

  function advanceSharedClock(now, paused) {
    if (paused) { shared.lastTick = now; return; }
    if (shared.lastTick === null) { shared.lastTick = now; return; }
    const dt = Math.min(0.08, Math.max(0, (now - shared.lastTick) / 1000));
    if (dt <= 0) return;
    shared.lastTick = now;
    shared.time += dt;
    const follow = 1 - Math.exp(-dt * 4);
    shared.px += (shared.tx - shared.px) * follow;
    shared.py += (shared.ty - shared.py) * follow;
  }

  function mountPrism(container) {
    if (!container || container.dataset.prismMounted === '1') return;
    container.dataset.prismMounted = '1';

    const mode = container.dataset.prismMode || 'hero';
    const isCanopy = mode === 'canopy';
    const isMobile = () => window.innerWidth <= 639;
    const showParticles = container.dataset.prismParticles !== 'false' && !isCanopy && !isMobile();
    const baseIntensity = Number(container.dataset.prismIntensity || 1.08);
    const timePhaseOffset = mode === 'cta' ? 2.05 : 0;

    const surface = document.createElement('canvas');
    surface.className = 'cm-prism-surface';
    surface.setAttribute('aria-hidden', 'true');
    surface.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;image-rendering:auto;';
    container.appendChild(surface);

    let detail = null;
    let ink = null;
    if (showParticles) {
      detail = document.createElement('canvas');
      detail.className = 'cm-prism-detail';
      detail.setAttribute('aria-hidden', 'true');
      detail.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
      container.appendChild(detail);
      ink = detail.getContext('2d');
    }

    const paper = surface.getContext('2d', { alpha: false });
    if (!paper) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const particles = showParticles
      ? Array.from({ length: mode === 'cta' ? 28 : 44 }, (_, i) => ({
          x: ((i * 391 + 181) % 1783) / 1783,
          y: ((i * 749 + 397) % 1619) / 1619,
          phase: i * 2.39996,
          radius: 0.5 + (i % 6) * 0.12,
        }))
      : [];

    let width = 1;
    let height = 1;
    let pixels = null;
    let grain = null;
    let xAxis = null;
    let colorColumns = null;
    let paused = reduced.matches;
    let visible = mode !== 'cta' || !('IntersectionObserver' in window);
    let sleeping = container.dataset.prismSleep === '1';
    let initialized = false;
    let frame = null;
    let lastPaint = null;

    function paintSurface() {
      if (!pixels) return;
      const { data, width: cols, height: rows } = pixels;
      const time = shared.time + timePhaseOffset;
      const scrollY = window.scrollY || 0;
      const heroH = isCanopy ? shared.heroHeight : height;
      const collapse = isCanopy ? smoothstep((scrollY - 200) / 720) : 0;

      const narrow = isCanopy
        ? lerp(Math.min(1, width / heroH / 1.24), 1, collapse)
        : Math.min(1, width / height / 1.24);

      const shift = 0.028 * Math.sin(time * 0.37) + shared.px * 0.032;
      const lift = 0.032 * Math.cos(time * 0.30) + shared.py * 0.024;
      const fan = Math.sin(time * 0.52 + 0.8);

      const yOffset = mode === 'balanced' || isCanopy ? -0.04 : mode === 'cta' ? -0.14 : 0;
      const intensity = isCanopy ? lerp(baseIntensity, 0.78, collapse) : baseIntensity;
      const shadeScale = isCanopy ? lerp(1.0, 0.30, collapse) : 1.0;
      const dispWidth = isCanopy ? lerp(1.0, 2.65, collapse) : 1.0;
      const dispAmp = isCanopy ? lerp(1.0, 0.56, collapse) : 1.0;
      const gleamAmp = isCanopy ? lerp(1.0, 0.48, collapse) : 1.0;
      const pearlBase = isCanopy ? lerp(0.70, 0.64, collapse) : 0.70;

      const lobeX = 0.77 + shift * 0.6;
      const innerX = 0.49 + shift * 0.24;
      const [blueField, violetField, pearlField] = colorColumns;

      for (let col = 0; col < cols; col++) {
        const x = xAxis[col];
        blueField[col] = bell((x - lobeX) / 0.56);
        violetField[col] = 0.78 * bell((x - 0.31 - shift) / 0.54) + 0.27 * bell((x - 1.10) / 0.35);
        pearlField[col] = bell((x - innerX) / (0.27 + (1 - narrow) * 0.10 + collapse * 0.08));
      }

      let index = 0;
      for (let row = 0; row < rows; row++) {
        const u = (row + 0.5) / rows;
        let rawY = u;
        if (isCanopy) {
          const syncedHeroY = Math.min(0.96, (u * height + scrollY) / heroH);
          const compressedY = 0.16 + u * 0.56;
          rawY = lerp(syncedHeroY, compressedY, collapse);
        }

        const y = rawY + yOffset;
        const ellipseY = (y - 1.255 - lift) / 0.96;
        const ellipseX = 0.84 + shift + Math.sin(y * 4.6 + time * 0.48) * 0.049 - (1 - narrow) * 0.078;
        const innerY = (y - 0.86 + lift * 0.65) / 0.78;
        const leftX = -0.24 - shift * 0.52 + y * 0.18 + Math.cos(y * 4.5 - time * 0.43) * 0.041;
        const rayCenter = 0.77 + 0.24 * (y - 0.53) + 0.045 * Math.sin(y * 6.2 - time * 0.43) + shift * 0.5;
        const violetY = 0.60 * bell((y - 1.12) / 0.57);
        const blueY = 0.51 * bell((y - 0.34) / 0.76);
        const pearlY = pearlBase * bell((rawY - 0.36) / 0.42);
        const mainLight = 0.34 + 0.64 * bell((y - 0.67 - lift * 2) / 0.22);
        const leftLight = 0.30 + 0.60 * bell((y - 0.76 + lift) / 0.27);
        const rayStrength = 0.44 * bell((y - 0.57 + 0.13 * fan) / 0.26) * gleamAmp;
        const ellipseHeight = ellipseY * ellipseY - 1;
        const innerHeight = innerY * innerY - 1;

        for (let col = 0; col < cols; col++, index++) {
          const x = xAxis[col];
          const main = (x - ellipseX) / (0.58 + (1 - narrow) * 0.13);
          const side = (x - leftX) / (0.44 + (1 - narrow) * 0.066);
          const arc = main * main + ellipseHeight;
          const arcLeft = side * side + innerHeight;
          const blue = blueY * blueField[col] * intensity;
          const violet = violetY * violetField[col] * intensity;
          const surfaceShade =
            ((0.43 + 0.31 * Math.max(0, y)) * bell((arc + 0.26) / 0.43) +
              0.37 * bell((arcLeft + 0.28) / 0.57)) *
            intensity *
            shadeScale;

          let r = 247 - 37 * violet - 30 * blue - 29 * surfaceShade;
          let g = 249 - 45 * violet - 15 * blue - 19 * surfaceShade;
          let b = 255 - 4 * violet + 1.3 * blue;

          const pink =
            (0.78 * mainLight * bell((arc + 0.078) / (0.11 * dispWidth)) +
              0.25 * leftLight * bell((arcLeft - 0.1) / (0.12 * dispWidth))) *
            intensity *
            dispAmp;
          const aqua =
            (0.71 * mainLight * bell((arc - 0.074) / (0.125 * dispWidth)) +
              0.34 * leftLight * bell((arcLeft + 0.087) / (0.13 * dispWidth))) *
            intensity *
            dispAmp;

          r += (255 - r) * Math.min(1, pink);
          g += (218 - g) * Math.min(1, pink * 0.75);
          b += (253 - b) * Math.min(1, pink);
          r += (208 - r) * Math.min(1, aqua * 0.64);
          g += (251 - g) * Math.min(1, aqua);
          b += (255 - b) * Math.min(1, aqua);

          const gleam =
            (0.83 * mainLight * bell(arc / (0.085 * dispWidth)) +
              0.46 * leftLight * bell(arcLeft / (0.09 * dispWidth))) *
            gleamAmp;
          const ray = rayStrength * bell((x - rayCenter) / 0.064);
          const pearl = pearlY * pearlField[col];
          const light = Math.min(0.94, gleam * (1 - pearl * 0.53) + ray * 0.60 + pearl);
          const texture = grain[index] * (isCanopy ? 0.10 : 0.18);
          const p = index * 4;
          data[p] = Math.max(0, Math.min(255, r + (254 - r) * light + texture));
          data[p + 1] = Math.max(0, Math.min(255, g + (254 - g) * light + texture));
          data[p + 2] = Math.max(0, Math.min(255, b + (255 - b) * light + texture));
        }
      }
      paper.putImageData(pixels, 0, 0);
    }

    function paintDetails() {
      if (!ink || !detail) return;
      const time = shared.time + timePhaseOffset;
      ink.clearRect(0, 0, width, height);
      ink.fillStyle = '#ffffff';
      for (const particle of particles) {
        const outer = 1 - bell((particle.x - 0.5) / 0.25) * bell((particle.y - 0.42) / 0.30) * 0.90;
        ink.globalAlpha = outer * (0.26 + 0.22 * Math.sin(time * 0.72 + particle.phase));
        const x = particle.x * width + 8 * Math.sin(time * 0.40 + particle.phase) + shared.px * 5;
        const y = particle.y * height + 6 * Math.cos(time * 0.35 + particle.phase) + shared.py * 5;
        ink.beginPath();
        ink.arc(x, y, particle.radius, 0, Math.PI * 2);
        ink.fill();
      }
      ink.globalAlpha = 1;
    }

    function resize() {
      measureHeroHeight();
      const rect = container.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width || container.clientWidth || window.innerWidth));
      height = Math.max(1, Math.round(rect.height || container.clientHeight || window.innerHeight));
      const maxPixels = isCanopy ? 6500 : (isMobile() ? 15000 : 36000);
      const sample = Math.min(1, Math.sqrt(maxPixels / (width * height)), 480 / width, 380 / height);
      surface.width = Math.max(1, Math.round(width * sample));
      surface.height = Math.max(1, Math.round(height * sample));
      pixels = paper.createImageData(surface.width, surface.height);
      xAxis = Float32Array.from({ length: surface.width }, (_, i) => (i + 0.5) / surface.width);
      colorColumns = Array.from({ length: 3 }, () => new Float32Array(surface.width));
      grain = Int8Array.from({ length: surface.width * surface.height }, (_, index) => {
        pixels.data[index * 4 + 3] = 255;
        return ((Math.imul(index ^ (index >>> 4), 0x45d9f3b) >>> 24) % 9) - 4;
      });

      if (detail && ink) {
        detail.width = Math.max(1, width);
        detail.height = Math.max(1, height);
        ink.setTransform(1, 0, 0, 1, 0, 0);
      }

      initialized = true;
      paintSurface();
      paintDetails();
    }

    function tick(now) {
      if ((isCanopy || !shared.scrolling) && (lastPaint === null || now - lastPaint >= 33)) {
        lastPaint = now;
        advanceSharedClock(now, paused);
        paintSurface();
        paintDetails();
      }
      frame = requestAnimationFrame(tick);
    }

    function syncPlayback() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      lastPaint = null;
      if (visible && !initialized) resize();
      if (!paused && visible && !sleeping && !document.hidden) {
        frame = requestAnimationFrame(tick);
      }
    }

    // 供外部单一滚动控制器主动唤醒重绘（避免重复注册 scroll 监听器）
    container.__prismPaint = () => { if (!sleeping && initialized) paintSurface(); };

    if ('MutationObserver' in window) {
      const mo = new MutationObserver(() => {
        const nextSleep = container.dataset.prismSleep === '1';
        if (nextSleep !== sleeping) {
          sleeping = nextSleep;
          if (!sleeping) paintSurface();
          syncPlayback();
        }
      });
      mo.observe(container, { attributes: true, attributeFilter: ['data-prism-sleep'] });
    }

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        syncPlayback();
      }, { rootMargin: '120px 0px', threshold: 0.01 });
      io.observe(container);
    }

    if ('ResizeObserver' in window) {
      let resizeTimer = null;
      const ro = new ResizeObserver(() => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(resize, 90);
      });
      ro.observe(container);
    } else {
      window.addEventListener('resize', resize);
    }

    reduced.addEventListener('change', (e) => { paused = e.matches; syncPlayback(); });
    document.addEventListener('visibilitychange', syncPlayback);

    if (visible) resize();
    syncPlayback();
  }

  function initAll() {
    measureHeroHeight();
    document.querySelectorAll('[data-prism-bg]').forEach(mountPrism);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAll);
  else initAll();
})();
