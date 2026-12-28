import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { init, marketFromTrace } = createRequire(import.meta.url)('../pricing-region.js');

function view(language = 'en') {
    const loading = { hidden: false }, error = { hidden: true }, unavailable = { hidden: true };
    const offers = ['cn', 'global'].map(market => ({ dataset: { priceMarket: market }, hidden: true }));
    const channels = ['cn', 'global'].map(market => ({
        dataset: { paymentChannel: market },
        attributes: { 'aria-pressed': 'false' },
        setAttribute(key, value) { this.attributes[key] = value; },
        addEventListener(_event, handler) { this.click = handler; }
    }));
    const retry = { addEventListener(_event, handler) { this.click = handler; } };
    const root = { dataset: {}, attributes: {}, setAttribute(key, value) { this.attributes[key] = value; },
        querySelector(selector) { return { '[data-price-loading]': loading, '[data-price-error]': error, '[data-price-unavailable]': unavailable, '[data-price-retry]': retry }[selector]; },
        querySelectorAll() { return offers; } };
    return {
        document: {
            documentElement: { lang: language },
            querySelector: () => root,
            querySelectorAll: selector => selector === '[data-payment-channel]' ? channels : []
        },
        root, loading, error, unavailable, offers, channels, retry
    };
}

test('非中文界面按网络国家选价，不把边缘机房当作访客地区', () => {
    assert.equal(marketFromTrace('colo=NRT\nloc=CN\n'), 'cn');
    assert.equal(marketFromTrace('colo=HKG\nloc=JP\n'), 'global');
    for (const value of ['loc=XX', 'loc=ZZ', 'loc=T1', 'colo=CN', 'loc=CN\nloc=US', '<html>error</html>']) {
        assert.throws(() => marketFromTrace(value), /Country unavailable/);
    }
});

test('首次加载不闪现双价，CN和海外均只显示一档且不携带账号凭据', async () => {
    for (const country of ['CN', 'US', 'JP']) {
        const ui = view(); let resolveRequest;
        const ready = init(ui.document, (path, options) => {
            assert.equal(path, '/cdn-cgi/trace');
            assert.equal(options.credentials, 'omit'); assert.equal(options.cache, 'no-store');
            return new Promise(resolve => { resolveRequest = resolve; });
        });
        assert.ok(ui.offers.every(offer => offer.hidden));
        assert.equal(ui.root.attributes['aria-busy'], 'true');
        resolveRequest({ ok: true, text: async () => `loc=${country}\n` });
        await ready;
        assert.deepEqual(ui.offers.filter(offer => !offer.hidden).map(offer => offer.dataset.priceMarket), [country === 'CN' ? 'cn' : 'global']);
        assert.equal(ui.root.attributes['aria-busy'], 'false');
        assert.equal(ui.error.hidden, true);
    }
});

test('识别失败保持无报价并明确反馈，用户重试可以恢复且不重复绑定', async () => {
    const ui = view(); let calls = 0;
    const request = async () => { calls++; return calls === 1 ? { ok: false } : { ok: true, text: async () => 'loc=CN' }; };
    await init(ui.document, request);
    assert.equal(ui.error.hidden, false);
    assert.ok(ui.offers.every(offer => offer.hidden));
    assert.equal(ui.root.dataset.market, undefined);
    assert.equal(init(ui.document, request), undefined);
    await ui.retry.click();
    assert.equal(calls, 2); assert.equal(ui.error.hidden, true);
    assert.deepEqual(ui.offers.filter(offer => !offer.hidden).map(offer => offer.dataset.priceMarket), ['cn']);
});

