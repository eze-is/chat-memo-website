import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const { apiOrigin, safeDestination, readAccount, consumePurchase, purchaseBody } = createRequire(import.meta.url)('../site-account.js');
const api = 'https://api.chatmemo.ai';
const path = '/en/pricing';
const offer = { paymentChannel: 'creem', expected: { market: 'global', currency: 'USD', amount: 100, contentVersion: 'qa' }, subscriptionTermsVersion: 'creem-annual-v1' };
const user = { id: 'test-user', email: 'test@example.test', plan: 'free', currentContinuousEnd: null, canPurchase: true };
const account = readAccount({ google: true, user, offers: [offer] });
const pending = () => ({ path, expires: Date.now() + 120000, requestId: randomUUID(), offer });

test('正式域和本机 QA 不混用身份，预览域不得携带生产 Cookie', () => {
    for (const site of ['https://chatmemo.ai', 'https://www.chatmemo.ai']) assert.equal(apiOrigin(new URL(site)), api);
    for (const site of ['http://localhost:5123', 'http://127.0.0.1:6123']) assert.equal(apiOrigin(new URL(site)), site);
    for (const site of ['http://chatmemo.ai', 'https://example.pages.dev', 'https://chatmemo.ai.example.test', 'https://chatmemo.ai:123'])
        assert.equal(apiOrigin(new URL(site)), null);
});

test('登录和支付只前往约定来源，收银台票据只出现在片段中', () => {
    const target = api + '/checkout#ticket=abc..def_12-34.gh.i';
    assert.equal(safeDestination(target, api, 'checkout'), target);
    assert.equal(safeDestination('https://accounts.google.com/o/oauth2/v2/auth', api, 'google'), 'https://accounts.google.com/o/oauth2/v2/auth');
    for (const url of [api, 'https://accounts.google.com.example.test/', 'https://name@accounts.google.com/'])
        assert.throws(() => safeDestination(url, api, 'google'));
    for (const url of [target.replace('api.', 'www.'), target.replace('checkout', 'redirect'), target.replace('#', '?a=1#'),
        target.replace('api.', 'u@api.'), target + '&other=1', api + '/checkout#ticket=', 'javascript:void(0)'])
        assert.throws(() => safeDestination(url, api, 'checkout'));
});

test('仅一次消费主动购买的短期报价，单独 URL、取消、返回其他页面和超时均不继续', () => {
    function tab(data) {
        let value = data && JSON.stringify(data);
        return { getItem: () => value, removeItem: () => { value = null; } };
    }
    const intent = pending(), storage = tab(intent);
    assert.deepEqual(consumePurchase(storage, path, '#cm-signed-in'), intent);
    assert.equal(consumePurchase(storage, path, '#cm-signed-in'), null);
    for (const hash of ['#cm-cancelled', '#cm-login-failed', '', '#cm-signed-in&buy=true']) {
        const cancelled = tab(intent);
        assert.equal(consumePurchase(cancelled, path, hash), null);
        assert.equal(consumePurchase(cancelled, path, '#cm-signed-in'), null);
    }
    for (const patch of [{ expires: Date.now() - 1 }, { expires: Infinity }, { path: '/en/' }, { requestId: 'fake' }])
        assert.throws(() => consumePurchase(tab({ ...intent, ...patch }), path, '#cm-signed-in'));
});

