import { readFileSync } from 'node:fs';
const appPresentation = JSON.parse(readFileSync(new URL('../resource/pro-plan-presentation.json', import.meta.url), 'utf8'));
// 价格、功能及交付状态只读生产公共目录；官网不维护另一份销售配置。
export const catalogUrl = 'https://api.chatmemo.ai/public-config/pro-presentation.v1.json';
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function validateCatalog(catalog) {
    if (catalog?.schemaVersion !== 1 || typeof catalog.contentVersion !== 'string' || !catalog.contentVersion.trim()
        || catalog.offer?.id !== 'pro-annual' || catalog.offer.product !== 'pro'
        || catalog.offer.duration?.unit !== 'calendar-year' || catalog.offer.duration.count !== 1) {
        throw new Error('Unsupported public Pro catalog; review pricing before publishing.');
    }
    for (const [market, currency] of [['cn', 'CNY'], ['global', 'USD']]) {
        const prices = catalog.offer.prices?.filter(value => value.market === market);
        if (prices?.length !== 1 || prices[0].currency !== currency || !Number.isSafeInteger(prices[0].amount) || prices[0].amount <= 0) {
            throw new Error(`Invalid public price: ${market}`);
        }
    }
    if (!Array.isArray(catalog.plans?.features) || !catalog.plans.features.length) throw new Error('Missing public features');
    for (const plan of [catalog.plans.free, catalog.plans.pro]) {
        if (!plan || !plan.label?.trim() || !plan.description?.trim()) throw new Error('Missing public plan copy');
    }
    const ids = new Set();
    for (const feature of catalog.plans.features) {
        if (!feature.id || ids.has(feature.id) || !['available', 'unavailable', 'planned'].includes(feature.free)
            || !['available', 'unavailable', 'planned'].includes(feature.pro)) throw new Error('Invalid public feature');
        if (!appPresentation.icons[feature.icon]) throw new Error(`Unknown App plan icon: ${feature.icon}`);
        ids.add(feature.id);
    }
    return catalog;
}

export async function loadCatalog() {
    const response = await fetch(catalogUrl, { signal: AbortSignal.timeout(15000), cache: 'no-cache' });
    if (!response.ok) throw new Error(`Public Pro catalog unavailable: ${response.status}`);
    return validateCatalog(await response.json());
}

export function publicOffers(catalog, url) {
    validateCatalog(catalog);
    const cn = catalog.offer.prices.find(value => value.market === 'cn');
    const global = catalog.offer.prices.find(value => value.market === 'global');
    return [
        {
            '@type': 'Offer',
            name: 'Free',
            price: '0',
            priceCurrency: 'USD',
            availability: 'https://schema.org/InStock',
            url
        },
        {
            '@type': 'Offer',
            name: 'Pro (Annual)',
            price: String(global.amount / 100),
            priceCurrency: global.currency,
            availability: 'https://schema.org/InStock',
            url
        },
        {
            '@type': 'Offer',
            name: cn.standardAmount > cn.amount ? 'Pro (Annual · Early bird)' : 'Pro (Annual)',
            price: String(cn.amount / 100),
            priceCurrency: cn.currency,
            availability: 'https://schema.org/InStock',
            url
        }
    ];
}

export function formatPublicPrice(catalog, market, locale = 'en') {
    validateCatalog(catalog);
    const value = catalog.offer.prices.find(item => item.market === market);
    const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value.amount / 100);
    return `${value.currency === 'CNY' ? 'CNY ' : 'US$'}${number}`;
}

