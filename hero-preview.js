// Hero只拥有两段展示的切换与播放许可；App内部编排由隔离的Renderer拥有。
(function () {
    'use strict';
    const root = document.querySelector('[data-hero-preview]');
    if (!root) return;
    const frame = root.querySelector('iframe');
    const video = root.querySelector('video');
    const pluginPoster = root.querySelector('[data-plugin-poster]');
    const desktop = document.getElementById('hero-desktop-download-btn');
    const plugin = document.querySelector('.hero-action-secondary .download-dropdown');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    // 首屏和页尾共用菜单行为；只有首屏入口切换产品预览。
    document.querySelectorAll('.hero-actions .download-dropdown').forEach(dropdown => {
        const trigger = dropdown.querySelector('.hero-extension-trigger');
        const menu = dropdown.querySelector('.hero-extension-menu');
        function setMenu(open) { menu.hidden = !open; trigger.setAttribute('aria-expanded', String(open)); }
        dropdown.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') setMenu(true); });
        dropdown.addEventListener('pointerleave', () => { if (!dropdown.contains(document.activeElement)) setMenu(false); });
        trigger.addEventListener('click', () => setMenu(menu.hidden));
        dropdown.addEventListener('focusout', event => { if (!dropdown.contains(event.relatedTarget)) setMenu(false); });
        dropdown.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); setMenu(false); trigger.focus(); } });
        document.addEventListener('click', event => { if (!dropdown.contains(event.target)) setMenu(false); });
    });

    let selected = 'desktop', visible = false, ready = false, hovering = false, closed = false, playRequest = 0;

    function loadDesktop() {
        if (frame.hasAttribute('src')) return;
        const source = new URL(frame.dataset.src, location.href);
        source.searchParams.set('locale', document.documentElement.lang === 'zh-CN' ? 'zh-CN' : 'en');
        frame.src = source.href;
    }
    function sync() {
        if (closed) return;
        const active = visible && !document.hidden && !reduced.matches;
        root.dataset.preview = selected;
        root.querySelector('[data-preview-desktop]').setAttribute('aria-hidden', String(selected !== 'desktop'));
        root.querySelector('[data-preview-plugin]').setAttribute('aria-hidden', String(selected !== 'plugin'));
        if (visible) loadDesktop();
        if (selected === 'plugin' && !pluginPoster.hasAttribute('src')) {
            pluginPoster.src = pluginPoster.dataset.src;
        }
        if (ready) frame.contentWindow.postMessage({ type: 'chatmemo:hero:playback', playing: active && selected === 'desktop' }, location.origin);
        const request = ++playRequest;
        if (active && selected === 'plugin' && !hovering) {
            video.preload = 'metadata';
            // 自动播放被浏览器拒绝时保留原视频封面；不影响页面和下载入口。
            const playing = video.play();
            playing?.then(() => { if (request !== playRequest && (closed || selected !== 'plugin' || document.hidden || !visible || hovering || reduced.matches)) video.pause(); }).catch(() => {});
        } else video.pause();
    }
    function select(value) { selected = value; sync(); }
    desktop.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') select('desktop'); });
    desktop.addEventListener('focus', () => select('desktop'));
    plugin.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') select('plugin'); });
    plugin.addEventListener('focusin', () => select('plugin'));
    root.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') { hovering = true; sync(); } });
    root.addEventListener('pointerleave', () => { hovering = false; sync(); });
    pluginPoster.addEventListener('load', () => { root.dataset.pluginReady = 'true'; });
    video.addEventListener('playing', () => {
        root.dataset.pluginReady = 'true';
        root.dataset.pluginPlaying = 'true';
    });
    addEventListener('message', event => {
        if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
        if (event.data?.type === 'chatmemo:hero:ready') {
            ready = true; root.dataset.desktopReady = 'true'; sync();
        }
    });
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', sync);
    const observer = new IntersectionObserver(entries => { visible = entries[0].intersectionRatio >= .2; sync(); }, { threshold: [0, .2] });
    observer.observe(root);
    addEventListener('pagehide', () => { closed = true; ++playRequest; observer.disconnect(); video.pause(); if (ready) frame.contentWindow.postMessage({ type: 'chatmemo:hero:playback', playing: false }, location.origin); });
    addEventListener('pageshow', event => { if (event.persisted) { closed = false; observer.observe(root); sync(); } });
    sync();

    // 底部 CTA 悬浮星阵轻视差：仅桌面指针响应，减少动态偏好下关闭，不影响按钮交互。
    const ctaSection = document.getElementById('cta');
    const constellation = ctaSection?.querySelector('[data-cta-constellation]');
    if (ctaSection && constellation) {
        const nodes = Array.from(constellation.querySelectorAll('.cm-orbit-node'));
        const reset = () => nodes.forEach(node => { node.style.setProperty('--px', '0px'); node.style.setProperty('--py', '0px'); });
        ctaSection.addEventListener('pointermove', event => {
            if (event.pointerType === 'touch' || reduced.matches) return;
            const rect = ctaSection.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            const nx = (event.clientX - rect.left) / rect.width - 0.5;
            const ny = (event.clientY - rect.top) / rect.height - 0.5;
            nodes.forEach(node => {
                const depth = Number(node.dataset.depth || 0.6);
                node.style.setProperty('--px', `${(-nx * 24 * depth).toFixed(1)}px`);
                node.style.setProperty('--py', `${(-ny * 16 * depth).toFixed(1)}px`);
            });
        });
        ctaSection.addEventListener('pointerleave', reset);
    }

    // 二楼产品发布片：等整页 load 完毕且进入视口才拉极轻静音预览片；点击任意处按屏幕分辨率切 4K / 1080p 正片从 0:00 有声播放。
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
        let filmMode = 'idle', filmLoadGen = 0;
        const fmtTime = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
        const pickFullSrc = () => {
            const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
            const saveData = Boolean(conn?.saveData);
            const slowNet = Boolean(conn?.effectiveType && /(^2g$|^slow-2g$|^3g$)/.test(conn.effectiveType));
            const dpr = Math.min(window.devicePixelRatio || 1, 3);
            const physicalWidth = Math.max(window.innerWidth || 0, screen?.width || 0) * dpr;
            const isDesktop = (window.innerWidth || 0) >= 1024;
            // 4K / Retina 桌面屏且非省流 -> 4K60；手机 / 1080p 屏 / 省流 -> 1080p60
            if (isDesktop && physicalWidth >= 2400 && !saveData && !slowNet && filmVideo.dataset.filmUhd) {
                return filmVideo.dataset.filmUhd;
            }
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
        // 解码或网络异常时静默逐级降级：4K -> 1080p -> 自定义兜底源。
        let fallbackStep = 0;
        filmVideo.addEventListener('error', () => {
            const cur = filmVideo.getAttribute('src');
            const src1080 = filmVideo.dataset.filmHd;
            const fb = filmVideo.dataset.filmFallback;
            if (filmActive && cur === filmVideo.dataset.filmUhd && src1080 && fallbackStep < 1) {
                fallbackStep = 1;
                setFilmSrc(src1080, 'auto');
                filmVideo.play().catch(() => {});
                return;
            }
            if (fb && cur !== fb && fallbackStep < 2) {
                fallbackStep = 2;
                setFilmSrc(fb, filmActive ? 'auto' : 'metadata');
                if (filmActive) filmVideo.play().catch(() => {});
                else playFilmPreview();
            }
        });
        const syncFilmIcons = () => {
            if (filmToggle) filmToggle.innerHTML = filmVideo.paused ? ICON_PLAY : ICON_PAUSE;
            if (filmMute) filmMute.innerHTML = filmVideo.muted ? ICON_MUTE : ICON_VOL;
            filmPlayer.classList.toggle('is-paused', filmActive && filmVideo.paused);
        };
        const playFilmPreview = () => {
            if (filmActive) return;
            if (!pageLoaded || !filmVisible || document.hidden || reduced.matches) {
                filmVideo.pause();
                return;
            }
            const previewUrl = filmVideo.dataset.filmPreview || filmVideo.dataset.filmHd || filmVideo.dataset.filmSrc;
            if (!previewUrl) return;
            filmMode = 'preview';
            const gen = ++filmLoadGen;
            filmVideo.muted = true;
            filmVideo.loop = true;
            const changed = setFilmSrc(previewUrl, 'metadata');
            const startPreview = () => {
                if (gen !== filmLoadGen || filmActive || !filmVisible || document.hidden || reduced.matches) return;
                filmVideo.play().catch(() => {});
            };
            if (!changed && filmVideo.readyState >= 1) startPreview();
            else filmVideo.addEventListener('loadedmetadata', startPreview, { once: true });
        };
        const startFilmWithSound = () => {
            filmActive = true;
            filmMode = 'full';
            fallbackStep = 0;
            const gen = ++filmLoadGen;
            filmPlayer.classList.add('is-active');
            const fullUrl = pickFullSrc();
            filmVideo.loop = false;
            filmVideo.muted = false;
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
            filmActive = false;
            filmPlayer.classList.remove('is-active', 'is-paused');
            if (filmFill) filmFill.style.width = '0%';
            playFilmPreview();
            syncFilmIcons();
        };

        filmPlayer.addEventListener('click', event => {
            if (filmHud.contains(event.target)) return;
            if (!filmActive) startFilmWithSound();
            else {
                if (filmVideo.paused) filmVideo.play().catch(() => {});
                else filmVideo.pause();
                syncFilmIcons();
            }
        });
        filmToggle?.addEventListener('click', () => {
            if (filmVideo.paused) filmVideo.play().catch(() => {});
            else filmVideo.pause();
            syncFilmIcons();
        });
        filmMute?.addEventListener('click', () => {
            filmVideo.muted = !filmVideo.muted;
            syncFilmIcons();
        });
        filmFs?.addEventListener('click', () => {
            if (document.fullscreenElement) document.exitFullscreen?.();
            else (filmPlayer.requestFullscreen?.() || filmVideo.webkitEnterFullscreen?.());
        });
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
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) filmVideo.pause();
            else if (!filmActive) playFilmPreview();
        });
        reduced.addEventListener('change', () => { if (!filmActive) playFilmPreview(); });
        if (!pageLoaded) {
            addEventListener('load', () => {
                pageLoaded = true;
                if (!filmActive && filmVisible) {
                    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => playFilmPreview(), { timeout: 1200 });
                    else setTimeout(playFilmPreview, 150);
                }
            }, { once: true });
        }
        const filmObserver = new IntersectionObserver(entries => {
            filmVisible = entries[0].isIntersecting;
            if (!filmVisible) filmVideo.pause();
            else if (!filmActive) playFilmPreview();
        }, { rootMargin: '80px 0px', threshold: [0, .15] });
        filmObserver.observe(filmPlayer);
        syncFilmIcons();
    }
})();
