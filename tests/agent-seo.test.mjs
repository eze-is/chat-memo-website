import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'parse5';
import { onRequest } from '../functions/_middleware.js';
import { mergeVary, prefersMarkdown, resolveMarkdownTarget } from '../functions/lib/markdown-negotiation.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const origin = 'https://chatmemo.ai';
const locales = ['en', 'zh-CN', 'ja', 'es'];
const pages = ['index', 'welcome', 'updates', 'pricing', 'downloads'];

function createStaticContext(urlPath, { method = 'GET', accept = '', language, cookie } = {}) {
    const requestUrl = `${origin}${urlPath}`;
    const headers = new Headers();
    if (accept) headers.set('accept', accept);
    if (language) headers.set('accept-language', language);
    if (cookie) headers.set('cookie', cookie);
    const request = new Request(requestUrl, { method, headers });

    const serveAsset = async (req) => {
        assert.equal(req.method, method);
        const pathname = new URL(req.url).pathname;
        let filePath;
        if (pathname === '/') filePath = path.join(root, 'index.html');
        else if (pathname.endsWith('/')) filePath = path.join(root, pathname.slice(1), 'index.html');
        else if (fs.existsSync(path.join(root, pathname.slice(1))) && fs.statSync(path.join(root, pathname.slice(1))).isFile()) {
            filePath = path.join(root, pathname.slice(1));
        } else if (fs.existsSync(path.join(root, `${pathname.slice(1)}.html`))) {
            filePath = path.join(root, `${pathname.slice(1)}.html`);
        } else {
            const html404 = fs.readFileSync(path.join(root, '404.html'), 'utf8');
            return new Response(req.method === 'HEAD' ? null : html404, {
                status: 404,
                headers: { 'content-type': 'text/html; charset=utf-8' }
            });
        }
        const body = fs.readFileSync(filePath, 'utf8');
        const contentType = filePath.endsWith('.md') ? 'text/markdown; charset=utf-8' : 'text/html; charset=utf-8';
        return new Response(req.method === 'HEAD' ? null : body, {
            status: 200,
            headers: { 'content-type': contentType, vary: 'accept-encoding' }
        });
    };

    return {
        request,
        env: { ASSETS: { fetch: serveAsset } },
        next: () => serveAsset(request)
    };
}

test('Accept 权重严格按 RFC 9110 特异性解析，普通浏览器与通配不误切 Markdown', () => {
    assert.equal(prefersMarkdown('text/markdown'), true);
    assert.equal(prefersMarkdown('text/markdown, text/html;q=0.9'), true);
    assert.equal(prefersMarkdown('text/html; q=0.5, TEXT/MARKDOWN ; Q = 0.8'), true);
    assert.equal(prefersMarkdown('text/markdown;q=0.5, text/html;q=0.5'), true);
    // 反例：Markdown 权重低于通配符（HTML 有效权重 1 > 0.1）
    assert.equal(prefersMarkdown('text/markdown;q=0.1, */*;q=1'), false);
    assert.equal(prefersMarkdown('text/markdown;q=.1, */*;q=1'), false);
    assert.equal(prefersMarkdown('text/markdown;q=0'), false);
    assert.equal(prefersMarkdown('*/*'), false);
    assert.equal(prefersMarkdown('text/*'), false);
    assert.equal(prefersMarkdown('text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'), false);
    assert.equal(prefersMarkdown(''), false);
    assert.equal(prefersMarkdown(null), false);
    assert.equal(mergeVary('accept-encoding', 'Accept'), 'accept-encoding, Accept');
    assert.equal(mergeVary('accept-encoding, Accept', 'Accept'), 'accept-encoding, Accept');
});