test('登录后的账号与原始请求 ID 绑定。报价、期限、购买资格有变时不得自动购买', () => {
    const intent = pending();
    for (const language of ['zh-CN', 'en', 'ja', 'es']) {
        assert.deepEqual(purchaseBody(intent, account, language), { ...offer, requestId: intent.requestId, uiLanguage: language, expectedUserId: user.id });
        const gift = { ...account, user: { ...user, plan: 'pro', canPurchase: true } };
        assert.equal(purchaseBody(intent, gift, language).expectedUserId, user.id);
    }
    assert.equal(purchaseBody(intent, { ...account, user: null }, 'en'), null);
    assert.equal(purchaseBody(intent, { ...account, user: { ...user, canPurchase: false } }, 'en'), null);
    assert.equal(purchaseBody({ ...intent, expires: 0 }, account, 'en'), null);
    for (const patch of [{ amount: 102 }, { contentVersion: 'next' }, { currency: 'CNY' }])
        assert.equal(purchaseBody(intent, { ...account, offers: [{ ...offer, expected: { ...offer.expected, ...patch } }] }, 'en'), null);
    for (const invalid of [[offer, offer], [{ ...offer, subscriptionTermsVersion: 'next' }], [{ ...offer, paymentChannel: 'alipay' }]])
        assert.throws(() => readAccount({ google: true, user, offers: invalid }));
});

test('四语页面保留下载，邮箱先于 Google，计费和条款先于购买动作，静态资源带版本', () => {
    const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    const keys = Object.keys(JSON.parse(read('locales/en.json')).account).sort();
    for (const language of ['zh-CN', 'en', 'ja', 'es']) {
        const copy = JSON.parse(read('locales/' + language + '.json'));
        assert.deepEqual(Object.keys(copy.account).sort(), keys);
        for (const page of ['index', 'pricing', 'downloads', 'welcome', 'updates', 'blog']) {
            const html = read(language + '/' + page + '.html');
            assert.match(html, /data-desktop-download-primary/);
            assert.match(html, /id="account-trigger"/);
            assert.match(html, /id="account-avatar"[^>]+aria-label=/);
            assert.doesNotMatch(html.match(/<div id="account-panel"[\s\S]*?<\/div>/)[0], /href=/);
            assert.match(html, /data-nav-page="pricing"/);
            assert.match(html, /id="account-title"[\s\S]*?data-key="account-enter-email"/);
            assert.match(html, /id="account-otp"[^>]*autocomplete="one-time-code"/);
            assert.doesNotMatch(html, /id="account-otp"[^>]*maxlength="6"/);
            assert.match(html, /id="account-email"[\s\S]*data-key="account-send"[\s\S]*id="account-google"/);
            assert.equal((html.match(/src="\/site-account.js\?v=[0-9a-f]+"/g) || []).length, 1);
            assert.match(html, /href="\/site-account.css\?v=[0-9a-f]+"/);
            if (page === 'pricing') {
                assert.match(html, /id="pro-renew"[\s\S]*id="pro-once"[\s\S]*data-key="pro-terms"[\s\S]*id="pro-buy"/);
                assert.ok(html.includes(copy.pricing['pro-renew']));
                assert.ok(html.includes(copy.pricing['pro-once']));
            } else assert.doesNotMatch(html, /id="pro-buy"/);
        }
    }
});