export function pricingMarkup(catalog, copy, locale) {
    validateCatalog(catalog);
    const t = key => {
        if (!copy[key]) throw new Error(`Missing pricing translation: ${locale}.${key}`);
        return escape(copy[key]);
    };
    const price = market => {
        const formatted = formatPublicPrice(catalog, market, locale);
        return `<span class="price-amount">${formatted}</span><span class="price-period">${t('per-year')}</span>`;
    };
    const cn = catalog.offer.prices.find(value => value.market === 'cn');
    const isChinese = /^zh(?:-|$)/i.test(locale);
    const ui = appPresentation.copy[locale];
    if (!ui) throw new Error(`Missing App plan locale: ${locale}`);
    // 中文直接消费与App相同的公共目录；其他语言复用App共享的语义ID翻译。
    const plans = { ...catalog.plans, free: ui.free ?? catalog.plans.free, pro: ui.pro ?? catalog.plans.pro };
    const features = pro => catalog.plans.features.filter(feature => pro || feature.free !== 'unavailable').map(feature => {
        const state = pro ? feature.pro : feature.free;
        const label = ui.features ? ui.features[feature.id] : feature.label;
        if (!label) throw new Error(`Missing App plan translation: ${locale}.${feature.id}`);
        const className = state === 'planned' ? 'plan-draft' : state === 'unavailable' ? 'plan-off' : pro && feature.free === 'unavailable' ? 'plan-gain' : '';
        const status = state === 'available'
            ? `<span class="plan-status-check" role="img" aria-label="${escape(ui.available)}">${appPresentation.check}</span>`
            : state === 'planned' ? `<small class="plan-draft-label">${escape(ui.planned)}</small>`
                : `<span class="plan-status-off" aria-label="${escape(ui.unavailable)}">—</span>`;
        return `<li${className ? ` class="${className}"` : ''}>${appPresentation.icons[feature.icon]}<span>${escape(label)}</span>${status}</li>`;
    }).join('');
    // 中文页优先默认选中支付宝（CNY），首响应即可见；非中文页按 App 同规则识别默认渠道，且两类界面均允许手动切换。
    const cnHidden = isChinese ? '' : ' hidden';
    const loadingHidden = isChinese ? ' hidden' : '';
    const cnPressed = isChinese ? 'true' : 'false';
    const regionAttrs = isChinese ? ' data-region-price data-market="cn" aria-live="polite" aria-busy="false"' : ' data-region-price aria-live="polite" aria-busy="true"';
    const noscript = isChinese
        ? '<noscript><style>[data-price-loading], [data-payment-channels] { display: none !important; }</style></noscript>'
        : `<noscript><style>[data-price-loading], [data-payment-channels] { display: none !important; }</style><div class="plan-price">${price('global')} · ${price('cn')}</div></noscript>`;
    return `<div class="payment-channels-wrap" data-payment-channels>
        <div class="payment-channels" role="group" aria-label="${t('payment-channel-label')}" data-aria-label-key="payment-channel-label">
            <button type="button" data-payment-channel="cn" aria-pressed="${cnPressed}" data-key="payment-channel-cn">${t('payment-channel-cn')}</button>
            <button type="button" data-payment-channel="global" aria-pressed="false" data-key="payment-channel-global">${t('payment-channel-global')}</button>
        </div>
    </div>
    <div class="plan-comparison" role="group" aria-label="${escape(ui.comparison)}" data-catalog-version="${escape(catalog.contentVersion)}">
        <article class="plan-card plan-free" aria-labelledby="free-plan-title">
            <h2 id="free-plan-title">${escape(plans.free.label)}</h2><p class="plan-description">${escape(plans.free.description)}</p>
            <div class="plan-price"><span class="price-amount">${t('free-price')}</span></div>
            <ul class="plan-features">${features(false)}</ul>
        </article>
        <article class="plan-card plan-pro" aria-labelledby="pro-plan-title">
            <h2 id="pro-plan-title">${escape(plans.pro.label)}</h2><p class="plan-description">${escape(plans.pro.description)}</p>
            <div class="region-price"${regionAttrs}>
                <p class="price-status" data-price-loading${loadingHidden} data-key="price-loading">${t('price-loading')}</p>
                <div data-price-market="cn"${cnHidden}><div class="plan-price">${price('cn')}${cn.standardAmount > cn.amount ? `<small class="early-bird">${t('early-bird')}</small>` : ''}</div></div>
                <div data-price-market="global" hidden><div class="plan-price">${price('global')}</div></div>
                <p class="price-status" data-price-unavailable hidden data-key="price-unavailable">${t('price-unavailable')}</p>
                <div class="price-failure" data-price-error hidden><p data-key="price-error">${t('price-error')}</p><button type="button" data-price-retry data-key="price-retry">${t('price-retry')}</button></div>
                ${noscript}
            </div>
            <div id="pro-purchase" hidden>
                <p><span id="pro-renew" data-key="pro-renew">${t('pro-renew')}</span><span id="pro-once" data-key="pro-once">${t('pro-once')}</span>
                    <a href="/desktop/terms" target="_blank" rel="noopener noreferrer" data-key="pro-terms">${t('pro-terms')}</a></p>
                <button type="button" id="pro-buy" class="account-primary">
                    <span data-key="pro-buy">${t('pro-buy')}</span>
                    <span id="pro-unavailable" data-key="pro-unavailable" hidden>${t('pro-unavailable')}</span>
                    <span data-key="pro-active" hidden>${t('pro-active')}</span>
                </button>
            </div>
            <ul class="plan-features">${features(true)}</ul>
        </article>
    </div>`;
}
