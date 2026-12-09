// 首页交互总控：首屏双窗切换、插件安装下拉、4K 发布片分流、顶栏折光收束、Block 1/2 轮播与 Block 3 动效。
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
    const featStageEl = document.getElementById('l-feat-stage');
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

    // 5) Block 1 & Block 2 统一顶层展示轮播（无 hover 暂停，14px 墨灰圆环静态内嵌避免被 SiteI18n.apply 覆盖，点击已激活项立即归零重播）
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

    // Block 1 四步实机演示 + 临近视口懒加载 2240×1440 无损 WebP（首屏 0 字节开销）
    const featSection = document.getElementById('features');
    if (featSection) {
        let framesHydrated = false;
        const hydrateFeatFrames = () => {
            if (framesHydrated) return;
            framesHydrated = true;
            featSection.querySelectorAll('img[data-lazy-src]').forEach(img => {
                img.src = img.dataset.lazySrc;
                img.removeAttribute('data-lazy-src');
            });
        };
        new IntersectionObserver((entries, obs) => {
            if (entries[0]?.isIntersecting) { hydrateFeatFrames(); obs.disconnect(); }
        }, { rootMargin: '420px 0px', threshold: 0.01 }).observe(featSection);

        const $ = id => document.getElementById(id);
        const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
        const prog = (t, a, b) => clamp01((t - a) / (b - a));
        const easeOut = t => 1 - Math.pow(1 - t, 3);
        const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
        const lerp = (a, b, t) => a + (b - a) * t;
        let timers = [], rafIds = [], runToken = 0;

        const stopScenes = () => {
            runToken += 1;
            timers.forEach(clearTimeout); timers = [];
            rafIds.forEach(cancelAnimationFrame); rafIds = [];
        };
        const later = (ms, fn) => { const tok = runToken; timers.push(setTimeout(() => { if (tok === runToken) fn(); }, ms)); };
        const snapStage = (stage, fn) => { stage?.classList.add('is-snap'); fn(); if (stage) void stage.offsetWidth; stage?.classList.remove('is-snap'); };
        const placeCursor = (cur, x, y, instant = false) => {
            if (!cur) return;
            if (instant) cur.classList.add('is-instant');
            cur.style.left = x + '%'; cur.style.top = y + '%';
            if (instant) { void cur.offsetWidth; cur.classList.remove('is-instant'); }
        };
        const clickCursor = (cur, ring, x, y) => {
            if (cur) { cur.classList.add('is-click'); later(170, () => cur.classList.remove('is-click')); }
            if (ring) { ring.style.left = x + '%'; ring.style.top = y + '%'; ring.classList.remove('is-pop'); void ring.offsetWidth; ring.classList.add('is-pop'); }
        };

        const scenes = [
            () => {
                const clA = $('sync-cl-a'), cmU = $('sync-cm-u'), cmA = $('sync-cm-a');
                const ribSvg = $('cm-ribbon-svg'), ribMask = $('cm-ribbon-mask'), ribSweep = $('cm-ribbon-sweep');
                const applyFrame = t => {
                    const rIn = easeOut(prog(t, 0.12, 0.58));
                    if (clA) { clA.style.opacity = rIn.toFixed(3); clA.style.transform = `translateY(${lerp(10, 0, rIn).toFixed(2)}px)`; }
                    ribMask?.setAttribute('x', lerp(-295, 0, easeOut(prog(t, 0.15, 1.35))).toFixed(1));
                    if (ribSvg) ribSvg.style.opacity = easeOut(prog(t, 0.15, 0.55)).toFixed(3);
                    ribSweep?.setAttribute('x', lerp(-160, 210, easeInOut(prog(t, 0.45, 2.25))).toFixed(1));
                    const uIn = easeOut(prog(t, 0.68, 1.18));
                    if (cmU) { cmU.style.opacity = uIn.toFixed(3); cmU.style.transform = `translateX(${lerp(-18, 0, uIn).toFixed(2)}px)`; }
                    const aIn = easeOut(prog(t, 1.16, 1.74));
                    if (cmA) { cmA.style.opacity = aIn.toFixed(3); cmA.style.transform = `translateX(${lerp(-18, 0, aIn).toFixed(2)}px)`; }
                };
                applyFrame(0);
                const tok = runToken, t0 = performance.now();
                const tick = now => {
                    if (tok !== runToken) return;
                    const t = (now - t0) / 1000;
                    applyFrame(t);
                    if (t < 2.6) rafIds.push(requestAnimationFrame(tick));
                };
                rafIds.push(requestAnimationFrame(tick));
            },
            () => {
                hydrateFeatFrames();
                const stage = $('cm-anim-connect'), onImg = $('conn-on-img'), cur = $('conn-cursor'), ring = $('conn-ring');
                snapStage(stage, () => { onImg?.classList.remove('is-on'); ring?.classList.remove('is-pop'); cur?.classList.remove('is-show', 'is-click'); placeCursor(cur, 56, 36, true); });
                later(300, () => { cur?.classList.add('is-show'); placeCursor(cur, 72.12, 19.44); });
                later(980, () => clickCursor(cur, ring, 72.12, 19.44));
                later(1120, () => onImg?.classList.add('is-on'));
                later(1380, () => cur?.classList.remove('is-show'));
            },
            () => {
                hydrateFeatFrames();
                const stage = $('cm-anim-search'), res = $('srch-res-img'), pill = $('srch-pill-ring');
                const pop = $('srch-popover'), typer = $('srch-typer'), txt = $('srch-text'), cur = $('srch-cursor'), ring = $('srch-ring');
                const q1 = isZh() ? '书' : 'book';
                const q2 = isZh() ? '书店' : 'bookshop';
                snapStage(stage, () => {
                    res?.classList.remove('is-on'); pill?.classList.remove('is-on'); pop?.classList.remove('is-open');
                    typer?.classList.remove('is-on'); ring?.classList.remove('is-pop'); cur?.classList.remove('is-show', 'is-click');
                    if (txt) txt.textContent = ''; if (pop) pop.scrollTop = 0; placeCursor(cur, 16, 28, true);
                });
                later(260, () => { cur?.classList.add('is-show'); placeCursor(cur, 6.4, 18.8); });
                later(880, () => { clickCursor(cur, ring, 6.4, 18.8); pill?.classList.add('is-on'); pop?.classList.add('is-open'); });
                later(1140, () => cur?.classList.remove('is-show'));
                later(1320, () => {
                    if (!pop) return;
                    const max = pop.scrollHeight - pop.clientHeight; if (max <= 0) return;
                    const tok = runToken, s0 = performance.now();
                    const step = now => {
                        if (tok !== runToken) return;
                        const p = clamp01((now - s0) / 1520);
                        pop.scrollTop = max * easeInOut(p);
                        if (p < 1) rafIds.push(requestAnimationFrame(step));
                    };
                    rafIds.push(requestAnimationFrame(step));
                });
                later(3060, () => { placeCursor(cur, 17, 21, true); cur?.classList.add('is-show'); requestAnimationFrame(() => placeCursor(cur, 11.5, 12.6)); });
                later(3620, () => { clickCursor(cur, ring, 11.5, 12.6); pop?.classList.remove('is-open'); pill?.classList.remove('is-on'); typer?.classList.add('is-on'); });
                later(3860, () => { cur?.classList.remove('is-show'); if (txt) txt.textContent = q1; });
                later(4120, () => { if (txt) txt.textContent = q2; });
                later(4420, () => { typer?.classList.remove('is-on'); res?.classList.add('is-on'); });
            },
            () => {
                hydrateFeatFrames();
                const stage = $('cm-anim-import'), dlg = $('imp-dialog-img'), drg = $('imp-drag-img'), wrk = $('imp-working');
                const wrkTxt = $('imp-work-txt'), done = $('imp-done-img'), saved = $('imp-saved-img'), zip = $('imp-zip-pill'), cur = $('imp-cursor'), ring = $('imp-ring');
                const lang = (document.documentElement.lang || 'en').toLowerCase();
                const fmtImp = (n) => lang.startsWith('zh') ? `正在导入 ${n} / 864 个会话`
                    : lang.startsWith('ja') ? `会話をインポート中（${n} / 864 件）`
                    : lang.startsWith('es') ? `Importando ${n} / 864 chats`
                    : `Importing ${n} / 864 chats`;
                const p1 = fmtImp(286);
                const p2 = fmtImp(648);
                snapStage(stage, () => {
                    [dlg, drg, done, saved].forEach(el => el?.classList.remove('is-on'));
                    wrk?.classList.remove('is-on'); ring?.classList.remove('is-pop');
                    cur?.classList.remove('is-show', 'is-click'); zip?.classList.remove('is-show', 'is-drop');
                    placeCursor(cur, 52, 40, true);
                });
                later(260, () => { cur?.classList.add('is-show'); placeCursor(cur, 37.6, 25.9); });
                later(920, () => clickCursor(cur, ring, 37.6, 25.9));
                later(1060, () => { dlg?.classList.add('is-on'); cur?.classList.remove('is-show'); });
                later(1440, () => { placeCursor(cur, 75, 56, true); zip?.classList.add('is-show'); cur?.classList.add('is-show'); requestAnimationFrame(() => placeCursor(cur, 51.5, 31.6)); });
                later(2020, () => drg?.classList.add('is-on'));
                later(2480, () => {
                    clickCursor(cur, ring, 51.5, 31.6); zip?.classList.remove('is-show'); zip?.classList.add('is-drop');
                    drg?.classList.remove('is-on'); if (wrkTxt) wrkTxt.textContent = p1; wrk?.classList.add('is-on');
                });
                later(2700, () => cur?.classList.remove('is-show'));
                later(2860, () => { if (wrkTxt) wrkTxt.textContent = p2; });
                later(3220, () => { wrk?.classList.remove('is-on'); done?.classList.add('is-on'); });
                later(4420, () => { placeCursor(cur, 62, 23, true); cur?.classList.add('is-show'); requestAnimationFrame(() => placeCursor(cur, 68.5, 15.2)); });
                later(4940, () => clickCursor(cur, ring, 68.5, 15.2));
                later(5080, () => { dlg?.classList.remove('is-on'); done?.classList.remove('is-on'); saved?.classList.add('is-on'); });
                later(5320, () => cur?.classList.remove('is-show'));
            }
        ];

        createShowcaseCarousel({
            section: featSection,
            tabs: Array.from(document.querySelectorAll('#l-feat-tabs [data-feat]')),
            panels: Array.from(document.querySelectorAll('#l-feat-stage [data-feat-panel]')),
            durations: [5300, 4600, 7400, 8200],
            onPlay: (idx, _panel, isReduced) => { stopScenes(); if (!isReduced) scenes[idx]?.(); },
            onStop: stopScenes
        });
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
                if (isReduced) { panel.classList.add('is-play'); return; }
                panel.classList.remove('is-play');
                void panel.offsetWidth;
                requestAnimationFrame(() => panel.classList.add('is-play'));
            }
        });
    }

    // 6) Block 2 深入场景 6 格弹窗演示 + 居中液态玻璃一键复制完整提示词
    const caseModal = document.getElementById('cm-case-modal');
    const caseModalTitle = document.getElementById('cm-case-modal-title');
    const caseModalStage = document.getElementById('cm-case-modal-stage');
    const caseModalClose = document.getElementById('cm-case-modal-close');
    const caseCopyBtn = document.getElementById('cm-case-copy-btn');
    const caseCopyLabel = caseCopyBtn?.querySelector('[data-case-copy-label]');
    const caseTriggers = Array.from(document.querySelectorAll('[data-case-open]'));
    const casePanels = Array.from(document.querySelectorAll('[data-case-panel]'));
    if (caseModal && caseModalStage && caseTriggers.length) {
        let activeCaseTrigger = null, activeCopyText = '', copyResetTimer = null;
        const origCopyText = caseCopyLabel?.textContent || '';

        function resetCaseCopy() {
            if (copyResetTimer) { clearTimeout(copyResetTimer); copyResetTimer = null; }
            caseCopyBtn?.classList.remove('is-copied');
            if (caseCopyLabel) caseCopyLabel.textContent = origCopyText;
        }

        function openCaseModal(trigger) {
            const idx = trigger.dataset.caseOpen;
            activeCaseTrigger = trigger;
            activeCopyText = trigger.dataset.copyText || '';
            if (caseModalTitle) caseModalTitle.textContent = trigger.querySelector('h3')?.textContent?.trim() || '';
            casePanels.forEach(panel => { panel.hidden = panel.dataset.casePanel !== idx; });
            resetCaseCopy();
            caseModal.hidden = false;
            caseModal.setAttribute('aria-hidden', 'false');
            caseModalStage.classList.remove('is-play');
            if (reduced.matches) {
                caseModal.classList.add('is-open');
                caseModalStage.classList.add('is-play');
            } else {
                void caseModal.offsetWidth;
                requestAnimationFrame(() => {
                    caseModal.classList.add('is-open');
                    caseModalStage.classList.add('is-play');
                });
            }
            caseModalClose?.focus();
        }

        function closeCaseModal() {
            if (caseModal.hidden) return;
            caseModal.classList.remove('is-open');
            caseModal.setAttribute('aria-hidden', 'true');
            caseModal.hidden = true;
            caseModalStage.classList.remove('is-play');
            resetCaseCopy();
            activeCaseTrigger?.focus();
            activeCaseTrigger = null;
        }

        caseTriggers.forEach(trigger => trigger.addEventListener('click', () => openCaseModal(trigger)));
        caseModalClose?.addEventListener('click', closeCaseModal);
        caseModal.addEventListener('click', event => { if (event.target === caseModal) closeCaseModal(); });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && !caseModal.hidden) { event.preventDefault(); closeCaseModal(); }
        });
        caseCopyBtn?.addEventListener('click', () => {
            if (!activeCopyText) return;
            const done = () => {
                caseCopyBtn.classList.add('is-copied');
                if (caseCopyLabel) caseCopyLabel.textContent = caseCopyBtn.dataset.copiedLabel || (isZh() ? '已复制 ✓' : 'Copied ✓');
                if (copyResetTimer) clearTimeout(copyResetTimer);
                copyResetTimer = setTimeout(resetCaseCopy, 1800);
            };
            if (navigator.clipboard?.writeText) {
                navigator.clipboard.writeText(activeCopyText).then(done).catch(() => {});
            } else {
                done();
            }
        });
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
        if (featStageEl && featStageEl.clientWidth > 0) {
            const w = featStageEl.clientWidth;
            if (w < 680) {
                featStageEl.classList.add('is-scaled-sync');
                featStageEl.style.setProperty('--sync-scale', (w / 740).toFixed(5));
            } else {
                featStageEl.classList.remove('is-scaled-sync');
                featStageEl.style.removeProperty('--sync-scale');
            }
        }
    }
    if (typeof ResizeObserver === 'function') {
        const ro = new ResizeObserver(syncResponsiveStages);
        if (heroStageEl) ro.observe(heroStageEl);
        if (winExt) ro.observe(winExt);
        if (featStageEl) ro.observe(featStageEl);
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