// 在页面脚本边界观察 HTTP、同标签跳转和按钮状态。不请求真实身份或支付服务。
import vm from 'node:vm';
const flush = () => new Promise(resolve => setImmediate(resolve));
async function page({ session = null, jar = { user: session }, BroadcastChannel, storage = new Map(), hash = '', price = offer, offers = [price], checkoutStatus = 200, holdCheckout } = {}) {
    const calls = [], visits = [], listeners = {};
    let changeMarket;
    const copy = JSON.parse(readFileSync(new URL('../locales/en.json', import.meta.url), 'utf8')).account;
    const controls = {};
    const el = id => controls[id] ??= {
        dataset: {}, firstElementChild: {}, lastElementChild: {}, value: '', disabled: false,
        get validity() { return { valid: id === 'account-otp' ? /^\d{6}$/.test(this.value) : /^.+@.+\..+$/.test(this.value) }; },
        children: [], setAttribute() {}, focus() {}, reset() {}, querySelector: el, showModal() { this.open = true; }, close() { this.open = false; }
    };
    el('site-account').dataset.messages = JSON.stringify(copy);
    el('account-otp').disabled = true;
    el('account-digits').children = Array.from({ length: 6 }, () => ({ classList: { toggle() {} } }));
    const location = new URL('http://localhost:5100/en/pricing' + hash);
    location.assign = url => visits.push(url);
    const fetch = async (url, options) => {
        const endpoint = url.slice(location.origin.length);
        const body = options.body && JSON.parse(options.body);
        calls.push({ url, endpoint, options, body });
        const result = data => ({ ok: true, json: async () => data });
        if (endpoint === '/web/account') return result({ user: jar.user, google: true, offers });
        if (endpoint === '/web/google') return result({ url: 'https://accounts.google.com/signin' });
        if (endpoint === '/web/email/sign-in') jar.user = user;
        if (endpoint === '/web/sign-out') jar.user = null;
        if (endpoint === '/web/checkout') {
            if (holdCheckout) await holdCheckout;
            if (checkoutStatus !== 200) return { ok: false, status: checkoutStatus };
            const selected = offers.find(item => item.paymentChannel === body.paymentChannel);
            return result({ url: location.origin + '/checkout#ticket=test..ticket', quote: selected.expected });
        }
        return result({ ok: true });
    };
    const context = {
        URL, location, fetch, AbortSignal, crypto: { randomUUID }, history: { replaceState() {} },
        document: { documentElement: { lang: 'en' }, body: { dataset: { page: 'pricing' } }, getElementById: el, querySelectorAll: () => [], addEventListener() {} },
        SiteI18n: { isCanonicalPath: () => true }, setTimeout() {}, clearTimeout() {},
        sessionStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) },
        window: { fetch, BroadcastChannel, addEventListener(key, fn) { listeners[key] = fn; }, ChatMemoPricing: { init: (_doc, _fetch, select) => { changeMarket = select; return rows => select(rows?.[0], rows?.[0]?.expected.market); } } }
    };
    vm.runInNewContext(readFileSync(new URL('../site-account.js', import.meta.url), 'utf8'), context);
    await flush();
    const submit = async () => { el('account-form').onsubmit({ preventDefault() {} }); await flush(); };
    return { el, calls, visits, storage, submit, listeners, changeMarket, orders: () => calls.filter(row => row.endpoint === '/web/checkout') };
}

test('邮箱和验证码按输入状态启用主按钮，六格共用一次输入，上一步不留旧验证码', async () => {
    const h = await page();
    await h.el('account-trigger').onclick();
    const email = h.el('account-email'), otp = h.el('account-otp'), primary = h.el('[type=submit]');
    const digits = () => h.el('account-digits').children.map(c => c.textContent).join('');
    assert.equal(primary.disabled, true);
    email.value = user.email;
    email.oninput();
    assert.equal(primary.disabled, false);
    await h.submit();
    assert.equal(primary.disabled, true);
    assert.equal(h.el('account-legal').hidden, true);
    otp.value = '12x';
    otp.oninput();
    assert.equal(digits(), '12');
    assert.equal(primary.disabled, true);
    for (const pasted of ['123456', ' 123456', '123 456', '123-456', '1234567']) {
        otp.value = pasted;
        otp.oninput();
        assert.equal(otp.value, '123456');
        assert.equal(digits(), '123456');
        assert.equal(primary.disabled, false);
    }
    h.el('account-back').onclick();
    assert.equal(digits(), '');
    assert.equal(h.el('account-sent').textContent, '');
    assert.equal(h.el('account-legal').hidden, false);
    assert.equal(email.value, user.email);
    assert.equal(h.orders().length, 0);
});

test('头像只显示邮箱首字母。退出后清空头像、邮箱，登录可再次使用', async () => {
    const h = await page({ session: user });
    assert.equal(h.el('account-avatar').textContent, 'T');
    assert.equal(h.el('account-avatar').hidden, false);
    assert.equal(h.el('account-address').textContent, user.email);
    await h.el('account-out').onclick();
    assert.equal(h.el('account-avatar').textContent, '');
    assert.equal(h.el('account-avatar').hidden, true);
    assert.equal(h.el('account-address').textContent, '');
    await h.el('account-trigger').onclick();
    assert.equal(h.el('account-dialog').open, true);
});

