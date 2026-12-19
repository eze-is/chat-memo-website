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
    function init(document = window.document, request = window.fetch.bind(window), onMarket) {
        const root = document.querySelector('[data-region-price]');
        if (!root || root.dataset.bound) return;
        root.dataset.bound = 'true';
        const loading = root.querySelector('[data-price-loading]');
        const error = root.querySelector('[data-price-error]');
        const offers = root.querySelectorAll('[data-price-market]');
        const channels = typeof document.querySelectorAll === 'function'
            ? Array.from(document.querySelectorAll('[data-payment-channel]'))
            : [];
        let selectedMarket = null;
        let pending = false;
        // null 表示仅有公开目录。服务端明确返回 [] 时不显示过期或不适用的报价。
        let liveOffers = null;
        const available = market => liveOffers?.find(offer => offer.expected.market === market);
        function applyMarket(market) {
            offers.forEach(offer => { offer.hidden = !market || offer.dataset.priceMarket !== market; });
            channels.forEach(button => {
                button.setAttribute('aria-pressed', String(Boolean(market) && button.dataset.paymentChannel === market));
            });
            if (market) root.dataset.market = market;
            else delete root.dataset.market;
            onMarket?.(available(market));
        }
        function selectChannel(market) {
            if (market !== 'cn' && market !== 'global') return;
            if (liveOffers && !available(market)) return;
            selectedMarket = market;
            loading.hidden = true;
            error.hidden = true;
            root.setAttribute('aria-busy', 'false');
            applyMarket(market);
        }
        async function load() {
            if (pending) return;
            pending = true;
            loading.hidden = false;
            error.hidden = true;
            applyMarket(null);
            root.setAttribute('aria-busy', 'true');
            try {
                const language = document.documentElement.lang;
                let trace = '';
                // 中文界面默认优先支付宝（人民币）；其他语言仅消费 Cloudflare 的 loc，不保存 IP 或 trace。
                if (!isChinese(language)) {
                    const response = await request('/cdn-cgi/trace', {
                        cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(6000)
                    });
                    if (!response.ok) throw new Error('Country request failed');
                    trace = await response.text();
                }
                if (selectedMarket) return;
                selectChannel(marketFromTrace(trace, language));
            } catch {
                if (selectedMarket || liveOffers?.length === 0) return;
                applyMarket(null);
                error.hidden = false;
            } finally {
                loading.hidden = true;
                root.setAttribute('aria-busy', 'false');
                pending = false;
            }
        }
        channels.forEach(button => {
            button.addEventListener('click', () => selectChannel(button.dataset.paymentChannel));
        });
        root.querySelector('[data-price-retry]').addEventListener('click', () => {
            selectedMarket = null;
            return load();
        });
        if (!onMarket) return load();
        // 由可购买的实时渠道约束选择，单渠道无需等待地区请求。
        const picker = document.querySelector('[data-payment-channels]');
        const unavailable = root.querySelector('[data-price-unavailable]');
        const catalog = Array.from(offers, element => {
            const price = element.querySelector('.price-amount');
            return { market: element.dataset.priceMarket, price, label: price.textContent, badge: element.querySelector('.early-bird') };
        });
        picker.hidden = true;
        applyMarket(null);
        loading.hidden = false;
        return function refresh(next, preferred) {
            liveOffers = next;
            picker.hidden = next !== null && next.length <= 1;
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
            if (!unavailable.hidden) {
                loading.hidden = error.hidden = true;
                root.setAttribute('aria-busy', 'false');
                applyMarket(null);
                return;
            }
            if (available(preferred)) return selectChannel(preferred);
            if (next?.length === 1) return selectChannel(next[0].expected.market);
            if (selectedMarket) return selectChannel(selectedMarket);
            return load();
        };
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = { marketFromTrace, init };
    else window.ChatMemoPricing = { init };
})();