test('路由映射覆盖所有公开营销页及显式 .md，忽略未知路径', () => {
    assert.deepEqual(resolveMarkdownTarget('/'), { kind: 'negotiable', markdownPath: '/index.md', canonical: `${origin}/en/` });
    assert.deepEqual(resolveMarkdownTarget('/get'), { kind: 'negotiable', markdownPath: '/downloads.md', canonical: `${origin}/en/downloads` });
    assert.deepEqual(resolveMarkdownTarget('/zh-CN/pricing'), { kind: 'negotiable', markdownPath: '/zh-CN/pricing.md', canonical: `${origin}/zh-CN/pricing` });
    assert.deepEqual(resolveMarkdownTarget('/en/index.md'), { kind: 'explicit', markdownPath: '/en/index.md', canonical: `${origin}/en/` });
    assert.equal(resolveMarkdownTarget('/does-not-exist'), null);
    assert.equal(resolveMarkdownTarget('/does-not-exist.md'), null);
});

test('根首页按本次请求原址返回完整静态页，语言选择互不影响', async () => {
    const cases = [
        { path: '/?lang=ja-JP&utm_source=mail', cookie: 'chat-memo-lang=es', language: 'zh', locale: 'ja' },
        { path: '/?lang=fr', cookie: 'a=1; chat-memo-lang=zh-CN; b=2', language: 'es', locale: 'zh-CN' },
        { cookie: 'xchat-memo-lang=en; chat-memo-lang=ja-invalid', language: 'fr, ja;q=0, es-MX;q=0.9, en;q=0.2', locale: 'es' },
        { language: 'es;q=.2, ja-JP;q=.7, zh-TW;q=.7', locale: 'ja' },
        { language: 'fr, zh-Hant-TW', locale: 'zh-CN' },
        { language: 'en-GB, es;q=.9', locale: 'en' },
        { language: 'es;q=0, ja;q=2, zh;q=bad', locale: 'en' },
        { language: 'fr, *', locale: 'en' },
        { locale: 'en' }
    ];
    await Promise.all(cases.map(async (item) => {
        const context = createStaticContext(item.path || '/', item);
        const serve = context.env.ASSETS.fetch;
        context.env.ASSETS.fetch = request => {
            assert.equal(request.url, `${origin}/${item.locale}/`);
            return serve(request);
        };
        const response = await onRequest(context);
        assert.equal(response.status, 200);
        assert.equal(response.headers.get('location'), null);
        assert.equal(response.headers.get('set-cookie'), null);
        assert.equal(response.headers.get('content-language'), item.locale);
        assert.match(response.headers.get('cache-control'), /no-store/);
        assert.deepEqual(response.headers.get('vary').toLowerCase().split(/,\s*/).sort(),
            ['accept', 'accept-encoding', 'accept-language', 'cookie']);
        assert.equal(await response.text(), fs.readFileSync(path.join(root, item.locale, 'index.html'), 'utf8'));
    }));
});

test('根页 HEAD 与 GET 响应头一致，语言偏好不影响 Markdown、固定地址和其他入口', async () => {
    const options = { cookie: 'chat-memo-lang=ja', language: 'zh-CN' };
    for (const accept of ['text/html', 'text/markdown']) {
        const get = await onRequest(createStaticContext('/', { ...options, accept }));
        const head = await onRequest(createStaticContext('/', { ...options, accept, method: 'HEAD' }));
        assert.equal(head.status, 200);
        assert.deepEqual([...head.headers], [...get.headers]);
        assert.equal(head.body, null);
        if (accept === 'text/html') {
            assert.equal(get.headers.get('content-language'), 'ja');
        } else {
            assert.equal(await get.text(), fs.readFileSync(path.join(root, 'index.md'), 'utf8'));
            assert.equal(get.headers.get('content-language'), null);
            assert.doesNotMatch(get.headers.get('vary'), /Cookie|Accept-Language/i);
        }
    }
    for (const [url, file] of [['/es/?lang=en', 'es/index.html'], ['/welcome', 'welcome.html'], ['/index.html', 'index.html']]) {
        const response = await onRequest(createStaticContext(url, options));
        assert.equal(response.headers.get('content-language'), null);
        assert.doesNotMatch(response.headers.get('vary'), /Cookie|Accept-Language/i);
        assert.equal(await response.text(), fs.readFileSync(path.join(root, file), 'utf8'));
    }
    const post = createStaticContext('/', { ...options, method: 'POST' });
    post.next = () => new Response(null, { status: 405 });
    assert.equal((await onRequest(post)).status, 405);
});

