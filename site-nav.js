// 导航栏的两个弹出区域由同一处管理，避免在窄屏上相互遮挡。
(function () {
    'use strict';

    // 网关按 UTC+8 轮换摘要。短期浏览器标识跨过午夜，避免已打开的页面失去去重。
    function prepareDownloadVisit() {
        if (!globalThis.navigator?.locks || !globalThis.crypto?.randomUUID) return;
        void navigator.locks.request('chatmemo-download-visit', () => {
            if (/(?:^|;\s*)cm_download_visit=[^;]+/.test(document.cookie)) return;
            const day = 86_400_000, offset = 8 * 3_600_000;
            const expires = new Date((Math.floor((Date.now() + offset) / day) + 2) * day - offset);
            // www 的下载链接指向主域；只在正式官网共享短期标识，预览域仍限定当前主机。
            const sharedDomain = /^(?:www\.)?chatmemo\.ai$/i.test(globalThis.location?.hostname || '') ? '; Domain=chatmemo.ai' : '';
            document.cookie = 'cm_download_visit=' + crypto.randomUUID() + '; Expires=' + expires.toUTCString() + '; Path=/; Secure; SameSite=Lax' + sharedDomain;
        }).catch(() => {});
    }
    prepareDownloadVisit();
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') prepareDownloadVisit();
    });

    function init() {
        const header = document.querySelector('#navbar-container header');
        if (!header || header.dataset.siteNavBound === 'true') return;

        const mobileTrigger = header.querySelector('#mobile-menu-button');
        const mobilePanel = header.querySelector('#mobile-menu');
        const localeMenu = header.querySelector('[data-site-locale-menu]');
        const localeTrigger = localeMenu?.querySelector('[data-site-locale-trigger]');
        const localePanel = localeMenu?.querySelector('[data-site-locale-options]');
        const resourcesMenu = header.querySelector('[data-site-resources-menu]');
        const resourcesTrigger = resourcesMenu?.querySelector('[data-site-resources-trigger]');
        const resourcesPanel = resourcesMenu?.querySelector('[data-site-resources-options]');
        if (!localeTrigger || !localePanel) return;
        header.dataset.siteNavBound = 'true';

        const mobileIcon = mobileTrigger?.querySelector('path');
        function setMobileOpen(open) {
            if (!mobileTrigger || !mobilePanel) return;
            mobilePanel.classList.toggle('hidden', !open);
            mobileTrigger.setAttribute('aria-expanded', String(open));
            mobileIcon?.setAttribute('d', open ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16');
        }

        function setLocaleOpen(open) {
            localePanel.hidden = !open;
            localeTrigger.setAttribute('aria-expanded', String(open));
        }

        function setResourcesOpen(open) {
            if (!resourcesTrigger || !resourcesPanel) return;
            resourcesPanel.hidden = !open;
            resourcesTrigger.setAttribute('aria-expanded', String(open));
        }

        mobileTrigger?.addEventListener('click', () => {
            const open = mobilePanel.classList.contains('hidden');
            setLocaleOpen(false);
            setResourcesOpen(false);
            setMobileOpen(open);
        });
        localeTrigger.addEventListener('click', () => {
            const open = localePanel.hidden;
            setMobileOpen(false);
            setResourcesOpen(false);
            setLocaleOpen(open);
        });
        localeMenu.addEventListener('pointerenter', (event) => {
            if (event.pointerType !== 'touch') {
                setMobileOpen(false);
                setResourcesOpen(false);
                setLocaleOpen(true);
            }
        });
        localeMenu.addEventListener('pointerleave', (event) => {
            if (event.pointerType !== 'touch' && !localeMenu.contains(document.activeElement)) {
                setLocaleOpen(false);
            }
        });
        let resourcesOpenedAt = 0;
        resourcesTrigger?.addEventListener('click', () => {
            if (!resourcesPanel.hidden && Date.now() - resourcesOpenedAt < 450) return;
            const open = resourcesPanel.hidden;
            setMobileOpen(false);
            setLocaleOpen(false);
            setResourcesOpen(open);
        });
        resourcesMenu?.addEventListener('pointerenter', (event) => {
            if (event.pointerType !== 'touch') {
                setMobileOpen(false);
                setLocaleOpen(false);
                if (resourcesPanel.hidden) resourcesOpenedAt = Date.now();
                setResourcesOpen(true);
            }
        });
        resourcesMenu?.addEventListener('pointerleave', (event) => {
            if (event.pointerType !== 'touch' && !resourcesMenu.contains(document.activeElement)) {
                setResourcesOpen(false);
            }
        });
        resourcesPanel?.addEventListener('click', (event) => {
            if (event.target.closest('a')) setResourcesOpen(false);
        });
        mobilePanel?.addEventListener('click', (event) => {
            if (event.target.closest('a')) setMobileOpen(false);
        });
        localeMenu.querySelectorAll('[data-site-locale-option]').forEach((option) => {
            option.addEventListener('click', (event) => {
                event.preventDefault();
                try {
                    window.SiteI18n.choose(option.dataset.siteLocaleOption);
                } catch (error) {
                    console.error('切换官网语言失败:', error);
                    setLocaleOpen(false);
                }
            });
        });
        document.addEventListener('click', (event) => {
            if (!localeMenu.contains(event.target)) setLocaleOpen(false);
            if (resourcesMenu && !resourcesMenu.contains(event.target)) setResourcesOpen(false);
            if (mobileTrigger && mobilePanel && !mobileTrigger.contains(event.target) && !mobilePanel.contains(event.target)) setMobileOpen(false);
        });
        header.addEventListener('keydown', (event) => {
            if (event.key !== 'Escape') return;
            if (!localePanel.hidden) {
                setLocaleOpen(false);
                localeTrigger.focus();
            } else if (resourcesPanel && !resourcesPanel.hidden) {
                setResourcesOpen(false);
                resourcesTrigger.focus();
            } else if (mobilePanel && !mobilePanel.classList.contains('hidden')) {
                setMobileOpen(false);
                mobileTrigger.focus();
            }
        });
        localeMenu.addEventListener('focusout', (event) => {
            if (!localeMenu.contains(event.relatedTarget)) setLocaleOpen(false);
        });
        resourcesMenu?.addEventListener('focusout', (event) => {
            if (!resourcesMenu.contains(event.relatedTarget)) setResourcesOpen(false);
        });
        header.addEventListener('focusout', (event) => {
            if (!header.contains(event.relatedTarget)) setMobileOpen(false);
        });

        // 全站顶栏共享同一套羽化收束滚动逻辑（首页与内页视觉完全一致）
        if (header.style && typeof window.addEventListener === 'function' && typeof requestAnimationFrame === 'function') {
            const navPrism = header.querySelector('#l-nav-prism');
            let navRaf = null;
            const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
            const smooth = (t) => t * t * (3 - 2 * t);
            const syncNav = () => {
                navRaf = null;
                const y = window.scrollY || 0;
                const op = smooth(clamp01((y - 30) / 140));
                header.style.setProperty('--nav-opacity', op.toFixed(3));
                header.classList.toggle('is-scrolled', op > 0.02);
                if (navPrism) {
                    const sleep = op > 0.01 ? '0' : '1';
                    if (navPrism.dataset.prismSleep !== sleep) navPrism.dataset.prismSleep = sleep;
                    // 超过 960px 后顶栏已完全收束为稳态，无需每帧重算折光像素
                    if (sleep === '0' && y < 960 && typeof navPrism.__prismPaint === 'function') navPrism.__prismPaint();
                }
            };
            window.addEventListener('scroll', () => { if (!navRaf) navRaf = requestAnimationFrame(syncNav); }, { passive: true });
            syncNav();
        }
    }

    window.SiteNav = { init };
})();
