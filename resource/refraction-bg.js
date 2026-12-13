/**
 * Chat Memo 浅紫折光光学引擎 · 终极版（100% 保留原版画风与饱满色域，精准消除底部交错双落点）
 *
 * 与原版 HEAD 的全部差异仅限 3 处克制修正，原图色域、立体阴影、色散厚度与液态柔光一概原汁原味保留：
 * 1. 消除“两条线交错劈叉形成两个落点”：把两道原版椭圆弧精确收束到唯一交汇点 (y = 0.78)，
 *    交汇点以下不再继续交叉劈叉（无剪刀脚、无 Y 尾巴），只留原版温润蓝紫光雾自然融白。
 * 2. 跨页黄金齐平：整幅原画温和右移 ~8%，使唯一落点水平对齐主按钮「下载 Chat Memo」中轴（~42%），
 *    全站 5 页（首页/CTA/下载/定价/更新日志）纵向各自精准落在视觉承接边界上，切页如同一块实体棱镜。
 * 3. 稳固不漂移：去掉刷新后自动左右乱跑的全局位移，两弧波纹在交汇点平滑归零，交汇永远严丝合缝。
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
  function screenBlend(a, b) {
    const ca = clamp01(a);
    const cb = clamp01(b);
    return ca + cb - ca * cb;
  }

  const shared = {
    time: 0.35,
    px: 0,
    py: 0,
    tx: 0,
    ty: 0,
    lastTick: null,
    heroHeight: 900,
    heroTop: 0,
    heroTargetMeetY: 0.68,
    heroXShift: -0.08,
    scrolling: false,
  };

  let scrollSettleTimer = null;
  window.addEventListener('scroll', () => {
    shared.scrolling = true;
    clearTimeout(scrollSettleTimer);
    scrollSettleTimer = setTimeout(() => { shared.scrolling = false; }, 110);
  }, { passive: true });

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

  function detectScene(container) {
    const mode = container.dataset.prismMode || 'hero';
    if (mode === 'canopy') return 'canopy';
    if (mode === 'cta') return 'cta';
    if (container.classList.contains('updates-glow')) return 'updates';
    if (container.closest('.downloads-shell')) return 'downloads';
    if (container.closest('.pricing-shell')) return 'pricing';
    return 'home';
  }

  /**
   * 实时测量页面主锚点（主按钮水平中心 / 原型图上沿 / 卡片下沿），
   * 让整幅原画只做轻微整体对齐，绝不破坏原版构图和饱满度。
   */
  function resolveSceneLayout(scene, container, width, height) {
    const cRect = container.getBoundingClientRect();
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    const desktopT = smoothstep((w - 420) / 540);

    // 原版两椭圆在 narrow = 1 时的自然交汇点位于 (x ≈ 0.337, y ≈ 0.78)
    // 通过把画布 y=[0..targetMeetScreenY] 温和映射到原版 y=[yStart..0.78]，
    // 保证交汇点精确落在每个页面的自然边界处，且彻底不画 y > 0.78 的劈叉剪刀脚。
    let targetMeetScreenX = lerp(0.47, 0.425, desktopT);
    let targetMeetScreenY = 0.88;
    let yStart = 0.0;
    let baseIntensity = 1.08;

    if (scene === 'home') {
      const root = container.closest('.l-opening') || document;
      const btn = root.querySelector('.hero-download-primary');
      const stage = root.querySelector('.l-stage-outer');
      if (btn && cRect.width) {
        const bRect = btn.getBoundingClientRect();
        targetMeetScreenX = (bRect.left + bRect.width * 0.5 - cRect.left) / w;
      }
      if (stage && cRect.height) {
        const sRect = stage.getBoundingClientRect();
        // 落在原型图上边缘略微偏下（与原型图自然衔接，不浮空、不压过头）
        targetMeetScreenY = clamp01((sRect.top - cRect.top) / h + lerp(0.03, 0.04, desktopT));
      } else {
        targetMeetScreenY = lerp(0.58, 0.62, desktopT);
      }
      yStart = 0.02;
      baseIntensity = 1.06;
    } else if (scene === 'cta') {
      const root = container.closest('.prism-cta-band') || document;
      const btn = root.querySelector('.hero-download-primary');
      if (btn && cRect.width) {
        const bRect = btn.getBoundingClientRect();
        targetMeetScreenX = (bRect.left + bRect.width * 0.5 - cRect.left) / w;
      }
      // 底部 CTA：唯一落点正好落在下边缘渐变消失区
      targetMeetScreenY = lerp(0.92, 0.90, desktopT);
      yStart = 0.04;
      baseIntensity = 1.08;
    } else if (scene === 'downloads') {
      const root = container.closest('.downloads-shell') || document;
      const card = root.querySelector('.downloads-card');
      if (card && cRect.width && cRect.height) {
        const cardRect = card.getBoundingClientRect();
        targetMeetScreenX = lerp(0.47, (cardRect.left + cardRect.width * 0.54 - cRect.left) / w, desktopT);
        targetMeetScreenY = lerp(0.56, Math.min(0.88, (cardRect.bottom - cRect.top) / h), desktopT);
      } else {
        targetMeetScreenX = lerp(0.47, 0.39, desktopT);
        targetMeetScreenY = lerp(0.56, 0.84, desktopT);
      }
      yStart = 0.0;
      baseIntensity = 1.08;
    } else if (scene === 'pricing') {
      const root = container.closest('.pricing-shell') || document;
      const card = root.querySelector('.plan-free') || root.querySelector('.plan-card');
      if (card && cRect.width && cRect.height) {
        const cardRect = card.getBoundingClientRect();
        targetMeetScreenX = lerp(0.47, (cardRect.left + cardRect.width * 0.54 - cRect.left) / w, desktopT);
        targetMeetScreenY = lerp(0.58, Math.min(0.80, (cardRect.bottom - cRect.top) / h), desktopT);
      } else {
        targetMeetScreenX = lerp(0.47, 0.39, desktopT);
        targetMeetScreenY = lerp(0.58, 0.77, desktopT);
      }
      yStart = 0.0;
      baseIntensity = 1.08;
    } else if (scene === 'updates') {
      // 更新日志 Banner：保留原版饱满梦幻张力，把唯一落点精准收在横幅下边缘渐变消失区（彻底消灭红框双落点）
      targetMeetScreenX = lerp(0.46, 0.42, desktopT);
      targetMeetScreenY = 0.90;
      yStart = 0.04;
      baseIntensity = 1.20;
    }

    return {
      targetMeetScreenX,
      targetMeetScreenY: Math.max(0.45, targetMeetScreenY),
      yStart,
      baseIntensity,
    };
  }

  function mountPrism(container) {
    if (!container || container.dataset.prismMounted === '1') return;
    container.dataset.prismMounted = '1';

    const scene = detectScene(container);
    const isCanopy = scene === 'canopy';
    const isMobile = () => window.innerWidth <= 639;
    const showParticles = container.dataset.prismParticles !== 'false' && !isCanopy && !isMobile();
    const timePhaseOffset = scene === 'cta' ? 2.05 : 0;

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
      ? Array.from({ length: scene === 'cta' ? 28 : 44 }, (_, i) => ({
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
    let visible = scene !== 'cta' || !('IntersectionObserver' in window);
    let sleeping = container.dataset.prismSleep === '1';
    let initialized = false;
    let frame = null;
    let lastPaint = null;

    function paintSurface() {
      if (!pixels) return;
      const { data, width: cols, height: rows } = pixels;
      const time = shared.time + timePhaseOffset;
      const scrollY = window.scrollY || 0;
      const collapse = isCanopy ? smoothstep((scrollY - 200) / 720) : 0;

      let layout;
      if (isCanopy) {
        layout = {
          targetMeetScreenX: 0.425,
          targetMeetScreenY: shared.heroTargetMeetY,
          yStart: 0.02,
          baseIntensity: 1.06,
        };
      } else {
        layout = resolveSceneLayout(scene, container, width, height);
        if (scene === 'home' || scene === 'downloads' || scene === 'pricing' || scene === 'updates') {
          const rect = container.getBoundingClientRect();
          shared.heroHeight = height;
          shared.heroTop = rect.top + scrollY;
          shared.heroTargetMeetY = layout.targetMeetScreenY;
        }
      }

      const heroH = isCanopy ? shared.heroHeight : height;
      // 保留原版 narrow 比例感，只在极矮横幅避免被过度压缩
      const effectiveH = scene === 'updates' ? Math.max(heroH, width * 0.34) : heroH;
      const narrow = isCanopy
        ? lerp(Math.min(1, width / effectiveH / 1.24), 1, collapse)
        : Math.min(1, width / effectiveH / 1.24);

      // 原版椭圆半径（100% 沿用原图比例）
      const rxMain = 0.58 + (1 - narrow) * 0.13;
      const rxSide = 0.44 + (1 - narrow) * 0.066;

      // 精确计算原版两条椭圆在当前 narrow 下的自然唯一交汇点 (naturalMeetX, meetY)
      const meetY = 0.785;
      const mainYAtMeet = (meetY - 1.255) / 0.96;
      const sideYAtMeet = (meetY - 0.86) / 0.78;
      const naturalMainX = (0.84 - (1 - narrow) * 0.078) - rxMain * Math.sqrt(Math.max(0.01, 1 - mainYAtMeet * mainYAtMeet));
      const naturalSideX = (-0.24 + meetY * 0.18) + rxSide * Math.sqrt(Math.max(0.01, 1 - sideYAtMeet * sideYAtMeet));
      const naturalMeetX = (naturalMainX + naturalSideX) * 0.5;
      // 微调两条椭圆中心水平偏移，确保两弧在 y = meetY 处 100% 严丝合缝重合为唯一一点（不拆开、不交错）
      const mainCenterBase = (0.84 - (1 - narrow) * 0.078) + (naturalMeetX - naturalMainX);
      const sideCenterOffset = naturalMeetX - naturalSideX;

      // 整幅原画温和水平对齐，使唯一交汇点对齐到 targetMeetScreenX（主按钮中轴 / 卡片下沿）
      const xShift = isCanopy ? shared.heroXShift : (naturalMeetX - layout.targetMeetScreenX);
      if (!isCanopy && (scene === 'home' || scene === 'downloads' || scene === 'pricing' || scene === 'updates')) {
        shared.heroXShift = xShift;
      }

      // 去掉刷新后自动左右乱跑的全局位移，仅保留极轻桌面鼠标视差与原地呼吸
      const isCta = scene === 'cta';
      const shift = shared.px * (isCta ? 0.008 : 0.018);
      const lift = shared.py * (isCta ? 0.006 : 0.014);
      const fan = Math.sin(time * 0.52 + 0.8);
      const breath = 1 + 0.03 * Math.sin(time * 0.58);

      const intensity = isCanopy ? lerp(layout.baseIntensity, 0.78, collapse) : layout.baseIntensity;
      const shadeScale = isCanopy ? lerp(1.0, 0.30, collapse) : 1.0;
      const dispWidth = isCanopy ? lerp(1.0, 2.65, collapse) : 1.0;
      const dispAmp = isCanopy ? lerp(1.0, 0.56, collapse) : 1.0;
      const gleamAmp = isCanopy ? lerp(1.0, 0.48, collapse) : 1.0;
      const pearlBase = isCanopy ? lerp(0.70, 0.64, collapse) : 0.70;

      const lobeX = 0.77 + shift * 0.5;
      const innerX = 0.49 + shift * 0.24;
      const [blueField, violetField, pearlField] = colorColumns;

      for (let col = 0; col < cols; col++) {
        const x = xAxis[col] + xShift;
        blueField[col] = bell((x - lobeX) / 0.56);
        violetField[col] = 0.78 * bell((x - 0.31 - shift) / 0.54) + 0.27 * bell((x - 1.10) / 0.35);
        pearlField[col] = bell((x - innerX) / (0.27 + (1 - narrow) * 0.10 + collapse * 0.08));
      }

      // 把画布 [0 .. targetMeetScreenY] 线性映射到原版 [yStart .. meetY]，
      // 这样到达页面锚点边界时正好合拢成唯一落点，不再画出 y > meetY 的劈叉剪刀脚！
      const yScale = (meetY - layout.yStart) / layout.targetMeetScreenY;

      let index = 0;
      for (let row = 0; row < rows; row++) {
        const u = (row + 0.5) / rows;
        let rawU = u;
        if (isCanopy) {
          const syncedHeroU = Math.min(0.96, (u * height + scrollY - shared.heroTop) / heroH);
          const compressedU = 0.16 + u * 0.56;
          rawU = lerp(syncedHeroU, compressedU, collapse);
        }

        const y = layout.yStart + rawU * yScale;
        // 两道椭圆共用同一个 yEff，确保鼠标上下视差微动时交汇点整体刚性平移、绝不拆开交错
        const yEff = y - lift;
        const distToMeet = meetY - yEff;
        // 核心外科手术：
        // 1) 波纹越接近交汇点 meetY 越平滑归零，保证交汇点永远严丝合缝是唯一一点（永不拆开成两个点）
        const waveGate = smoothstep(distToMeet / 0.26);
        // 2) 过了唯一交汇点 meetY 之后，两条光弧的锐利亮边立刻平滑收束消散（彻底剪掉红框里劈叉出去的两只剪刀脚！）
        //    但原版饱满的蓝紫空气层、背景冷暖色域与珍珠余韵完整保留并自然融白！
        const scissorCut = smoothstep((distToMeet + 0.025) / 0.115);

        const ellipseY = (yEff - 1.255) / 0.96;
        const mainWave = Math.sin(yEff * 4.6 + (isCta ? 0.5 : time * 0.42)) * (isCta ? 0.024 : 0.042) * waveGate;
        const ellipseX = mainCenterBase + shift + mainWave;

        const innerY = (yEff - 0.86) / 0.78;
        const sideWave = Math.cos(yEff * 4.5 - (isCta ? 0.4 : time * 0.38)) * (isCta ? 0.020 : 0.036) * waveGate;
        const leftX = -0.24 + sideCenterOffset + shift + yEff * 0.18 + sideWave;

        const rayCenter = 0.77 + 0.24 * (yEff - 0.53) + 0.045 * Math.sin(yEff * 6.2 - time * 0.40) + shift * 0.5;
        const violetY = 0.60 * bell((yEff - 1.02) / 0.58);
        const blueY = 0.51 * bell((yEff - 0.34) / 0.76);
        const pearlY = pearlBase * bell((rawU - 0.36) / 0.44);

        const mainLight = (0.34 + 0.64 * bell((yEff - 0.65) / 0.24)) * scissorCut * breath;
        const leftLight = (0.30 + 0.60 * bell((yEff - 0.70) / 0.27)) * scissorCut * breath;
        const rayStrength = 0.42 * bell((yEff - 0.55 + 0.12 * fan) / 0.26) * gleamAmp * (0.25 + 0.75 * scissorCut);
        // 在唯一交汇点处承接一团温润饱满的珍珠光晕，让双弧汇合显得丰润完整
        const meetGlowY = bell((yEff - meetY) / 0.12) * gleamAmp;

        const ellipseHeight = ellipseY * ellipseY - 1;
        const innerHeight = innerY * innerY - 1;

        for (let col = 0; col < cols; col++, index++) {
          const x = xAxis[col] + xShift;
          const main = (x - ellipseX) / rxMain;
          const side = (x - leftX) / rxSide;
          const arc = main * main + ellipseHeight;
          const arcLeft = side * side + innerHeight;

          const blue = blueY * blueField[col] * intensity;
          const violet = violetY * violetField[col] * intensity;
          const surfaceShade =
            ((0.43 + 0.31 * Math.max(0, y)) * bell((arc + 0.26) / 0.43) +
              0.37 * bell((arcLeft + 0.28) / 0.57)) *
            (0.42 + 0.58 * scissorCut) *
            intensity *
            shadeScale;

          let r = 247 - 37 * violet - 30 * blue - 29 * surfaceShade;
          let g = 249 - 45 * violet - 15 * blue - 19 * surfaceShade;
          let b = 255 - 4 * violet + 1.3 * blue;

          // 原版色散配方 + Screen 柔融（汇合点饱和通透不炸白）
          const pinkM = 0.78 * mainLight * bell((arc + 0.078) / (0.11 * dispWidth));
          const pinkL = 0.30 * leftLight * bell((arcLeft - 0.10) / (0.12 * dispWidth));
          const aquaM = 0.71 * mainLight * bell((arc - 0.074) / (0.125 * dispWidth));
          const aquaL = 0.38 * leftLight * bell((arcLeft + 0.087) / (0.13 * dispWidth));

          const pink = clamp01(screenBlend(pinkM, pinkL) * intensity * dispAmp);
          const aqua = clamp01(screenBlend(aquaM, aquaL) * intensity * dispAmp);

          r += (255 - r) * pink;
          g += (218 - g) * pink * 0.75;
          b += (253 - b) * pink;
          r += (208 - r) * aqua * 0.64;
          g += (251 - g) * aqua;
          b += (255 - b) * aqua;

          const gleamM = 0.83 * mainLight * bell(arc / (0.085 * dispWidth));
          const gleamL = 0.48 * leftLight * bell(arcLeft / (0.09 * dispWidth));
          const gleam = screenBlend(gleamM, gleamL) * gleamAmp;

          const meetGlow = meetGlowY > 0.001 ? 0.34 * meetGlowY * bell((x - (naturalMeetX + shift)) / 0.14) : 0;
          const ray = rayStrength * bell((x - rayCenter) / 0.064);
          const pearl = pearlY * pearlField[col];
          const light = Math.min(0.94, screenBlend(gleam * (1 - pearl * 0.50), meetGlow) + ray * 0.58 + pearl * (1 - gleam * 0.25));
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
      const rect = container.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width || container.clientWidth || window.innerWidth));
      height = Math.max(1, Math.round(rect.height || container.clientHeight || window.innerHeight));
      const maxPixels = isCanopy ? 6500 : (isMobile() ? 16000 : 38000);
      const sample = Math.min(1, Math.sqrt(maxPixels / (width * height)), 480 / width, 380 / height);
      surface.width = Math.max(1, Math.round(width * sample));
      surface.height = Math.max(1, Math.round(height * sample));
      pixels = paper.createImageData(surface.width, surface.height);
      xAxis = Float32Array.from({ length: surface.width }, (_, i) => (i + 0.5) / surface.width);
      colorColumns = Array.from({ length: 3 }, () => new Float32Array(surface.width));
      grain = Int8Array.from({ length: surface.width * surface.height }, (_, idx) => {
        pixels.data[idx * 4 + 3] = 255;
        return ((Math.imul(idx ^ (idx >>> 4), 0x45d9f3b) >>> 24) % 9) - 4;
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
      const ro = new ResizeObserver(() => {
        if (visible) resize();
        else initialized = false;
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
    const nodes = [...document.querySelectorAll('[data-prism-bg]')];
    const canopyNodes = [];
    for (const node of nodes) {
      if (node.dataset.prismMode === 'canopy') canopyNodes.push(node);
      else mountPrism(node);
    }
    for (const node of canopyNodes) mountPrism(node);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAll);
  else initAll();
})();
