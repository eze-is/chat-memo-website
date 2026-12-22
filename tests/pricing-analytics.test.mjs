import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const i18nSource = read('site-i18n.js');
function run(page, pathname) {
    const html = read(page);
    const block = html.match(/<script data-site-analytics="([^"]+)">([\s\S]*?)<\/script>/);
    const location = new URL(`https://chatmemo.ai${pathname}?ticket=private-ticket&email=private@example.test#secret`);
    const window = { location };
    const listeners = new Map(), docListeners = new Map(), scheduled = [], scripts = [];
    window.addEventListener = (type, handler) => listeners.set(type, handler);
    const document = {
        currentScript: { dataset: { siteAnalytics: block?.[1] } },
        documentElement: { lang: html.match(/<html[^>]*\blang="([^"]+)"/)[1] },
        readyState: 'loading',
        addEventListener: (type, handler) => docListeners.set(type, [...(docListeners.get(type) ?? []), handler]),
        createElement: () => ({ addEventListener() {} }),
        head: { append: script => scripts.push(script) }
    };
    const context = vm.createContext({ window, document, URL, navigator: { languages: ['en'] }, setTimeout: fn => scheduled.push(fn) });
    vm.runInContext(i18nSource, context);
    if (block) {
        vm.runInContext(block[2], context);
        vm.runInContext(block[2], context); // 重复装配也不能多记浏览量。
    }
    return {
        scripts, window,
        calls: () => Array.from(window.dataLayer ?? [], item => Array.from(item)),
        fireLoad: () => listeners.get('load')?.(),
        fireDocClick: (anchor, extra = {}) => {
            const event = { button: 0, target: { closest: sel => sel === 'a[href]' ? anchor : null }, ...extra };
            for (const fn of docListeners.get('click') ?? []) fn(event);
        },
        nextTask: () => scheduled.splice(0).forEach(fn => fn())
    };
}

test('四语定价在 load 后才请求统计，且只记一次脱敏的标准 page_view', () => {
    for (const locale of ['en', 'zh-CN', 'ja', 'es']) {
        const h = run(`${locale}/pricing.html`, `/${locale}/pricing`);
        assert.equal(h.scripts.length, 0);
        h.fireLoad();
        assert.equal(h.scripts.length, 0);
        h.nextTask();
        assert.equal(h.scripts.length, 1);
        assert.equal(new URL(h.scripts[0].src).hostname, 'www.googletagmanager.com');
        assert.equal(h.scripts[0].async, true);
        const calls = h.calls();
        assert.equal(calls.filter(item => item[0] === 'config').length, 1);
        assert.equal(calls.find(item => item[0] === 'config')[2].send_page_view, false);
        const views = calls.filter(item => item[0] === 'event' && item[1] === 'page_view');
        assert.equal(views.length, 1);
        assert.equal(views[0][2].page_location, `https://chatmemo.ai/${locale}/pricing`);
        assert.equal(views[0][2].page_referrer, '');
        assert.doesNotMatch(JSON.stringify(calls), /private|ticket|secret|@/);
    }
});

test('根首页在 load 后只初始化一次 GA4，点击按首响应语言统计', () => {
    for (const locale of ['en', 'zh-CN', 'ja', 'es']) {
        const h = run(`${locale}/index.html`, '/');
        assert.equal(h.scripts.length, 0);
        h.fireLoad(); h.nextTask();
        assert.equal(h.scripts.length, 1);
        const configs = h.calls().filter(([command]) => command === 'config');
        assert.equal(configs.length, 1);
        assert.notEqual(configs[0][2]?.send_page_view, false);
        assert.equal(h.calls().filter(([command, name]) => command === 'event' && name === 'page_view').length, 0);
        h.fireDocClick({ getAttribute: name => name === 'href' ? '/feedback' : null });
        h.nextTask();
        const clicks = h.calls().filter(([, name]) => name === 'feedback_click');
        assert.equal(clicks.length, 1);
        assert.equal(clicks[0][2].ui_language, locale);
        assert.equal(clicks[0][2].page, 'home');
    }
});

test('仅作跳转的入口不请求统计，避免语言跳转双计', () => {
    for (const [file, pathname] of [
        ['index.html', '/index.html'], ['en/index.html', '/en'], ['en/welcome.html', '/welcome'],
        ['en/downloads.html', '/get'], ['en/updates.html', '/updates'], ['en/blog.html', '/blog'],
        ['pricing.html', '/pricing'], ['pricing.html', '/pricing.html'],
        ['en/pricing.html', '/en/pricing.html'], ['en/pricing.html', '/en/pricing/']
    ]) {
        const h = run(file, pathname);
        h.fireLoad(); h.nextTask();
        assert.equal(h.scripts.length, 0);
        assert.deepEqual(h.calls(), []);
    }
});

