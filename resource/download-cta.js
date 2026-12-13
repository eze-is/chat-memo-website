// 首页和更新日志共用安装菜单及页尾动效。桌面端下载交给 site-download.js。
(function () {
    'use strict';
    // 首屏和页尾共用浏览器插件安装菜单行为（独立开关，互不干扰）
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

    // 底部 CTA 双翼圆珠极轻视差（仅桌面端非触屏、遵守 reduced-motion）
    const ctaBand = document.getElementById('cta');
    const ctaWings = ctaBand?.querySelector('[data-cta-wings]');
    if (ctaBand && ctaWings) {
        const reduced = matchMedia('(prefers-reduced-motion: reduce)');
        if (typeof IntersectionObserver === 'function') {
            ctaBand.dataset.animPause = 'true';
            new IntersectionObserver(([entry]) => {
                ctaBand.dataset.animPause = entry.isIntersecting ? 'false' : 'true';
            }, { rootMargin: '80px 0px', threshold: 0.01 }).observe(ctaBand);
        }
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
})();
