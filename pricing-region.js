// 界面语言与出口地区决定默认优先显示的付款渠道，与 App 同规则；用户可手动切换通道，均不产生账号地区、购买资格或意向统计。
(function () {
    'use strict';
    function isChinese(language) { return typeof language === 'string' && /^zh(?:-|$)/i.test(language); }
    function marketFromTrace(trace, language) {
        if (isChinese(language)) return 'cn';
        const countries = trace.split(/\r?\n/).filter(line => line.startsWith('loc='));
        if (countries.length !== 1) throw new Error('Country unavailable');
        const country = countries[0].slice(4).trim();
        if (!/^[A-Z]{2}$/.test(country) || ['XX', 'ZZ'].includes(country)) throw new Error('Country unavailable');
        return country === 'CN' ? 'cn' : 'global';
    }
    // 提前探测只保留渠道。失败也交给首次选价处理，等用户点重试再查。
    async function detectRegion(request) {
        try {
            const response = await request('/cdn-cgi/trace', {
                cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(6000)
            });
            if (!response.ok) return null;
            return marketFromTrace(await response.text());
        } catch { return null; }
    }
    function init(document = window.document, request = window.fetch.bind(window), onMarket, firstRegion) {
        const root = document.querySelector('[data-region-price]');
        if (!root || root.dataset.bound) return;
        root.dataset.bound = 'true';
        const loading = root.querySelector('[data-price-loading]');
        const error = root.querySelector('[data-price-error]');
        const offers = root.querySelectorAll('[data-price-market]');
        const chinese = isChinese(document.documentElement.lang);
        const channels = typeof document.querySelectorAll === 'function'
            ? Array.from(document.querySelectorAll('[data-payment-channel]'))
            : [];
        let explicitMarket = null;
        let regionMarket = null;
        let pending = false;
        // null 表示仅有公开目录。服务端明确返回 [] 时不显示过期或不适用的报价。
        let liveOffers = null;
        const available = market => liveOffers?.find(offer => offer.expected.market === market);
        const usesRegion = () => !explicitMarket && (!liveOffers || liveOffers.length > 1);
        function applyMarket(market) {
            offers.forEach(offer => { offer.hidden = !market || offer.dataset.priceMarket !== market; });
            channels.forEach(button => {
                button.setAttribute('aria-pressed', String(Boolean(market) && button.dataset.paymentChannel === market));
            });
            if (market) root.dataset.market = market;
            else delete root.dataset.market;
            onMarket?.(available(market), market, explicitMarket);
        }
        function showChannel(market) {
            loading.hidden = true;
            error.hidden = true;
            root.setAttribute('aria-busy', 'false');
            applyMarket(market);
        }
        async function load() {
            if (!usesRegion()) return;
            if (!liveOffers && offers.length === 1) return showChannel(offers[0].dataset.priceMarket);
            loading.hidden = false;
            error.hidden = true;
            applyMarket(null);
            root.setAttribute('aria-busy', 'true');
            if (pending) return;
            pending = true;
            try {
                const lookup = firstRegion;
                firstRegion = null;
                regionMarket = chinese ? 'cn' : await (lookup ?? detectRegion(request));
                if (!usesRegion()) return;
                if (regionMarket) showChannel(regionMarket);
                else error.hidden = false;
            } finally {
                loading.hidden = true;
                root.setAttribute('aria-busy', 'false');
                pending = false;
            }
        }
        channels.forEach(button => {
            button.addEventListener('click', () => {
                const market = button.dataset.paymentChannel;
                if (liveOffers?.length === 0 || (market !== 'cn' && market !== 'global')) return;
                explicitMarket = market;
                showChannel(market);
            });
        });
        root.querySelector('[data-price-retry]').addEventListener('click', load);
        if (!onMarket) return load();
        // 两个渠道的公开价格都可查看。只有服务端实际返回的报价可以发起购买。
        const picker = document.querySelector('[data-payment-channels]');
        const unavailable = root.querySelector('[data-price-unavailable]');
        const catalog = Array.from(offers, element => {
            const price = element.querySelector('.price-amount');
            return { market: element.dataset.priceMarket, price, label: price.textContent, badge: element.querySelector('.early-bird') };
        });
        // 未装配 head 提前请求时，也在初始化时开始探测，不等账号返回。
        if (!chinese && catalog.length > 1) firstRegion ??= detectRegion(request);
        picker.hidden = true;
        applyMarket(null);
        loading.hidden = false;
        return function refresh(next, preferred) {
            liveOffers = next;
            if (preferred === 'cn' || preferred === 'global') explicitMarket = preferred;
            picker.hidden = next?.length === 0;
            unavailable.hidden = next?.length !== 0;
            for (const { market, price, label, badge } of catalog) {
                const current = available(market);
                if (current) {
                    const { currency, amount } = current.expected;
                    const number = new Intl.NumberFormat(document.documentElement.lang, { maximumFractionDigits: 2 }).format(amount / 100);
                    price.textContent = (currency === 'CNY' ? 'CNY ' : 'US$') + number;
                } else price.textContent = label;
                if (badge) badge.hidden = price.textContent !== label;
            }
            if (!unavailable.hidden) return showChannel(null);
            if (usesRegion()) return regionMarket ? showChannel(regionMarket) : load();
            return showChannel(explicitMarket || next[0].expected.market);
        };
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = { isChinese, marketFromTrace, detectRegion, init };
    else window.ChatMemoPricing = { init };
})();
