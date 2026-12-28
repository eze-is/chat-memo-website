import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import vm from 'node:vm';

const { apiOrigin, safeDestination, readAccount } = createRequire(import.meta.url)('../site-account.js');
const api = 'https://api.chatmemo.ai';
const offer = { paymentChannel: 'creem', expected: { market: 'global', currency: 'USD', amount: 100, contentVersion: 'qa' }, subscriptionTermsVersion: 'creem-annual-v1' };
const user = { id: 'test-user', email: 'test@example.test', plan: 'free', currentContinuousEnd: null, canPurchase: true };
const local = { paymentChannel: 'alipay', expected: { market: 'cn', currency: 'CNY', amount: 12345, contentVersion: 'catalog' } };
const locales = ['zh-CN', 'en', 'ja', 'es'];
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const messages = language => JSON.parse(read('locales/' + language + '.json')).account;
const pricing = createRequire(import.meta.url)('../pricing-region.js');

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

test('异常报价不能用于下单，仍可读取身份和其他渠道的正常报价', () => {
    for (const offers of [[offer, offer], [null], [{ paymentChannel: 'next' }], [{ ...offer, subscriptionTermsVersion: 'next' }], [{ ...offer, paymentChannel: 'alipay' }],
        [{ ...local, subscriptionTermsVersion: 'creem-annual-v1' }],
        ...[{ amount: 0 }, { amount: 1.5 }, { currency: 'CNY' }, { market: 'cn' }, { contentVersion: '' }]
            .map(patch => [{ ...offer, expected: { ...offer.expected, ...patch } }])]) {
        const result = readAccount({ google: true, user, offers });
        assert.deepEqual(result.offers, []);
        assert.deepEqual(result.user, user);
    }
    const mixed = [local, { ...offer, subscriptionTermsVersion: 'next' }, { paymentChannel: 'new' }];
    assert.deepEqual(readAccount({ google: true, user, offers: mixed }).offers, [local]);
    assert.deepEqual(readAccount({ google: true, user, offers: [local, offer, offer] }).offers, [local]);
    assert.throws(() => readAccount({ google: true, user: {}, offers: [local] }));
    assert.throws(() => readAccount({ google: true, user, offers: null }));
});

test('四语仅定价页装配账号通栏、登录框及版本化脚本，导航保留下载和定价入口', () => {
    const keys = Object.keys(messages('en')).sort();
    for (const language of locales) {
        const copy = messages(language);
        assert.deepEqual(Object.keys(copy).sort(), keys);
        for (const key of ['validity', 'until', 'noPro', 'unknownPlan', 'unknownPeriod', 'invalidEmail', 'buyAnnual',
            'annualPurchased', 'activePlan', 'eligibilityUnknown', 'purchaseClosed', 'channelUnavailable', 'paidRemaining', 'orderInProgress'])
            assert.ok(copy[key]?.trim(), language + ' ' + key);
        for (const page of ['index', 'pricing', 'downloads', 'welcome', 'updates', 'blog']) {
            const html = read(language + '/' + page + '.html');
            assert.match(html, /data-desktop-download-primary/);
            assert.match(html, /data-nav-page="pricing"/);
            assert.doesNotMatch(html, /id="(?:site-account|account-trigger|account-panel|account-avatar)"/);
            if (page !== 'pricing') {
                assert.doesNotMatch(html, /id="(?:account-dialog|account-strip|pro-buy)"|\/site-account\.(?:js|css)|data-early-pricing/);
                continue;
            }
            assert.match(html, /<meta charset="utf-8"><script data-early-pricing=/);
            assert.equal(html.match(/data-early-pricing/g).length, 1);
            assert.doesNotMatch(html, /<link[^>]+rel="preconnect"[^>]+api\.chatmemo\.ai/);
            assert.match(html, /class="plan-card plan-pro"[\s\S]*data-price-market="global"[\s\S]*id="pro-buy"[\s\S]*id="account-strip"[^>]*data-messages=/);
            assert.match(html, /id="lookup-login"[^>]*aria-controls="account-dialog"/);
            assert.match(html, /id="member-email"[\s\S]*id="entitlement"[\s\S]*id="start"><time[\s\S]*id="until"[\s\S]*id="logout"/);
            assert.match(html, /id="account-title"[\s\S]*?data-key="account-enter-email"/);
            assert.match(html, /id="account-otp"[^>]*autocomplete="one-time-code"/);
            assert.doesNotMatch(html, /id="account-otp"[^>]*maxlength="6"/);
            assert.match(html, /id="account-email"[^>]*autocomplete="email"[\s\S]*data-key="account-send"[\s\S]*id="account-google"/);
            assert.equal((html.match(/src="\/site-account.js\?v=[0-9a-f]+"/g) || []).length, 1);
            assert.match(html, /href="\/site-account.css\?v=[0-9a-f]+"/);
        }
    }
});