test('中文界面或CN出口显示人民币，其他已识别地区的非中文界面显示美元', () => {
    for (const [language, trace, expected] of [
        ['zh-CN', 'loc=CN', 'cn'], ['zh-CN', 'loc=JP', 'cn'], ['zh-CN', '', 'cn'],
        ['zh-CN', 'loc=XX', 'cn'], ['zh-TW', 'loc=US', 'cn'],
        ['en', 'loc=CN', 'cn'], ['ja', 'loc=CN', 'cn'], ['es', 'loc=CN', 'cn'],
        ['en', 'loc=US', 'global'], ['ja', 'loc=JP', 'global'], ['es', 'loc=ES', 'global']
    ]) assert.equal(marketFromTrace(trace, language), expected, `${language}/${trace}`);
});

test('中文静态页面立即只显示人民币，不依赖地区请求成功', async () => {
    const ui = view('zh-CN'); let calls = 0;
    await init(ui.document, async () => { calls++; throw new Error('Network unavailable'); });
    assert.equal(calls, 0);
    assert.equal(ui.root.dataset.market, 'cn');
    assert.deepEqual(ui.offers.filter(offer => !offer.hidden).map(offer => offer.dataset.priceMarket), ['cn']);
    assert.deepEqual(ui.channels.map(button => button.attributes['aria-pressed']), ['true', 'false']);
    assert.equal(ui.error.hidden, true);
    assert.equal(ui.loading.hidden, true);
    assert.equal(ui.root.attributes['aria-busy'], 'false');
});

test('默认按App规则选中支付渠道，用户点击可手动切换且不被迟到的地区请求覆盖', async () => {
    const zh = view('zh-CN');
    await init(zh.document, async () => { throw new Error('should not fetch'); });
    assert.deepEqual(zh.channels.map(button => button.attributes['aria-pressed']), ['true', 'false']);
    zh.channels[1].click();
    assert.equal(zh.root.dataset.market, 'global');
    assert.deepEqual(zh.offers.filter(offer => !offer.hidden).map(offer => offer.dataset.priceMarket), ['global']);
    assert.deepEqual(zh.channels.map(button => button.attributes['aria-pressed']), ['false', 'true']);
    zh.channels[0].click();
    assert.equal(zh.root.dataset.market, 'cn');
    assert.deepEqual(zh.offers.filter(offer => !offer.hidden).map(offer => offer.dataset.priceMarket), ['cn']);
    assert.deepEqual(zh.channels.map(button => button.attributes['aria-pressed']), ['true', 'false']);

    const en = view('en');
    let resolveTrace;
    const ready = init(en.document, () => new Promise(resolve => { resolveTrace = resolve; }));
    en.channels[0].click();
    resolveTrace({ ok: true, text: async () => 'loc=US\n' });
    await ready;
    assert.equal(en.root.dataset.market, 'cn');
    assert.deepEqual(en.offers.filter(offer => !offer.hidden).map(offer => offer.dataset.priceMarket), ['cn']);
    assert.deepEqual(en.channels.map(button => button.attributes['aria-pressed']), ['true', 'false']);
});

test('地区识别失败时，用户可直接点选支付渠道查看对应报价', async () => {
    const ui = view('en');
    await init(ui.document, async () => ({ ok: false }));
    assert.equal(ui.error.hidden, false);
    assert.deepEqual(ui.channels.map(button => button.attributes['aria-pressed']), ['false', 'false']);
    ui.channels[1].click();
    assert.equal(ui.error.hidden, true);
    assert.equal(ui.loading.hidden, true);
    assert.equal(ui.root.dataset.market, 'global');
    assert.deepEqual(ui.offers.filter(offer => !offer.hidden).map(offer => offer.dataset.priceMarket), ['global']);
    assert.deepEqual(ui.channels.map(button => button.attributes['aria-pressed']), ['false', 'true']);
});

const single = { paymentChannel: 'creem', expected: { market: 'global', currency: 'USD', amount: 100 } };
const local = { paymentChannel: 'alipay', expected: { market: 'cn', currency: 'CNY', amount: 12345 } };

