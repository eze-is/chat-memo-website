// 首页交互总控：首屏双窗切换、插件安装下拉、4K 发布片分流、顶栏折光收束、功能演示、案例轮播与 Block 3 动效。
// 严格不接管主下载按钮 click 事件（下载逻辑 100% 由 site-download.js 拥有）。
(function () {
    'use strict';
    const root = document.querySelector('[data-hero-preview]');
    if (!root) return;

    const desktopFrame = root.querySelector('iframe[data-hero-desktop]') || root.querySelector('iframe');
    const extFrame = root.querySelector('iframe[data-hero-ext]');
    const extMobileImg = root.querySelector('[data-ext-mobile-img]');
    const desktopBtn = document.getElementById('hero-desktop-download-btn');
    const pluginDropdown = document.querySelector('.hero-action-secondary .download-dropdown');
    const winExt = document.getElementById('l-win-ext');
    const focusDesktop = document.getElementById('l-focus-desktop');
    const heroStageEl = document.querySelector('.cm-hero-stage');
    const stageTabs = Array.from(document.querySelectorAll('[data-stage-tab]'));
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const isZh = () => document.documentElement.lang === 'zh-CN';
    const isMobileViewport = () => (typeof window !== 'undefined' && window.innerWidth <= 639);

    // 1) 首屏和页尾共用浏览器插件安装菜单行为（独立开关，互不干扰）
    document.querySelectorAll('.hero-actions .download-dropdown').forEach(dropdown => {
        const trigger = dropdown.querySelector('.hero-extension-trigger');
        const menu = dropdown.querySelector('.hero-extension-menu');
        if (!trigger || !menu) return;
        function setMenu(open) { menu.hidden = !open; trigger.setAttribute('aria-expanded', String(open)); }
        dropdown.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') setMenu(true); });
        dropdown.addEventListener('pointerleave', () => { if (!dropdown.contains(document.activeElement)) setMenu(false); });
        trigger.addEventListener('click', () => setMenu(menu.hidden));
        dropdown.addEventListener('focusout', event => { if (!dropdown.contains(event.relatedTarget)) setMenu(false); });
        dropdown.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); setMenu(false); trigger.focus(); } });
        document.addEventListener('click', event => { if (!dropdown.contains(event.target)) setMenu(false); });
    });

    // 2) 首屏主次双窗切换与生命周期（进视口加载桌面演示；仅桌面切到插件时才加载插件 iframe；手机不加载隐藏 iframe）
    let selected = 'desktop', visible = false, desktopReady = false, extReady = false, closed = false;

    function loadDesktop() {
        if (!desktopFrame || desktopFrame.hasAttribute('src') || !desktopFrame.dataset.src) return;
        const source = new URL(desktopFrame.dataset.src, location.href);
        source.searchParams.set('locale', isZh() ? 'zh-CN' : 'en');
        desktopFrame.src = source.href;
    }

    function loadExtension() {
        if (extMobileImg && !extMobileImg.hasAttribute('src') && extMobileImg.dataset.src) {
            extMobileImg.src = extMobileImg.dataset.src;
        }
        if (!extFrame || extFrame.hasAttribute('src') || !extFrame.dataset.src) return;
        const source = new URL(extFrame.dataset.src, location.href);
        source.searchParams.set('locale', isZh() ? 'zh-CN' : 'en');
        extFrame.src = source.href;
    }

    function sync(restartExt = false) {
        if (closed) return;
        const active = visible && !document.hidden && !reduced.matches;
        root.dataset.preview = selected;
        root.dataset.active = selected === 'plugin' ? 'ext' : 'desktop';
        stageTabs.forEach(btn => {
            const on = btn.dataset.stageTab === (selected === 'plugin' ? 'ext' : 'desktop');
            btn.classList.toggle('is-on', on);
            btn.setAttribute('aria-selected', String(on));
        });
        if (visible) loadDesktop();
        if (selected === 'plugin') {
            loadExtension();
        }
        if (typeof syncResponsiveStages === 'function') requestAnimationFrame(syncResponsiveStages);
        if (desktopReady && desktopFrame?.contentWindow) {
            desktopFrame.contentWindow.postMessage({ type: 'chatmemo:hero:playback', playing: active && selected === 'desktop' }, location.origin);
        }
        if (extReady && extFrame?.contentWindow) {
            extFrame.contentWindow.postMessage({
                type: 'chatmemo:ext:playback',
                playing: active && selected === 'plugin',
                restart: Boolean(restartExt && selected === 'plugin')
            }, location.origin);
        }
    }

    function select(value) {
        const next = value === 'ext' || value === 'plugin' ? 'plugin' : 'desktop';
        const changed = next !== selected;
        selected = next;
        if (next === 'desktop') loadDesktop();
        sync(changed && next === 'plugin');
    }

    // 舞台切换权仅归属双窗交互与底部 Dock；首屏两颗 CTA 按钮绝不劫持舞台，也绝不给 #hero-desktop-download-btn 绑定 click
    stageTabs.forEach(btn => btn.addEventListener('click', () => select(btn.dataset.stageTab)));
    winExt?.addEventListener('click', () => { if (selected !== 'plugin') select('plugin'); });
    winExt?.addEventListener('keydown', e => {
        if ((e.key === 'Enter' || e.key === ' ') && selected !== 'plugin') { e.preventDefault(); select('plugin'); }
    });
    focusDesktop?.addEventListener('click', () => select('desktop'));

    addEventListener('message', event => {
        if (event.origin !== location.origin) return;
        if (desktopFrame && event.source === desktopFrame.contentWindow && event.data?.type === 'chatmemo:hero:ready') {
            desktopReady = true;
            root.dataset.desktopReady = 'true';
            sync();
        }
        if (extFrame && event.source === extFrame.contentWindow && event.data?.type === 'chatmemo:ext:ready') {
            extReady = true;
            root.dataset.pluginReady = 'true';
            sync(true);
        }
    });

    document.addEventListener('visibilitychange', () => sync());
    reduced.addEventListener('change', () => sync());
    const heroObserver = new IntersectionObserver(entries => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        visible = Boolean(entry.isIntersecting && entry.intersectionRatio >= .05);
        sync();
    }, { threshold: [0, .05, .2] });
    heroObserver.observe(root);
    addEventListener('pagehide', () => {
        closed = true;
        heroObserver.disconnect();
        if (desktopReady && desktopFrame?.contentWindow) desktopFrame.contentWindow.postMessage({ type: 'chatmemo:hero:playback', playing: false }, location.origin);
        if (extReady && extFrame?.contentWindow) extFrame.contentWindow.postMessage({ type: 'chatmemo:ext:playback', playing: false }, location.origin);
    });
    addEventListener('pageshow', event => {
        if (event.persisted) { closed = false; heroObserver.observe(root); sync(); }
    });
    sync();

    // 3) 顶栏羽化收束已收口至共享 site-nav.js，全站 5 页复用同一套逻辑
    // 4) 二楼产品发布片：等整页 load 完毕且进入视口才拉极轻静音预览片；点击按屏选 4K / 1080p 有声播放
    const filmPlayer = document.getElementById('cm-film-player');
    const filmVideo = document.getElementById('cm-film-video');
    const filmHud = document.getElementById('cm-film-hud');
    const filmToggle = document.getElementById('cm-hud-toggle');
    const filmMute = document.getElementById('cm-hud-mute');
    const filmFs = document.getElementById('cm-hud-fs');
    const filmTrack = document.getElementById('cm-hud-track');
    const filmFill = document.getElementById('cm-hud-fill');
    const filmTime = document.getElementById('cm-hud-time');
    if (filmPlayer && filmVideo && filmHud) {
        const ICON_PLAY = '<svg width="13" height="14" viewBox="0 0 16 18" fill="currentColor" aria-hidden="true"><path d="M2.2 1.4a1.2 1.2 0 0 1 1.82-1.03l10.8 6.6a1.2 1.2 0 0 1 0 2.06l-10.8 6.6A1.2 1.2 0 0 1 2.2 14.6V1.4Z"/></svg>';
        const ICON_PAUSE = '<svg width="13" height="14" viewBox="0 0 16 18" fill="currentColor" aria-hidden="true"><rect x="2.5" y="1.5" width="4" height="15" rx="1.2"/><rect x="9.5" y="1.5" width="4" height="15" rx="1.2"/></svg>';
        const ICON_VOL = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
        const ICON_MUTE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
        let filmActive = false, filmVisible = false, pageLoaded = document.readyState === 'complete';
        let filmMode = 'idle', filmLoadGen = 0, fallbackStep = 0;
        const fmtTime = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
        const pickFullSrc = () => {
            const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
            const saveData = Boolean(conn?.saveData);
            const slowNet = Boolean(conn?.effectiveType && /(^2g$|^slow-2g$|^3g$)/.test(conn.effectiveType));
            const dpr = Math.min(window.devicePixelRatio || 1, 3);
            const physicalWidth = Math.max(window.innerWidth || 0, screen?.width || 0) * dpr;
            const isDesktop = (window.innerWidth || 0) >= 1024;
            if (isDesktop && physicalWidth >= 2400 && !saveData && !slowNet && filmVideo.dataset.filmUhd) return filmVideo.dataset.filmUhd;
            return filmVideo.dataset.filmHd || filmVideo.dataset.filmSrc || '';
        };
        const setFilmSrc = (url, preloadMode) => {
            if (!url) return false;
            filmVideo.preload = preloadMode;
            if (filmVideo.getAttribute('src') !== url) {
                filmVideo.setAttribute('src', url);
                filmVideo.load();
                return true;
            }
            return false;
        };
        filmVideo.addEventListener('error', () => {
            const cur = filmVideo.getAttribute('src');
            const src1080 = filmVideo.dataset.filmHd;
            const fb = filmVideo.dataset.filmFallback;
            if (filmActive && cur === filmVideo.dataset.filmUhd && src1080 && fallbackStep < 1) {
                fallbackStep = 1; setFilmSrc(src1080, 'auto'); filmVideo.play().catch(() => {}); return;
            }
            if (fb && cur !== fb && fallbackStep < 2) {
                fallbackStep = 2; setFilmSrc(fb, filmActive ? 'auto' : 'metadata');
                if (filmActive) filmVideo.play().catch(() => {}); else playFilmPreview();
            }
        });
        const syncFilmIcons = () => {
            if (filmToggle) filmToggle.innerHTML = filmVideo.paused ? ICON_PLAY : ICON_PAUSE;
            if (filmMute) filmMute.innerHTML = filmVideo.muted ? ICON_MUTE : ICON_VOL;
            filmPlayer.classList.toggle('is-paused', filmActive && filmVideo.paused);
        };
        const playFilmPreview = () => {
            if (filmActive) return;
            if (!pageLoaded || !filmVisible || document.hidden || reduced.matches) { filmVideo.pause(); return; }
            const previewUrl = filmVideo.dataset.filmPreview || filmVideo.dataset.filmHd || filmVideo.dataset.filmSrc;
            if (!previewUrl) return;
            filmMode = 'preview';
            const gen = ++filmLoadGen;
            filmVideo.muted = true; filmVideo.loop = true;
            const changed = setFilmSrc(previewUrl, 'metadata');
            const startPreview = () => {
                if (gen !== filmLoadGen || filmActive || !filmVisible || document.hidden || reduced.matches) return;
                filmVideo.play().catch(() => {});
            };
            if (!changed && filmVideo.readyState >= 1) startPreview();
            else filmVideo.addEventListener('loadedmetadata', startPreview, { once: true });
        };
        const startFilmWithSound = () => {
            filmActive = true; filmMode = 'full'; fallbackStep = 0;
            const gen = ++filmLoadGen;
            filmPlayer.classList.add('is-active');
            const fullUrl = pickFullSrc();
            filmVideo.loop = false; filmVideo.muted = false;
            const changed = setFilmSrc(fullUrl, 'auto');
            const start = () => {
                if (gen !== filmLoadGen || !filmActive) return;
                try { filmVideo.currentTime = 0; } catch {}
                filmVideo.play().catch(() => {});
                syncFilmIcons();
            };
            if (!changed && filmVideo.readyState >= 1) start();
            else filmVideo.addEventListener('loadedmetadata', start, { once: true });
        };
        const resetFilmToPreview = () => {
            filmActive = false; filmPlayer.classList.remove('is-active', 'is-paused');
            if (filmFill) filmFill.style.width = '0%';
            playFilmPreview(); syncFilmIcons();
        };
        filmPlayer.addEventListener('click', event => {
            if (filmHud.contains(event.target)) return;
            if (!filmActive) startFilmWithSound();
            else { if (filmVideo.paused) filmVideo.play().catch(() => {}); else filmVideo.pause(); syncFilmIcons(); }
        });
        filmToggle?.addEventListener('click', () => { if (filmVideo.paused) filmVideo.play().catch(() => {}); else filmVideo.pause(); syncFilmIcons(); });
        filmMute?.addEventListener('click', () => { filmVideo.muted = !filmVideo.muted; syncFilmIcons(); });
        filmFs?.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen?.(); else (filmPlayer.requestFullscreen?.() || filmVideo.webkitEnterFullscreen?.()); });
        filmTrack?.addEventListener('click', event => {
            const rect = filmTrack.getBoundingClientRect();
            const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
            if (filmVideo.duration) filmVideo.currentTime = ratio * filmVideo.duration;
        });
        filmVideo.addEventListener('timeupdate', () => {
            if (!filmActive || filmMode !== 'full' || !filmVideo.duration) return;
            if (filmFill) filmFill.style.width = `${(filmVideo.currentTime / filmVideo.duration) * 100}%`;
            if (filmTime) filmTime.textContent = `${fmtTime(filmVideo.currentTime)} / ${fmtTime(filmVideo.duration)}`;
        });
        filmVideo.addEventListener('play', syncFilmIcons);
        filmVideo.addEventListener('pause', syncFilmIcons);
        filmVideo.addEventListener('ended', () => { if (filmActive) resetFilmToPreview(); });
        document.addEventListener('visibilitychange', () => { if (document.hidden) filmVideo.pause(); else if (!filmActive) playFilmPreview(); });
        reduced.addEventListener('change', () => { if (!filmActive) playFilmPreview(); });
        const hydrateFilmVisuals = () => {
            if (filmVideo.dataset.poster && !filmVideo.getAttribute('poster')) {
                filmVideo.setAttribute('poster', filmVideo.dataset.poster);
            }
            filmPlayer.querySelectorAll('img[data-lazy-src]').forEach(img => {
                img.src = img.dataset.lazySrc;
                img.removeAttribute('data-lazy-src');
            });
        };
        new IntersectionObserver((entries, obs) => {
            if (entries[0]?.isIntersecting) { hydrateFilmVisuals(); obs.disconnect(); }
        }, { rootMargin: '40px 0px', threshold: 0.01 }).observe(filmPlayer);
        const filmObserver = new IntersectionObserver(entries => {
            filmVisible = entries[0].isIntersecting;
            if (!filmVisible) filmVideo.pause();
            else { hydrateFilmVisuals(); if (!filmActive) playFilmPreview(); }
        }, { threshold: 0.15 });
        filmObserver.observe(filmPlayer);
        if (!pageLoaded) addEventListener('load', () => { pageLoaded = true; playFilmPreview(); }, { once: true });
        syncFilmIcons();
    }

    // 5) 案例轮播（无 hover 暂停，14px 墨灰圆环静态内嵌避免被 SiteI18n.apply 覆盖，点击已激活项立即归零重播）
    const createShowcaseCarousel = ({ section, tabs, panels, durations, onPlay, onStop }) => {
        if (!section || !tabs.length || !panels.length) return;
        let activeIdx = 0, secVisible = false, elapsed = 0, lastTick = 0, clockRaf = null;
        const stopClock = () => { if (clockRaf) { cancelAnimationFrame(clockRaf); clockRaf = null; } };
        const durationOf = idx => (Array.isArray(durations) ? durations[idx] : durations) || 5600;
        const tick = now => {
            if (!secVisible || document.hidden || reduced.matches) { stopClock(); return; }
            if (!lastTick) lastTick = now;
            elapsed += now - lastTick;
            lastTick = now;
            const dur = durationOf(activeIdx);
            tabs[activeIdx]?.style.setProperty('--c-prog', Math.min(1, elapsed / dur).toFixed(4));
            if (elapsed >= dur) { play((activeIdx + 1) % tabs.length); return; }
            clockRaf = requestAnimationFrame(tick);
        };
        const startClock = () => {
            if (reduced.matches || document.hidden) return;
            stopClock(); lastTick = 0; clockRaf = requestAnimationFrame(tick);
        };
        const play = idx => {
            activeIdx = idx; elapsed = 0;
            tabs.forEach((b, i) => {
                const on = i === idx;
                b.classList.toggle('is-on', on);
                b.setAttribute('aria-selected', String(on));
                b.style.setProperty('--c-prog', '0');
            });
            panels.forEach((p, i) => p.classList.toggle('is-on', i === idx));
            onPlay(idx, panels[idx], reduced.matches);
            if (secVisible) startClock();
        };
        tabs.forEach((btn, i) => btn.addEventListener('click', () => { secVisible = true; play(i); }));
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) { stopClock(); onStop?.(); }
            else if (secVisible && !reduced.matches) play(activeIdx);
        });
        new IntersectionObserver(entries => {
            const hit = entries[0]?.isIntersecting;
            if (hit && !secVisible) { secVisible = true; play(activeIdx); }
            else if (!hit && secVisible) { secVisible = false; stopClock(); onStop?.(); }
        }, { threshold: 0.25 }).observe(section);
    };

    // Block 1 实机演示 + 临近视口懒加载 2240×1440 WebP（首屏 0 字节开销）
    const featSection = document.getElementById('features');
    if (featSection) {
        let framesHydrated = false;
        const hydrateFeatFrames = () => {
            if (framesHydrated) return;
            framesHydrated = true;
            featSection.querySelectorAll('img[data-lazy-src]').forEach(img => {
                if (img.id === 'imp-saved-img' || img.id === 'srch-res-img') {
                    img.parentElement.style.setProperty('--source', 'url("' + img.dataset.lazySrc + '")');
                }
                img.src = img.dataset.lazySrc;
                img.removeAttribute('data-lazy-src');
            });
        };
        new IntersectionObserver(
            (entries, obs) => {
                if (entries[0]?.isIntersecting) {
                    hydrateFeatFrames();
                    obs.disconnect();
                }
            },
            { rootMargin: '420px 0px', threshold: 0.01 }
        ).observe(featSection);

        const $ = id => document.getElementById(id);
        const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
        const prog = (t, a, b) => clamp01((t - a) / (b - a));
        const easeOut = t => 1 - Math.pow(1 - t, 3);
        const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
        const lerp = (a, b, t) => a + (b - a) * t;
        let syncFrame;

        const stopScenes = () => {
            cancelAnimationFrame(syncFrame);
        };
        function playSync() {
            const clA = $('sync-cl-a'),
                cmU = $('sync-cm-u'),
                cmA = $('sync-cm-a');
            const ribSvg = $('cm-ribbon-svg'),
                ribMask = $('cm-ribbon-mask'),
                ribSweep = $('cm-ribbon-sweep');
            const applyFrame = t => {
                const rIn = easeOut(prog(t, 0.12, 0.58));
                if (clA) {
                    clA.style.opacity = rIn.toFixed(3);
                    clA.style.transform = `translateY(${lerp(10, 0, rIn).toFixed(2)}px)`;
                }
                ribMask?.setAttribute('x', lerp(-295, 0, easeOut(prog(t, 0.15, 1.35))).toFixed(1));
                if (ribSvg) ribSvg.style.opacity = easeOut(prog(t, 0.15, 0.55)).toFixed(3);
                ribSweep?.setAttribute('x', lerp(-160, 210, easeInOut(prog(t, 0.45, 2.25))).toFixed(1));
                const uIn = easeOut(prog(t, 0.68, 1.18));
                if (cmU) {
                    cmU.style.opacity = uIn.toFixed(3);
                    cmU.style.transform = `translateX(${lerp(-18, 0, uIn).toFixed(2)}px)`;
                }
                const aIn = easeOut(prog(t, 1.16, 1.74));
                if (cmA) {
                    cmA.style.opacity = aIn.toFixed(3);
                    cmA.style.transform = `translateX(${lerp(-18, 0, aIn).toFixed(2)}px)`;
                }
            };
            applyFrame(0);
            const t0 = performance.now();
            const tick = now => {
                const t = (now - t0) / 1000;
                applyFrame(t);
                if (t < 2.6) syncFrame = requestAnimationFrame(tick);
            };
            syncFrame = requestAnimationFrame(tick);
        }
        const geometry = new ResizeObserver(entries => {
            for (const e of entries) {
                const frame = e.target;
                const film = frame.querySelector('.film');
                const width = Number(getComputedStyle(frame).getPropertyValue('--scene-width'));
                const scale = e.contentRect.width / width;
                if (!scale) continue;
                film.style.setProperty('--scale', scale);
                film.style.setProperty('--scene-height', e.contentRect.height / scale + 'px');
            }
        });
        for (const film of featSection.querySelectorAll('.film')) geometry.observe(film.parentElement);

        // 保留三段演示内部动作。时间表只管各窗口何时开始、何时复播。
        const sync = featSection.querySelector('.sync');
        const connect = featSection.querySelector('.connect');
        const search = featSection.querySelector('.search');
        const tracks = [
            { tile: sync, duration: 2600 },
            { tile: connect, duration: 860 },
            { tile: search, duration: 1320 }
        ];
        const rewindTime = 200;
        const lowerLead = 120;
        let nextRound,
            rewinding = false;

        function layout(visible) {
            const offsets = new Map();
            for (const t of visible) {
                let offset = 0;
                if (t.tile === connect && offsets.has(sync)) offset = 1950;
                if (t.tile === search) {
                    if (offsets.has(connect)) offset = offsets.get(connect) + 1250;
                    else if (offsets.has(sync)) offset = 2150;
                }
                offsets.set(t.tile, offset);
            }
            // 单窗可独立看懂，不用为不在屏幕上的演示预留时间。
            const hold = visible.length === 1 ? 2400 : 2500;
            return { offsets, hold };
        }
        function finish(t) {
            clearTimeout(t.timer);
            t.tile.classList.remove('playing', 'primed', 'rewind', 'queued');
            if (t.tile === sync) {
                stopScenes();
                $('cm-ribbon-mask')?.setAttribute('x', '0');
                $('cm-ribbon-sweep')?.setAttribute('x', '210');
            }
        }
        const enabled = () => !document.hidden && !reduced.matches;
        function play(t) {
            if (!enabled() || !t.visible) return;
            t.tile.classList.remove('queued', 'rewind');
            if (t.tile === connect) t.tile.classList.add('primed');
            if (t.tile === search) t.tile.style.setProperty('--start-delay', '0s');
            t.tile.classList.add('playing');
            t.timer = setTimeout(() => finish(t), t.duration);
            if (t.tile === sync) playSync();
        }
        // 主画面以完整结果作为静止状态，等下排复位、画面稳定后再淡出重播。
        function rewind(syncDelay) {
            if (!enabled()) return;
            rewinding = true;
            sync.style.setProperty('--reset-lag', syncDelay + 'ms');
            for (const t of tracks) {
                if (t.visible) t.tile.classList.add('rewind');
            }
            nextRound = setTimeout(() => {
                rewinding = false;
                for (const t of tracks) {
                    if (!t.visible) continue;
                    finish(t);
                    t.start = null;
                    t.tile.classList.add('queued');
                }
                arrange();
            }, rewindTime + syncDelay);
        }
        function arrange() {
            // 淡回首帧期间滚入的卡片，和本轮其余窗口一起起播。
            if (rewinding) return;
            clearTimeout(nextRound);
            const visible = tracks.filter(t => t.visible);
            if (!visible.length || !enabled()) return;
            const { offsets, hold } = layout(visible);
            const now = performance.now();
            let base = now;
            for (const t of visible) {
                const offset = offsets.get(t.tile);
                // 滚动时加入正在播放的一轮，已在看的窗口不重置。
                if (t.start == null) {
                    t.start = Math.max(now, base + offset);
                    const wait = t.start - performance.now();
                    if (wait > 1) t.timer = setTimeout(() => play(t), wait);
                    else play(t);
                }
                base = t.start - offset;
            }
            const end = Math.max(...visible.map(t => t.start + t.duration));
            // 下排复位时刻不变。只在主动画可见时延长结果停留，下一轮继续按原间隔错峰。
            const lead = offsets.has(sync) && visible.length > 1 ? lowerLead : 0;
            const syncDelay = lead;
            nextRound = setTimeout(() => rewind(syncDelay), Math.max(0, end + hold - lead - performance.now()));
        }
        const observer = new IntersectionObserver(
            entries => {
                if (!enabled()) return;
                let changed = false;
                for (const entry of entries) {
                    const t = tracks.find(t => t.tile.contains(entry.target));
                    if (entry.intersectionRatio >= 0.45 && !t.visible) {
                        t.visible = true;
                        changed = true;
                    } else if (entry.intersectionRatio < 0.1 && t.visible) {
                        t.visible = false;
                        t.start = null;
                        changed = true;
                        finish(t);
                        t.tile.classList.add('queued');
                    }
                }
                if (changed) arrange();
            },
            { threshold: [0, 0.1, 0.45] }
        );
        function observeScenes() {
            observer.disconnect();
            rewinding = false;
            clearTimeout(nextRound);
            for (const t of tracks) {
                finish(t);
                t.visible = false;
                t.start = null;
                if (!enabled()) continue;
                t.tile.classList.add('queued');
                observer.observe(t.tile.querySelector('.window'));
            }
        }
        document.addEventListener('visibilitychange', observeScenes);
        reduced.addEventListener('change', observeScenes);
        observeScenes();
    }

    // Block 2 三个明星案例
    const casesSection = document.getElementById('cases');
    if (casesSection) {
        createShowcaseCarousel({
            section: casesSection,
            tabs: Array.from(document.querySelectorAll('#l-output-tabs [data-out]')),
            panels: Array.from(document.querySelectorAll('#l-output-media [data-out-img]')),
            durations: 5600,
            onPlay: (_idx, panel, isReduced) => {
                if (!panel) return;
                if (isReduced) {
                    panel.classList.add('is-play');
                    return;
                }
                panel.classList.remove('is-play');
                void panel.offsetWidth;
                requestAnimationFrame(() => panel.classList.add('is-play'));
            }
        });
    }

    // 6) 提示词在卡片内展开并反馈复制结果。
    const prompts = document.querySelector('#examples');
    if (prompts) {
        const touchOnly = matchMedia('(hover: none)');
        let opened, hoverTimer, preview;
        function show(card, hovered = false) {
            clearTimeout(hoverTimer);
            preview = hovered;
            opened?.querySelector('.peek').setAttribute('aria-expanded', 'false');
            opened = card;
            opened?.querySelector('.peek').setAttribute('aria-expanded', 'true');
        }
        document.addEventListener('pointerdown', event => {
            if (opened && !opened.contains(event.target)) show(null);
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                if (opened?.querySelector('.take') === document.activeElement)
                    opened.querySelector('.peek').focus({ preventScroll: true });
                show(null);
            }
        });
        prompts.addEventListener('focusout', event => {
            if (opened && !opened.contains(event.relatedTarget)) show(null);
        });
        for (const card of prompts.querySelectorAll('.prompt')) {
            const peek = card.querySelector('.peek');
            const take = card.querySelector('.take');
            const label = take.querySelector('.copy-label');
            const initial = label.textContent;
            let feedback,
                writing = false;
            peek.addEventListener('click', event => {
                if (event.pointerType === 'mouse' && !touchOnly.matches) show(card, true);
                else show(opened === card && !preview ? null : card);
            });
            peek.addEventListener('pointerenter', e => {
                if (!touchOnly.matches && e.pointerType === 'mouse' && opened !== card) {
                    hoverTimer = setTimeout(() => show(card, true), 100);
                }
            });
            peek.addEventListener('pointerleave', () => clearTimeout(hoverTimer));
            card.addEventListener('pointerleave', () => {
                clearTimeout(hoverTimer);
                if (opened === card && preview && !writing && !take.classList.contains('success')) show(null);
            });
            take.addEventListener('click', async () => {
                if (opened !== card) return;
                const text = take.dataset.copyText;
                writing = true;
                try {
                    await navigator.clipboard.writeText(text);
                } catch {
                    writing = false;
                    const manual = document.createElement('textarea');
                    manual.value = text;
                    manual.setAttribute('aria-label', initial);
                    prompts.after(manual);
                    manual.focus();
                    manual.select();
                    manual.addEventListener('blur', () => manual.remove(), { once: true });
                    return;
                }
                writing = false;
                clearTimeout(feedback);
                take.classList.add('success');
                label.textContent = take.dataset.copiedLabel;
                feedback = setTimeout(() => {
                    take.classList.remove('success');
                    label.textContent = initial;
                    if (opened === card && preview && !card.matches(':hover') && !take.matches(':focus-visible')) show(null);
                }, 1600);
            });
        }

        // 在卡片或标题宽度变化时测一次，移动中不读取动画坐标。
        const observer = new ResizeObserver(entries => {
            for (const card of new Set(entries.map(entry => entry.target.closest('.prompt')))) {
                const label = card.querySelector('.prompt-name');
                const ratio = parseFloat(getComputedStyle(label).getPropertyValue('--ratio'));
                card.style.setProperty('--lift', 15 - label.offsetTop + 'px');
                card.style.setProperty('--detail-top', Math.ceil(24 + label.offsetHeight * ratio) + 'px');
            }
        });
        for (const el of document.querySelectorAll('#cases .prompt,#cases .prompt-name')) observer.observe(el);
    }

    // 7) Block 3：1 GB → < 20 MB 压缩动效 + 隐私锁扣动效（文案来自 data-* 属性，全四语自动匹配）
    const cmpStage = document.getElementById('l-compress-stage');
    const lockStage = document.getElementById('l-lock-stage');
    const cmpEyebrow = document.getElementById('l-cmp-eyebrow');
    const cmpNum = document.getElementById('l-cmp-num');
    if (cmpStage && cmpEyebrow && cmpNum) {
        const beforeEyebrow = () => cmpStage.dataset.beforeEyebrow || cmpEyebrow.textContent;
        const afterEyebrow = () => cmpStage.dataset.afterEyebrow || cmpEyebrow.textContent;
        const beforeNum = () => cmpStage.dataset.beforeNum || '1 GB';
        const afterNum = () => cmpStage.dataset.afterNum || '< 20 MB';

        if (reduced.matches) {
            cmpStage.classList.add('is-after');
            lockStage?.classList.add('is-locked');
            cmpEyebrow.textContent = afterEyebrow();
            cmpNum.textContent = afterNum();
        } else {
            let cmpVisible = false, cmpTimers = [], cmpRaf = null;
            const clearAll = () => { cmpTimers.forEach(clearTimeout); cmpTimers = []; if (cmpRaf) { cancelAnimationFrame(cmpRaf); cmpRaf = null; } };
            const animateNumberDown = () => {
                const start = performance.now(), dur = 640;
                const step = now => {
                    const t = Math.min(1, (now - start) / dur);
                    const eased = 1 - Math.pow(1 - t, 3);
                    if (t < 0.96) {
                        const mb = Math.max(22, Math.round(1024 - (1024 - 22) * eased));
                        cmpNum.textContent = `${mb} MB`;
                        cmpRaf = requestAnimationFrame(step);
                    } else { cmpNum.textContent = afterNum(); cmpRaf = null; }
                };
                cmpRaf = requestAnimationFrame(step);
            };
            const runLoop = () => {
                clearAll();
                if (!cmpVisible || document.hidden) return;
                cmpStage.classList.remove('is-after');
                lockStage?.classList.remove('is-locked');
                cmpEyebrow.textContent = beforeEyebrow();
                cmpNum.textContent = beforeNum();
                cmpTimers.push(setTimeout(() => { if (cmpVisible) lockStage?.classList.add('is-locked'); }, 1250));
                cmpTimers.push(setTimeout(() => {
                    if (!cmpVisible) return;
                    cmpStage.classList.add('is-after');
                    cmpEyebrow.textContent = afterEyebrow();
                    animateNumberDown();
                }, 1900));
                cmpTimers.push(setTimeout(() => { if (cmpVisible) runLoop(); }, 6200));
            };
            [cmpStage, lockStage].forEach(el => {
                el?.addEventListener('click', () => { cmpVisible = true; runLoop(); });
                el?.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cmpVisible = true; runLoop(); } });
            });
            document.addEventListener('visibilitychange', () => { if (document.hidden) clearAll(); else if (cmpVisible) runLoop(); });
            new IntersectionObserver(entries => {
                const hit = entries[0]?.isIntersecting;
                if (hit && !cmpVisible) { cmpVisible = true; runLoop(); }
                else if (!hit && cmpVisible) { cmpVisible = false; clearAll(); }
            }, { threshold: 0.3 }).observe(cmpStage);
        }
    }

    // 9) 底部 CTA 双翼圆珠极轻视差（仅桌面端非触屏、遵守 reduced-motion）
    const ctaBand = document.getElementById('cta');
    const ctaWings = ctaBand?.querySelector('[data-cta-wings]');
    if (ctaBand && ctaWings) {
        const wingNodes = Array.from(ctaWings.querySelectorAll('.cm-wing-node'));
        let wingRaf = null;
        ctaBand.addEventListener('pointermove', event => {
            if (event.pointerType === 'touch' || reduced.matches || window.innerWidth <= 767) return;
            const rect = ctaBand.getBoundingClientRect();
            const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
            const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
            if (wingRaf) return;
            wingRaf = requestAnimationFrame(() => {
                wingRaf = null;
                wingNodes.forEach(node => {
                    const depth = parseFloat(node.dataset.depth || '0.6');
                    node.style.setProperty('--px', `${(-nx * 10 * depth).toFixed(1)}px`);
                    node.style.setProperty('--py', `${(-ny * 7 * depth).toFixed(1)}px`);
                });
            });
        });
        ctaBand.addEventListener('pointerleave', () => {
            wingNodes.forEach(node => { node.style.setProperty('--px', '0px'); node.style.setProperty('--py', '0px'); });
        });
    }

    // 10) 全尺寸统一 1120×720 等比缩放：让桌面/插件 live iframe 与 2240×1440 静态第 1 帧海报在任何屏宽 1:1 像素对齐，零跳变
    function syncResponsiveStages() {
        if (heroStageEl && heroStageEl.clientWidth > 0) {
            const w = heroStageEl.clientWidth;
            heroStageEl.classList.add('is-scaled-iframe');
            heroStageEl.style.setProperty('--desk-scale', (w / 1120).toFixed(5));
        }
        if (winExt && winExt.clientWidth > 0) {
            const w = winExt.clientWidth;
            if (selected === 'plugin') {
                winExt.classList.add('is-scaled-iframe');
                winExt.style.setProperty('--ext-scale', (w / 1120).toFixed(5));
            } else {
                winExt.classList.remove('is-scaled-iframe');
                winExt.style.removeProperty('--ext-scale');
            }
        }
    }
    if (typeof ResizeObserver === 'function') {
        const ro = new ResizeObserver(syncResponsiveStages);
        if (heroStageEl) ro.observe(heroStageEl);
        if (winExt) ro.observe(winExt);
    }
    if (typeof addEventListener === 'function') addEventListener('resize', syncResponsiveStages);
    syncResponsiveStages();

    // 11) 离屏无限 CSS 动画自动休眠，减少滚动期合成线程竞争
    if (typeof IntersectionObserver === 'function') {
        const animZones = [
            document.getElementById('hero'),
            document.querySelector('.cm-marquee-wrap'),
            document.getElementById('cm-film-player'),
            document.querySelector('.cm-pill-wall'),
            document.getElementById('cta'),
        ].filter(Boolean);
        if (animZones.length) {
            const animObserver = new IntersectionObserver(entries => {
                entries.forEach(entry => {
                    entry.target.dataset.animPause = entry.isIntersecting ? 'false' : 'true';
                });
            }, { rootMargin: '80px 0px', threshold: 0.01 });
            animZones.forEach(el => {
                if (el.id !== 'hero') el.dataset.animPause = 'true';
                animObserver.observe(el);
            });
        }
    }
})();