const flush = () => new Promise(resolve => setImmediate(resolve));
async function page(options = {}) {
    const { session = null, jar = { user: session }, BroadcastChannel, storage = new Map(), hash = '', language = 'en' } = options;
    const calls = [], visits = [], ids = [], scrolls = [], listeners = {};
    const copy = messages(language);
    const controls = {}, timers = new Map();
    let focus, now = Date.now();
    const el = id => controls[id] ??= {
        dataset: {}, firstElementChild: {}, lastElementChild: {}, value: '', disabled: false, attributes: {}, textContent: '',
        get validity() { return { valid: id === 'account-otp' ? /^\d{6}$/.test(this.value) : /^.+@.+\..+$/.test(this.value) }; },
        children: [], setAttribute(k, v) { this.attributes[k] = v; }, removeAttribute(k) { delete this.attributes[k]; },
        focus() { if (!this.disabled && !this.hidden) focus = id; },
        reset() { el('account-email').value = el('account-otp').value = ''; },
        replaceChildren(...parts) { this.textContent = parts.join(''); },
        querySelector: el, showModal() { this.open = true; }, close() { this.open = false; },
        addEventListener(key, handler) { this['on' + key] = handler; },
        getBoundingClientRect() { return { top: 250, bottom: 840 }; },
        scrollIntoView() { scrolls.push(id); }
    };
    el('account-strip').dataset.messages = JSON.stringify(copy);
    el('account-strip').hidden = el('pro-purchase').hidden = true;
    el('account-title').firstElementChild.textContent = 'Email';
    el('account-title').lastElementChild.textContent = 'Code';
    el('account-otp').disabled = true;
    el('account-digits').children = Array.from({ length: 6 }, () => ({ classList: { toggle() {} } }));
    const channels = ['cn', 'global'].map(market => {
        const button = el(market);
        button.dataset.paymentChannel = market;
        return button;
    });
    const prices = channels.map(({ dataset: { paymentChannel: market } }) => {
        const row = el('price-' + market);
        row.dataset.priceMarket = market;
        row.querySelector = key => el(market + key);
        row.querySelector('.price-amount').textContent = market === 'cn' ? 'CNY 99' : 'US$49';
        return row;
    });
    const price = el('[data-region-price]');
    price.querySelectorAll = () => prices;
    const links = [], traces = [];
    const path = '/' + language + '/pricing';
    const location = new URL((options.origin ?? 'http://localhost:5100') + (options.path ?? path) + hash);
    location.assign = url => visits.push(url);
    const fetch = async (url, init) => {
        if (url === '/cdn-cgi/trace') {
            traces.push(init);
            return { ok: true, text: async () => 'loc=US' };
        }
        const endpoint = new URL(url).pathname;
        const body = init.body && JSON.parse(init.body);
        calls.push({ url, endpoint, options: init, body });
        const result = data => ({ ok: true, json: async () => data });
        const offers = options.offers ?? [offer];
        const currentUser = jar.user;
        if (options.hold?.[endpoint]) await options.hold[endpoint];
        if (options.status?.[endpoint]) return { ok: false, status: options.status[endpoint], json: async () => ({ error: options.error }) };
        if (endpoint === '/web/account') return result({ user: currentUser, google: options.google ?? true, offers });
        if (endpoint === '/web/google') return result({ url: 'https://accounts.google.com/signin' });
        if (endpoint === '/web/email/sign-in') jar.user = 'returnedUser' in options ? options.returnedUser : user;
        if (endpoint === '/web/sign-out') jar.user = null;
        if (endpoint === '/web/checkout') {
            const selected = offers.find(item => item.paymentChannel === body.paymentChannel);
            return result({ url: options.target ?? location.origin + '/checkout#ticket=test..ticket', quote: options.quote ?? selected.expected });
        }
        return result({ ok: true });
    };
    const context = {
        URL, location, fetch, AbortSignal, AbortController, Date: class extends Date { static now() { return now; } },
        crypto: { randomUUID() { const id = randomUUID(); ids.push(id); return id; } },
        history: { replaceState(_state, _title, path) { location.href = new URL(path, location).href; } },
        document: {
            hidden: false, hasFocus: () => true, addEventListener(key, fn) { listeners[key] = fn; },
            documentElement: { lang: language }, getElementById: el, createElement: tag => tag === 'link' ? {} : '', querySelector: el,
            head: { appendChild(link) { links.push(link); } },
            querySelectorAll: selector => selector === '[data-payment-channel]' ? channels : []
        },
        SiteI18n: { isCanonicalPath: page => page === 'pricing' && location.pathname === path }, setTimeout(fn, ms) { timers.set(fn, now + ms); return fn; },
        clearTimeout(fn) { timers.delete(fn); },
        sessionStorage: {
            getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k)
        },
        window: {
            fetch, BroadcastChannel, addEventListener(key, fn) { listeners[key] = fn; }, ChatMemoPricing: pricing,
            removeEventListener(key, fn) { if (listeners[key] === fn) delete listeners[key]; },
            innerHeight: 700, innerWidth: 1024, requestAnimationFrame: queueMicrotask, scrollBy: (_x, y) => scrolls.push(y)
        }
    };
    if (!options.skipHead) {
        const html = read(language + '/pricing.html');
        const script = html.match(/<script data-early-pricing="">([\s\S]*?)<\/script>/)[1];
        vm.runInNewContext(script, context);
        if (options.beforeInit) await options.beforeInit({ calls, links, traces, listeners });
    }
    const early = context.window.ChatMemoPricingStart;
    vm.runInNewContext(read('site-account.js'), context);
    assert.equal(context.window.ChatMemoPricingStart, undefined);
    assert.equal(early?.account, undefined);
    await flush();
    const submit = async () => { await el('account-form').onsubmit({ preventDefault() {} }); await flush(); };
    const input = (id, value) => { el(id).value = value; el(id).oninput(); };
    const click = id => el(id).onclick();
    const signIn = async source => {
        await click(source);
        input('account-email', user.email);
        await submit();
        input('account-otp', '123456');
        await submit();
    };
    return {
        el, input, click, submit, signIn, calls, links, traces, ids, visits, storage, listeners, scrolls, copy, location,
        active: () => focus, market: () => price.dataset.market, advance(ms) {
            now += ms;
            for (const [fn, due] of timers) if (due <= now) { timers.delete(fn); fn(); }
        },
        orders: () => calls.filter(row => row.endpoint === '/web/checkout'),
        reads: () => calls.filter(row => row.endpoint === '/web/account').length,
        hide(hidden) { context.document.hidden = hidden; listeners.visibilitychange(); }
    };
}

