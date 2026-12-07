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
    function init(document = window.document, request = window.fetch.bind(window)) {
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
        function applyMarket(market) {
            offers.forEach(offer => { offer.hidden = !market || offer.dataset.priceMarket !== market; });
            channels.forEach(button => {
                button.setAttribute('aria-pressed', String(Boolean(market) && button.dataset.paymentChannel === market));
            });
            if (market) root.dataset.market = market;
            else delete root.dataset.market;
        }
        function selectChannel(market) {
            if (market !== 'cn' && market !== 'global') return;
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
                applyMarket(marketFromTrace(trace, language));
            } catch {
                if (selectedMarket) return;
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
        return load();
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = { marketFromTrace, init };
    else window.ChatMemoPricing = { init };
})();
