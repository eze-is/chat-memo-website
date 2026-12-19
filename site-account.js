// 官网只持有页面投影。身份和权益由 Cookie 对应的云端会话决定。
(function () {
    'use strict';
    const purchaseKey = 'cm.pendingPurchase';
    const lifetime = 10 * 60 * 1000;
    function apiOrigin(location) {
        if (['https://chatmemo.ai', 'https://www.chatmemo.ai'].includes(location.origin)) return 'https://api.chatmemo.ai';
        if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return location.origin;
        return null;
    }

    function safeDestination(value, origin, kind) {
        const url = new URL(value);
        if (url.username || url.password) throw new Error();
        if (kind === 'google') {
            if (url.origin !== 'https://accounts.google.com') throw new Error();
        } else if (url.origin !== origin || url.pathname !== '/checkout' || url.search
            || !/^#ticket=[A-Za-z0-9_.-]+$/.test(url.hash)) throw new Error();
        return url.href;
    }

    // 明确列出本页支持的计费方式。新条款不能自动继承旧页面的授权。
    function offerForPage(offer) {
        const { paymentChannel, expected, subscriptionTermsVersion } = offer;
        const { market, currency, amount, contentVersion } = expected;
        if (!Number.isSafeInteger(amount) || amount <= 0 || typeof contentVersion !== 'string' || !contentVersion) throw new Error();
        const quote = { paymentChannel, expected: { market, currency, amount, contentVersion } };
        if (paymentChannel === 'creem' && market === 'global' && currency === 'USD' && subscriptionTermsVersion === 'creem-annual-v1')
            return { ...quote, subscriptionTermsVersion };
        if (paymentChannel === 'alipay' && market === 'cn' && currency === 'CNY' && subscriptionTermsVersion == null) return quote;
        throw new Error();
    }

    function readAccount(data) {
        const { google, user, offers } = data;
        if (typeof google !== 'boolean' || !Array.isArray(offers) || offers.length > 2
            || new Set(offers.map(o => o.paymentChannel)).size !== offers.length) throw new Error();
        if (user !== null && (typeof user.id !== 'string' || !user.id || typeof user.email !== 'string' || !user.email
            || !['pro', 'free'].includes(user.plan) || typeof user.canPurchase !== 'boolean'
            || !(user.currentContinuousEnd === null || Number.isSafeInteger(user.currentContinuousEnd)))) throw new Error();
        return { google, user, offers: offers.map(offerForPage) };
    }

    function consumePurchase(storage, path, status) {
        const saved = storage.getItem(purchaseKey);
        storage.removeItem(purchaseKey);
        if (!saved || status !== '#cm-signed-in') return null;
        const intent = JSON.parse(saved);
        if (intent.path !== path || !Number.isFinite(intent.expires) || intent.expires <= Date.now()
            || intent.expires > Date.now() + lifetime || !/^[a-f0-9-]{36}$/.test(intent.requestId)) throw new Error();
        return { path, expires: intent.expires, requestId: intent.requestId, offer: offerForPage(intent.offer) };
    }

    function purchaseBody(intent, account, language) {
        if (!account?.user?.canPurchase || intent.expires <= Date.now()) return null;
        const offer = account.offers.find(row => JSON.stringify(row) === JSON.stringify(intent.offer));
        if (!offer) return null;
        return { expectedUserId: account.user.id, requestId: intent.requestId, uiLanguage: language, ...offer };
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { apiOrigin, safeDestination, readAccount, consumePurchase, purchaseBody };
        return;
    }

    const origin = apiOrigin(location);
    const byId = id => document.getElementById(id);
    const entry = byId('site-account');
    if (!origin || !entry || !SiteI18n.isCanonicalPath(document.body.dataset.page)) return;
    const language = document.documentElement.lang;
    const copy = JSON.parse(entry.dataset.messages);
    const trigger = byId('account-trigger'), panel = byId('account-panel'), dialog = byId('account-dialog');
    const form = byId('account-form'), email = byId('account-email'), otp = byId('account-otp');
    const submit = form.querySelector('[type=submit]'), resend = byId('account-resend'), error = byId('account-error');
    const buy = byId('pro-buy'), google = byId('account-google');
    let account, selected, displayedMarket, loginIntent, retryIntent, busy = false, navigating = false, revision = 0;
    let toastTimer, cooldownTimer, resendAt = 0;

    function notice(message) {
        clearTimeout(toastTimer);
        byId('account-notice').textContent = message;
        toastTimer = setTimeout(() => { byId('account-notice').textContent = ''; }, 6500);
    }
    async function request(path, body) {
        const response = await fetch(origin + '/web/' + path, {
            method: body ? 'POST' : 'GET', credentials: 'include', redirect: 'error', cache: 'no-store',
            signal: AbortSignal.timeout(path === 'email/send' ? 25000 : 15000),
            ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        });
        if (!response.ok) throw Object.assign(new Error(), { status: response.status });
        return response.json();
    }
    function setMenu(open) {
        panel.hidden = !open;
        trigger.setAttribute('aria-expanded', String(open));
    }
    function updatePurchase() {
        if (!buy) return;
        const active = account?.user?.canPurchase === false;
        byId('pro-purchase').hidden = !account || !displayedMarket;
        byId('pro-renew').hidden = active || displayedMarket !== 'global';
        byId('pro-once').hidden = active || displayedMarket !== 'cn';
        buy.firstElementChild.hidden = active || !selected;
        byId('pro-unavailable').hidden = active || !!selected;
        buy.lastElementChild.hidden = !active;
        buy.disabled = busy || active || !selected;
    }
    const pricing = window.ChatMemoPricing?.init(document, window.fetch.bind(window), (offer, market) => {
        selected = offer;
        displayedMarket = market;
        updatePurchase();
    });

    function render() {
        const user = account?.user;
        trigger.firstElementChild.hidden = !!user;
        const avatar = byId('account-avatar');
        avatar.hidden = !user;
        avatar.textContent = user ? Array.from(user.email)[0].toUpperCase() : '';
        byId('account-address').textContent = user?.email || '';
        const until = user?.currentContinuousEnd && user.plan === 'pro'
            ? copy.until + ' ' + new Date(user.currentContinuousEnd * 1000).toLocaleDateString(language) : '';
        byId('account-plan').textContent = user?.plan === 'pro' ? ['Pro', until].filter(Boolean).join(' · ') : copy.free;
        if (!user) setMenu(false);
        byId('account-social').hidden = !account?.google || !otp.disabled;
        updatePurchase();
    }
    async function refresh(preferred) {
        const id = ++revision;
        let latest;
        try { latest = readAccount(await request('account')); }
        catch { latest = null; }
        if (id !== revision) return false;
        account = latest;
        render();
        pricing?.(account?.offers ?? null, preferred);
        return !!account;
    }
    function cooldown() {
        clearTimeout(cooldownTimer);
        const remaining = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
        resend.lastElementChild.textContent = remaining ? ' (' + remaining + ')' : '';
        resend.disabled = busy || remaining > 0;
        if (remaining && dialog.open && !otp.disabled) cooldownTimer = setTimeout(cooldown, 1000);
    }
    async function perform(action) {
        if (busy || navigating) return;
        busy = true;
        const controls = [trigger, byId('account-out'), submit, byId('account-back'), google, ...document.querySelectorAll('[data-payment-channel]')];
        for (const el of controls) el.disabled = true;
        email.readOnly = otp.readOnly = true;
        error.textContent = '';
        updatePurchase();
        cooldown();
        try { await action(); }
        catch (reason) {
            const message = reason.status === 429 ? copy.limit : copy.retry;
            if (dialog.open) error.textContent = message;
            else notice(message);
        } finally {
            busy = false;
            email.readOnly = otp.readOnly = false;
            for (const el of controls) el.disabled = false;
            updateSubmit();
            updatePurchase();
            cooldown();
        }
    }

    // 六个格子只负责显示，粘贴、自动填充、校验仍由一个原生输入框承担。
    function updateSubmit() {
        submit.disabled = busy || !(otp.disabled ? email : otp).validity.valid;
        const digits = byId('account-digits').children;
        for (let i = 0; i < digits.length; i++) {
            digits[i].textContent = otp.value[i] || '';
            digits[i].classList.toggle('is-active', i === otp.value.length);
        }
    }
    email.oninput = otp.oninput = () => {
        error.textContent = '';
        // 粘贴验证码时先去掉分隔符，避免浏览器提前截掉最后一位。
        if (!otp.disabled) otp.value = otp.value.replace(/\D/g, '').slice(0, 6);
        updateSubmit();
    };
    function stage(verify) {
        error.textContent = otp.value = '';
        byId('account-title').firstElementChild.hidden = verify;
        byId('account-title').lastElementChild.hidden = !verify;
        byId('account-legal').hidden = byId('account-email-label').hidden = email.disabled = verify;
        byId('account-back').hidden = byId('account-options').hidden = byId('account-verify').hidden = otp.disabled = !verify;
        submit.firstElementChild.hidden = verify;
        submit.lastElementChild.hidden = !verify;
        byId('account-social').hidden = verify || !account?.google;
        byId('account-sent').textContent = verify ? copy.sent + ' ' + email.value : '';
        updateSubmit();
        (verify ? otp : email).focus();
    }
    function login(intent) {
        setMenu(false);
        loginIntent = intent;
        dialog.showModal();
        stage(false);
    }
    function closeLogin() {
        loginIntent = null;
        clearTimeout(cooldownTimer);
        form.reset();
        updateSubmit();
        byId('account-sent').textContent = '';
        dialog.close();
    }
    byId('account-close').onclick = closeLogin;
    dialog.oncancel = event => { event.preventDefault(); closeLogin(); };
    byId('account-back').onclick = () => stage(false);
    trigger.onclick = () => {
        if (account?.user) setMenu(panel.hidden);
        else if (account) login();
        else perform(async () => {
            if (!await refresh()) throw new Error();
            if (account.user) setMenu(true);
            else login();
        });
    };
    // 同站标签页只通知状态变化，身份始终由各页向服务器重新核对。
    const changes = window.BroadcastChannel ? new window.BroadcastChannel('chatmemo-account') : null;
    function clearAccount() {
        account = null;
        retryIntent = null;
        if (dialog.open) closeLogin();
        render();
    }
    if (changes) changes.onmessage = () => {
        clearAccount();
        refresh(selected?.expected.market);
    };
    byId('account-out').onclick = () => perform(async () => {
        await request('sign-out', {});
        changes?.postMessage(null);
        retryIntent = null;
        setMenu(false);
        await refresh();
    });
    document.addEventListener('click', e => { if (!entry.contains(e.target)) setMenu(false); });
    entry.onfocusout = e => { if (e.relatedTarget && !entry.contains(e.relatedTarget)) setMenu(false); };
    for (const el of document.querySelectorAll('[data-site-locale-menu], [data-site-resources-menu]'))
        el.addEventListener('pointerenter', () => setMenu(false));
    entry.onkeydown = event => {
        if (event.key === 'Escape' && !panel.hidden) { setMenu(false); trigger.focus(); }
    };

    async function checkout(intent) {
        if (account && !account.offers.length) return; // 定价卡已说明暂无可购买方案。
        const body = purchaseBody(intent, account, language);
        if (!body) return notice(intent.expires <= Date.now() ? copy.expired : copy.changed);
        const started = revision;
        try {
            const result = await request('checkout', body);
            if (started !== revision) return;
            if (Object.entries(body.expected).some(([key, value]) => result.quote?.[key] !== value))
                throw Object.assign(new Error(), { status: 409 });
            const url = safeDestination(result.url, origin, 'checkout');
            retryIntent = null;
            location.assign(url);
            navigating = true;
        } catch (reason) {
            if (started !== revision) return;
            // 网络中断后重试仍使用原请求 ID。明确的身份或报价冲突须由用户重新选择。
            const stale = [401, 403, 409].includes(reason.status);
            retryIntent = stale ? null : { intent, user: body.expectedUserId };
            await refresh(intent.offer.expected.market);
            notice(stale ? copy.changed : reason.status === 429 ? copy.limit : copy.checkoutFailed);
        }
    }
    if (buy) buy.onclick = () => perform(async () => {
        if (!selected || !account || account.user?.canPurchase === false) return;
        const retry = retryIntent && retryIntent.user === account.user?.id && purchaseBody(retryIntent.intent, account, language)
            && retryIntent.intent.offer.paymentChannel === selected.paymentChannel;
        const intent = retry ? retryIntent.intent : { offer: selected, path: location.pathname, requestId: crypto.randomUUID(), expires: Date.now() + lifetime };
        if (!account.user) return login(intent);
        await checkout(intent);
    });

    async function sendCode() {
        const address = email.value.trim();
        const result = await request('email/send', { email: address });
        if (!result.ok) throw new Error();
        if (!dialog.open) return;
        resendAt = Date.now() + 60000;
        stage(true);
    }
    resend.onclick = () => perform(sendCode);
    form.onsubmit = event => {
        event.preventDefault();
        perform(async () => {
            if (otp.disabled) return sendCode();
            const address = email.value.trim();
            try {
                const result = await request('email/sign-in', { email: address, otp: otp.value });
                if (!result.ok) throw new Error();
            } catch (reason) {
                if (![400, 401, 403].includes(reason.status)) throw reason;
                otp.value = '';
                updateSubmit();
                otp.focus();
                error.textContent = copy.invalid;
                return;
            }
            changes?.postMessage(null);
            const intent = loginIntent;
            closeLogin();
            if (!await refresh(intent?.offer.expected.market)) throw new Error();
            if (account.user?.email.toLowerCase() !== address.toLowerCase()) return notice(copy.changed);
            if (intent) await checkout(intent);
        });
    };
    google.onclick = () => perform(async () => {
        const result = await request('google', { returnTo: location.pathname });
        const url = safeDestination(result.url, origin, 'google');
        if (!dialog.open) return;
        if (loginIntent) sessionStorage.setItem(purchaseKey, JSON.stringify(loginIntent));
        else sessionStorage.removeItem(purchaseKey);
        location.assign(url);
        navigating = true;
    });

    async function start() {
        const hash = location.hash;
        if (['#cm-signed-in', '#cm-cancelled', '#cm-login-failed'].includes(hash))
            history.replaceState(null, '', location.pathname + location.search);
        let intent;
        try { intent = consumePurchase(sessionStorage, location.pathname, hash); }
        catch { if (hash === '#cm-signed-in') notice(copy.expired); }
        const loaded = await refresh(intent?.offer.expected.market);
        entry.hidden = false;
        if (!loaded) {
            if (intent || hash.startsWith('#cm-')) notice(copy.retry);
            return;
        }
        if (hash === '#cm-cancelled') notice(copy.cancelled);
        if (hash === '#cm-login-failed' || hash === '#cm-signed-in' && !account.user) notice(copy.failed);
        if (hash === '#cm-signed-in' && account.user) changes?.postMessage(null);
        if (intent && buy && account.user) await perform(() => checkout(intent));
    }
    window.addEventListener('pageshow', event => {
        if (event.persisted) {
            navigating = false;
            entry.hidden = true;
            clearAccount();
            start();
        }
    });
    start();
})();
