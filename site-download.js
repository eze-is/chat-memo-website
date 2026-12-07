// 方案 2（第一性原理）：出厂自带 GitCode 保底直链，进页后台预解析最新分流直链，点击 0ms 原生下载并异步打点。
(function () {
    'use strict';
    const dialog = document.getElementById('download-dialog');
    if (!dialog || typeof dialog.showModal !== 'function') return;
    const chooseTitle = dialog.querySelector('[data-download-choose-title]');
    const failureTitle = dialog.querySelector('[data-download-failure-title]');
    const error = dialog.querySelector('[data-download-error]');
    const VERSION_RE = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
    const GATEWAY_HOSTS = ['chatmemo.ai', 'www.chatmemo.ai', 'localhost', '127.0.0.1', '[::1]'];
    const FILES = {
        mac: version => `chatmemo-${version}-arm64.dmg`,
        'mac-intel': version => `chatmemo-${version}-x64.dmg`,
        win: version => `chatmemo-${version}-x64.exe`,
    };
    const ALL_OS = ['mac', 'mac-intel', 'win'];
    let lastTrigger = null;

    function gateway() {
        const host = window.location.hostname;
        return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host) ? window.location.origin : 'https://chatmemo.ai';
    }
    function gitcodeUrl(version, os) {
        return `https://gitcode.com/eze-is/chatmemo-desktop-releases/releases/download/v${version}/${FILES[os](version)}`;
    }
    function safeDirectUrl(candidate, version, os) {
        if (typeof candidate !== 'string' || !VERSION_RE.test(version) || !FILES[os]) return null;
        const filename = FILES[os](version);
        const expectedGitcode = `https://gitcode.com/eze-is/chatmemo-desktop-releases/releases/download/v${version}/${filename}`;
        const expectedGithub = `https://github.com/eze-is/chatmemo-desktop-releases/releases/download/v${version}/${filename}`;
        return candidate === expectedGitcode || candidate === expectedGithub ? candidate : null;
    }
    function buildFallbackUrls(version) {
        if (!VERSION_RE.test(version)) return null;
        return {
            mac: gitcodeUrl(version, 'mac'),
            'mac-intel': gitcodeUrl(version, 'mac-intel'),
            win: gitcodeUrl(version, 'win'),
        };
    }

    const fallbackVersion = (dialog.getAttribute?.('data-fallback-version') || dialog.dataset?.fallbackVersion || '').trim();
    const state = {
        version: VERSION_RE.test(fallbackVersion) ? fallbackVersion : '',
        urls: buildFallbackUrls(fallbackVersion),
        device: null,
    };

    function openChooser() {
        if (chooseTitle) chooseTitle.hidden = false;
        if (failureTitle) failureTitle.hidden = true;
        if (error) error.hidden = true;
        if (!dialog.open) dialog.showModal();
    }
    dialog.querySelector('[data-download-close]')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
        lastTrigger?.focus();
    });

    function tagStaticOsLinks() {
        document.querySelectorAll('a[href]').forEach(anchor => {
            if (anchor.getAttribute('data-download-os')) return;
            let url;
            try { url = new URL(anchor.href, window.location.href); } catch { return; }
            if (!GATEWAY_HOSTS.includes(url.hostname) || url.search !== '?link=website') return;
            const match = /^\/desktop\/download\/(mac|mac-intel|win)\/?$/.exec(url.pathname);
            if (match) anchor.setAttribute('data-download-os', match[1]);
        });
    }

    const menus = [];
    function syncLinks() {
        if (state.urls) {
            document.querySelectorAll('a[data-download-os]').forEach(anchor => {
                const os = anchor.getAttribute('data-download-os');
                if (state.urls[os]) anchor.href = state.urls[os];
            });
            menus.forEach(({ menu }) => {
                menu.querySelectorAll('a[data-download-os]').forEach(anchor => {
                    const os = anchor.getAttribute('data-download-os');
                    if (state.urls[os]) anchor.href = state.urls[os];
                });
            });
        }
        menus.forEach(({ primary, menu }) => {
            if (state.device) {
                primary.setAttribute('data-download-os', state.device);
                primary.href = state.urls?.[state.device] || `${gateway()}/desktop/download/${state.device}?link=website`;
                const current = menu.querySelector(`[data-download-os="${state.device}"] .desktop-download-current`);
                if (current) current.hidden = false;
            } else {
                primary.removeAttribute('data-download-os');
            }
        });
    }

    // 只采用浏览器明确提供的芯片信息，不把 Mac 的旧式 UA 当作 Intel。
    async function detectDevice() {
        const hints = navigator.userAgentData;
        if (!hints || hints.mobile || typeof hints.getHighEntropyValues !== 'function') return null;
        try {
            const { architecture, bitness } = await hints.getHighEntropyValues(['architecture', 'bitness']);
            if (bitness !== '64') return null;
            if (hints.platform === 'macOS' && architecture === 'arm') return 'mac';
            if (hints.platform === 'macOS' && architecture === 'x86') return 'mac-intel';
            if (hints.platform === 'Windows' && architecture === 'x86') return 'win';
        } catch { /* 浏览器未提供信息时由弹窗让用户选择系统。 */ }
        return null;
    }

    async function refreshFromGateway() {
        if (!window.fetch) return;
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const timeout = controller ? setTimeout(() => controller.abort(), 4000) : null;
        try {
            const response = await fetch(`${gateway()}/desktop/download/resolve`, {
                credentials: 'omit',
                cache: 'no-store',
                ...(controller ? { signal: controller.signal } : {}),
            });
            if (!response.ok) return;
            const data = await response.json();
            if (!data || typeof data.version !== 'string' || !VERSION_RE.test(data.version) || !data.urls || typeof data.urls !== 'object') return;
            const validated = {};
            for (const os of ALL_OS) {
                const safe = safeDirectUrl(data.urls[os], data.version, os);
                if (!safe) return;
                validated[os] = safe;
            }
            state.version = data.version;
            state.urls = validated;
            syncLinks();
        } catch {
            // 网关不可用或超时时静默保留出厂 GitCode 保底直链，不打断用户。
        } finally {
            if (timeout) clearTimeout(timeout);
        }
    }

    function trackDownload(os) {
        if (!FILES[os] || !VERSION_RE.test(state.version)) return;
        const base = gateway();
        const endpoint = `${base}/desktop/download/track/${os}?link=website&v=${state.version}`;
        try {
            if (base === window.location.origin && typeof navigator.sendBeacon === 'function') {
                navigator.sendBeacon(endpoint);
                return;
            }
            if (window.fetch) {
                void fetch(endpoint, { method: 'POST', keepalive: true, credentials: 'include', cache: 'no-store' }).catch(() => {});
            }
        } catch { /* 统计上报失败绝不干扰下载。 */ }
    }

    function setupDownloadMenus() {
        tagStaticOsLinks();
        const primaryLinks = document.querySelectorAll('[data-desktop-download-primary]');
        const sourceOptions = dialog.querySelectorAll('[data-download-os]');
        if (!primaryLinks.length || !sourceOptions.length) {
            syncLinks();
            return;
        }
        primaryLinks.forEach((primary, index) => {
            const wrap = document.createElement('div');
            wrap.className = 'desktop-download-choice';
            const inNavigation = !!primary.closest('header');
            if (inNavigation) wrap.classList.add('desktop-download-choice--nav');
            if (primary.classList.contains('lg:flex')) {
                primary.classList.remove('hidden', 'lg:flex');
                primary.classList.add('flex');
                wrap.classList.add('hidden', 'lg:flex');
            }
            primary.parentNode.insertBefore(wrap, primary);
            wrap.append(primary);
            const toggle = document.createElement('button');
            toggle.type = 'button';
            toggle.className = 'desktop-download-toggle';
            toggle.setAttribute('aria-label', 'Choose a version');
            toggle.setAttribute('data-aria-label-key', 'download-select-version');
            toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
            toggle.setAttribute('aria-expanded', 'false');
            toggle.setAttribute('aria-controls', `desktop-download-menu-${index}`);
            const menu = document.createElement('div');
            menu.id = `desktop-download-menu-${index}`;
            menu.className = 'desktop-download-menu';
            menu.hidden = true;
            sourceOptions.forEach(option => {
                const item = option.cloneNode(true);
                const status = item.querySelector('.download-dialog-action');
                status.className = 'desktop-download-current';
                status.setAttribute('data-key', 'download-current-device');
                status.textContent = 'Current device';
                status.hidden = true;
                menu.append(item);
            });
            wrap.append(toggle, menu);
            let restoringFocus = false;
            const setOpen = open => {
                menu.hidden = !open;
                toggle.setAttribute('aria-expanded', String(open));
                if (open) menus.forEach(other => { if (other.menu !== menu) other.close(); });
            };
            wrap.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') setOpen(true); });
            wrap.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch' && !wrap.contains(document.activeElement)) setOpen(false); });
            primary.addEventListener('focus', () => {
                if (!restoringFocus && primary.matches(':focus-visible')) setOpen(true);
            });
            wrap.addEventListener('focusout', event => { if (!wrap.contains(event.relatedTarget)) setOpen(false); });
            wrap.addEventListener('keydown', event => {
                if (event.key !== 'Escape' || menu.hidden) return;
                setOpen(false);
                restoringFocus = true;
                (toggle.hidden ? primary : toggle).focus();
                restoringFocus = false;
            });
            toggle.addEventListener('click', () => setOpen(menu.hidden));
            menus.push({ primary, menu, close: () => setOpen(false) });
        });
        document.addEventListener('pointerdown', event => {
            menus.forEach(({ primary, close }) => { if (!primary.parentElement.contains(event.target)) close(); });
        });
        syncLinks();
        void detectDevice().then(platform => {
            if (!platform) return;
            state.device = platform;
            syncLinks();
        });
    }
    setupDownloadMenus();
    void refreshFromGateway();

    document.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const anchor = event.target.closest('a[href]');
        if (!anchor || anchor.hasAttribute('download') || anchor.target && anchor.target !== '_self') return;

        // 未识别设备点击主按钮时，只弹出干净的系统选择窗。
        if (anchor.hasAttribute('data-desktop-download-primary') && !state.device) {
            event.preventDefault();
            lastTrigger = anchor;
            openChooser();
            return;
        }

        let os = anchor.getAttribute('data-download-os');
        if (!os) {
            let url;
            try { url = new URL(anchor.href, window.location.href); } catch { return; }
            if (!GATEWAY_HOSTS.includes(url.hostname) || url.search !== '?link=website') return;
            if (/^\/desktop\/download\/?$/.test(url.pathname)) {
                event.preventDefault();
                lastTrigger = anchor;
                openChooser();
                return;
            }
            const match = /^\/desktop\/download\/(mac|mac-intel|win)\/?$/.exec(url.pathname);
            if (!match) return;
            os = match[1];
            if (state.urls?.[os]) anchor.href = state.urls[os];
        }

        if (!FILES[os]) return;
        if (dialog.open && dialog.contains(anchor)) dialog.close();
        trackDownload(os);
    });
})();
