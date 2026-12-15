// 统计只消费已发生的事件；SDK 下载与失败不参与页面初始化或交互。
(function () {
    'use strict';

    const page = document.currentScript.dataset.siteAnalytics;
    const gaId = 'G-C4C06BSVNL';

    function init() {
        if (!window.SiteI18n?.isCanonicalPath(page) || window.SiteAnalytics) return;
        const queue = [];
        let started = false;
        let gaReady = false;
        let flushScheduled = false;
        const gtag = function () { window.dataLayer.push(arguments); };

        function flush() {
            flushScheduled = false;
            for (const [name, params] of queue.splice(0)) {
                if (!gaReady && window.dataLayer.length >= 64) break;
                try {
                    gtag('event', name, params);
                } catch (error) {
                    console.warn('官网统计事件提交失败', error);
                    break;
                }
            }
        }

        window.SiteAnalytics = {
            track(name, params) {
                if (queue.length >= 32) return;
                queue.push([name, params]);
                // 第三方可能接管 dataLayer.push；官网点击处理只写本地队列。
                if (started && !flushScheduled) {
                    flushScheduled = true;
                    setTimeout(flush, 0);
                }
            }
        };

        // 统一出口转化追踪：只记稳定语义动作（插件商店、桌面安装包、反馈），不依赖翻译文案，不干扰导航或下载弹窗。
        const DESKTOP_OS = { mac: true, 'mac-intel': true, win: true };
        const GATEWAY_HOSTS = ['chatmemo.ai', 'www.chatmemo.ai', 'localhost', '127.0.0.1', '[::1]'];
        function resolveDownloadOs(anchor, target) {
            const attrOs = anchor.getAttribute?.('data-download-os');
            if (attrOs && DESKTOP_OS[attrOs]) return attrOs;
            if (GATEWAY_HOSTS.includes(target.hostname) && target.search === '?link=website') {
                const match = /^\/desktop\/download\/(mac|mac-intel|win)\/?$/.exec(target.pathname);
                if (match) return match[1];
            }
            return null;
        }

        document.addEventListener?.('click', event => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            const anchor = event.target?.closest?.('a[href]');
            if (!anchor) return;
            const href = anchor.getAttribute?.('href');
            if (!href || href.startsWith('#')) return;
            let target;
            try { target = new URL(href, window.location.href); } catch { return; }
            const uiLanguage = document.documentElement?.lang || window.SiteI18n?.getLocale?.() || 'en';
            const os = resolveDownloadOs(anchor, target);
            if (os) {
                window.SiteAnalytics.track('desktop_download_click', { event_category: 'conversion', os, page, ui_language: uiLanguage });
            } else if (target.hostname === 'chromewebstore.google.com' && target.pathname.startsWith('/detail/')) {
                window.SiteAnalytics.track('add_to_chrome', { event_category: 'conversion', store: 'chrome', page, ui_language: uiLanguage });
            } else if (target.hostname === 'microsoftedge.microsoft.com' && target.pathname.startsWith('/addons/detail/')) {
                window.SiteAnalytics.track('add_to_edge', { event_category: 'conversion', store: 'edge', page, ui_language: uiLanguage });
            } else if (target.origin === window.location.origin && target.pathname === '/feedback') {
                window.SiteAnalytics.track('feedback_click', { event_category: 'engagement', page, ui_language: uiLanguage });
            }
        });

        function start() {
            window.dataLayer ||= [];
            window.gtag = gtag;
            gtag('js', new Date());
            if (page === 'pricing') {
                // 定价页只记一次规范地址，保留原有的查询参数、片段及 referrer 排除规则。
                const location = window.location.origin + window.location.pathname;
                const context = { page_location: location, page_referrer: '' };
                gtag('config', gaId, { ...context, send_page_view: false });
                gtag('event', 'page_view', context);
            } else {
                gtag('config', gaId);
            }
            started = true;
            flush();
            const script = document.createElement('script');
            script.async = true;
            script.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`;
            script.addEventListener('load', () => { gaReady = true; }, { once: true });
            script.addEventListener('error', () => console.warn('官网 GA4 脚本加载失败'), { once: true });
            document.head.append(script);
        }

        // 另起任务，保证 load 已完成；欢迎页等现有 load 回调也无需等统计网络。
        const afterLoad = () => setTimeout(start, 0);
        if (document.readyState === 'complete') afterLoad();
        else window.addEventListener('load', afterLoad, { once: true });
    }

    // site-i18n.js 使用 defer 非阻塞加载时，待其执行完毕后再按规范路径初始化统计。
    if (window.SiteI18n) init();
    else document.addEventListener?.('DOMContentLoaded', init, { once: true });
})();
