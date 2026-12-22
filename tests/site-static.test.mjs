import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse, parseFragment, serialize } from 'parse5';
import { loadBlogPosts } from '../scripts/blog-renderer.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const origin = 'https://chatmemo.ai';
const locales = ['en', 'zh-CN', 'ja', 'es'];
const pages = { home: 'index.html', welcome: 'welcome.html', updates: 'updates.html', pricing: 'pricing.html', downloads: 'downloads.html' };
const catalogs = Object.fromEntries(locales.map((locale) => [
    locale, JSON.parse(fs.readFileSync(path.join(root, 'locales', `${locale}.json`), 'utf8'))
]));
const { updates, desktopUpdates } = JSON.parse(fs.readFileSync(path.join(root, 'updates-data.json'), 'utf8'));

test('官网脚本和样式不落入旧下载 Worker 的 /download* 路由', () => {
    for (const file of Object.values(pages)) {
        for (const prefix of ['', ...locales]) {
            const html = fs.readFileSync(path.join(root, prefix, file), 'utf8');
            const document = parse(html);
            const assets = all(document, node => node.tagName === 'script' && attribute(node, 'src')
                || node.tagName === 'link' && attribute(node, 'rel') === 'stylesheet');
            for (const asset of assets) {
                const url = attribute(asset, asset.tagName === 'script' ? 'src' : 'href');
                assert.doesNotMatch(url, /^\/download/i, `${prefix}/${file}: ${url}`);
            }
        }
    }
});

function route(locale, page) {
    const prefix = `/${locale}`;
    return page === 'home' ? `${prefix}/` : `${prefix}/${page}`;
}

const neutralRoute = page => page === 'home' ? '/' : `/${page}`;

function each(node, visitor) {
    visitor(node);
    for (const child of node.childNodes || []) each(child, visitor);
}

function attribute(node, name) {
    return node.attrs?.find((item) => item.name === name)?.value;
}

function find(document, predicate) {
    let found = null;
    each(document, (node) => { if (!found && predicate(node)) found = node; });
    return found;
}

function all(document, predicate) {
    const result = [];
    each(document, (node) => { if (predicate(node)) result.push(node); });
    return result;
}

function textOf(node) {
    let value = '';
    each(node, (part) => { if (part.nodeName === '#text') value += part.value; });
    return value.replace(/\s+/g, ' ').trim();
}

function textFromMarkup(markup) {
    return textOf(parseFragment(markup));
}

function assertNavigationScript(document, file) {
    const scripts = all(document, (node) => node.tagName === 'script');
    const navScripts = scripts.filter((node) => attribute(node, 'src')?.split('?')[0] === '/site-nav.js');
    assert.equal(navScripts.length, 1, `${file} single navigation script`);
    const initIndex = scripts.findIndex((node) => textOf(node).includes('SiteNav.init()'));
    assert.ok(initIndex > scripts.indexOf(navScripts[0]), `${file} navigation initializes after script load`);
}