test('两个渠道都可用时，切换后只提交最后所选渠道的金额、币种和适用条款', async () => {
    const local = { paymentChannel: 'alipay', expected: { market: 'cn', currency: 'CNY', amount: 12345, contentVersion: 'catalog' } };
    for (const final of [local, offer]) {
        const h = await page({ session: user, offers: [offer, local] });
        h.changeMarket(local, 'cn');
        if (final === offer) h.changeMarket(offer, 'global');
        assert.equal(h.orders().length, 0);
        await h.el('pro-buy').onclick();
        assert.equal(h.orders().length, 1);
        const { body } = h.orders()[0];
        assert.equal(body.paymentChannel, final.paymentChannel);
        assert.deepEqual(body.expected, final.expected);
        assert.equal(body.subscriptionTermsVersion, final.subscriptionTermsVersion);
        assert.equal(h.visits.length, 1);
    }
});

test('查看未开放的渠道只展示价格和计费规则，不触发登录或沿用另一渠道下单', async () => {
    for (const session of [null, user]) {
        const h = await page({ session });
        h.changeMarket(undefined, 'cn');
        assert.equal(h.el('pro-purchase').hidden, false);
        assert.equal(h.el('pro-once').hidden, false);
        assert.equal(h.el('pro-renew').hidden, true);
        assert.equal(h.el('pro-unavailable').hidden, false);
        assert.equal(h.el('pro-buy').disabled, true);
        await h.el('pro-buy').onclick();
        assert.ok(!h.el('account-dialog').open);
        assert.equal(h.orders().length, 0);
        h.changeMarket(offer, 'global');
        assert.equal(h.el('pro-unavailable').hidden, true);
        assert.equal(h.el('pro-once').hidden, true);
        assert.equal(h.el('pro-renew').hidden, false);
        assert.equal(h.el('pro-buy').disabled, false);
        await h.el('pro-buy').onclick();
        assert.equal(h.orders().length, Number(!!session));
        if (session) assert.deepEqual(h.orders()[0].body.expected, offer.expected);
        else assert.equal(h.el('account-dialog').open, true);
    }
});

test('邮箱登录留原页，主动购买登录后直达一次收银台，所有请求只用 Cookie', async () => {
    for (const buy of [false, true]) {
        const h = await page();
        await h.el(buy ? 'pro-buy' : 'account-trigger').onclick();
        assert.equal(h.el('account-dialog').open, true);
        h.el('account-email').value = user.email;
        await h.submit();
        assert.equal(h.el('account-otp').disabled, false);
        h.el('account-otp').value = '000000';
        await h.submit();
        assert.equal(h.el('account-address').textContent, user.email);
        assert.equal(h.orders().length, Number(buy));
        assert.equal(h.visits.length, Number(buy));
        assert.equal(h.storage.size, 0);
        for (const { options, url } of h.calls) {
            assert.ok(url.startsWith('http://localhost:5100/web/'));
            assert.equal(options.credentials, 'include');
            assert.equal(options.redirect, 'error');
            assert.equal(options.cache, 'no-store');
            assert.equal(options.headers?.authorization, undefined);
        }
        if (!buy) {
            await h.el('account-out').onclick();
            assert.equal(h.el('account-address').textContent, '');
        }
    }
});

