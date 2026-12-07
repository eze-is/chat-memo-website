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
})();