test('规范四语定价页在 head 同时启动账号和所需的地区读取，延迟脚本只消费一次', async () => {
    assert.doesNotMatch(read('pricing.html'), /data-early-pricing|\/web\/account/);
    for (const language of locales) {
        const gate = Promise.withResolvers();
        const h = await page({ language, session: user, offers: [local, offer], hold: { '/web/account': gate.promise },
            beforeInit({ calls, traces }) {
                assert.equal(calls.length, 1);
                assert.equal(traces.length, Number(language !== 'zh-CN'));
                if (traces.length) {
                    assert.equal(traces[0].credentials, 'omit');
                    assert.equal(traces[0].cache, 'no-store');
                }
            } });
        assert.equal(h.reads(), 1);
        assert.equal(h.el('pro-buy').disabled, true);
        assert.equal(h.market(), undefined);
        gate.resolve();
        await flush();
        assert.equal(h.el('member-email').textContent, user.email);
        assert.equal(h.market(), language === 'zh-CN' ? 'cn' : 'global');
        assert.equal(h.reads(), 1);
        assert.equal(h.traces.length, Number(language !== 'zh-CN'));
    }
});

test('建连与首屏 GET 严格使用相同来源，预览域、未知来源和非规范路径均跳过', async () => {
    for (const origin of ['https://chatmemo.ai', 'https://www.chatmemo.ai', 'http://localhost:5100',
        'http://127.0.0.1:6100', 'https://[::1]:7443']) {
        const target = origin.endsWith('chatmemo.ai') ? api : origin;
        const h = await page({ origin, beforeInit: flush });
        assert.deepEqual(h.links, [{ rel: 'preconnect', href: target, crossOrigin: 'use-credentials' }]);
        assert.equal(h.calls.length, 1);
        const [{ url, options }] = h.calls;
        assert.equal(url, target + '/web/account');
        assert.equal(options.method, 'GET');
        assert.equal(options.credentials, 'include');
        assert.equal(options.redirect, 'error');
        assert.equal(options.cache, 'no-store');
        assert.ok(options.signal instanceof AbortSignal);
    }
    for (const origin of ['http://chatmemo.ai', 'https://chatmemo.ai:8443', 'https://chatmemo.ai.example.test',
        'https://example.pages.dev', 'https://localhost.example.test', 'ftp://localhost']) {
        const h = await page({ origin });
        assert.deepEqual([h.links, h.calls, h.traces], [[], [], []]);
    }
    for (const path of ['/pricing', '/en/pricing.html', '/en/pricing/', '/en/downloads']) {
        const h = await page({ path });
        assert.deepEqual([h.links, h.calls, h.traces], [[], [], []]);
    }
});

test('提前请求已失败也不自动重发，手动重试可恢复，缺少提前脚本时仍只读一次', async () => {
    const hold = { '/web/account': Promise.reject(new Error('offline')) };
    const h = await page({ hold, session: user, beforeInit: flush });
    assert.equal(h.reads(), 1);
    assert.equal(h.el('account-notice').textContent, h.copy.retry);
    delete hold['/web/account'];
    await h.click('lookup-login');
    assert.equal(h.reads(), 2);
    assert.equal(h.el('member-email').textContent, user.email);
    assert.equal((await page({ skipHead: true })).reads(), 1);
});

test('延迟脚本执行前的换号通知或 pagehide 使提前请求失效', async () => {
    for (const event of ['message', 'pagehide']) {
        let channel;
        class BroadcastChannel { constructor() { channel = this; } }
        const jar = { user };
        const h = await page({ jar, BroadcastChannel, async beforeInit({ listeners }) {
            await flush();
            jar.user = null;
            if (event === 'message') channel.onmessage();
            else listeners.pagehide({ persisted: true });
        } });
        assert.equal(h.reads(), 2);
        assert.equal(h.el('member-email').textContent, '');
        assert.equal(h.el('lookup-login').disabled, false);
    }
});

test('首屏请求未完成时进入往返缓存或跨标签换号，旧响应晚到不能覆盖新身份', async () => {
    for (const event of ['message', 'bfcache']) {
        const gate = Promise.withResolvers();
        const hold = { '/web/account': gate.promise }, jar = { user };
        let channel;
        class BroadcastChannel { constructor() { channel = this; } }
        const h = await page({ hold, jar, BroadcastChannel });
        assert.equal(h.reads(), 1);
        delete hold['/web/account'];
        jar.user = { ...user, id: 'new', email: 'new@example.test' };
        if (event === 'message') channel.onmessage();
        else {
            h.listeners.pagehide({ persisted: true });
            h.hide(true);
            h.hide(false);
            h.listeners.pageshow({ persisted: true });
            h.listeners.focus();
        }
        await flush();
        assert.equal(h.el('member-email').textContent, jar.user.email);
        gate.resolve();
        await flush();
        assert.equal(h.reads(), 2);
        assert.equal(h.el('member-email').textContent, jar.user.email);
    }
});

test('无效邮箱不发送，验证码只保留六位数字，上一步保留邮箱并清除验证码和错误', async () => {
    const h = await page();
    await h.click('lookup-login');
    const email = h.el('account-email'), otp = h.el('account-otp'), primary = h.el('[type=submit]');
    const digits = () => h.el('account-digits').children.map(c => c.textContent).join('');
    assert.equal(h.active(), 'account-email');
    assert.equal(h.el('account-dialog').attributes['aria-label'], 'Email');
    assert.equal(primary.disabled, true);
    h.input('account-email', 'test@example');
    email.onblur({ relatedTarget: h.el('account-google') });
    assert.equal(h.el('account-error').textContent, '');
    email.onblur({ relatedTarget: null });
    assert.equal(h.el('account-error').textContent, h.copy.invalidEmail);
    assert.equal(email.attributes['aria-invalid'], 'true');
    await h.submit();
    assert.equal(h.calls.length, 1);
    h.input('account-email', user.email);
    assert.equal(email.attributes['aria-invalid'], undefined);
    assert.equal(primary.disabled, false);
    await h.submit();
    assert.equal(h.active(), 'account-otp');
    assert.equal(h.el('account-dialog').attributes['aria-label'], 'Code');
    assert.equal(primary.disabled, true);
    assert.equal(h.el('account-legal').hidden, true);
    assert.equal(h.el('account-social').hidden, true);
    assert.equal(h.el('account-resend').disabled, true);
    h.input('account-otp', '12x');
    assert.equal(digits(), '12');
    assert.equal(primary.disabled, true);
    await h.submit();
    assert.equal(h.calls.length, 2);
    for (const pasted of ['123456', ' 123456', '123 456', '123-456', '1234567']) {
        h.input('account-otp', pasted);
        assert.equal(otp.value, '123456');
        assert.equal(digits(), '123456');
        assert.equal(primary.disabled, false);
    }
    h.click('account-back');
    assert.equal(digits(), '');
    assert.equal(h.el('account-sent').textContent, '');
    assert.equal(h.el('account-legal').hidden, false);
    assert.equal(h.el('account-social').hidden, false);
    assert.equal(email.value, user.email);
    assert.equal(h.active(), 'account-email');
    assert.equal(h.orders().length, 0);
});

