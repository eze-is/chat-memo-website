import { mergeVary, prefersMarkdown, resolveMarkdownTarget } from './lib/markdown-negotiation.js';
import siteI18n from '../site-i18n.js';

function acceptedLanguages(header) {
    return (header || '').split(',').map(item => {
        const [tag, weight] = item.split(';');
        const q = weight === undefined ? 1 : Number(weight.match(/^\s*q\s*=\s*(\d+(?:\.\d*)?|\.\d+)\s*$/i)?.[1]);
        return { tag, q };
    }).filter(item => item.q > 0 && item.q <= 1)
        .sort((a, b) => b.q - a.q)
        .map(item => item.tag);
}

function withMarkdownHeaders(response, canonical, negotiated) {
    const headers = new Headers(response.headers);
    headers.set('content-type', 'text/markdown; charset=utf-8');
    headers.set('link', `<${canonical}>; rel="canonical"`);
    headers.set('x-robots-tag', 'noindex');
    if (negotiated) headers.set('vary', mergeVary(headers.get('vary'), 'Accept'));
    return headers;
}

function isRealMarkdownAsset(response) {
    if (!response.ok) return false;
    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    // 静态资产不存在时 Pages 可能回退 404.html；绝不把 HTML 错误页标成 Markdown。
    return !contentType.includes('text/html');
}

export async function onRequest(context) {
    const { request, env, next } = context;
    if (request.method !== 'GET' && request.method !== 'HEAD') return next();

    const url = new URL(request.url);
    const target = resolveMarkdownTarget(url.pathname);
    if (!target) {
        // 缺失的 .md 路径返回真实 404，不把 HTML 404 伪装成 text/markdown。
        if (url.pathname.endsWith('.md')) {
            const response = await next();
            if (!response.ok) {
                return new Response(request.method === 'HEAD' ? null : 'Not Found\n', {
                    status: 404,
                    headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex' }
                });
            }
            return response;
        }
        return next();
    }

    if (target.kind === 'explicit') {
        const assetResponse = await next();
        if (!isRealMarkdownAsset(assetResponse)) {
            return new Response(request.method === 'HEAD' ? null : 'Not Found\n', {
                status: 404,
                headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex' }
            });
        }
        const headers = withMarkdownHeaders(assetResponse, target.canonical, false);
        return new Response(request.method === 'HEAD' ? null : assetResponse.body, {
            status: assetResponse.status,
            headers
        });
    }

    // 可协商 HTML 路由：默认返回 HTML 并加 Vary: Accept；显式优先 text/markdown 时返回对应静态 .md。
    if (prefersMarkdown(request.headers.get('accept'))) {
        const mdUrl = new URL(target.markdownPath, url.origin);
        const mdRequest = new Request(mdUrl.toString(), { method: request.method });
        const mdResponse = env?.ASSETS ? await env.ASSETS.fetch(mdRequest) : await fetch(mdRequest);
        if (isRealMarkdownAsset(mdResponse)) {
            const headers = withMarkdownHeaders(mdResponse, target.canonical, true);
            return new Response(request.method === 'HEAD' ? null : mdResponse.body, {
                status: mdResponse.status,
                headers
            });
        }
    }

    const homeLocale = url.pathname === '/' ? siteI18n.preferredLocale(
        url.searchParams.get('lang'), request.headers.get('cookie'), acceptedLanguages(request.headers.get('accept-language'))
    ) : null;
    const htmlResponse = homeLocale
        ? await env.ASSETS.fetch(new Request(new URL(siteI18n.pathFor(homeLocale, 'home'), url.origin), { method: request.method }))
        : await next();
    const headers = new Headers(htmlResponse.headers);
    headers.set('vary', mergeVary(headers.get('vary'), 'Accept'));
    if (homeLocale) {
        headers.set('content-language', homeLocale);
        headers.set('cache-control', 'private, no-store');
        headers.set('vary', mergeVary(headers.get('vary'), 'Accept-Language'));
        headers.set('vary', mergeVary(headers.get('vary'), 'Cookie'));
    }
    return new Response(request.method === 'HEAD' ? null : htmlResponse.body, {
        status: htmlResponse.status,
        headers
    });
}