function pricingView(language) {
    const ui = view(language);
    const picker = { hidden: false };
    ui.document.querySelector = selector => selector === '[data-payment-channels]' ? picker : ui.root;
    for (const row of ui.offers) {
        row.price = { textContent: row.dataset.priceMarket === 'global' ? 'US$49' : 'CNY 99' };
        row.querySelector = selector => selector === '.price-amount' ? row.price : null;
    }
    return { ...ui, picker };
}

test('公开双价在账号返回前就开始探测，地区先返回不抢先显示价格，中文和公开单价免查', async () => {
    for (const language of ['en', 'ja', 'es', 'zh-CN']) {
        const ui = pricingView(language);
        let calls = 0;
        const refresh = init(ui.document, async () => {
            calls++;
            return { ok: true, text: () => 'loc=JP' };
        }, () => {});
        assert.equal(calls, Number(language !== 'zh-CN'));
        await new Promise(resolve => setImmediate(resolve));
        assert.equal(ui.root.dataset.market, undefined);
        assert.equal(ui.loading.hidden, false);
        await refresh([local, single]);
        assert.equal(ui.root.dataset.market, language === 'zh-CN' ? 'cn' : 'global');
        assert.equal(calls, Number(language !== 'zh-CN'));
    }
    const ui = pricingView('en');
    ui.offers.shift();
    let calls = 0;
    const refresh = init(ui.document, () => { calls++; }, () => {});
    await refresh(null);
    assert.equal(ui.root.dataset.market, 'global');
    await refresh([single]);
    assert.equal(ui.root.dataset.market, 'global');
    assert.equal(calls, 0);
});

test('提前探测失败不自动重发，双价显示重试入口，重试期间用户手选优先', async () => {
    const ui = pricingView('es');
    const retry = Promise.withResolvers();
    let calls = 0;
    const refresh = init(ui.document, async () => {
        if (++calls === 1) throw new Error('offline');
        return retry.promise;
    }, () => {});
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(calls, 1);
    assert.equal(ui.error.hidden, true);
    await refresh([local, single]);
    assert.equal(calls, 1);
    assert.equal(ui.error.hidden, false);
    assert.equal(ui.root.dataset.market, undefined);
    const pending = ui.retry.click();
    assert.equal(calls, 2);
    ui.channels[0].click();
    retry.resolve({ ok: true, text: () => 'loc=US' });
    await pending;
    assert.equal(ui.error.hidden, true);
    assert.equal(ui.root.dataset.market, 'cn');
});

test('自动地区不锁定渠道，公开目录恢复或登录后优先唯一可购报价，恢复双渠道不重复探测', async () => {
    for (const language of ['zh-CN', 'en']) for (const initial of [null, [local, single]]) {
        const ui = pricingView(language);
        let state, calls = 0;
        const refresh = init(ui.document, async () => {
            calls++;
            return { ok: true, text: () => 'loc=CN' };
        }, (...args) => { state = args; });
        await refresh(initial);
        assert.equal(ui.root.dataset.market, 'cn');
        await refresh([single]);
        assert.equal(ui.root.dataset.market, 'global');
        assert.deepEqual(state, [single, 'global', null]);
        await refresh([local]);
        assert.deepEqual(state, [local, 'cn', null]);
        await refresh([local, single]);
        assert.deepEqual(state, [local, 'cn', null]);
        assert.equal(calls, Number(language === 'en'));
    }
});

test('较晚完成的地区探测无论成功或失败都不覆盖唯一报价', async () => {
    for (const ok of [true, false]) {
        const ui = pricingView('en');
        const { promise, resolve } = Promise.withResolvers();
        let state;
        const refresh = init(ui.document, () => promise, (...args) => { state = args; });
        const pending = refresh(null);
        await refresh([single]);
        resolve({ ok, text: () => 'loc=CN' });
        await pending;
        assert.deepEqual(state, [single, 'global', null]);
        assert.equal(ui.error.hidden, true);
        assert.equal(ui.root.dataset.market, 'global');
    }
});