test('20 个静态语言 URL 的初始 HTML 含对应正文、元信息与互返语言链接', () => {
    const utilities = fs.readFileSync(path.join(root, 'resource/marketing-utilities.css'));
    const version = createHash('sha256').update(utilities).digest('hex').slice(0, 12);
    for (const page of Object.keys(pages)) {
        for (const locale of locales) {
            const file = path.join(root, locale, pages[page]);
            const html = fs.readFileSync(file, 'utf8');
            const document = parse(html);
            assert.doesNotMatch(html, /cdn\.tailwindcss\.com/, file);
            assert.ok(find(document, node => node.tagName === 'link' && attribute(node, 'rel') === 'stylesheet'
                && attribute(node, 'href') === `/resource/marketing-utilities.css?v=${version}`), file);
            assertNavigationScript(document, file);
            const catalog = catalogs[locale];
            const canonical = `${origin}${route(locale, page)}`;
            const htmlElement = find(document, (node) => node.tagName === 'html');
            assert.equal(attribute(htmlElement, 'lang'), locale, file);
            assert.match(attribute(htmlElement, 'data-catalog-version'), /^[a-f0-9]{12}$/, `${file} versioned translations`);
            const title = find(document, (node) => node.tagName === 'title');
            assert.equal(textOf(title), catalog.meta[page].title, file);
            const description = find(document, (node) => node.tagName === 'meta' && attribute(node, 'name') === 'description');
            assert.equal(attribute(description, 'content'), catalog.meta[page].description, file);
            assert.equal(find(document, (node) => node.tagName === 'meta' && attribute(node, 'name') === 'keywords'), null, `${file} obsolete keywords`);
            const canonicalLink = find(document, (node) => node.tagName === 'link' && attribute(node, 'rel') === 'canonical');
            assert.equal(attribute(canonicalLink, 'href'), canonical, file);
            for (const name of ['og:url', 'twitter:url']) {
                const meta = find(document, (node) => node.tagName === 'meta' && attribute(node, 'property') === name);
                assert.equal(attribute(meta, 'content'), canonical, `${file} ${name}`);
            }
            for (const name of ['og:title', 'twitter:title']) {
                const meta = find(document, (node) => node.tagName === 'meta' && attribute(node, 'property') === name);
                assert.equal(attribute(meta, 'content'), catalog.meta[page].title, `${file} ${name}`);
            }
            const alternates = all(document, (node) => node.tagName === 'link' && attribute(node, 'rel') === 'alternate' && attribute(node, 'hreflang'));
            assert.equal(alternates.length, 5, file);
            for (const other of locales) {
                const alternate = alternates.find((node) => attribute(node, 'hreflang') === other);
                assert.equal(attribute(alternate, 'href'), `${origin}${route(other, page)}`, `${file} ${other}`);
            }
            assert.equal(attribute(alternates.find((node) => attribute(node, 'hreflang') === 'x-default'), 'href'), `${origin}${neutralRoute(page)}`);

            const key = page === 'updates' ? 'updates-title' : page === 'pricing' ? 'pricing-title' : page === 'downloads' ? 'download-heading' : 'hero-title';
            const headline = find(document, (node) => attribute(node, 'data-key') === key);
            assert.equal(textOf(headline), textFromMarkup(catalog[page][key]), `${file} ${key}`);
            assert.ok(find(document, (node) => attribute(node, 'id') === 'navbar-container')?.childNodes?.length, `${file} navbar`);
            const navbar = find(document, (node) => attribute(node, 'id') === 'navbar-container');
            const downloadsLinks = all(navbar, (node) => node.tagName === 'a' && attribute(node, 'data-key') === 'nav-downloads');
            assert.equal(downloadsLinks.length, 2, `${file} desktop and mobile download page links`);
            for (const link of downloadsLinks) {
                assert.equal(attribute(link, 'href'), route(locale, 'downloads'), file);
                assert.equal(textOf(link), catalog.common['nav-downloads'], file);
            }
            const installerLinks = all(navbar, (node) => node.tagName === 'a' && attribute(node, 'data-desktop-download-primary') !== undefined);
            assert.equal(installerLinks.length, 2, `${file} desktop and mobile installer choices`);
            for (const link of installerLinks) assert.equal(attribute(link, 'href'), route(locale, 'downloads'), `${file} safe fallback`);
            assert.ok(find(document, (node) => attribute(node, 'id') === 'footer-container')?.childNodes?.length, `${file} footer`);
            assert.doesNotMatch(html, /(?:src|href|poster)="resource\//, `${file} relative asset`);
            const triggers = all(document, (node) => node.tagName === 'button' && attribute(node, 'data-site-locale-trigger') !== undefined);
            assert.equal(triggers.length, 1, `${file} single language control`);
            const trigger = triggers[0];
            assert.equal(attribute(trigger, 'aria-label'), catalog.common['language-label'], `${file} language label`);
            assert.equal(attribute(trigger, 'aria-expanded'), 'false', `${file} menu initially collapsed`);
            assert.ok(find(trigger, (node) => node.tagName === 'svg' && attribute(node, 'aria-hidden') === 'true'), `${file} decorative language icon`);
            const panels = all(document, (node) => attribute(node, 'data-site-locale-options') !== undefined);
            assert.equal(panels.length, 1, `${file} single language menu`);
            const panel = panels[0];
            assert.equal(attribute(trigger, 'aria-controls'), attribute(panel, 'id'), `${file} menu association`);
            assert.ok(attribute(panel, 'hidden') !== undefined, `${file} menu initially hidden`);
            const mobileTrigger = find(document, (node) => attribute(node, 'id') === 'mobile-menu-button');
            assert.equal(attribute(mobileTrigger, 'aria-controls'), 'mobile-menu', `${file} mobile menu association`);
            assert.equal(attribute(mobileTrigger, 'aria-expanded'), 'false', `${file} mobile menu initially collapsed`);
            const options = all(panel, (node) => node.tagName === 'button' && attribute(node, 'data-site-locale-option') !== undefined);
            assert.deepEqual(options.map((node) => attribute(node, 'data-site-locale-option')), ['zh-CN', 'en', 'ja', 'es'], `${file} language choices`);
            const selected = options.filter((node) => attribute(node, 'aria-current') === 'true');
            assert.equal(selected.length, 1, `${file} selected locale count`);
            assert.equal(attribute(selected[0], 'data-site-locale-option'), locale, `${file} selected locale`);
            assert.equal(all(document, (node) => node.tagName === 'select' && attribute(node, 'data-site-locale-select') !== undefined).length, 0, `${file} native picker retired`);
            for (const link of all(document, (node) => node.tagName === 'a' && attribute(node, 'title') === 'WeChat')) {
                assert.equal(attribute(link, 'href'), '#', `${file} WeChat placeholder`);
            }
        }
    }
});

test('四语更新记录在初始 HTML 中完整可见，结构化 FAQ 与正文同语', () => {
    for (const locale of locales) {
        const base = path.join(root, locale);
        const updatesHtml = fs.readFileSync(path.join(base, 'updates.html'), 'utf8');
        const updatesDocument = parse(updatesHtml);
        const timeline = all(updatesDocument, (node) => node.tagName === 'div' && (attribute(node, 'class') || '').split(' ').includes('timeline-item'));
        assert.equal(timeline.length, updates.length + desktopUpdates.length, locale);
        const container = find(updatesDocument, (node) => attribute(node, 'id') === 'updates-container');
        assert.ok(!(attribute(container, 'class') || '').split(' ').includes('hidden'), locale);
        assert.equal(attribute(container, 'data-rendered-locale'), locale);
        const leadText = updates[0].summary?.[locale] ?? updates[0].features[0].title[locale];
        assert.ok(textOf(container).includes(leadText), locale);

        const homeDocument = parse(fs.readFileSync(path.join(base, 'index.html'), 'utf8'));
        const faqScript = find(homeDocument, (node) => node.tagName === 'script' && attribute(node, 'type') === 'application/ld+json' && textOf(node).includes('FAQPage'));
        const faq = JSON.parse(textOf(faqScript));
        assert.equal(faq.mainEntity[0].name, textFromMarkup(catalogs[locale].home['faq1-q']));
        assert.equal(faq.mainEntity[0].acceptedAnswer.text, textFromMarkup(catalogs[locale].home['faq1-a']));
    }
});

test('sitemap 只列全部公开页与博客 canonical，并带与页面一致的 hreflang', () => {
    const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
    assert.match(sitemap, /xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml"/);
    const blogPosts = loadBlogPosts(root);
    const sitemapPages = [...Object.keys(pages), 'blog', ...blogPosts.map((post) => `blog/${post.slug}`)];
    const blocks = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => match[1]);
    const expected = sitemapPages.flatMap((page) => locales.map((locale) => `${origin}${route(locale, page)}`));
    const locations = blocks.map((block) => block.match(/<loc>([^<]+)<\/loc>/)[1]);
    assert.deepEqual(locations, expected);
    for (const [index, block] of blocks.entries()) {
        const page = sitemapPages[Math.floor(index / locales.length)];
        assert.match(block, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/, `${page} lastmod`);
        const links = [...block.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map((match) => [match[1], match[2]]);
        assert.deepEqual(links, [
            ...locales.map((locale) => [locale, `${origin}${route(locale, page)}`]),
            ['x-default', `${origin}${neutralRoute(page)}`]
        ]);
    }
    assert.match(fs.readFileSync(path.join(root, '404.html'), 'utf8'), /<meta name="robots" content="noindex">/);
    for (const file of ['index.html', ...locales.map((locale) => `${locale}/index.html`)]) {
        assert.doesNotMatch(fs.readFileSync(path.join(root, file), 'utf8'), /<meta name="robots" content="[^"]*noindex/);
    }
});

test('robots.txt 允许搜索引擎和 AI 爬虫，声明 Content-Signal 并指向 sitemap', () => {
    const robots = fs.readFileSync(path.join(root, 'robots.txt'), 'utf8');
    assert.match(robots, /^Sitemap:\s*https:\/\/chatmemo\.ai\/sitemap\.xml\s*$/m);
    assert.match(robots, /^Content-Signal:\s*search=yes,\s*ai-input=yes,\s*ai-train=yes\s*$/m);
    assert.doesNotMatch(robots, /Disallow:/);
    const groups = new Map();
    let agent = null;
    for (const line of robots.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        if (/^(Sitemap|Content-Signal):/i.test(trimmed)) continue;
        const match = trimmed.match(/^(User-agent|Allow|Disallow):\s*(.*)$/i);
        assert.ok(match, trimmed);
        if (match[1].toLowerCase() === 'user-agent') agent = match[2];
        else groups.set(agent, match[2]);
    }
    for (const bot of ['*', 'Googlebot', 'Bingbot', 'Baiduspider', 'DuckDuckBot', 'Applebot', 'YandexBot', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Bytespider', 'Amazonbot', 'CCBot']) {
        assert.equal(groups.get(bot), '/', bot);
    }
});

test('中英首页结构化数据可解析，且不把爬虫短语写进可见正文', () => {
    const copy = {
        en: {
            title: 'Chat Memo - Auto-save AI Chats & Share Memory Across AIs',
            description: 'Chat Memo is your cross-AI memory hub. Auto-save ChatGPT, Claude, DeepSeek, Codex & agent chats so every AI shares context locally. Featured on Chrome.',
            featureList: [
                'Auto-save and back up web AI and local agent chats with full formatting, code blocks, LaTeX equations, tables, and original images',
                'One-click setup across 18+ web AI platforms and local agents including ChatGPT, Claude, Gemini, DeepSeek, Codex, and Claude Code',
                'Cross-AI shared memory via MCP: search past chats offline, import official ChatGPT, DeepSeek, and Gemini export ZIPs, and switch AIs to keep going',
                '100% local private storage with 98% less disk space (under 20 MB per 1 GB of raw chats) and unlimited free core features'
            ],
            keywords: [
                'auto-save AI chats',
                'save AI chat history',
                'cross-AI shared memory',
                'shared AI memory',
                'share memory between ChatGPT and Claude',
                'export ChatGPT DeepSeek Gemini chats',
                'local MCP memory hub'
            ]
        },
        'zh-CN': {
            title: 'Chat Memo - 自动保存 AI 对话，让所有 AI 共享记忆',
            description: 'Chat Memo 是你的跨 AI 记忆中枢，自动保存 AI 对话，打通 ChatGPT、Claude、DeepSeek、Codex 等全球主流 AI 与 Agent，让所有 AI 共享记忆，换了 AI 也能保留对话记忆继续聊。获 Chrome 商店精选，记忆数据存在你的电脑上，支持随时搜索与导出。',
            featureList: [
                '自动保存并备份网页 AI 与本地 Agent 聊天记录，原貌留存图片、LaTeX 公式、代码与表格',
                '一键接入 18+ 主流网页 AI（ChatGPT、Claude、Gemini、DeepSeek、豆包、Kimi 等）与本地 Agent（Codex、Claude Code、WorkBuddy、Manus 等）',
                '跨 AI 共享记忆：全局秒级检索原文，支持一键导入 ChatGPT、DeepSeek、Gemini 官方历史导出包，通过 MCP 换个 AI 也能接着聊',
                '100% 纯本机隐私存储，省 98% 硬盘空间（每 1 GB 原始对话不到 20 MB），基础保存、搜索与导入导出免费不限条数'
            ],
            keywords: [
                '自动保存 AI 对话',
                '保存 AI 对话',
                '跨 AI 共享记忆',
                'AI 共享记忆',
                'ChatGPT 对话导出与备份',
                'DeepSeek 聊天记录保存',
                'MCP 本地记忆中枢',
                '换个 AI 接着聊'
            ]
        }
    };
    for (const locale of ['en', 'zh-CN']) {
        const files = locale === 'en' ? ['index.html', 'en/index.html'] : ['zh-CN/index.html'];
        for (const file of files) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const document = parse(html);
            assert.equal(textOf(find(document, (node) => node.tagName === 'title')), copy[locale].title, file);
            for (const name of ['description', 'og:description', 'twitter:description']) {
                const meta = find(document, (node) => node.tagName === 'meta' && (attribute(node, 'name') === name || attribute(node, 'property') === name));
                assert.equal(attribute(meta, 'content'), copy[locale].description, `${file} ${name}`);
            }
            for (const name of ['og:title', 'twitter:title']) {
                const meta = find(document, (node) => node.tagName === 'meta' && attribute(node, 'property') === name);
                assert.equal(attribute(meta, 'content'), copy[locale].title, `${file} ${name}`);
            }
            assert.equal(find(document, (node) => node.tagName === 'meta' && attribute(node, 'name') === 'keywords'), null, file);
            const scripts = all(document, (node) => node.tagName === 'script' && attribute(node, 'type') === 'application/ld+json');
            const data = scripts.map((node) => JSON.parse(textOf(node)));
            assert.deepEqual(data.map((item) => item['@type']), ['SoftwareApplication', 'WebSite', 'FAQPage', 'Organization', 'VideoObject'], file);
            const software = data[0];
            const website = data[1];
            const faq = data[2];
            const organization = data[3];
            const video = data[4];
            const filmNode = find(document, (node) => attribute(node, 'id') === 'cm-film-video');
            assert.equal(video.name, catalogs[locale].home['launch-film-region'], `${file} video name`);
            assert.equal(video.description, copy[locale].description, `${file} video description`);
            assert.equal(video.duration, 'PT1M21S', `${file} video duration`);
            assert.match(video.uploadDate, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/, `${file} video uploadDate`);
            assert.equal(video.contentUrl, attribute(filmNode, 'data-film-hd'), `${file} video contentUrl matches player`);
            assert.equal(video.thumbnailUrl, `${origin}${attribute(filmNode, 'data-poster').split('?')[0]}`, `${file} video thumbnailUrl matches poster`);
            assert.equal(video.embedUrl, `${origin}${route(locale, 'home')}`, `${file} video embedUrl`);
            assert.deepEqual(video.publisher, { '@id': `${origin}/#organization` }, `${file} video publisher`);
            assert.equal(software.name, 'Chat Memo');
            assert.equal(software.applicationCategory, 'ProductivityApplication');
            assert.equal(software.operatingSystem, 'Windows, macOS');
            assert.equal(software.browserRequirements, 'Chromium browsers (Chrome, Microsoft Edge, Arc, Brave, and more)');
            assert.equal(software.url, `${origin}${route(locale, 'home')}`);
            assert.equal(software.downloadUrl, `${origin}${route(locale, 'downloads')}`);
            assert.match(software.softwareVersion, /^\d+\.\d+\.\d+$/, `${file} softwareVersion`);
            assert.equal(software.screenshot, locale === 'zh-CN' ? `${origin}/resource/hero-desktop/poster.webp` : `${origin}/resource/home-prism/hero-desktop-poster-en.webp`);
            assert.equal(software.description, copy[locale].description);
            assert.deepEqual(software.featureList, copy[locale].featureList);
            assert.deepEqual(software.keywords, copy[locale].keywords);
            assert.equal(software.offers.length, 3, `${file} public offers`);
            assert.deepEqual(software.offers.map(item => item.priceCurrency), ['USD', 'USD', 'CNY']);
            for (const forbidden of ['aggregateRating', 'review', 'interactionStatistic']) {
                assert.equal(software[forbidden], undefined, `${file} ${forbidden}`);
            }
            assert.equal(website.name, 'Chat Memo');
            assert.equal(website.url, `${origin}${route(locale, 'home')}`);
            assert.equal(website.description, copy[locale].description);
            assert.equal(website.potentialAction, undefined);
            assert.equal(organization['@type'], 'Organization');
            assert.equal(organization.name, 'Chat Memo');
            assert.equal(organization.url, origin);
            assert.equal(organization.description, copy[locale].description);
            assert.ok(Array.isArray(organization.sameAs) && organization.sameAs.length >= 5);
            assert.ok(organization.sameAs.includes('https://x.com/eze_is_1'));
            assert.ok(organization.sameAs.includes('https://microsoftedge.microsoft.com/addons/detail/cfmmkmfimmmfikomegalpmgookideojo'));
            const questions = all(document, (node) => attribute(node, 'data-key')?.match(/^faq[1-7]-q$/));
            assert.equal(questions.length, 7, `${file} visible FAQ count`);
            assert.equal(faq.mainEntity.length, questions.length);
            for (const [index, question] of questions.entries()) {
                assert.equal(faq.mainEntity[index].name, textOf(question));
                const answer = question.parentNode.childNodes.find((node) => attribute(node, 'data-key') === question.attrs.find((item) => item.name === 'data-key').value.replace('-q', '-a'));
                assert.equal(faq.mainEntity[index].acceptedAnswer.text, textOf(answer));
            }
            // 页脚分组标题不再使用 h2 污染正文目录；Block 3 统计卡片使用 h3 不跳级
            const footerNode = find(document, (node) => attribute(node, 'id') === 'footer-container');
            assert.equal(all(footerNode, (node) => node.tagName === 'h2').length, 0, `${file} footer has no h2`);
            const trustSection = find(document, (node) => attribute(node, 'id') === 'trust');
            assert.equal(all(trustSection, (node) => node.tagName === 'h4').length, 0, `${file} trust section does not skip h3`);
            assert.equal(all(trustSection, (node) => node.tagName === 'h3').length, 3, `${file} trust section has 3 h3 stats`);
            const body = find(document, (node) => node.tagName === 'body');
            let visible = textOf(body);
            for (const script of scripts) visible = visible.replace(textOf(script), '');
            for (const phrase of copy[locale].featureList) assert.equal(visible.includes(phrase), false, `${file} visible ${phrase}`);
        }
    }
    for (const locale of ['ja', 'es']) {
        const document = parse(fs.readFileSync(path.join(root, locale, 'index.html'), 'utf8'));
        assert.equal(textOf(find(document, (node) => node.tagName === 'title')), catalogs[locale].meta.home.title);
        const software = JSON.parse(textOf(find(document, (node) => node.tagName === 'script' && attribute(node, 'type') === 'application/ld+json' && textOf(node).includes('SoftwareApplication'))));
        assert.equal(software.keywords, undefined, locale);
        assert.equal(software.offers.length, 3, locale);
        assert.equal(software.operatingSystem, 'Windows, macOS');
        assert.equal(software.description, catalogs[locale].meta.home.description);
        assert.equal(software.featureList[0], textFromMarkup(catalogs[locale].home['prism-feat1-t']));
        const faq = JSON.parse(textOf(find(document, (node) => node.tagName === 'script' && attribute(node, 'type') === 'application/ld+json' && textOf(node).includes('FAQPage'))));
        assert.equal(faq.mainEntity.length, 7, `${locale} FAQPage 7 entries`);
        const video = JSON.parse(textOf(find(document, (node) => node.tagName === 'script' && attribute(node, 'type') === 'application/ld+json' && textOf(node).includes('VideoObject'))));
        assert.equal(video.name, catalogs[locale].home['launch-film-region'], `${locale} VideoObject name`);
        assert.equal(video.duration, 'PT1M21S', `${locale} VideoObject duration`);
        assert.equal(video.inLanguage, 'en', `${locale} VideoObject audio language`);
    }
});

test('无脚本时定价页保留计费和条款，隐藏账号与购买操作，Markdown 使用同一协议链接', () => {
    for (const prefix of ['', ...locales]) {
        const locale = prefix || 'en';
        const { pricing, common, account } = catalogs[locale];
        const read = extension => fs.readFileSync(path.join(root, prefix, `pricing.${extension}`), 'utf8');
        const document = parse(read('html'), { scriptingEnabled: false });
        const byId = id => find(document, node => attribute(node, 'id') === id);
        const purchase = byId('pro-purchase');
        const buy = byId('pro-buy');
        assert.notEqual(attribute(purchase, 'hidden'), undefined);
        assert.notEqual(attribute(byId('account-strip'), 'hidden'), undefined);
        assert.deepEqual(purchase.childNodes.filter(node => node.tagName).map(node => attribute(node, 'id')), ['pro-buy']);
        assert.equal(attribute(buy, 'data-key'), undefined);
        assert.equal(buy.childNodes.length, 1);
        assert.equal(buy.childNodes[0].value, account.buyAnnual);
        const details = byId('billing-title').parentNode;
        const paragraphs = all(details, node => node.tagName === 'p');
        const terms = find(details, node => node.tagName === 'a');
        const termsPath = `/${locale === 'zh-CN' ? 'zh-CN' : 'en'}/desktop/terms`;
        assert.equal(attribute(terms, 'href'), termsPath);
        const withTerms = label => pricing['availability-description'] + pricing['billing-terms-prefix'] + label + pricing['billing-terms-suffix'];
        assert.deepEqual(paragraphs.map(textOf), [pricing['billing-description'], withTerms(common['footer-terms'])]);
        const markdown = read('md');
        assert.ok(markdown.includes(pricing['billing-description']));
        assert.ok(markdown.includes(withTerms(`[${common['footer-terms']}](${origin}${termsPath})`)));
    }
});

test('中立入口指向稳定英文地址；静态正文不依赖脚本成功才可见', () => {
    for (const [page, file] of Object.entries(pages)) {
        const html = fs.readFileSync(path.join(root, file), 'utf8');
        const document = parse(html);
        assertNavigationScript(document, file);
        const canonical = find(document, (node) => node.tagName === 'link' && attribute(node, 'rel') === 'canonical');
        assert.equal(attribute(canonical, 'href'), `${origin}${route('en', page)}`);
        if (page === 'home') {
            assert.equal(html, fs.readFileSync(path.join(root, 'en', file), 'utf8'), '根首页的静态文件复用英文首页');
            assert.doesNotMatch(html, /data-early-language-route/);
            continue;
        }
        const head = find(document, node => node.tagName === 'head');
        const firstAfterCharset = head.childNodes.filter(node => node.tagName)[1];
        assert.equal(firstAfterCharset.tagName, 'script', file);
        assert.notEqual(attribute(firstAfterCharset, 'data-early-language-route'), undefined, file);
        assert.ok(firstAfterCharset.childNodes[0].value.includes(`SiteI18n.redirectToCanonical("${page}");`), file);
        if (page === 'pricing' || page === 'downloads') continue;
        assert.doesNotMatch(html, /\.js \.(content|updates)-section/);
        if (page === 'updates') {
            assert.doesNotMatch(html, /intro-running|startHeroAnimation|no-scroll/);
            const hero = find(document, node => attribute(node, 'id') === 'hero-section');
            assert.ok(!(attribute(hero, 'class') || '').split(' ').includes('min-h-screen'));
        } else assert.match(html, /\.intro-running \.(content|updates)-section/);
    }
    assert.equal(fs.readFileSync(path.join(root, 'get.html'), 'utf8'), fs.readFileSync(path.join(root, 'downloads.html'), 'utf8'));
});

test('五页启动语言加载时立即绑定导航，不等待词包完成', () => {
    for (const [page, file] of Object.entries(pages)) {
        const html = fs.readFileSync(path.join(root, file), 'utf8');
        const startup = new RegExp(`const\\s+i18nReady\\s*=\\s*SiteI18n\\.init\\('${page}'\\);\\s*SiteNav\\.init\\(\\);\\s*await\\s+i18nReady;`);
        if (page === 'pricing') {
            assert.ok(html.indexOf('ChatMemoPricing.init()') < html.indexOf('await i18nReady'), '报价不等待运行时词包');
            assert.match(html, /SiteNav\.init\(\);[\s\S]*if \(SiteI18n\.isCanonicalPath\('pricing'\)\) ChatMemoPricing\.init\(\);/);
        } else if (page === 'updates') {
            assert.match(html, /SiteI18n\.init\('updates'\);\s*SiteNav\.init\(\);/);
        } else assert.match(html, startup, file);
    }
});

test('四语首页的按钮资源随实际内容换版本，首屏与页尾共用App表面流光', () => {
    for (const locale of locales) {
        const document = parse(fs.readFileSync(path.join(root, locale, 'index.html'), 'utf8'));
        const html = find(document, node => node.tagName === 'html');
        assert.match(attribute(html, 'data-catalog-version'), /^[a-f0-9]{12}$/);
        for (const asset of ['/site-i18n.js', '/hero-preview.js', '/hero-preview.css', '/resource/download-effects.css']) {
            const hash = createHash('sha256').update(fs.readFileSync(path.join(root, asset))).digest('hex').slice(0, 12);
            assert.ok(find(document, node => ['src', 'href'].some(name => attribute(node, name) === `${asset}?v=${hash}`)), `${locale} ${asset}`);
        }
        for (const id of ['hero-desktop-download-btn', 'cta-desktop-download-btn']) {
            const button = find(document, node => attribute(node, 'id') === id);
            assert.match(attribute(button, 'class'), /glass-flow/);
            assert.ok(find(button, node => attribute(node, 'class') === 'v1-try-sweep'));
        }
    }
});

test('更新日志在两个产品页签之外复用首页下载区', () => {
    for (const locale of locales) {
        const [home, updates] = ['index.html', 'updates.html'].map(file =>
            parse(fs.readFileSync(path.join(root, locale, file), 'utf8')));
        const isCta = node => attribute(node, 'id') === 'cta';
        const sections = all(updates, isCta);
        assert.equal(sections.length, 1);
        const main = find(updates, node => node.tagName === 'main');
        assert.equal(main.childNodes.filter(node => node.tagName).at(-1), sections[0]);
        assert.equal(serialize(sections[0]), serialize(find(home, isCta)));
        for (const asset of ['download-cta.js', 'download-cta.css', 'download-effects.css', 'refraction-bg.js']) {
            const url = '/resource/' + asset;
            const hash = createHash('sha256').update(fs.readFileSync(path.join(root, url))).digest('hex').slice(0, 12);
            for (const doc of [home, updates]) {
                assert.ok(find(doc, node => [attribute(node, 'src'), attribute(node, 'href')].includes(url + '?v=' + hash)), url);
            }
        }
    }
});

test('官网各语言页面的App下载入口使用已登记的website来源', () => {
    let count = 0;
    for (const filename of [...Object.values(pages), ...locales.flatMap(locale => Object.values(pages).map(file => `${locale}/${file}`))]) {
        const document = parse(fs.readFileSync(path.join(root, filename), 'utf8'));
        for (const link of all(document, node => node.tagName === 'a' && attribute(node, 'href'))) {
            const url = new URL(attribute(link, 'href'), origin);
            if (url.origin !== origin || !/^\/desktop\/download(?:\/(?:mac|win))?$/.test(url.pathname)) continue;
            assert.equal(url.searchParams.get('link'), 'website', filename);
            assert.deepEqual([...url.searchParams.keys()], ['link'], filename);
            count++;
        }
    }
    assert.ok(count >= 40, '覆盖导航桌面／手机入口，以及首屏／页尾入口');
});

test('通用方形缩略图独立保留，Twitter 横图与替代文本匹配四种页面语言', () => {
    const squarePath = '/resource/social/chatmemo-brand-square-20261219-v2.png';
    const square = fs.readFileSync(path.join(root, squarePath));
    assert.equal(square.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(square.readUInt32BE(16), 1024);
    assert.equal(square.readUInt32BE(20), 1024);
    assert.ok(square.length < 1_000_000);
    for (const locale of locales) {
        const imagePath = `/resource/social/chatmemo-context-20261219-v2-${locale}.png`;
        const png = fs.readFileSync(path.join(root, imagePath));
        assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
        assert.equal(png.readUInt32BE(16), 1200);
        assert.equal(png.readUInt32BE(20), 630);
        assert.ok(png.length < 5_000_000, '分享图片应小于 5 MB');
        for (const file of Object.values(pages)) {
            for (const prefix of locale === 'en' ? ['', 'en'] : [locale]) {
                const document = parse(fs.readFileSync(path.join(root, prefix, file), 'utf8'));
                const meta = key => all(document, node => node.tagName === 'meta' && (attribute(node, 'name') === key || attribute(node, 'property') === key));
                for (const key of ['og:image', 'twitter:image']) {
                    assert.equal(meta(key).length, 1, `${prefix}/${file} ${key}`);
                    assert.equal(attribute(meta(key)[0], 'content'), origin + (key === 'og:image' ? squarePath : imagePath));
                }
                assert.equal(attribute(meta('twitter:card')[0], 'content'), 'summary_large_image');
                assert.equal(attribute(meta('og:image:width')[0], 'content'), '1024');
                assert.equal(attribute(meta('og:image:height')[0], 'content'), '1024');
                assert.equal(attribute(meta('og:image:type')[0], 'content'), 'image/png');
                assert.equal(attribute(meta('og:image:alt')[0], 'content'), 'Chat Memo');
                const alt = attribute(meta('twitter:image:alt')[0], 'content');
                assert.match(alt, {
                    'zh-CN': /自动保存 AI 对话，让所有 AI 共享上下文.*Claude、ChatGPT 或 WorkBuddy/,
                    en: /Auto-save AI chats\. Share context across AIs.*Claude, ChatGPT or Gemini/,
                    ja: /会話を自動保存.*文脈を共有.*Claude、ChatGPT、Gemini/,
                    es: /guarda tus chats automáticamente.*Cambia de IA sin perder el hilo.*Claude, ChatGPT o Gemini/
                }[locale], prefix + '/' + file);
                const icon = find(document, node => node.tagName === 'link' && attribute(node, 'rel') === 'icon');
                assert.ok(icon && !attribute(icon, 'href').includes('/social/'));
            }
        }
    }
});

test('四语首页的演示标题、实机素材、提示词内容和复制反馈使用目标语言', () => {
    for (const locale of locales) {
        const document = parse(fs.readFileSync(path.join(root, locale, pages.home), 'utf8'));
        const home = catalogs[locale].home;
        const features = find(document, node => attribute(node, 'id') === 'features');
        const checkText = (parent, key) => {
            const field = find(parent, node => attribute(node, 'data-key') === key);
            assert.ok(field, `${locale}: ${key}`);
            assert.equal(textOf(field), textFromMarkup(home[key]), `${locale}: ${key}`);
        };
        for (const key of ['feat-heading', 'feat1-t', 'feat2-t', 'feat3-t', 'feat4-t', 'backup-title', 'backup-count', 'backup-all']) {
            checkText(features, 'prism-' + key);
        }
        const images = all(features, node => attribute(node, 'data-zh-lazy-src'));
        assert.ok(images.length);
        for (const image of images) {
            const source = attribute(image, locale === 'zh-CN' ? 'data-zh-lazy-src' : 'data-en-lazy-src');
            assert.equal(attribute(image, 'data-lazy-src').split('?')[0], source, locale);
        }
        const cards = all(document, node => attribute(node, 'class') === 'prompt');
        assert.equal(cards.length, 6, locale);
        cards.forEach((card, index) => {
            const key = 'prism-grid' + (index + 1);
            checkText(card, key + '-t');
            checkText(card, key + '-d');
            checkText(card, 'prism-copy-prompt');
            const button = find(card, node => attribute(node, 'data-copy-key') === key + '-p');
            assert.ok(button, `${locale}: ${key}`);
            assert.equal(attribute(button, 'data-copy-text'), home[key + '-p'], locale);
            assert.equal(attribute(button, 'data-copied-label'), home['prism-copied'], locale);
        });
    }
});