test('服务拒绝地址或验证码后保留当前步骤，修正后可继续登录', async () => {
    const status = { '/web/email/send': 400, '/web/email/sign-in': 401 };
    const h = await page({ status });
    await h.click('lookup-login');
    h.input('account-email', user.email);
    await h.submit();
    assert.equal(h.el('account-error').textContent, h.copy.invalidEmail);
    delete status['/web/email/send'];
    await h.submit();
    h.input('account-otp', '123456');
    await h.submit();
    assert.equal(h.el('account-error').textContent, h.copy.invalid);
    assert.equal(h.el('account-otp').value, '');
    assert.equal(h.el('account-otp').attributes['aria-invalid'], 'true');
    assert.equal(h.active(), 'account-otp');
    delete status['/web/email/sign-in'];
    h.input('account-otp', '654321');
    await h.submit();
    assert.equal(h.el('account-dialog').open, false);
    assert.equal(h.el('member-email').textContent, user.email);
    assert.deepEqual(h.ids, []);
});

test('关闭或 Escape 回到打开对话框的按钮，取消后迟到的 Google 回应不跳转', async () => {
    const { promise, resolve } = Promise.withResolvers();
    const h = await page({ hold: { '/web/google': promise } });
    h.click('lookup-login');
    h.input('account-email', user.email);
    h.el('account-dialog').oncancel({ preventDefault() {} });
    assert.equal(h.active(), 'lookup-login');
    assert.equal(h.el('account-email').value, '');
    h.click('pro-buy');
    const request = h.click('account-google');
    h.click('account-close');
    resolve();
    await request;
    assert.equal(h.active(), 'pro-buy');
    assert.deepEqual(h.visits, []);
    assert.deepEqual(h.ids, []);
});

test('授权或收银台跳转中止后可继续操作，重试复用当前购买请求', async () => {
    const auth = await page();
    auth.click('lookup-login');
    await auth.click('account-google');
    auth.click('account-close');
    assert.equal(auth.el('lookup-login').disabled, false);
    await auth.signIn('lookup-login');
    assert.equal(auth.el('member-email').textContent, user.email);
    const sale = await page({ session: user });
    await sale.click('pro-buy');
    for (const id of ['pro-buy', 'logout', 'cn', 'global']) assert.equal(sale.el(id).disabled, false);
    await sale.click('pro-buy');
    assert.equal(sale.orders().length, 2);
    assert.equal(sale.orders()[1].body.requestId, sale.orders()[0].body.requestId);
    await sale.click('logout');
    assert.equal(sale.el('member-email').textContent, '');
});

test('验码通过后若未建立会话，提示登录未完成且不跳收银台', async () => {
    const h = await page({ returnedUser: null });
    await h.signIn('lookup-login');
    assert.equal(h.el('account-notice').textContent, h.copy.failed);
    assert.equal(h.el('lookup-login').disabled, false);
    assert.deepEqual(h.ids, []);
});

test('取消发送后重新打开，旧验证码请求的成功或失败都不改变新邮箱步骤', async () => {
    for (const status of [0, 400]) {
        const { promise, resolve } = Promise.withResolvers();
        const h = await page({ hold: { '/web/email/send': promise }, status: { '/web/email/send': status } });
        h.click('lookup-login');
        h.input('account-email', user.email);
        const first = h.submit();
        h.click('account-close');
        h.click('pro-buy');
        h.input('account-email', 'other@example.test');
        resolve();
        await first;
        assert.equal(h.el('account-email').value, 'other@example.test');
        assert.equal(h.el('account-otp').disabled, true);
        assert.equal(h.el('account-error').textContent, '');
        assert.equal(h.el('[type=submit]').disabled, false);
    }
});

test('登录后显示本机日期和首字母，旧接口只有截止日时隐藏起始日，退出清空身份与日期', async () => {
    const from = new Date(2026, 11, 19, 1), until = new Date(2027, 11, 19, 1);
    const paid = { ...user, plan: 'pro', currentStart: from.getTime() / 1000, currentContinuousEnd: until.getTime() / 1000, canPurchase: false };
    for (const language of locales) {
        const h = await page({ session: paid, language });
        assert.equal(h.el('letter').textContent, 'T');
        assert.equal(h.el('member-email').textContent, user.email);
        assert.equal(h.el('guest-identity').hidden, true);
        assert.equal(h.el('entitlement').hidden, false);
        assert.equal(h.el('validity-label').textContent, h.copy.validity);
        assert.equal(h.el('time').dateTime, '2026-12-19');
        assert.equal(h.el('until').dateTime, '2027-12-19');
        assert.equal(h.el('until').textContent, language === 'zh-CN' ? '2027.12.19'
            : until.toLocaleDateString(language, { year: 'numeric', month: '2-digit', day: '2-digit' }));
        assert.equal(h.el('pro-buy').textContent, h.copy.activePlan);
        assert.equal(h.el('pro-buy').disabled, true);
        h.click('pro-buy');
        assert.deepEqual(h.ids, []);
        assert.deepEqual(h.scrolls, []);
        await h.click('logout');
        await flush();
        assert.equal(h.el('member-email').textContent, '');
        assert.equal(h.el('letter').textContent, '');
        assert.equal(h.el('entitlement').hidden, true);
        assert.equal(h.el('until').textContent, '');
        assert.equal(h.active(), 'lookup-login');
    }
    const h = await page({ session: { ...paid, currentStart: undefined } });
    assert.equal(h.el('start').hidden, true);
    assert.equal(h.el('validity-label').textContent, h.copy.until);
    assert.equal(h.el('until').dateTime, '2027-12-19');
});