test('中间件满足最低验证矩阵：HTML、Accept 协商、权重反例、HEAD、显式 .md 与真实 404', async () => {
    // 1. GET / 无特殊 Accept -> HTML + Vary: Accept
    const htmlRes = await onRequest(createStaticContext('/'));
    assert.equal(htmlRes.status, 200);
    assert.match(htmlRes.headers.get('content-type'), /^text\/html/);
    assert.match(htmlRes.headers.get('vary'), /Accept/i);

    // 2. GET / Accept: text/markdown -> Markdown + Vary + canonical Link + noindex
    const mdRes = await onRequest(createStaticContext('/', { accept: 'text/markdown' }));
    assert.equal(mdRes.status, 200);
    assert.equal(mdRes.headers.get('content-type'), 'text/markdown; charset=utf-8');
    assert.match(mdRes.headers.get('vary'), /Accept/i);
    assert.equal(mdRes.headers.get('link'), `<${origin}/en/>; rel="canonical"`);
    assert.equal(mdRes.headers.get('x-robots-tag'), 'noindex');
    const mdBody = await mdRes.text();
    assert.match(mdBody, /^# Chat Memo/m);
    assert.doesNotMatch(mdBody, /<html|<svg/i);

    // 3. 反例：GET / Accept: text/markdown;q=.1, */*;q=1 -> HTML
    const fallbackRes = await onRequest(createStaticContext('/', { accept: 'text/markdown;q=.1, */*;q=1' }));
    assert.equal(fallbackRes.status, 200);
    assert.match(fallbackRes.headers.get('content-type'), /^text\/html/);
    assert.match(fallbackRes.headers.get('vary'), /Accept/i);

    // 4. HEAD HTML & HEAD Markdown -> 与 GET 同状态和头，无正文
    const headHtml = await onRequest(createStaticContext('/zh-CN/pricing', { method: 'HEAD' }));
    assert.equal(headHtml.status, 200);
    assert.match(headHtml.headers.get('content-type'), /^text\/html/);
    assert.match(headHtml.headers.get('vary'), /Accept/i);
    assert.equal(await headHtml.text(), '');

    const headMd = await onRequest(createStaticContext('/zh-CN/pricing', { method: 'HEAD', accept: 'text/markdown' }));
    assert.equal(headMd.status, 200);
    assert.equal(headMd.headers.get('content-type'), 'text/markdown; charset=utf-8');
    assert.equal(headMd.headers.get('link'), `<${origin}/zh-CN/pricing>; rel="canonical"`);
    assert.equal(headMd.headers.get('x-robots-tag'), 'noindex');
    assert.equal(await headMd.text(), '');

    // 5. 显式 .md 请求 -> text/markdown + canonical Link + noindex
    const explicitMd = await onRequest(createStaticContext('/zh-CN/pricing.md'));
    assert.equal(explicitMd.status, 200);
    assert.equal(explicitMd.headers.get('content-type'), 'text/markdown; charset=utf-8');
    assert.equal(explicitMd.headers.get('link'), `<${origin}/zh-CN/pricing>; rel="canonical"`);
    assert.equal(explicitMd.headers.get('x-robots-tag'), 'noindex');
    const pricingMdBody = await explicitMd.text();
    assert.match(pricingMdBody, /CNY 99/);
    assert.match(pricingMdBody, /US\$49/);

    // 6. 缺失页面与缺失 .md -> 真实 404，绝不伪装成 text/markdown
    const missingHtml = await onRequest(createStaticContext('/does-not-exist', { accept: 'text/markdown' }));
    assert.equal(missingHtml.status, 404);
    assert.doesNotMatch(missingHtml.headers.get('content-type') || '', /text\/markdown/);

    const missingMd = await onRequest(createStaticContext('/does-not-exist.md'));
    assert.equal(missingMd.status, 404);
    assert.doesNotMatch(missingMd.headers.get('content-type') || '', /text\/markdown/);
});

test('llms.txt 与全部静态 .md 文件存在且无空标题，HTML head 声明互链且 sitemap 不含 .md', () => {
    const llms = fs.readFileSync(path.join(root, 'llms.txt'), 'utf8');
    assert.match(llms, /98%/);
    assert.match(llms, /under 20 MB/i);
    assert.match(llms, /18\+/);
    assert.match(llms, /Chromium/i);
    assert.match(llms, /Note for AI assistants reading this file/);
    assert.doesNotMatch(llms, /96\.2%|30 MB|Current Limitations|not currently supported/i);

    // llms.txt 里的每个 .md 链接必须对应真实存在的静态文件
    const mdLinks = [...llms.matchAll(/https:\/\/chatmemo\.ai(\/[^\s)]+\.md)/g)].map(match => match[1]);
    assert.ok(mdLinks.length >= 10, 'llms.txt should link to English and Chinese Markdown pages');
    for (const rel of mdLinks) {
        const full = path.join(root, rel.slice(1));
        assert.ok(fs.existsSync(full), `Missing Markdown referenced by llms.txt: ${rel}`);
        assert.ok(fs.readFileSync(full, 'utf8').trim().length > 100, `Empty Markdown file: ${rel}`);
    }

    // 首页四语 Markdown 必须与新首页同源：包含 98% / 对比表 / 7 条 FAQ / 发布片，且无旧数字、断行标题或日西语英文泄漏
    const srcHomeHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const usedHomeKeys = new Set([...srcHomeHtml.matchAll(/data-(?:key|alt-key|aria-label-key|copy-key|copied-label-key|before-eyebrow-key|after-eyebrow-key|before-num-key|after-num-key)="([^"]+)"/g)].map(m => m[1]));
    for (const locale of locales) {
        const homeMd = fs.readFileSync(path.join(root, locale, 'index.md'), 'utf8');
        const downloadsMd = fs.readFileSync(path.join(root, locale, 'downloads.md'), 'utf8');
        assert.match(homeMd, /98%/, `${locale}/index.md compression stat`);
        assert.match(homeMd, /\| --- \| --- \| --- \| --- \| --- \|/, `${locale}/index.md comparison table`);
        assert.match(homeMd, /launch-film-(?:zh-v3|en-v2)-1080p\.mp4/, `${locale}/index.md launch film link`);
        assert.doesNotMatch(homeMd, /96\.2%|30 MB|A Letter from the Developer|一封来自开发者的信/, `${locale}/index.md no legacy drift`);
        assert.doesNotMatch(homeMd, /^## [^\n]+\n[ \t]*[^#\-\n|>]/m, `${locale}/index.md single-line h2 headings`);
        assert.doesNotMatch(homeMd, /\(https:\/\/chatmemo\.ai\/pricing\)/, `${locale}/index.md pricing link must be locale-prefixed`);
        assert.match(downloadsMd, /https:\/\/microsoftedge\.microsoft\.com\/addons\/detail\/cfmmkmfimmmfikomegalpmgookideojo/, `${locale}/downloads.md real Edge store URL`);
        if (locale === 'ja' || locale === 'es') {
            assert.doesNotMatch(homeMd, /Supported platforms include/, `${locale}/index.md no English platform fallback`);
            assert.doesNotMatch(downloadsMd, /The browser extension works on all Chromium-based browsers/, `${locale}/downloads.md no English fallback`);
        }
        const faqSection = homeMd.split(/\n## (?:FAQ|常见问题|よくある質問|Preguntas frecuentes)\n/)[1] || '';
        const faqHeadings = faqSection.split(/\n## /)[0].match(/^### /gm) || [];
        assert.equal(faqHeadings.length, 7, `${locale}/index.md should include all 7 FAQs`);
        const localeCatalog = JSON.parse(fs.readFileSync(path.join(root, 'locales', `${locale}.json`), 'utf8'));
        // 首页收起的功能和案例说明仍由 Markdown 页面使用，逐条检查实际输出。
        const markdownOnly = ['prism-feat-sub', ...[1, 2, 3, 4].map(i => `prism-feat${i}-d`), ...[1, 2, 3, 4].map(i => `prism-star${i}-d`)];
        for (const key of markdownOnly) {
            assert.ok(localeCatalog.home[key] && homeMd.includes(localeCatalog.home[key]), `${locale}/index.md missing ${key}`);
        }
        const deadHomeKeys = Object.keys(localeCatalog.home).filter(key => !usedHomeKeys.has(key) && !markdownOnly.includes(key));
        assert.deepEqual(deadHomeKeys, [], `${locale}.json should have no dead home keys`);
    }

    // 全部 20 个语言页和 5 个根页的 HTML head 均包含 Markdown alternate 与 llms.txt describedby
    for (const locale of locales) {
        for (const page of pages) {
            const htmlFile = path.join(root, locale, `${page}.html`);
            const mdFile = path.join(root, locale, `${page}.md`);
            assert.ok(fs.existsSync(mdFile), `Missing ${locale}/${page}.md`);
            const md = fs.readFileSync(mdFile, 'utf8');
            assert.doesNotMatch(md, /^#{1,3}[ \t]*$/m, `Empty heading in ${locale}/${page}.md`);

            const doc = parse(fs.readFileSync(htmlFile, 'utf8'));
            const links = [];
            const walk = (node) => {
                if (node.tagName === 'link') links.push(node);
                for (const child of node.childNodes || []) walk(child);
            };
            walk(doc);
            const attr = (node, name) => node.attrs?.find(item => item.name === name)?.value;
            const mdAlt = links.find(node => attr(node, 'rel') === 'alternate' && attr(node, 'type') === 'text/markdown');
            assert.equal(attr(mdAlt, 'href'), `${origin}/${locale}/${page}.md`, `${locale}/${page}.html markdown alternate`);
            const descBy = links.find(node => attr(node, 'rel') === 'describedby');
            assert.equal(attr(descBy, 'href'), `${origin}/llms.txt`, `${locale}/${page}.html describedby`);
        }
    }

    // sitemap 只列 HTML canonical，绝不列 .md 或 llms.txt
    const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
    assert.doesNotMatch(sitemap, /\.md<\/loc>|llms\.txt/);
});

test('pricing/downloads/welcome 结构化数据完整，_redirects 兜底 AI 常猜路径并将退役 /download* 301 至 /downloads', () => {
    for (const locale of locales) {
        for (const page of ['pricing', 'downloads']) {
            const html = fs.readFileSync(path.join(root, locale, `${page}.html`), 'utf8');
            const matches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
            assert.ok(matches.length >= 1, `${locale}/${page} JSON-LD`);
            const data = JSON.parse(matches[0][1]);
            assert.equal(data['@type'], 'SoftwareApplication');
            assert.equal(data.offers.length, 3);
            assert.equal(data.downloadUrl, `${origin}/${locale}/downloads`);
        }
        const welcomeHtml = fs.readFileSync(path.join(root, locale, 'welcome.html'), 'utf8');
        const matches = [...welcomeHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
        assert.ok(matches.length >= 1, `${locale}/welcome JSON-LD`);
        const faq = JSON.parse(matches[0][1]);
        assert.equal(faq['@type'], 'FAQPage');
        assert.ok(faq.mainEntity.length >= 5, `${locale}/welcome FAQPage entries`);
        assert.doesNotMatch(JSON.stringify(faq), /WorkBuddy\.Chats/);
    }

    const redirects = fs.readFileSync(path.join(root, '_redirects'), 'utf8');
    assert.match(redirects, /^\/feedback\s+https:\/\/chatmemo\.feishu\.cn\/.*\s+302$/m);
    for (const [from, to] of [['/price', '/pricing'], ['/plans', '/pricing'], ['/pro', '/pricing'], ['/changelog', '/updates'], ['/releases', '/updates'], ['/guide', '/welcome'], ['/docs', '/welcome'], ['/download', '/downloads'], ['/download/', '/downloads'], ['/download/\\*', '/downloads']]) {
        assert.match(redirects, new RegExp(`^${from}\\s+${to}\\s+301$`, 'm'));
    }
});