test('同站其他标签页重读登录状态，退出清掉菜单和迟到的付款跳转，通知不携带账号', async () => {
    const tabs = [], notifications = [];
    class BroadcastChannel {
        constructor(name) { this.name = name; tabs.push(this); }
        postMessage(data) {
            notifications.push(data);
            for (const tab of tabs) if (this !== tab && this.name === tab.name) tab.onmessage?.({ data });
        }
    }
    const browser = { jar: { user: null }, BroadcastChannel };
    let release;
    const first = await page({ ...browser, holdCheckout: new Promise(resolve => { release = resolve; }) });
    const second = await page(browser);
    await first.el('pro-buy').onclick();
    await second.el('account-trigger').onclick();
    second.el('account-email').value = user.email;
    await second.submit();
    second.el('account-otp').value = '000000';
    await second.submit();
    assert.equal(first.el('account-address').textContent, user.email);
    assert.equal(first.el('account-dialog').open, false);
    assert.equal(first.orders().length, 0);
    const checkout = first.el('pro-buy').onclick();
    await flush();
    await second.el('account-out').onclick();
    assert.equal(first.el('account-address').textContent, '');
    assert.equal(first.el('account-panel').hidden, true);
    release();
    await checkout;
    assert.equal(first.orders().length, 1);
    assert.deepEqual(first.visits, []);
    browser.jar.user = user;
    await page({ ...browser, hash: '#cm-signed-in' });
    assert.equal(first.el('account-address').textContent, user.email);
    assert.deepEqual(notifications, [null, null, null]);
});

test('主动从导航登录会清除上次未完成的购买，Google 回站不会自动下单', async () => {
    const h = await page();
    h.storage.set('cm.pendingPurchase', JSON.stringify(pending()));
    await h.el('account-trigger').onclick();
    await h.el('account-google').onclick();
    assert.equal(h.storage.size, 0);
    const returned = await page({ session: user, storage: h.storage, hash: '#cm-signed-in' });
    assert.equal(returned.orders().length, 0);
});

test('Google 登录仅在本标签明确购买后继续，回站不重放，不携带身份或登录态', async () => {
    const h = await page();
    await h.el('pro-buy').onclick();
    await h.el('account-google').onclick();
    assert.deepEqual(h.visits, ['https://accounts.google.com/signin']);
    const saved = JSON.parse([...h.storage.values()][0]);
    assert.deepEqual(Object.keys(saved).sort(), ['expires', 'offer', 'path', 'requestId']);
    assert.deepEqual(saved.offer, offer);
    const returned = { session: user, storage: h.storage, hash: '#cm-signed-in' };
    const changed = await page({ ...returned, storage: new Map(h.storage), price: { ...offer, expected: { ...offer.expected, amount: 220 } } });
    assert.equal(changed.orders().length, 0);
    const ok = await page(returned);
    assert.equal(ok.orders().length, 1);
    assert.equal(ok.orders()[0].body.requestId, saved.requestId);
    assert.equal(ok.orders()[0].body.expectedUserId, user.id);
    assert.deepEqual(ok.visits, ['http://localhost:5100/checkout#ticket=test..ticket']);
    assert.equal(h.storage.size, 0);
    assert.equal((await page(returned)).orders().length, 0);
});

test('后退恢复页面时不沿用上次失败的购买请求，重新点击才发送新请求', async () => {
    const h = await page({ session: user, checkoutStatus: 503 });
    await h.el('pro-buy').onclick();
    h.listeners.pageshow({ persisted: true });
    await flush();
    assert.equal(h.orders().length, 1);
    await h.el('pro-buy').onclick();
    const [first, next] = h.orders();
    assert.notEqual(first.body.requestId, next.body.requestId);
});

test('已购不重购，双击只发一次；冲突刷新后停留原页，网络失败重试复用请求 ID', async () => {
    const paid = await page({ session: { ...user, plan: 'pro', currentContinuousEnd: 1800000000, canPurchase: false } });
    assert.equal(paid.el('pro-buy').disabled, true);
    await paid.el('pro-buy').onclick();
    assert.equal(paid.orders().length, 0);
    for (const status of [401, 403, 409, 429, 503]) {
        const h = await page({ session: user, checkoutStatus: status });
        const click = h.el('pro-buy').onclick;
        await Promise.all([click(), click()]);
        assert.equal(h.orders().length, 1);
        assert.equal(h.calls.at(-1).endpoint, '/web/account');
        assert.equal(h.visits.length, 0);
        assert.equal(h.el('pro-buy').disabled, false);
        await click();
        const [first, second] = h.orders();
        assert.equal(first.body.requestId === second.body.requestId, status === 503 || status === 429);
    }
});
