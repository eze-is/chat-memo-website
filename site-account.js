// 官网只持有页面投影。身份和权益由 Cookie 对应的云端会话决定。
(function () {
    'use strict';
    const marketKey = 'cm.loginMarket';
    const lifetime = 10 * 60 * 1000;
    const foregroundInterval = 3000;
    function apiOrigin(location) {
        if (['https://chatmemo.ai', 'https://www.chatmemo.ai'].includes(location.origin)) return 'https://api.chatmemo.ai';
        if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && /^https?:$/.test(location.protocol)) return location.origin;
        return null;
    }

    async function fetchAccount(origin, signal = AbortSignal.timeout(15000)) {
        const response = await fetch(origin + '/web/account', {
            method: 'GET', credentials: 'include', redirect: 'error', cache: 'no-store', signal
        });
        if (!response.ok) throw new Error();
        return response.json();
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
        if (!offer?.expected) return null;
        const { paymentChannel, expected, subscriptionTermsVersion } = offer;
        const { market, currency, amount, contentVersion } = expected;
        if (!Number.isSafeInteger(amount) || amount <= 0 || typeof contentVersion !== 'string' || !contentVersion.trim()) return null;
        const quote = { paymentChannel, expected: { market, currency, amount, contentVersion } };
        if (paymentChannel === 'creem' && market === 'global' && currency === 'USD' && subscriptionTermsVersion === 'creem-annual-v1')
            return { ...quote, subscriptionTermsVersion };
        if (paymentChannel === 'alipay' && market === 'cn' && currency === 'CNY' && subscriptionTermsVersion == null) return quote;
        return null;
    }

    function readAccount(data) {
        const { google, user, offers } = data;
        if (typeof google !== 'boolean' || !Array.isArray(offers)) throw new Error();
        if (user !== null && (typeof user.id !== 'string' || !user.id || typeof user.email !== 'string' || !user.email
            || !['pro', 'free'].includes(user.plan) || (user.canPurchase != null && typeof user.canPurchase !== 'boolean'))) throw new Error();
        const quotes = new Map();
        for (const item of offers) {
            const channel = item?.paymentChannel;
            quotes.set(channel, quotes.has(channel) ? null : offerForPage(item));
        }
        return { google, user, offers: [...quotes.values()].filter(Boolean) };
    }

    function localDate(seconds) {
        if (!Number.isSafeInteger(seconds) || seconds <= 0) return null;
        const date = new Date(seconds * 1000);
        return Number.isFinite(date.getTime()) ? date : null;
    }

    function eligibility(account, market) {
        const user = account?.user;
        const end = user?.plan === 'pro' ? localDate(user.currentContinuousEnd) : null;
        const start = end && localDate(user.currentStart);
        const period = { end, start: start && start < end ? start : null };
        if (user?.canPurchase === false)
            return { ...period, label: end ? 'activePlan' : 'annualPurchased', status: 'unknownPeriod' };
        if (!account || (user && user.canPurchase !== true))
            return { ...period, label: 'eligibilityUnknown', status: 'unknownPlan' };
        const status = user?.plan === 'pro' ? 'unknownPeriod' : 'noPro';
        if (!account.offers.length) return { ...period, label: 'purchaseClosed', status };
        const offer = account.offers.find(item => item.expected.market === market);
        if (!offer) return { ...period, label: market ? 'channelUnavailable' : 'buyAnnual', status };
        return { ...period, label: 'buyAnnual', status, action: user ? 'checkout' : 'login', offer };
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { apiOrigin, fetchAccount, safeDestination, readAccount };
        return;
    }

    const early = window.ChatMemoPricingStart;
    delete window.ChatMemoPricingStart;
    if (early) window.removeEventListener('pagehide', early.invalidate);
    const origin = apiOrigin(location);
    const byId = id => document.getElementById(id);
    const entry = byId('account-strip');
    if (!origin || !entry || !SiteI18n.isCanonicalPath('pricing')) {
        early?.changes?.close();
        return;
    }
    const language = document.documentElement.lang;
    const copy = JSON.parse(entry.dataset.messages);
    const lookup = byId('lookup-login'), logout = byId('logout'), dialog = byId('account-dialog');
    const form = byId('account-form'), email = byId('account-email'), otp = byId('account-otp');
    const submit = form.querySelector('[type=submit]'), resend = byId('account-resend'), error = byId('account-error');
    const buy = byId('pro-buy'), google = byId('account-google'), back = byId('account-back');
    let account, displayedMarket, chosenMarket, loginOrigin, retry, pending, revision = 0;
    let toastTimer, cooldownTimer, resendAt = 0;
    let foregroundRead, foregroundTimer, nextCheckAt = 0;

    function notice(message) {
        clearTimeout(toastTimer);
        byId('account-notice').textContent = message;
        if (message) toastTimer = setTimeout(() => { byId('account-notice').textContent = ''; }, 6500);
    }
    function requestSignal(timeoutMs) {
        const timeout = AbortSignal.timeout(timeoutMs);
        const cancel = pending?.signal;
        return cancel && AbortSignal.any ? AbortSignal.any([cancel, timeout]) : timeout;
    }
    async function request(path, body) {
        const cancel = pending?.signal;
        const signal = requestSignal(path === 'email/send' ? 25000 : 15000);
        const response = await fetch(origin + '/web/' + path, {
            method: 'POST', credentials: 'include', redirect: 'error', cache: 'no-store', signal,
            headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
        });
        cancel?.throwIfAborted();
        if (!response.ok) {
            const problem = path === 'checkout' && [403, 409].includes(response.status)
                ? await response.json().catch(() => null) : null;
            cancel?.throwIfAborted();
            throw Object.assign(new Error(), { status: response.status, code: problem?.error });
        }
        const result = await response.json();
        cancel?.throwIfAborted();
        return result;
    }
    function updatePurchase() {
        const { label, action } = eligibility(account, displayedMarket);
        buy.textContent = copy[label];
        buy.disabled = !!pending || !action;
    }
    const pricing = window.ChatMemoPricing?.init(document, window.fetch.bind(window), (_, market, choice) => {
        displayedMarket = market;
        chosenMarket = choice;
        updatePurchase();
    }, early?.trace);
    if (early) delete early.trace;

    function showDate(time, date) {
        if (!date) {
            time.textContent = '';
            time.removeAttribute('datetime');
            return;
        }
        const iso = [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-');
        time.dateTime = iso;
        time.textContent = language === 'zh-CN' ? iso.replaceAll('-', '.')
            : date.toLocaleDateString(language, { year: 'numeric', month: '2-digit', day: '2-digit' });
    }
    function render() {
        const user = account?.user;
        lookup.disabled = !!pending || account === undefined;
        byId('guest-identity').hidden = lookup.hidden = !!user;
        const letter = byId('letter'), address = byId('member-email');
        byId('membership').hidden = logout.hidden = byId('entitlement').hidden = letter.hidden = address.hidden = !user;
        letter.textContent = user ? Array.from(user.email)[0].toUpperCase() : '';
        const parts = user ? user.email.split(/(?=@)|(?<=\.)/) : [];
        address.replaceChildren(...parts.flatMap((part, i) => i ? [document.createElement('wbr'), part] : [part]));
        const { start, end, status } = eligibility(account, displayedMarket);
        byId('unopened').hidden = !user || !!end;
        byId('unopened').textContent = user && !end ? copy[status] : '';
        byId('access').hidden = !end;
        byId('validity-label').textContent = start ? copy.validity : copy.until;
        byId('start').hidden = !start;
        showDate(byId('start').querySelector('time'), start);
        showDate(byId('until'), end);
        byId('account-social').hidden = !account?.google || !otp.disabled;
        updatePurchase();
    }
    async function refresh(preferred, initial) {
        clearTimeout(foregroundTimer);
        const id = ++revision;
        const cancel = pending?.signal;
        let latest;
        try {
            const data = await (initial ?? fetchAccount(origin, requestSignal(15000)));
            cancel?.throwIfAborted();
            latest = data == null ? null : readAccount(data);
        } catch { latest = null; }
        if (id !== revision) return;
        if (latest && !preferred && JSON.stringify(latest) === JSON.stringify(account)) return account;
        if (account?.user?.id !== latest?.user?.id) notice('');
        account = latest;
        if (account && retry && retry.expectedUserId !== account.user?.id) retry = null;
        pricing?.(account?.offers ?? null, preferred);
        render();
        return account;
    }

    function revealAccount() {
        const current = revision;
        window.requestAnimationFrame(() => {
            if (current !== revision || !account?.user || dialog.open) return;
            entry.focus({ preventScroll: true });
            const plan = document.querySelector('.plan-pro');
            const amount = plan.querySelector('[data-price-market]:not([hidden]) .price-amount');
            const gap = window.innerHeight < 620 ? 8 : 24;
            const bottom = entry.getBoundingClientRect().bottom - window.innerHeight + gap;
            const top = plan.getBoundingClientRect().top - 76;
            const offset = Math.max(bottom, window.innerWidth <= 640 ? top : Math.min(top, 0));
            const maxScrollKeepingPriceVisible = (amount || buy).getBoundingClientRect().top - 76;
            window.scrollBy(0, Math.min(offset, maxScrollKeepingPriceVisible));
        });
    }
    function cooldown() {
        clearTimeout(cooldownTimer);
        const remaining = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
        resend.lastElementChild.textContent = remaining ? ' (' + remaining + ')' : '';
        resend.disabled = !!pending || remaining > 0;
        if (remaining && dialog.open && !otp.disabled) cooldownTimer = setTimeout(cooldown, 1000);
    }
    function setError(message, input) {
        error.textContent = message;
        email.removeAttribute('aria-invalid');
        otp.removeAttribute('aria-invalid');
        if (input) input.setAttribute('aria-invalid', 'true');
    }
    function setPending(operation) {
        pending = operation;
        const disabled = !!pending;
        for (const el of [lookup, logout, back, google, ...document.querySelectorAll('[data-payment-channel]')])
            el.disabled = disabled;
        email.readOnly = otp.readOnly = disabled;
        updateSubmit();
        updatePurchase();
        cooldown();
    }
    function cancelPending() {
        pending?.abort();
        setPending(null);
    }
    async function perform(action) {
        if (pending) return;
        const operation = new AbortController();
        const inDialog = dialog.open;
        setPending(operation);
        setError('');
        try {
            if (foregroundRead) {
                const userId = account?.user?.id;
                const latest = await foregroundRead;
                if (pending !== operation || !latest) return;
                if (latest.user?.id !== userId) return notice(copy.changed);
            }
            return await action();
        } catch (reason) {
            if (pending !== operation) return;
            const message = reason.status === 429 ? copy.limit : copy.retry;
            if (dialog.open) setError(message);
            else if (!inDialog) notice(message);
        } finally {
            if (pending === operation) setPending(null);
        }
    }

    // 六个格子只负责显示，粘贴、自动填充、校验仍由一个原生输入框承担。
    function updateSubmit() {
        const input = otp.disabled ? email : otp;
        submit.disabled = !!pending || !input.value.trim() || !input.validity.valid;
        const digits = byId('account-digits').children;
        for (let i = 0; i < digits.length; i++) {
            digits[i].textContent = otp.value[i] || '';
            digits[i].classList.toggle('is-active', i === otp.value.length);
        }
    }
    email.oninput = otp.oninput = () => {
        setError('');
        if (!otp.disabled) otp.value = otp.value.replace(/\D/g, '').slice(0, 6);
        updateSubmit();
    };
    email.onblur = event => {
        if (!event.relatedTarget && dialog.open && !email.disabled && email.value.trim() && !email.validity.valid)
            setError(copy.invalidEmail, email);
    };
    email.onkeydown = event => {
        if (event.key === 'Enter' && !email.validity.valid) {
            event.preventDefault();
            setError(copy.invalidEmail, email);
        }
    };
    function stage(verify) {
        setError('');
        otp.value = '';
        const title = byId('account-title');
        title.firstElementChild.hidden = verify;
        title.lastElementChild.hidden = !verify;
        dialog.removeAttribute('aria-labelledby');
        dialog.setAttribute('aria-label', (verify ? title.lastElementChild : title.firstElementChild).textContent);
        byId('account-legal').hidden = byId('account-email-label').hidden = email.disabled = verify;
        back.hidden = byId('account-options').hidden = byId('account-verify').hidden = otp.disabled = !verify;
        submit.firstElementChild.hidden = verify;
        submit.lastElementChild.hidden = !verify;
        byId('account-social').hidden = verify || !account?.google;
        byId('account-sent').textContent = verify ? copy.sent + ' ' + email.value : '';
        updateSubmit();
        if (!dialog.open) dialog.showModal();
        dialog.scrollTop = 0;
        (verify ? otp : email).focus({ preventScroll: true });
    }
    function login(source) {
        function open() {
            if (source === buy && eligibility(account, displayedMarket).action !== 'login') return;
            loginOrigin = source;
            stage(false);
        }
        return foregroundRead ? perform(open) : open();
    }
    function closeLogin(restore = true) {
        if (restore) cancelPending();
        clearTimeout(cooldownTimer);
        dialog.close();
        form.reset();
        setError('');
        updateSubmit();
        byId('account-sent').textContent = '';
        if (restore) loginOrigin.focus({ preventScroll: true });
    }
    byId('account-close').onclick = () => closeLogin();
    dialog.oncancel = event => { event.preventDefault(); closeLogin(); };
    back.onclick = () => stage(false);
    lookup.onclick = () => {
        if (pending || account === undefined || account?.user) return;
        if (account) return login(lookup);
        return perform(async () => {
            const latest = await refresh();
            if (latest === null) throw new Error();
            if (latest?.user) revealAccount();
            else if (latest) login(lookup);
        });
    };

    // 同站标签页只通知状态变化，身份始终由各页向服务器重新核对。
    const changes = early?.changes ?? (window.BroadcastChannel ? new window.BroadcastChannel('chatmemo-account') : null);
    function clearAccount() {
        account = undefined;
        retry = null;
        notice('');
        if (dialog.open) closeLogin(false);
        render();
    }
    function discardSession() {
        ++revision;
        clearTimeout(foregroundTimer);
        foregroundRead = null;
        nextCheckAt = 0;
        cancelPending();
        clearAccount();
    }
    if (changes) changes.onmessage = () => {
        discardSession();
        refresh();
    };
    logout.onclick = async () => {
        const signedOut = await perform(async () => {
            await request('sign-out', {});
            changes?.postMessage(null);
            clearAccount();
            const latest = await refresh();
            if (latest === null) throw new Error();
            return latest && !latest.user;
        });
        if (signedOut) {
            lookup.focus({ preventScroll: true });
            entry.scrollIntoView({ block: 'nearest' });
        }
    };

    function sameOffer(left, right) {
        return JSON.stringify(left) === JSON.stringify(right);
    }
    async function checkout(offer) {
        if (!sameOffer(offer, eligibility(account, displayedMarket).offer)) return notice(copy.changed);
        const started = revision;
        const expectedUserId = account.user.id;
        const reuse = retry && retry.expectedUserId === expectedUserId && retry.expires > Date.now()
            && sameOffer(retry.offer, offer);
        const order = reuse ? retry : { offer, expectedUserId, requestId: crypto.randomUUID(), expires: Date.now() + lifetime };
        try {
            const result = await request('checkout', { expectedUserId, requestId: order.requestId, uiLanguage: language, ...offer });
            if (started !== revision) return;
            if (Object.entries(offer.expected).some(([key, value]) => result.quote?.[key] !== value))
                throw Object.assign(new Error(), { status: 409, code: 'quote_changed' });
            const url = safeDestination(result.url, origin, 'checkout');
            retry = order;
            location.assign(url);
        } catch (reason) {
            if (started !== revision) return;
            // 网络中断后重试仍使用原请求 ID。明确的身份或报价冲突须由用户重新选择。
            const stale = [401, 403, 409].includes(reason.status);
            retry = stale ? null : order;
            const latest = await refresh();
            if (latest === undefined) return;
            if (reason.status === 401 || (latest && latest.user?.id !== expectedUserId)) return notice(copy.changed);
            if (reason.status === 409) {
                if (reason.code === 'paid_remaining') return notice(copy.paidRemaining);
                if (reason.code === 'order_in_progress') return notice(copy.orderInProgress);
                if (reason.code === 'quote_changed' || reason.code === 'account_changed') return notice(copy.changed);
            }
            if (reason.code === 'payment_unavailable') return notice(copy.channelUnavailable);
            notice(reason.status === 429 ? copy.limit : copy.checkoutFailed);
        }
    }
    buy.onclick = () => {
        if (pending || dialog.open) return;
        const { action, offer } = eligibility(account, displayedMarket);
        if (action === 'login') return login(buy);
        if (action === 'checkout') return perform(() => checkout(offer));
    };

    async function sendCode() {
        try {
            const result = await request('email/send', { email: email.value.trim() });
            if (!result.ok) throw new Error();
        } catch (reason) {
            if (reason.status !== 400 || !dialog.open) throw reason;
            stage(false);
            setError(copy.invalidEmail, email);
            return;
        }
        if (!dialog.open) return;
        resendAt = Date.now() + 60000;
        stage(true);
    }
    resend.onclick = () => {
        if (!resend.disabled && !otp.disabled) return perform(sendCode);
    };
    form.onsubmit = event => {
        event.preventDefault();
        if (pending || !dialog.open) return;
        const input = otp.disabled ? email : otp;
        if (!input.value.trim() || !input.validity.valid) {
            setError(otp.disabled ? copy.invalidEmail : copy.invalid, input);
            input.focus({ preventScroll: true });
            return;
        }
        if (otp.disabled) return perform(sendCode);
        return perform(async () => {
            const address = email.value.trim();
            try {
                const result = await request('email/sign-in', { email: address, otp: otp.value });
                if (!result.ok) throw new Error();
            } catch (reason) {
                if (![400, 401, 403].includes(reason.status) || !dialog.open) throw reason;
                otp.value = '';
                updateSubmit();
                otp.focus({ preventScroll: true });
                setError(copy.invalid, otp);
                return;
            }
            changes?.postMessage(null);
            const active = dialog.open;
            if (active) closeLogin(false);
            const latest = await refresh();
            if (!active || latest === undefined) return;
            if (!latest) return notice(copy.retry);
            if (!latest.user) return notice(copy.failed);
            if (latest.user.email.toLowerCase() !== address.toLowerCase()) return notice(copy.changed);
            revealAccount();
        });
    };
    google.onclick = () => perform(async () => {
        if (!account?.google || !dialog.open || !otp.disabled) return;
        const result = await request('google', { returnTo: location.pathname });
        const url = safeDestination(result.url, origin, 'google');
        if (!dialog.open) return;
        try {
            if (chosenMarket) sessionStorage.setItem(marketKey, chosenMarket);
        } catch { /* 禁用网页存储不影响 Google 登录。 */ }
        location.assign(url);
    });

    async function start() {
        const hash = location.hash;
        const returned = ['#cm-signed-in', '#cm-cancelled', '#cm-login-failed'].includes(hash);
        if (returned) history.replaceState(null, '', location.pathname + location.search);
        let preferred;
        try {
            const market = sessionStorage.getItem(marketKey);
            sessionStorage.removeItem(marketKey);
            if (returned && (market === 'cn' || market === 'global')) preferred = market;
        } catch { /* 不可用时沿用页面默认渠道。 */ }
        const initial = early?.account;
        if (early) delete early.account;
        const latest = await refresh(preferred, initial);
        if (latest === undefined) return;
        if (!latest) return notice(copy.retry);
        if (hash === '#cm-cancelled') notice(copy.cancelled);
        if (hash === '#cm-login-failed' || hash === '#cm-signed-in' && !latest.user) notice(copy.failed);
        if (hash === '#cm-signed-in' && latest.user) {
            changes?.postMessage(null);
            revealAccount();
        }
    }
    let away = document.hidden || !document.hasFocus();
    async function recheck() {
        if (away || account === undefined || pending || dialog.open || foregroundRead) return;
        const wait = nextCheckAt - Date.now();
        if (wait > 0) {
            foregroundTimer = setTimeout(recheck, wait);
            return;
        }
        const read = foregroundRead = refresh();
        const latest = await read;
        if (foregroundRead !== read) return;
        foregroundRead = null;
        nextCheckAt = latest ? Date.now() + foregroundInterval : 0;
        if (latest === null) notice(copy.retry);
    }
    function leave() {
        away = true;
        clearTimeout(foregroundTimer);
    }
    function foreground() {
        if (!away || document.hidden) return;
        away = false;
        recheck();
    }
    window.addEventListener('blur', leave);
    window.addEventListener('focus', foreground);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) leave();
        else foreground();
    });
    window.addEventListener('pagehide', event => {
        if (event.persisted) discardSession();
    });
    window.addEventListener('pageshow', event => {
        if (event.persisted) {
            away = false;
            if (account !== undefined) discardSession();
            start();
        }
    });
    entry.hidden = byId('pro-purchase').hidden = false;
    render();
    start();
})();