test('地区请求期间从空报价恢复双渠道，继续显示加载状态并复用同一次探测', async () => {
    const ui = pricingView('en');
    const { promise, resolve } = Promise.withResolvers();
    let calls = 0;
    const refresh = init(ui.document, () => { calls++; return promise; }, () => {});
    const pending = refresh(null);
    await refresh([]);
    assert.equal(ui.unavailable.hidden, false);
    await refresh([local, single]);
    assert.equal(ui.loading.hidden, false);
    assert.equal(ui.root.attributes['aria-busy'], 'true');
    resolve({ ok: true, text: () => 'loc=US' });
    await pending;
    assert.equal(calls, 1);
    assert.equal(ui.root.dataset.market, 'global');
});

test('手选与回站指定渠道优先于唯一报价，回调只在用户明确选择后传出偏好', async () => {
    const ui = pricingView('zh-CN');
    let state;
    const refresh = init(ui.document, async () => { throw new Error('unexpected trace'); }, (...args) => { state = args; });
    await refresh([local, single]);
    assert.deepEqual(state, [local, 'cn', null]);
    ui.channels[0].click();
    await refresh([single]);
    assert.deepEqual(state, [undefined, 'cn', 'cn']);
    await refresh([local], 'global');
    assert.deepEqual(state, [undefined, 'global', 'global']);
    await refresh([local, single]);
    assert.deepEqual(state, [single, 'global', 'global']);
});

test('单渠道可下单时仍可切换公开年价，显示和购买资格分开，报价清空不沿用上一次价格', async () => {
    for (const language of ['zh-CN', 'en']) {
        const ui = pricingView(language), { picker } = ui;
        let selected, market, calls = 0;
        const refresh = init(ui.document, async () => { calls++; return { ok: true, text: () => 'loc=US' }; }, (offer, displayed) => { selected = offer; market = displayed; });
        await refresh([single]);
        // 双价公开目录已启动探测，账号返回唯一报价后直接选用，无需等待探测。
        assert.equal(calls, Number(language === 'en'));
        assert.equal(picker.hidden, false);
        assert.equal(selected, single);
        assert.equal(ui.offers[1].price.textContent, 'US$1');
        ui.channels[0].click();
        assert.equal(selected, undefined);
        assert.equal(market, 'cn');
        assert.equal(ui.offers[0].hidden, false);
        assert.equal(ui.offers[0].price.textContent, 'CNY 99');
        assert.deepEqual(ui.channels.map(button => button.attributes['aria-pressed']), ['true', 'false']);
        await refresh([single]);
        assert.equal(market, 'cn');
        assert.equal(selected, undefined);
        ui.channels[1].click();
        assert.equal(selected, single);
        assert.equal(market, 'global');
        await refresh([local, single], 'cn');
        assert.equal(picker.hidden, false);
        assert.equal(selected, local);
        assert.equal(ui.offers[0].price.textContent, 'CNY 123.45');
        await refresh([single], 'cn');
        assert.equal(ui.offers[0].price.textContent, 'CNY 99');
        assert.equal(selected, undefined);
        ui.channels[1].click();
        assert.equal(selected, single);
        await refresh([local]);
        assert.equal(market, 'global');
        assert.equal(ui.offers[1].price.textContent, 'US$49');
        assert.equal(selected, undefined);
        ui.channels[0].click();
        assert.equal(selected, local);
        ui.channels[1].click();
        await refresh([]);
        assert.equal(selected, undefined);
        assert.equal(picker.hidden, true);
        assert.equal(ui.unavailable.hidden, false);
        assert.ok(ui.offers.every(o => o.hidden));
        ui.channels[1].click();
        assert.ok(ui.offers.every(o => o.hidden));
        await refresh(null);
        assert.equal(ui.unavailable.hidden, true);
        assert.equal(picker.hidden, false);
        assert.equal(ui.offers[1].price.textContent, 'US$49');
        assert.equal(selected, undefined);
        await refresh([single]);
        assert.equal(selected, single);
        assert.equal(ui.offers[1].price.textContent, 'US$1');
    }
});