test('未开通、已购日期未知、赠送 Pro、资格待确认、无报价时，按钮按账号和报价决定', async () => {
    const pro = { ...user, plan: 'pro', currentContinuousEnd: 1900000000 };
    for (const [session, offers, label, status, canBuy] of [
        [user, [offer], 'buyAnnual', 'noPro', true],
        [{ ...user, canPurchase: false }, [offer], 'annualPurchased', 'unknownPeriod', false],
        [{ ...pro, currentContinuousEnd: null, canPurchase: false }, [], 'annualPurchased', 'unknownPeriod', false],
        [pro, [offer], 'buyAnnual', null, true],
        [{ ...user, canPurchase: null }, [offer], 'eligibilityUnknown', 'unknownPlan', false],
        [{ ...user, canPurchase: undefined }, [offer], 'eligibilityUnknown', 'unknownPlan', false],
        [user, [], 'purchaseClosed', 'noPro', false],
        [null, [], 'purchaseClosed', null, false]
    ]) {
        const h = await page({ session, offers });
        assert.equal(h.el('pro-purchase').hidden, false);
        assert.equal(h.el('account-strip').hidden, false);
        assert.equal(h.el('pro-buy').textContent, h.copy[label]);
        assert.equal(h.el('pro-buy').disabled, !canBuy);
        if (status) assert.equal(h.el('unopened').textContent, h.copy[status]);
        if (session === pro) assert.equal(h.el('access').hidden, false);
        await h.click('pro-buy');
        assert.equal(h.orders().length, Number(canBuy));
        assert.equal(h.ids.length, Number(canBuy));
        assert.ok(!h.el('account-dialog').open);
    }
});

test('接口不可用时保留公开价格，不把权益显示为免费或过期，登录入口可重读真实账号', async () => {
    const status = { '/web/account': 503 };
    const h = await page({ session: user, status });
    assert.equal(h.market(), 'global');
    assert.equal(h.el('global.price-amount').textContent, 'US$49');
    assert.equal(h.el('pro-buy').textContent, h.copy.eligibilityUnknown);
    assert.equal(h.el('pro-buy').disabled, true);
    assert.equal(h.el('entitlement').hidden, true);
    assert.equal(h.el('account-notice').textContent, h.copy.retry);
    delete status['/web/account'];
    await h.click('lookup-login');
    assert.equal(h.el('member-email').textContent, user.email);
    assert.equal(h.el('global.price-amount').textContent, 'US$1');
    assert.equal(h.el('pro-buy').disabled, false);
    assert.deepEqual(h.ids, []);
});

test('付款渠道可切换，未开放的渠道不触发登录，也不沿用另一渠道的报价', async () => {
    for (const session of [null, user]) {
        const h = await page({ session });
        h.click('cn');
        assert.equal(h.market(), 'cn');
        assert.equal(h.el('cn.price-amount').textContent, 'CNY 99');
        assert.equal(h.el('pro-buy').textContent, h.copy.channelUnavailable);
        assert.equal(h.el('pro-buy').disabled, true);
        h.click('pro-buy');
        assert.ok(!h.el('account-dialog').open);
        assert.deepEqual(h.ids, []);
        h.click('global');
        assert.equal(h.el('pro-buy').textContent, h.copy.buyAnnual);
        assert.equal(h.el('pro-buy').disabled, false);
        await h.click('pro-buy');
        assert.equal(h.orders().length, Number(!!session));
        if (!session) assert.equal(h.el('account-dialog').open, true);
    }
});

test('四语邮箱登录无论从哪进入都只更新账号，登录后主动点购买才创建请求，身份只用 Cookie', async () => {
    for (const language of locales) for (const source of ['lookup-login', 'pro-buy']) {
        const h = await page({ language, offers: [local, offer] });
        const final = language === 'zh-CN' ? offer : local;
        h.click(final.expected.market);
        await h.signIn(source);
        assert.equal(h.el('member-email').textContent, user.email);
        assert.equal(h.el('account-dialog').open, false);
        assert.equal(h.active(), 'account-strip');
        assert.equal(h.scrolls.length, 1);
        assert.equal(h.market(), final.expected.market);
        assert.equal(h.storage.size, 0);
        assert.deepEqual(h.ids, []);
        assert.deepEqual(h.visits, []);
        assert.equal(h.orders().length, 0);
        await h.click('pro-buy');
        assert.equal(h.ids.length, 1);
        assert.deepEqual(h.orders()[0].body, { ...final, requestId: h.ids[0], uiLanguage: language, expectedUserId: user.id });
        assert.deepEqual(h.visits, ['http://localhost:5100/checkout#ticket=test..ticket']);
        for (const { options, url } of h.calls) {
            assert.ok(url.startsWith('http://localhost:5100/web/'));
            assert.equal(options.credentials, 'include');
            assert.equal(options.redirect, 'error');
            assert.equal(options.cache, 'no-store');
            assert.equal(options.headers?.authorization, undefined);
        }
    }
});

