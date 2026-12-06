import { mergeVary, prefersMarkdown, resolveMarkdownTarget } from './lib/markdown-negotiation.js';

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

    const htmlResponse = await next();
    const headers = new Headers(htmlResponse.headers);
    headers.set('vary', mergeVary(headers.get('vary'), 'Accept'));
    return new Response(request.method === 'HEAD' ? null : htmlResponse.body, {
        status: htmlResponse.status,
        headers
    });
}