test('四语营销页统一用 GA4，法律页与嵌入演示没有统计加载器', () => {
    const locales = ['en', 'zh-CN', 'ja', 'es'];
    const pages = ['index', 'downloads', 'welcome', 'updates', 'pricing'];
    for (const locale of locales) for (const page of pages) {
        const file = `${locale}/${page}.html`;
        const route = page === 'index' ? `/${locale}/` : `/${locale}/${page}`;
        const h = run(file, route);
        h.fireLoad(); h.nextTask();
        assert.deepEqual(h.scripts.map(script => new URL(script.src).hostname), ['www.googletagmanager.com'], file);
        assert.doesNotMatch(read(file), /cloudflareinsights\.com|data-cf-beacon/, file);
    }
    const excluded = ['resource/hero-desktop/index.html'];
    for (const prefix of ['', 'en/', 'zh-CN/']) for (const page of ['privacy', 'terms']) {
        excluded.push(`${prefix}desktop/${page}.html`);
    }
    for (const file of excluded) {
        assert.doesNotMatch(read(file), /data-site-analytics|googletagmanager\.com|cloudflareinsights\.com|data-cf-beacon/, file);
    }
});

test('统计未开始时暂存点击，SDK 一直未完成时队列保持有界', () => {
    const h = run('en/index.html', '/en/');
    h.window.SiteAnalytics.track('navigation_click', { destination: '/en/pricing' });
    assert.deepEqual(h.calls(), []);
    h.fireLoad(); h.nextTask();
    assert.equal(h.calls().filter(item => item[0] === 'event' && item[1] === 'navigation_click').length, 1);
    const before = h.calls().length;
    for (let i = 0; i < 100; i++) h.window.SiteAnalytics.track('button_click', {});
    assert.equal(h.calls().length, before, '点击处理不调用第三方的 dataLayer.push');
    h.nextTask();
    for (let i = 0; i < 100; i++) h.window.SiteAnalytics.track('button_click', {});
    h.nextTask();
    assert.equal(h.calls().length, 64);
});

test('全站统一只记插件商店、真实桌面安装包与反馈点击，屏蔽导航噪音与系统弹窗误报', () => {
    const anchor = (href, attrs = {}) => ({ getAttribute: key => key === 'href' ? href : (attrs[key] ?? null) });
    const h = run('zh-CN/downloads.html', '/zh-CN/downloads');
    h.fireLoad(); h.nextTask();
    // 1. 噪音与未识别设备弹窗触发不发事件
    h.fireDocClick(anchor('/zh-CN/pricing'));
    h.fireDocClick(anchor('#faq'));
    h.fireDocClick(anchor('/zh-CN/downloads', { 'data-desktop-download-primary': '' }));
    h.nextTask();
    assert.equal(h.calls().filter(item => item[0] === 'event').length, 0);
    // 2. 插件商店（Chrome + Edge）、真实桌面安装包与反馈出口准确打点
    h.fireDocClick(anchor('https://chromewebstore.google.com/detail/memnnheiikbfdcobfkghhfihnegkfici'));
    h.fireDocClick(anchor('https://microsoftedge.microsoft.com/addons/detail/cfmmkmfimmmfikomegalpmgookideojo'));
    h.fireDocClick(anchor('https://gitcode.com/eze-is/chatmemo-desktop-releases/releases/download/v1.0.17/chatmemo-1.0.17-arm64.dmg', { 'data-download-os': 'mac' }));
    h.fireDocClick(anchor('https://chatmemo.ai/desktop/download/win?link=website'));
    h.fireDocClick(anchor('/feedback'));
    h.nextTask();
    const events = h.calls().filter(item => item[0] === 'event').map(item => [item[1], item[2]]);
    assert.deepEqual(events.map(([name]) => name), [
        'add_to_chrome',
        'add_to_edge',
        'desktop_download_click',
        'desktop_download_click',
        'feedback_click'
    ]);
    assert.equal(events[0][1].store, 'chrome');
    assert.equal(events[1][1].store, 'edge');
    assert.equal(events[2][1].os, 'mac');
    assert.equal(events[3][1].os, 'win');
    assert.equal(events[0][1].page, 'downloads');
    assert.equal(events[0][1].ui_language, 'zh-CN');
    // 3. 首页与欢迎页不再保留重复内联 trackButtonClick
    assert.doesNotMatch(read('index.html'), /trackButtonClick/);
    assert.doesNotMatch(read('welcome.html'), /trackButtonClick/);
});