test('Google 只保留所选渠道，回站、取消、重放片段都不会创建订单', async () => {
    for (const source of ['lookup-login', 'pro-buy']) {
        const h = await page({ offers: [local, offer] });
        h.click('cn');
        h.click(source);
        await h.click('account-google');
        assert.deepEqual(h.visits, ['https://accounts.google.com/signin']);
        assert.deepEqual([...h.storage.values()], ['cn']);
        assert.deepEqual(h.calls.at(-1).body, { returnTo: '/en/pricing' });
        assert.deepEqual(h.ids, []);
        for (const hash of ['#cm-signed-in', '#cm-cancelled', '#cm-login-failed']) {
            const storage = new Map(h.storage);
            const session = hash === '#cm-signed-in' ? user : null;
            const returned = await page({ session, storage, hash, offers: [local, offer] });
            assert.equal(returned.market(), 'cn');
            assert.equal(returned.location.hash, '');
            assert.equal(storage.size, 0);
            assert.equal(returned.scrolls.length, Number(!!session));
            assert.equal(returned.orders().length, 0);
            assert.deepEqual(returned.ids, []);
            assert.deepEqual(returned.visits, []);
            if (session) {
                await returned.click('pro-buy');
                assert.deepEqual(returned.orders()[0].body.expected, local.expected);
            } else assert.equal(returned.el('account-notice').textContent,
                hash === '#cm-cancelled' ? h.copy.cancelled : h.copy.failed);
        }
    }
    const storage = new Map([['cm.pendingPurchase', JSON.stringify({
        requestId: randomUUID(), expires: Date.now() + 60000, path: '/en/pricing', offer
    })]]);
    const replay = await page({ session: user, storage, hash: '#cm-signed-in' });
    assert.deepEqual(replay.ids, []);
    assert.equal(replay.orders().length, 0);
});

test('回站读取账号期间重复点登录不抢走渠道、取消提示或跨页通知', async () => {
    for (const success of [true, false]) {
        const { promise, resolve } = Promise.withResolvers();
        const signals = [];
        class Channel { postMessage(data) { signals.push(data); } }
        const h = await page({ hash: success ? '#cm-signed-in' : '#cm-cancelled',
            session: success ? user : null, storage: new Map([['cm.loginMarket', 'cn']]),
            hold: { '/web/account': promise }, offers: [local, offer], BroadcastChannel: Channel });
        assert.equal(h.el('lookup-login').disabled, true);
        h.click('lookup-login');
        resolve();
        await flush();
        assert.equal(h.calls.filter(c => c.endpoint === '/web/account').length, 1);
        assert.equal(h.market(), 'cn');
        assert.equal(h.el('lookup-login').disabled, false);
        assert.ok(!h.el('account-dialog').open);
        assert.deepEqual(signals, success ? [null] : []);
        if (!success) assert.equal(h.el('account-notice').textContent, h.copy.cancelled);
        assert.deepEqual(h.ids, []);
    }
});

test('禁用网页存储仍可进入 Google，回站按默认渠道展示且不下单', async () => {
    const h = await page({ storage: null });
    h.click('pro-buy');
    await h.click('account-google');
    assert.deepEqual(h.visits, ['https://accounts.google.com/signin']);
    const returned = await page({ storage: null, session: user, hash: '#cm-signed-in' });
    assert.equal(returned.market(), 'global');
    assert.equal(returned.el('member-email').textContent, user.email);
    assert.deepEqual(returned.ids, []);
    assert.equal(returned.orders().length, 0);
});

test('同站标签页仅发空通知，登录和退出刷新身份并拦截旧收银台响应，不抢滚动', async () => {
    const tabs = [], notifications = [];
    class BroadcastChannel {
        constructor(name) { this.name = name; tabs.push(this); }
        postMessage(data) {
            notifications.push(data);
            for (const tab of tabs) if (this !== tab && this.name === tab.name) tab.onmessage?.({ data });
        }
    }
    const browser = { jar: { user: null }, BroadcastChannel };
    const { promise, resolve } = Promise.withResolvers();
    const first = await page({ ...browser, hold: { '/web/checkout': promise } });
    const second = await page(browser);
    first.click('pro-buy');
    await second.signIn('lookup-login');
    assert.equal(first.el('member-email').textContent, user.email);
    assert.equal(first.el('account-dialog').open, false);
    assert.deepEqual(first.ids, []);
    const checkout = first.click('pro-buy');
    await flush();
    await second.click('logout');
    assert.equal(first.el('member-email').textContent, '');
    assert.equal(first.el('membership').hidden, true);
    resolve();
    await checkout;
    assert.equal(first.orders().length, 1);
    assert.deepEqual(first.visits, []);
    browser.jar.user = user;
    await page({ ...browser, hash: '#cm-signed-in' });
    assert.equal(first.el('member-email').textContent, user.email);
    assert.deepEqual(first.scrolls, []);
    assert.deepEqual(notifications, [null, null, null]);
});

test('后退恢复页面时不沿用上次失败的购买请求，重新点击才发送新请求', async () => {
    const h = await page({ session: user, status: { '/web/checkout': 503 } });
    await h.click('pro-buy');
    h.listeners.pageshow({ persisted: true });
    await flush();
    assert.equal(h.orders().length, 1);
    assert.deepEqual(h.scrolls, []);
    await h.click('pro-buy');
    const [first, next] = h.orders();
    assert.notEqual(first.body.requestId, next.body.requestId);
});

test('回前台合并可见和聚焦事件，保留所选渠道，已购禁用、赠送可买，不滚动或自动下单', async () => {
    const jar = { user };
    const h = await page({ jar, offers: [offer, local] });
    h.click('cn');
    h.listeners.blur();
    h.hide(true);
    jar.user = { ...user, plan: 'pro', currentContinuousEnd: 1900000000, canPurchase: false };
    h.listeners.focus();
    assert.equal(h.reads(), 1);
    h.hide(false);
    await flush();
    h.listeners.focus();
    assert.equal(h.reads(), 2);
    assert.equal(h.market(), 'cn');
    assert.equal(h.el('pro-buy').textContent, h.copy.activePlan);
    assert.equal(h.el('pro-buy').disabled, true);
    assert.ok(h.el('until').textContent);
    h.advance(3500);
    h.listeners.blur();
    jar.user = { ...jar.user, canPurchase: true };
    h.listeners.focus();
    await flush();
    assert.equal(h.reads(), 3);
    assert.equal(h.el('pro-buy').disabled, false);
    assert.deepEqual(h.ids, []);
    assert.deepEqual(h.scrolls, []);
});

test('账号和报价相同时不重绘账号，主动退出已核对身份后不重复补查', async () => {
    const h = await page({ session: user });
    const email = h.el('member-email');
    const previous = email.replaceChildren;
    let renders = 0;
    email.replaceChildren = (...values) => { renders++; previous.apply(email, values); };
    h.hide(true); h.hide(false);
    await flush();
    assert.equal(renders, 0);
    h.hide(true); h.hide(false);
    await h.click('logout');
    assert.equal(h.reads(), 3);
    h.advance(4000);
    await flush();
    assert.equal(h.reads(), 3);
    assert.equal(h.el('lookup-login').hidden, false);
});

test('切回期间仅其他渠道的价格变化，当前报价仍可正常购买', async () => {
    const { promise, resolve } = Promise.withResolvers();
    const hold = {}, offers = [offer, local];
    const h = await page({ session: user, hold, offers });
    h.click('global');
    offers[1] = { ...local, expected: { ...local.expected, amount: 9900 } };
    hold['/web/account'] = promise;
    h.hide(true); h.hide(false);
    const action = h.click('pro-buy');
    resolve();
    await action;
    assert.equal(h.orders().length, 1);
    assert.equal(h.orders()[0].body.paymentChannel, 'creem');
});

test('反复切回首轮立即查，短时间内合并到最后一次，静置和后台都不轮询', async () => {
    const jar = { user };
    const h = await page({ jar });
    for (let i = 0; i < 6; i++) {
        h.listeners.blur();
        h.advance(200);
        h.listeners.focus();
        await flush();
        assert.equal(h.el('pro-buy').disabled, false);
    }
    assert.equal(h.reads(), 2);
    jar.user = { ...user, plan: 'pro', canPurchase: false, currentContinuousEnd: 1900000000 };
    h.advance(3000);
    await flush();
    assert.equal(h.reads(), 3);
    assert.equal(h.el('pro-buy').textContent, h.copy.activePlan);
    h.hide(true); h.hide(false); h.hide(true);
    h.advance(60000);
    assert.equal(h.reads(), 3);
    h.hide(false);
    await flush();
    h.advance(60000);
    assert.equal(h.reads(), 4);
});

test('切回查询中仍可切渠道，点击购买复用在途查询，资格未变只下单一次', async () => {
    const { promise, resolve } = Promise.withResolvers();
    const hold = {};
    const h = await page({ session: user, hold, offers: [offer, local] });
    hold['/web/account'] = promise;
    h.listeners.blur(); h.listeners.focus();
    h.hide(true); h.hide(false);
    for (const id of ['cn', 'global', 'logout', 'pro-buy']) assert.equal(h.el(id).disabled, false);
    h.click('cn');
    const action = h.click('pro-buy');
    h.click('pro-buy');
    assert.equal(h.orders().length, 0);
    resolve();
    await action;
    assert.equal(h.reads(), 2);
    assert.equal(h.orders().length, 1);
    assert.equal(h.orders()[0].body.paymentChannel, 'alipay');
});

test('未登录点击购买时若查到该渠道已停售，不再打开登录框，仍可单独登录', async () => {
    const { promise, resolve } = Promise.withResolvers();
    const hold = {}, offers = [offer];
    const h = await page({ hold, offers });
    hold['/web/account'] = promise;
    offers.length = 0;
    h.listeners.blur(); h.listeners.focus();
    const action = h.click('pro-buy');
    resolve();
    await action;
    assert.ok(!h.el('account-dialog').open);
    assert.equal(h.el('pro-buy').disabled, true);
    await h.click('lookup-login');
    assert.ok(h.el('account-dialog').open);
});

test('在途核对发现换号、已购、报价变化或失去登录时，不执行先前点击', async () => {
    for (const change of ['switched', 'paid', 'price', 'logout']) {
        const { promise, resolve } = Promise.withResolvers();
        const hold = {}, jar = { user }, offers = [offer];
        const h = await page({ jar, hold, offers });
        if (change === 'switched') jar.user = { ...user, id: 'other', email: 'other@example.test' };
        if (change === 'paid') jar.user = { ...user, plan: 'pro', currentContinuousEnd: 1900000000, canPurchase: false };
        if (change === 'price') offers[0] = { ...offer, expected: { ...offer.expected, amount: 200 } };
        if (change === 'logout') jar.user = null;
        hold['/web/account'] = promise;
        h.hide(true); h.hide(false);
        const action = h.click('pro-buy');
        resolve();
        await action;
        assert.equal(h.orders().length, 0, change);
        assert.equal(h.visits.length, 0);
        assert.equal(h.el('account-notice').textContent, h.copy.changed);
    }
});

test('回前台查权时不沿用旧身份购买，跨标签换号后迟到的读取不覆盖新账号', async () => {
    const { promise, resolve } = Promise.withResolvers();
    const hold = {};
    let tab;
    class BroadcastChannel { constructor() { tab = this; } }
    const jar = { user };
    const h = await page({ jar, hold, BroadcastChannel });
    hold['/web/account'] = promise;
    h.hide(true);
    h.hide(false);
    assert.equal(h.el('pro-buy').disabled, false);
    h.click('pro-buy');
    h.click('lookup-login');
    assert.deepEqual(h.ids, []);
    assert.ok(!h.el('account-dialog').open);
    jar.user = { ...user, id: 'other-user', email: 'other@example.test' };
    delete hold['/web/account'];
    tab.onmessage();
    await flush();
    resolve();
    await flush();
    assert.equal(h.el('member-email').textContent, jar.user.email);
    await h.click('pro-buy');
    assert.equal(h.orders()[0].body.expectedUserId, jar.user.id);
    assert.equal(h.visits.length, 1);
});

test('收验证码、等待收银台和后退恢复时重获焦点，不打断原动作或重复查询', async () => {
    const { promise, resolve } = Promise.withResolvers();
    const h = await page({ hold: { '/web/checkout': promise } });
    h.click('lookup-login');
    h.input('account-email', user.email);
    await h.submit();
    h.listeners.blur();
    h.listeners.focus();
    assert.equal(h.reads(), 1);
    assert.equal(h.active(), 'account-otp');
    h.input('account-otp', '123456');
    await h.submit();
    const buying = h.click('pro-buy');
    h.hide(true);
    h.hide(false);
    h.listeners.focus();
    resolve();
    await buying;
    assert.equal(h.reads(), 2);
    assert.equal(h.visits.length, 1);
    h.hide(true);
    h.listeners.pageshow({ persisted: true });
    h.hide(false);
    h.listeners.focus();
    await flush();
    assert.equal(h.reads(), 3);
    assert.equal(h.orders().length, 1);
});

test('浏览器缓存恢复时即使先可见再 pageshow，也不重复查询或继续旧跳转', async () => {
    const { promise, resolve } = Promise.withResolvers();
    const h = await page({ session: user, hold: { '/web/checkout': promise } });
    const buying = h.click('pro-buy');
    h.listeners.pagehide({ persisted: true });
    h.hide(true);
    resolve();
    await buying;
    h.hide(false);
    h.listeners.pageshow({ persisted: true });
    h.listeners.focus();
    await flush();
    assert.deepEqual(h.visits, []);
    assert.equal(h.reads(), 2);
    assert.equal(h.el('pro-buy').disabled, false);
});

test('四语分别提示已购、订单确认、账号或报价变化和付款方式不可用，重新读取资格后留在原页', async () => {
    for (const language of locales) for (const [error, message] of [
        ['paid_remaining', 'paidRemaining'], ['order_in_progress', 'orderInProgress'],
        ['account_changed', 'changed'], ['quote_changed', 'changed'], ['payment_unavailable', 'channelUnavailable']
    ]) {
        const jar = { user };
        const h = await page({ jar, language, error, status: { '/web/checkout': error === 'payment_unavailable' ? 403 : 409 } });
        if (error === 'paid_remaining') jar.user = { ...user, plan: 'pro', currentContinuousEnd: 1900000000, canPurchase: false };
        await h.click('pro-buy');
        assert.equal(h.el('account-notice').textContent, h.copy[message]);
        assert.equal(h.reads(), 2);
        assert.equal(h.el('pro-buy').disabled, error === 'paid_remaining');
        assert.equal(h.el('pro-buy').textContent, error === 'paid_remaining' ? h.copy.activePlan : h.copy.buyAnnual);
        assert.deepEqual(h.visits, []);
    }
});

test('已购响应不套到新账号，服务异常也不能冒充已购', async () => {
    const jar = { user };
    const h = await page({ jar, error: 'paid_remaining', status: { '/web/checkout': 409 } });
    jar.user = { ...user, id: 'other-user', email: 'other@example.test' };
    await h.click('pro-buy');
    assert.equal(h.el('account-notice').textContent, h.copy.changed);
    assert.equal(h.el('member-email').textContent, jar.user.email);
    const failed = await page({ session: user, error: 'paid_remaining', status: { '/web/checkout': 503 } });
    await failed.click('pro-buy');
    assert.equal(failed.el('account-notice').textContent, failed.copy.checkoutFailed);
});

test('双击只发一次，冲突刷新后留原页，网络失败重试复用请求 ID', async () => {
    for (const status of [401, 403, 409, 429, 503]) {
        const h = await page({ session: user, status: { '/web/checkout': status } });
        await Promise.all([h.click('pro-buy'), h.click('pro-buy')]);
        assert.equal(h.orders().length, 1);
        assert.equal(h.calls.at(-1).endpoint, '/web/account');
        assert.equal(h.visits.length, 0);
        assert.equal(h.el('pro-buy').disabled, false);
        await h.click('pro-buy');
        const [first, second] = h.orders();
        assert.equal(first.body.requestId === second.body.requestId, status === 503 || status === 429);
    }
});

test('身份、渠道、价格、目录版本变化或超时后，重新确认购买须使用新请求 ID', async () => {
    for (const edit of ['identity', 'market', 'amount', 'contentVersion', 'timeout']) {
        const options = { jar: { user }, offers: [offer, local], status: { '/web/checkout': 503 } };
        const h = await page(options);
        if (edit === 'identity') options.jar.user = { ...user, id: 'next-user' };
        if (edit === 'amount' || edit === 'contentVersion') options.offers[0] = {
            ...offer, expected: { ...offer.expected, [edit]: edit === 'amount' ? 220 : 'next' }
        };
        await h.click('pro-buy');
        if (edit === 'market') h.click('cn');
        if (edit === 'timeout') h.advance(10 * 60 * 1000 + 1);
        assert.equal(h.orders().length, 1);
        delete options.status['/web/checkout'];
        await h.click('pro-buy');
        const [first, next] = h.orders();
        assert.notEqual(first.body.requestId, next.body.requestId);
        assert.equal(next.body.expectedUserId, options.jar.user.id);
        assert.deepEqual(next.body.expected, options.offers[Number(edit === 'market')].expected);
    }
});

test('收银台价格与所选报价不一致或目的地址非法时不跳转', async () => {
    for (const options of [{ quote: { ...offer.expected, amount: 200 } }, { target: 'https://example.test/checkout#ticket=test' }]) {
        const h = await page({ session: user, ...options });
        await h.click('pro-buy');
        assert.equal(h.orders().length, 1);
        assert.deepEqual(h.visits, []);
        assert.equal(h.el('account-notice').textContent, options.quote ? h.copy.changed : h.copy.checkoutFailed);
    }
});

test('回到前台查权失败时提示重试，恢复后可再次查看，不自动下单', async () => {
    const status = {};
    const h = await page({ session: user, status });
    status['/web/account'] = 503;
    h.hide(true);
    h.hide(false);
    await flush();
    assert.equal(h.el('account-notice').textContent, h.copy.retry);
    assert.equal(h.el('pro-buy').disabled, true);
    delete status['/web/account'];
    h.hide(true);
    h.hide(false);
    await flush();
    assert.equal(h.el('account-notice').textContent, '');
    assert.equal(h.el('pro-buy').disabled, false);
    assert.deepEqual(h.ids, []);
});
