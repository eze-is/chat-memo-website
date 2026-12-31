#!/usr/bin/env node
// 页面结构只维护在根部 HTML；词条和版本数据是内容源，本脚本生成可直接部署的静态语言页。
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parse, parseFragment, serialize } from 'parse5';
import { loadCatalog, pricingMarkup, publicOffers } from './pro-pricing.mjs';
import { markdownPath, renderLlmsTxt, renderPageMarkdown } from './agent-markdown.mjs';
import { loadBlogPosts, pickPostLocale, readImageSize, renderBlogIndexHtml, renderBlogPostHtml } from './blog-renderer.mjs';
import siteI18n from '../site-i18n.js';
import { earlyLanguageScript, analyticsScript } from './site-entry.mjs';
import { marketingStyles } from './marketing-styles.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { render: renderUpdates } = require(path.join(root, 'updates-renderer.js'));
const { apiOrigin, fetchAccount } = require('../site-account.js');
const { isChinese, marketFromTrace, detectRegion } = require('../pricing-region.js');
const locales = ['en', 'zh-CN', 'ja', 'es'];
const pages = { home: 'index.html', welcome: 'welcome.html', updates: 'updates.html', pricing: 'pricing.html', downloads: 'downloads.html', blog: 'blog.html' };
const origin = 'https://chatmemo.ai';
// 旧 Agent /download* Worker 退役后，下载页中立入口统一为 /downloads（仍保留 get.html 兼容历史外链）。
const neutralPath = page => page === 'home' ? '/' : `/${page}`;
// 桌面安装包提供 Windows 与 macOS；浏览器插件支持所有 Chromium 内核浏览器。
const operatingSystem = 'Windows, macOS';
const browserRequirements = 'Chromium browsers (Chrome, Microsoft Edge, Arc, Brave, and more)';
const organizationSameAs = [
    'https://github.com/eze-is/Chat-Memo',
    'https://chromewebstore.google.com/detail/chat-memo-auto-save-ai-ch/memnnheiikbfdcobfkghhfihnegkfici',
    'https://microsoftedge.microsoft.com/addons/detail/cfmmkmfimmmfikomegalpmgookideojo',
    'https://discord.gg/hWU7DpvyUw',
    'https://x.com/eze_is_1'
];
// 各页面最近一次实质内容更新日期（用于 sitemap <lastmod>，避免构建时伪造当天时间戳；updates 页优先自动取 updates-data.json 最新日期）。
const pageLastModified = {
    home: '2026-12-26',
    downloads: '2026-12-19',
    pricing: '2026-12-31',
    welcome: '2026-11-26',
    blog: '2026-12-19'
};
// 这些面向真实搜索词的短语只写入中英首页 JSON-LD，严格遵循新首页可见事实，不进入可见正文，也不写入 meta description。
const homeSoftwareCopy = {
    en: {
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
const check = process.argv.includes('--check');
const catalogs = Object.fromEntries(locales.map((locale) => [
    locale,
    JSON.parse(fs.readFileSync(path.join(root, 'locales', `${locale}.json`), 'utf8'))
]));
const updates = JSON.parse(fs.readFileSync(path.join(root, 'updates-data.json'), 'utf8'));
const blogPosts = loadBlogPosts(root);
const latestDesktopVersion = String(updates.desktopUpdates?.[0]?.version || '').replace(/^v/, '');
if (!/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(latestDesktopVersion)) {
    throw new Error(`Invalid latest desktop version in updates-data.json: ${updates.desktopUpdates?.[0]?.version}`);
}
const source = Object.fromEntries(Object.entries(pages).map(([page, file]) => [
    page,
    fs.readFileSync(path.join(root, file), 'utf8')
]));
const components = Object.fromEntries(['navbar', 'footer', 'download-dialog', 'download-cta', 'account-dialog'].map((name) => [
    name,
    fs.readFileSync(path.join(root, 'components', `${name}.html`), 'utf8')
]));
// 二楼产品发布片单一事实源：全量托管于独立 R2 资产域，中英分源，同步驱动 HTML 播放器、VideoObject JSON-LD 与 Markdown。
// 时长与 uploadDate 均由真实 R2 MP4 文件头与响应头实测核验（81.1s / 81.05s → PT1M21S）。
const launchFilmSources = {
    'zh-CN': {
        preview: 'https://assets.chatmemo.ai/website/videos/launch-film-zh-v2-preview.mp4',
        src1080: 'https://assets.chatmemo.ai/website/videos/launch-film-zh-v3-1080p.mp4',
        src4k: 'https://assets.chatmemo.ai/website/videos/launch-film-zh-v3-4k.mp4',
        fallback: '',
        thumbnailPath: '/resource/home-prism/launch-film-cover.webp',
        duration: 'PT1M21S',
        uploadDate: '2026-12-14T07:44:15Z',
        inLanguage: 'zh-CN'
    },
    en: {
        preview: 'https://assets.chatmemo.ai/website/videos/launch-film-en-v2-preview.mp4',
        src1080: 'https://assets.chatmemo.ai/website/videos/launch-film-en-v2-1080p.mp4',
        src4k: 'https://assets.chatmemo.ai/website/videos/launch-film-en-v2-4k.mp4',
        fallback: '',
        thumbnailPath: '/resource/home-prism/launch-film-cover.webp',
        duration: 'PT1M21S',
        uploadDate: '2026-12-07T12:16:20Z',
        inLanguage: 'en'
    }
};

function launchFilmFor(locale) {
    return locale === 'zh-CN' ? launchFilmSources['zh-CN'] : launchFilmSources.en;
}
const { pathFor, routeInfo } = siteI18n;
const expected = new Map();
// 生成前读取并校验线上销售事实；失败时不写出半套页面。
const proCatalog = await loadCatalog();

function visit(node, callback) {
    callback(node);
    for (const child of node.childNodes || []) visit(child, callback);
}

function attr(node, name) {
    return node.attrs?.find((item) => item.name === name)?.value;
}

function setAttr(node, name, value) {
    if (!node.attrs) node.attrs = [];
    const existing = node.attrs.find((item) => item.name === name);
    if (existing) existing.value = value;
    else node.attrs.push({ name, value });
}

function removeAttr(node, name) {
    if (node.attrs) node.attrs = node.attrs.filter((item) => item.name !== name);
}

function byId(document, id) {
    let found = null;
    visit(document, (node) => {
        if (attr(node, 'id') === id) found = node;
    });
    if (!found) throw new Error(`Missing website element #${id}`);
    return found;
}

function setHtml(node, html) {
    node.childNodes = parseFragment(html).childNodes;
    for (const child of node.childNodes) child.parentNode = node;
}

function setText(node, value) {
    node.childNodes = [{ nodeName: '#text', value, parentNode: node }];
}

function appendMarkup(node, markup) {
    const children = parseFragment(markup).childNodes;
    for (const child of children) child.parentNode = node;
    node.childNodes.push(...children);
}

function textOf(element) {
    let text = '';
    visit(element, (node) => {
        if (node.nodeName === '#text') text += node.value;
        else if (node.tagName === 'br') text += ' ';
    });
    return text.replace(/\s+/g, ' ').trim();
}

function textFromMarkup(markup) {
    return textOf(parseFragment(markup));
}

function translated(catalog, page) {
    return { ...catalogs.en.common, ...catalogs.en[page], ...catalog.common, ...catalog[page] };
}

function setMeta(document, key, value) {
    let target = null;
    visit(document, (node) => {
        if (node.tagName === 'meta' && (attr(node, 'name') === key || attr(node, 'property') === key)) target = node;
    });
    if (target) {
        setAttr(target, 'content', value);
    } else {
        const kind = key.startsWith('og:') || key.startsWith('twitter:') || key.startsWith('article:') ? 'property' : 'name';
        appendMarkup(byIdHead(document), `<meta ${kind}="${key}" content="${escapeAttr(value)}">`);
    }
}

function byIdHead(document) {
    let head = null;
    visit(document, (node) => { if (node.tagName === 'head') head = node; });
    if (!head) throw new Error('Missing website <head>');
    return head;
}

function escapeAttr(value) {
    return String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
}

function updateHead(document, page, locale, dictionary, customMeta = null, blogPost = null) {
    const metadata = customMeta || { ...catalogs.en.meta[page], ...catalogs[locale].meta[page] };
    const canonical = `${origin}${pathFor(locale, page)}`;
    // 根地址使用英文静态页，规范地址的分享图跟随页面语言。
    const twitterImage = `${origin}/resource/social/chatmemo-context-20261219-v2-${locale}.png`;
    const twitterImageAlt = {
        'zh-CN': 'Chat Memo：自动保存 AI 对话，让所有 AI 共享上下文。标题下方是八个平台的图标，右侧是多平台对话列表，可在 Claude、ChatGPT 或 WorkBuddy 接着聊。',
        en: 'Chat Memo: Auto-save AI chats. Share context across AIs. Eight platform logos and a list of saved chats with options to continue in Claude, ChatGPT or Gemini.',
        ja: 'Chat Memo は AI との会話を自動保存し、AI をまたいで文脈を共有します。8 つのサービスのロゴと会話履歴が並び、Claude、ChatGPT、Gemini で続きを話せます。',
        es: 'Chat Memo guarda tus chats automáticamente. Cambia de IA sin perder el hilo. Se muestran los logotipos de ocho plataformas y una lista de chats que puedes retomar con Claude, ChatGPT o Gemini.'
    }[locale];
    // 通用缩略图单独设计为方形，避免横版产品图在小卡片中被裁切。
    const squareImage = `${origin}/resource/social/chatmemo-brand-square-20261219-v2.png`;
    let title = null;
    let canonicalLink = null;
    const head = byIdHead(document);
    visit(head, (node) => {
        if (node.tagName === 'title') title = node;
        if (node.tagName === 'link' && attr(node, 'rel') === 'canonical') canonicalLink = node;
    });
    if (!title || !canonicalLink) throw new Error(`Missing title or canonical: ${page}`);
    setText(title, metadata.title);
    setAttr(canonicalLink, 'href', canonical);
    const blogEntry = blogPost ? pickPostLocale(blogPost, locale) : null;
    const postCover = blogEntry?.cover || null;
    const coverDims = postCover ? readImageSize(postCover, root) : null;
    const metaMap = {
        description: metadata.description,
        language: locale,
        'og:type': blogPost ? 'article' : 'website',
        'og:url': canonical,
        'og:image': postCover ? `${origin}${postCover}` : squareImage,
        'og:image:width': coverDims ? String(coverDims.width) : '1024',
        'og:image:height': coverDims ? String(coverDims.height) : '1024',
        'og:image:type': coverDims ? coverDims.mime : (postCover ? 'image/webp' : 'image/png'),
        'og:image:alt': blogPost ? metadata.title : 'Chat Memo',
        'og:title': metadata.title,
        'og:description': metadata.description,
        'og:locale': { en: 'en_US', 'zh-CN': 'zh_CN', ja: 'ja_JP', es: 'es_ES' }[locale],
        'twitter:url': canonical,
        'twitter:card': 'summary_large_image',
        'twitter:image': postCover ? `${origin}${postCover}` : twitterImage,
        'twitter:image:alt': blogPost ? metadata.title : twitterImageAlt,
        'twitter:title': metadata.title,
        'twitter:description': metadata.description
    };
    if (blogPost) {
        metaMap['article:published_time'] = blogPost.publishedAt;
        metaMap['article:modified_time'] = blogEntry.updatedAt || blogPost.updatedAt || blogPost.publishedAt;
    }
    for (const [key, value] of Object.entries(metaMap)) setMeta(document, key, value);

    // 放在重写 hreflang 之前，避免脚本落在语言链接之后、下次生成又被挪到前面。
    if (page === 'home' && !jsonLdScripts(head).some((node) => readJsonLd(node)['@type'] === 'Organization')) {
        appendMarkup(head, '<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization"}</script>');
    }
    if (page === 'home' && !jsonLdScripts(head).some((node) => readJsonLd(node)['@type'] === 'VideoObject')) {
        appendMarkup(head, '<script type="application/ld+json">{"@context":"https://schema.org","@type":"VideoObject"}</script>');
    }
    if ((page === 'pricing' || page === 'downloads') && !jsonLdScripts(head).some((node) => readJsonLd(node)['@type'] === 'SoftwareApplication')) {
        appendMarkup(head, '<script type="application/ld+json">{"@context":"https://schema.org","@type":"SoftwareApplication"}</script>');
    }
    if (page === 'welcome' && !jsonLdScripts(head).some((node) => readJsonLd(node)['@type'] === 'FAQPage')) {
        appendMarkup(head, '<script type="application/ld+json">{"@context":"https://schema.org","@type":"FAQPage"}</script>');
    }
    if (blogPost) {
        head.childNodes = head.childNodes.filter((node) => {
            if (node.tagName !== 'script' || attr(node, 'type') !== 'application/ld+json') return true;
            const kind = readJsonLd(node)['@type'];
            return kind !== 'Blog' && kind !== 'BlogPosting' && kind !== 'BreadcrumbList' && kind !== 'VideoObject';
        });
        const postLd = {
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: blogEntry.title,
            description: metadata.description,
            image: postCover ? `${origin}${postCover}` : squareImage,
            datePublished: blogPost.publishedAt,
            dateModified: blogEntry.updatedAt || blogPost.updatedAt || blogPost.publishedAt,
            inLanguage: blogEntry.contentLocale || locale,
            mainEntityOfPage: canonical,
            ...(blogEntry.category ? { articleSection: blogEntry.category } : {}),
            ...(blogEntry.tags?.length ? { keywords: blogEntry.tags.join(', ') } : {}),
            author: { '@type': 'Person', name: blogEntry.author },
            publisher: { '@type': 'Organization', name: 'Chat Memo', url: origin }
        };
        const breadcrumbLd = {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Chat Memo', item: `${origin}/${locale}/` },
                { '@type': 'ListItem', position: 2, name: dictionary['nav-blog'] || 'Blog', item: `${origin}/${locale}/blog` },
                { '@type': 'ListItem', position: 3, name: blogEntry.title, item: canonical }
            ]
        };
        appendMarkup(head, `<script type="application/ld+json">${JSON.stringify(postLd).replaceAll('<', '\\u003c')}</script>`);
        appendMarkup(head, `<script type="application/ld+json">${JSON.stringify(breadcrumbLd).replaceAll('<', '\\u003c')}</script>`);
        if (blogEntry.coverVideo) {
            const filmSpec = launchFilmFor(locale);
            const videoLd = {
                '@context': 'https://schema.org',
                '@type': 'VideoObject',
                name: blogEntry.coverVideoLabel || blogEntry.title,
                description: metadata.description,
                thumbnailUrl: postCover ? `${origin}${postCover}` : `${origin}${filmSpec.thumbnailPath}`,
                uploadDate: blogPost.publishedAt,
                duration: filmSpec.duration,
                contentUrl: blogEntry.coverVideo,
                embedUrl: canonical,
                inLanguage: blogEntry.contentLocale || locale,
                publisher: { '@type': 'Organization', name: 'Chat Memo', url: origin }
            };
            appendMarkup(head, `<script type="application/ld+json">${JSON.stringify(videoLd).replaceAll('<', '\\u003c')}</script>`);
        }
    }
    if (page === 'blog') {
        head.childNodes = head.childNodes.filter((node) => {
            if (node.tagName !== 'script' || attr(node, 'type') !== 'application/ld+json') return true;
            return readJsonLd(node)['@type'] !== 'Blog';
        });
        const blogLd = {
            '@context': 'https://schema.org',
            '@type': 'Blog',
            name: metadata.title,
            description: metadata.description,
            url: canonical,
            inLanguage: locale,
            publisher: { '@type': 'Organization', name: 'Chat Memo', url: origin }
        };
        appendMarkup(head, `<script type="application/ld+json">${JSON.stringify(blogLd).replaceAll('<', '\\u003c')}</script>`);
    }
    head.childNodes = head.childNodes.filter((node) => {
        if (node.tagName === 'link' && attr(node, 'rel') === 'alternate' && attr(node, 'hreflang')) return false;
        if (node.tagName === 'link' && attr(node, 'rel') === 'alternate' && attr(node, 'type') === 'text/markdown') return false;
        if (node.tagName === 'link' && attr(node, 'rel') === 'describedby') return false;
        if (node.tagName === 'meta' && attr(node, 'property') === 'og:locale:alternate') return false;
        return true;
    });
    for (const alternate of locales) {
        appendMarkup(head, `<link rel="alternate" hreflang="${alternate}" href="${origin}${pathFor(alternate, page)}">`);
        if (alternate !== locale) {
            const ogLocale = { en: 'en_US', 'zh-CN': 'zh_CN', ja: 'ja_JP', es: 'es_ES' }[alternate];
            appendMarkup(head, `<meta property="og:locale:alternate" content="${ogLocale}">`);
        }
    }
    const defaultPath = neutralPath(page);
    appendMarkup(head, `<link rel="alternate" hreflang="x-default" href="${origin}${defaultPath}">`);
    appendMarkup(head, `<link rel="alternate" type="text/markdown" href="${origin}${markdownPath(locale, page)}">`);
    appendMarkup(head, `<link rel="describedby" href="${origin}/llms.txt">`);

    for (const node of jsonLdScripts(head)) {
        const parsed = readJsonLd(node);
        if (['Blog', 'BlogPosting', 'BreadcrumbList'].includes(parsed['@type'])) continue;
        if (blogPost && parsed['@type'] === 'VideoObject') continue;
        writeJsonLd(node, localizedJsonLd(parsed, page, locale, dictionary, metadata, canonical, document));
    }
}

function jsonLdScripts(head) {
    const scripts = [];
    visit(head, (node) => {
        if (node.tagName === 'script' && attr(node, 'type') === 'application/ld+json') scripts.push(node);
    });
    return scripts;
}

function readJsonLd(node) {
    return JSON.parse(node.childNodes?.map((child) => child.value || '').join('') || '');
}

function writeJsonLd(node, data) {
    setText(node, JSON.stringify(data).replaceAll('<', '\\u003c'));
}

function extractWelcomeFaqs(document) {
    const items = [];
    visit(document, (node) => {
        if (node.tagName !== 'div' || !/^faq\d+-content$/.test(attr(node, 'id') || '')) return;
        const container = node.parentNode;
        let question = null;
        visit(container, (child) => {
            if (!question && child.tagName === 'h3') question = textOf(child);
        });
        const answer = textOf(node);
        if (question && answer) items.push({ question, answer });
    });
    return items;
}

function hasClass(node, className) {
    return (attr(node, 'class') || '').split(/\s+/).includes(className);
}

// 从已渲染的首页 DOM 直接提取 FAQ、平台与对比表，确保 HTML、JSON-LD 与 Markdown 永远同源不漂移。
function extractHomeFaqs(document) {
    const items = [];
    visit(document, (node) => {
        if (node.tagName !== 'details' || !hasClass(node, 'cm-faq-card')) return;
        const summary = (node.childNodes || []).find((child) => child.tagName === 'summary');
        const answerNode = (node.childNodes || []).find((child) => child.tagName === 'div' && hasClass(child, 'cm-faq-a'));
        const question = summary ? textOf(summary) : '';
        const answer = answerNode ? textOf(answerNode) : '';
        const answerMarkup = answerNode ? serialize({ nodeName: '#document-fragment', childNodes: answerNode.childNodes || [] }) : '';
        if (question && answer) items.push({ question, answer, answerMarkup });
    });
    return items;
}

function extractHomePlatforms(document) {
    let firstGroup = null;
    visit(document, (node) => {
        if (!firstGroup && node.tagName === 'ul' && hasClass(node, 'cm-marquee-group') && attr(node, 'aria-hidden') !== 'true') {
            firstGroup = node;
        }
    });
    if (!firstGroup) return [];
    const names = [];
    visit(firstGroup, (node) => {
        if (node.tagName === 'img') {
            const alt = (attr(node, 'alt') || '').trim();
            if (alt && !names.includes(alt)) names.push(alt);
        }
    });
    return names;
}

function extractHomeComparison(document) {
    let table = null;
    visit(document, (node) => {
        if (!table && node.tagName === 'table' && hasClass(node, 'cm-cmp')) table = node;
    });
    if (!table) return { headers: [], rows: [] };
    const headers = [];
    const rows = [];
    visit(table, (node) => {
        if (node.tagName === 'thead') {
            visit(node, (cell) => {
                if (cell.tagName !== 'th') return;
                const span = (cell.childNodes || []).find((c) => c.tagName === 'span');
                const small = (cell.childNodes || []).find((c) => c.tagName === 'small');
                if (span && small) headers.push(`${textOf(span)} (${textOf(small)})`);
                else headers.push(textOf(cell));
            });
        } else if (node.tagName === 'tbody') {
            visit(node, (tr) => {
                if (tr.tagName !== 'tr') return;
                const cells = (tr.childNodes || []).filter((c) => c.tagName === 'td').map((td) => textOf(td));
                if (cells.length) rows.push(cells);
            });
        }
    });
    return { headers, rows };
}

function localizedJsonLd(data, page, locale, dictionary, metadata, canonical, document) {
    if (data['@type'] === 'SoftwareApplication') {
        data.name = 'Chat Memo';
        data.description = metadata.description;
        data.url = canonical;
        data.downloadUrl = `${origin}${pathFor(locale, 'downloads')}`;
        data.softwareVersion = latestDesktopVersion;
        data.screenshot = locale === 'zh-CN'
            ? `${origin}/resource/hero-desktop/poster.webp`
            : `${origin}/resource/home-prism/hero-desktop-poster-en.webp`;
        data.applicationCategory = 'ProductivityApplication';
        data.operatingSystem = operatingSystem;
        data.browserRequirements = browserRequirements;
        data.offers = publicOffers(proCatalog, `${origin}${pathFor(locale, 'pricing')}`);
        delete data.aggregateRating;
        delete data.review;
        delete data.interactionStatistic;
        data.publisher = { '@id': `${origin}/#organization` };
        const copy = page === 'home' ? homeSoftwareCopy[locale] : null;
        if (copy) {
            data.featureList = copy.featureList;
            data.keywords = copy.keywords;
        } else if (page === 'home') {
            data.featureList = [1, 2, 3, 4].map((number) => textFromMarkup(dictionary[`prism-feat${number}-t`]));
            delete data.keywords;
        } else {
            delete data.featureList;
            delete data.keywords;
        }
    } else if (data['@type'] === 'WebSite') {
        data.name = 'Chat Memo';
        data.description = metadata.description;
        data.url = canonical;
        data.inLanguage = locales;
        data.publisher = { '@id': `${origin}/#organization` };
        delete data.potentialAction;
    } else if (data['@type'] === 'Organization') {
        data['@id'] = `${origin}/#organization`;
        data.name = 'Chat Memo';
        data.url = origin;
        data.description = metadata.description;
        data.sameAs = organizationSameAs;
        data.logo = {
            '@type': 'ImageObject',
            url: `${origin}/resource/icons/logo.png`
        };
    } else if (data['@type'] === 'VideoObject') {
        const spec = launchFilmFor(locale);
        data.name = textFromMarkup(dictionary['launch-film-region']);
        data.description = metadata.description;
        data.thumbnailUrl = `${origin}${spec.thumbnailPath}`;
        data.uploadDate = spec.uploadDate;
        data.duration = spec.duration;
        data.contentUrl = spec.src1080;
        data.embedUrl = canonical;
        data.inLanguage = spec.inLanguage;
        data.publisher = { '@id': `${origin}/#organization` };
    } else if (data['@type'] === 'FAQPage') {
        const faqs = page === 'welcome' ? extractWelcomeFaqs(document) : extractHomeFaqs(document);
        data.mainEntity = faqs.map(({ question, answer }) => ({
            '@type': 'Question',
            name: question,
            acceptedAnswer: { '@type': 'Answer', text: answer }
        }));
    }
    return data;
}

function localizeAttributesAndText(document, page, locale, dictionary) {
    const walk = (node) => {
        if (node.tagName) {
            const key = attr(node, 'data-key');
            if (key) {
                if (!Object.hasOwn(dictionary, key)) throw new Error(`Missing ${locale}.${page}.${key}`);
                setHtml(node, dictionary[key]);
            }
            const altKey = attr(node, 'data-alt-key');
            if (altKey) {
                if (!Object.hasOwn(dictionary, altKey)) throw new Error(`Missing ${locale}.${page}.${altKey}`);
                setAttr(node, 'alt', dictionary[altKey]);
            }
            const labelKey = attr(node, 'data-aria-label-key');
            if (labelKey) {
                if (!Object.hasOwn(dictionary, labelKey)) throw new Error(`Missing ${locale}.${page}.${labelKey}`);
                setAttr(node, 'aria-label', dictionary[labelKey]);
            }
            for (const [keyAttr, targetAttr] of [
                ['data-copy-key', 'data-copy-text'],
                ['data-copied-label-key', 'data-copied-label'],
                ['data-before-eyebrow-key', 'data-before-eyebrow'],
                ['data-after-eyebrow-key', 'data-after-eyebrow'],
                ['data-before-num-key', 'data-before-num'],
                ['data-after-num-key', 'data-after-num']
            ]) {
                const k = attr(node, keyAttr);
                if (k) {
                    if (!Object.hasOwn(dictionary, k)) throw new Error(`Missing ${locale}.${page}.${k}`);
                    setAttr(node, targetAttr, dictionary[k]);
                }
            }
            const zhSrc = attr(node, 'data-zh-src');
            const enSrc = attr(node, 'data-en-src');
            if (zhSrc && enSrc) setAttr(node, 'src', locale === 'zh-CN' ? zhSrc : enSrc);
            const zhLazy = attr(node, 'data-zh-lazy-src');
            const enLazy = attr(node, 'data-en-lazy-src');
            if (zhLazy && enLazy) setAttr(node, 'data-lazy-src', locale === 'zh-CN' ? zhLazy : enLazy);
            const zhDataSrc = attr(node, 'data-zh-data-src');
            const enDataSrc = attr(node, 'data-en-data-src');
            if (zhDataSrc && enDataSrc) setAttr(node, 'data-src', locale === 'zh-CN' ? zhDataSrc : enDataSrc);
            const zhSrcset = attr(node, 'data-zh-srcset');
            const enSrcset = attr(node, 'data-en-srcset');
            if (zhSrcset && enSrcset) setAttr(node, 'srcset', locale === 'zh-CN' ? zhSrcset : enSrcset);
            const navPage = attr(node, 'data-nav-page');
            if (navPage !== undefined) {
                const active = navPage === page || (navPage === 'blog' && page.startsWith('blog/'));
                if (active) setAttr(node, 'aria-current', 'page');
                else removeAttr(node, 'aria-current');
            }
            if (node.tagName === 'button' && attr(node, 'data-site-locale-option') !== undefined) {
                if (attr(node, 'data-site-locale-option') === locale) setAttr(node, 'aria-current', 'true');
                else removeAttr(node, 'aria-current');
            }
            for (const name of ['href', 'src', 'poster', 'content']) {
                const value = attr(node, name);
                if (value?.startsWith('resource/')) setAttr(node, name, `/${value}`);
            }
            if (node.tagName === 'a') {
                const href = attr(node, 'href');
                if (href && !href.startsWith('#') && !href.startsWith('//')) {
                    const target = new URL(href, origin);
                    const route = target.origin === origin ? routeInfo(target.pathname) : null;
                    if (route) {
                        target.pathname = pathFor(locale, route.page);
                        target.searchParams.delete('lang');
                        setAttr(node, 'href', `${target.pathname}${target.search}${target.hash}`);
                    }
                }
            }
        }
        for (const child of node.childNodes || []) walk(child);
    };
    walk(document);
}

// 直接内联运行时的来源校验与读取函数，避免首个请求等待外部脚本下载。
function earlyPricingScript(locale) {
    const region = !isChinese(locale) && proCatalog.offer.prices.length > 1
        ? `${isChinese}
    ${marketFromTrace}
    ${detectRegion}
    early.trace = detectRegion(window.fetch.bind(window));` : '';
    return `<script data-early-pricing>
(function () {
    if (location.pathname !== ${JSON.stringify(pathFor(locale, 'pricing'))}) return;
    ${apiOrigin}
    const origin = apiOrigin(location);
    if (!origin) return;
    const link = document.createElement('link');
    link.rel = 'preconnect';
    link.href = origin;
    link.crossOrigin = 'use-credentials';
    document.head.appendChild(link);
    ${fetchAccount}
    const early = window.ChatMemoPricingStart = {};
    // 脚本下载期间也可能换号或离开页面，旧读取不能交给恢复后的页面。
    early.invalidate = () => { delete early.account; };
    window.addEventListener('pagehide', early.invalidate);
    if (window.BroadcastChannel) {
        early.changes = new window.BroadcastChannel('chatmemo-account');
        early.changes.onmessage = early.invalidate;
    }
    early.account = fetchAccount(origin).catch(() => null);
    ${region}
})();
</script>`;
}

function render(page, locale, neutral = false, blogPost = null) {
    const templateKey = blogPost ? 'blog' : page;
    const document = parse(source[templateKey]);
    const head = byIdHead(document);
    head.childNodes = head.childNodes.filter(node => !(
        (node.tagName === 'link' && attr(node, 'rel') === 'stylesheet' &&
            attr(node, 'href')?.split('?')[0] === '/resource/marketing-utilities.css') ||
        (node.tagName === 'link' && attr(node, 'rel') === 'stylesheet' && ['/download-dialog.css', '/resource/download-page/dialog.css', '/resource/site-chrome.css', '/site-account.css'].includes(attr(node, 'href')?.split('?')[0])) ||
        node.tagName === 'script' && (
            ['/site-download.js', '/site-account.js'].includes(attr(node, 'src')?.split('?')[0]) ||
            attr(node, 'data-early-language-route') !== undefined ||
            attr(node, 'data-early-pricing') !== undefined ||
            attr(node, 'data-site-analytics') !== undefined ||
            attr(node, 'src')?.split('?')[0] === '/site-i18n.js'
        )
    ));
    if (neutral) {
        const charset = head.childNodes.findIndex(node => attr(node, 'charset'));
        head.childNodes.splice(charset + 1, 0, ...parseFragment(earlyLanguageScript(page)).childNodes);
    } else {
        if (page === 'pricing') {
            const charset = head.childNodes.findIndex(node => attr(node, 'charset'));
            head.childNodes.splice(charset + 1, 0, ...parseFragment(earlyPricingScript(locale)).childNodes);
        }
        const nav = head.childNodes.findIndex(node => attr(node, 'src')?.split('?')[0] === '/site-nav.js');
        head.childNodes.splice(nav, 0, ...parseFragment('<script src="/site-i18n.js" defer></script>').childNodes);
        appendMarkup(head, analyticsScript(page));
    }
    appendMarkup(head, '<link rel="stylesheet" href="/resource/site-chrome.css"><link rel="stylesheet" href="/resource/download-page/dialog.css"><script src="/site-download.js" defer></script>');
    if (page === 'pricing') appendMarkup(head, '<link rel="stylesheet" href="/site-account.css"><script src="/site-account.js" defer></script>');
    // 旧 CDN 将工具类插在 head 末尾，保持它与手写样式的覆盖顺序。
    appendMarkup(head, '<link rel="stylesheet" href="/resource/marketing-utilities.css">');
    const catalog = catalogs[locale];
    const dictionary = translated(catalog, templateKey);
    let htmlElement = null;
    visit(document, (node) => { if (node.tagName === 'html') htmlElement = node; });
    setAttr(htmlElement, 'lang', locale);
    setAttr(htmlElement, 'data-lang', locale);
    // 所有营销页的静态正文与运行时词包使用同一内容版本，包含购买状态等固定说明。
    setAttr(htmlElement, 'data-catalog-version', createHash('sha256').update(JSON.stringify(catalogs)).digest('hex').slice(0, 12));
    setHtml(byId(document, 'navbar-container'), components.navbar);
    setHtml(byId(document, 'footer-container'), components.footer);
    const hasDownloadCta = page === 'home' || page === 'updates';
    if (hasDownloadCta) setHtml(byId(document, 'cta'), components['download-cta']);
    let body = null;
    visit(document, node => { if (node.tagName === 'body') body = node; });
    setAttr(body, 'data-page', page);
    body.childNodes = body.childNodes.filter(node => !['download-dialog', 'account-dialog', 'account-notice'].includes(attr(node, 'id')));
    while (body.childNodes.at(-1)?.nodeName === '#text' && !body.childNodes.at(-1).value.trim()) body.childNodes.pop();
    appendMarkup(body, components['download-dialog'].trim());
    setAttr(byId(document, 'download-dialog'), 'data-fallback-version', latestDesktopVersion);
    if (page === 'pricing') {
        appendMarkup(body, components['account-dialog'].trim());
        setAttr(byId(document, 'account-strip'), 'data-messages', JSON.stringify(catalog.account));
        setHtml(byId(document, 'pricing-comparison'), pricingMarkup(proCatalog, catalog.pricing, locale));
        setText(byId(document, 'pro-buy'), catalog.account.buyAnnual);
    }
    if (page === 'updates') {
        const container = byId(document, 'updates-container');
        setHtml(container, renderUpdates(updates, locale, dictionary));
        setAttr(container, 'data-rendered-locale', locale);
    }
    if (page === 'blog') {
        setHtml(byId(document, 'blog-container'), renderBlogIndexHtml(blogPosts, locale, root));
    }
    if (blogPost) {
        const headBox = byId(document, 'blog-page-head');
        headBox.parentNode.childNodes = headBox.parentNode.childNodes.filter(n => n !== headBox);
        setHtml(byId(document, 'blog-container'), renderBlogPostHtml(blogPost, locale, dictionary, root));
    }
    if (page === 'home') {
        const filmVideo = byId(document, 'cm-film-video');
        if (filmVideo) {
            const spec = launchFilmFor(locale);
            const versionUrl = (raw) => raw && raw.startsWith('/')
                ? `${raw}?v=${createHash('sha256').update(fs.readFileSync(path.join(root, raw))).digest('hex').slice(0, 12)}`
                : raw;
            setAttr(filmVideo, 'data-film-preview', versionUrl(spec.preview));
            setAttr(filmVideo, 'data-film-hd', versionUrl(spec.src1080));
            setAttr(filmVideo, 'data-film-uhd', versionUrl(spec.src4k));
            removeAttr(filmVideo, 'data-film-src');
            removeAttr(filmVideo, 'data-film-src-1080');
            removeAttr(filmVideo, 'data-film-src-4k');
            if (spec.fallback) setAttr(filmVideo, 'data-film-fallback', versionUrl(spec.fallback));
            else removeAttr(filmVideo, 'data-film-fallback');
        }
    }
    localizeAttributesAndText(document, page, locale, dictionary);
    {
        const assets = ['/site-i18n.js', '/site-nav.js', '/site-download.js', '/resource/site-chrome.css', '/resource/download-page/dialog.css', '/resource/images/author-wechat.png'];
        if (hasDownloadCta) assets.push('/resource/download-cta.css', '/resource/download-cta.js', '/resource/download-effects.css', '/resource/refraction-bg.js');
        if (page === 'blog' || blogPost) {
            assets.push(
                '/resource/blog.css', '/resource/refraction-bg.js',
                '/resource/hero-desktop/poster.webp', '/resource/home-prism/hero-desktop-poster-en.webp',
                '/resource/home-prism/launch-film-cover.webp', '/resource/images/avatar.jpg'
            );
            // 配合 _headers 对 /resource/blog/* 与社交卡片启用长缓存，为每张博客静态素材注入内容指纹。
            const collectBlogAssets = (dir, webPrefix) => {
                if (!fs.existsSync(dir)) return;
                for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
                    if (entry.isDirectory()) collectBlogAssets(path.join(dir, entry.name), `${webPrefix}/${entry.name}`);
                    else if (/\.(webp|jpg|jpeg|png|gif|svg)$/i.test(entry.name)) assets.push(`${webPrefix}/${entry.name}`);
                }
            };
            collectBlogAssets(path.join(root, 'resource', 'blog'), '/resource/blog');
            collectBlogAssets(path.join(root, 'resource', 'social'), '/resource/social');
        }
        if (page === 'downloads') assets.push(
            '/resource/download-page/page.css', '/resource/refraction-bg.js',
            '/resource/download-page/dl-desk-zh.webp', '/resource/download-page/dl-desk-en.webp',
            '/resource/download-page/dl-ext-zh.webp', '/resource/download-page/dl-ext-en.webp'
        );
        if (page === 'pricing') assets.push('/pricing.css', '/pricing-region.js', '/resource/refraction-bg.js', '/site-account.css', '/site-account.js');
        if (page === 'home') {
            assets.push(
                '/hero-preview.js', '/hero-preview.css',
                '/resource/hero-desktop/poster.webp',
                '/resource/icons/dmg/openai-logo.png', '/resource/icons/dmg/gemini-logo.png',
                '/resource/icons/dmg/claude-logo.png', '/resource/icons/dmg/deepseek-logo.png',
                '/resource/icons/dmg/green-bubble.png', '/resource/icons/dmg/blue-bubble.png',
                '/resource/icons/dmg/orange-bubble.png', '/resource/icons/dmg/purple-bubble.png'
            );
            const prismDir = path.join(root, 'resource', 'home-prism');
            if (fs.existsSync(prismDir)) {
                for (const file of fs.readdirSync(prismDir)) {
                    if (/\.(webp|jpg|png)$/.test(file)) assets.push(`/resource/home-prism/${file}`);
                }
            }
            const prismDmgDir = path.join(prismDir, 'dmg');
            if (fs.existsSync(prismDmgDir)) {
                for (const file of fs.readdirSync(prismDmgDir)) {
                    if (/\.(webp|png)$/.test(file)) assets.push(`/resource/home-prism/dmg/${file}`);
                }
            }
        }
        visit(document, node => {
            for (const name of ['src', 'srcset', 'href', 'poster', 'data-poster', 'data-lazy-src', 'data-src']) {
                const value = attr(node, name)?.split('?')[0];
                if (!assets.includes(value)) continue;
                const hash = createHash('sha256').update(fs.readFileSync(path.join(root, value))).digest('hex').slice(0, 12);
                setAttr(node, name, `${value}?v=${hash}`);
            }
        });
    }
    const blogEntryForMeta = blogPost ? pickPostLocale(blogPost, locale) : null;
    const customMeta = blogEntryForMeta ? {
        title: `${blogEntryForMeta.seoTitle || blogEntryForMeta.title} · Chat Memo`,
        description: blogEntryForMeta.description
    } : null;
    updateHead(document, page, locale, dictionary, customMeta, blogPost);
    // parse5 会把 </html> 后的换行重新归入 body；不保留末尾换行可保证二次生成字节稳定。
    const html = serialize(document).replace(/[ \t]+(?=\n)/g, '').trimEnd();
    const markdown = neutral ? null : renderPageMarkdown({
        page,
        locale,
        metadata: customMeta || catalog.meta[page],
        dictionary,
        canonical: `${origin}${pathFor(locale, page)}`,
        proCatalog,
        pricingAvailability: page === 'pricing' ? serialize(byId(document, 'billing-availability')) : null,
        updatesData: updates,
        welcomeFaqs: page === 'welcome' ? extractWelcomeFaqs(document) : [],
        blogPosts: page === 'blog' ? blogPosts : [],
        blogPost,
        homeFacts: page === 'home' ? {
            faqs: extractHomeFaqs(document),
            platforms: extractHomePlatforms(document),
            comparison: extractHomeComparison(document),
            launchFilm: launchFilmFor(locale)
        } : null
    });
    return { html, markdown };
}

function parseZhDate(raw) {
    const match = String(raw || '').match(/^(\d{4})年(\d{1,2})月(\d{1,2})日$/);
    if (!match) return null;
    return `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
}

function latestUpdatesDate() {
    const dates = [
        ...(updates.desktopUpdates || []),
        ...(updates.updates || [])
    ].map((item) => parseZhDate(item?.date?.['zh-CN'])).filter(Boolean).sort();
    return dates.at(-1) || '2026-12-04';
}

function sitemap() {
    const lastmodByPage = { ...pageLastModified, updates: latestUpdatesDate() };
    const allSitemapPages = [
        ...Object.keys(pages),
        ...blogPosts.map(post => `blog/${post.slug}`)
    ];
    for (const post of blogPosts) {
        lastmodByPage[`blog/${post.slug}`] = post.updatedAt || post.publishedAt;
    }
    const urls = allSitemapPages.flatMap((page) => locales.map((locale) => {
        const alternates = locales.map((alternate) => `        <xhtml:link rel="alternate" hreflang="${alternate}" href="${origin}${pathFor(alternate, page)}"/>`);
        const defaultPath = neutralPath(page);
        alternates.push(`        <xhtml:link rel="alternate" hreflang="x-default" href="${origin}${defaultPath}"/>`);
        const lastmod = lastmodByPage[page];
        const lastmodLine = lastmod ? `\n        <lastmod>${lastmod}</lastmod>` : '';
        return `    <url>\n        <loc>${origin}${pathFor(locale, page)}</loc>${lastmodLine}\n${alternates.join('\n')}\n    </url>`;
    }));
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
}

const htmlOutputs = [];
for (const page of Object.keys(pages)) {
    for (const locale of locales) {
        const { html, markdown } = render(page, locale);
        const localizedHtmlPath = path.join(root, locale, pages[page]);
        expected.set(localizedHtmlPath, html);
        htmlOutputs.push(html);
        expected.set(path.join(root, markdownPath(locale, page).slice(1)), markdown);
        if (locale === 'en') {
            const neutralHtml = page === 'home' ? html : render(page, locale, true).html;
            expected.set(path.join(root, pages[page]), neutralHtml);
            htmlOutputs.push(neutralHtml);
            if (page === 'downloads') expected.set(path.join(root, 'get.html'), neutralHtml);
            expected.set(path.join(root, markdownPath(locale, page, true).slice(1)), markdown);
        }
    }
}
for (const post of blogPosts) {
    const page = `blog/${post.slug}`;
    for (const locale of locales) {
        const { html, markdown } = render(page, locale, false, post);
        expected.set(path.join(root, locale, 'blog', `${post.slug}.html`), html);
        htmlOutputs.push(html);
        expected.set(path.join(root, markdownPath(locale, page).slice(1)), markdown);
        if (locale === 'en') {
            const { html: neutralHtml } = render(page, locale, true, post);
            expected.set(path.join(root, 'blog', `${post.slug}.html`), neutralHtml);
            htmlOutputs.push(neutralHtml);
            expected.set(path.join(root, markdownPath(locale, page, true).slice(1)), markdown);
        }
    }
}
const utilityCss = await marketingStyles(
    htmlOutputs,
    ['site-nav.js', 'hero-preview.js'].map(file => fs.readFileSync(path.join(root, file), 'utf8'))
);
const utilityPath = '/resource/marketing-utilities.css';
const utilityVersion = createHash('sha256').update(utilityCss).digest('hex').slice(0, 12);
for (const [file, content] of expected) {
    if (!file.endsWith('.html')) continue;
    expected.set(file, content.replace(/href="\/resource\/marketing-utilities\.css(?:\?v=[a-f0-9]+)?"/g, `href="${utilityPath}?v=${utilityVersion}"`));
}
expected.set(path.join(root, utilityPath), utilityCss);
expected.set(path.join(root, 'sitemap.xml'), sitemap());
expected.set(path.join(root, 'llms.txt'), renderLlmsTxt(proCatalog, blogPosts));

let stale = false;
for (const [file, output] of expected) {
    const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    if (current === output) continue;
    if (check) {
        let firstDifference = 0;
        while (firstDifference < output.length && output[firstDifference] === current?.[firstDifference]) firstDifference++;
        console.error(`Stale localized page: ${path.relative(root, file)} at ${firstDifference}`);
        if (process.argv.includes('--explain')) {
            console.error(`current: ${JSON.stringify(current?.slice(Math.max(0, firstDifference - 50), firstDifference + 120))}`);
            console.error(`expected: ${JSON.stringify(output.slice(Math.max(0, firstDifference - 50), firstDifference + 120))}`);
        }
        stale = true;
    } else {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, output);
        console.log(`Generated ${path.relative(root, file)}`);
    }
}
if (stale) process.exitCode = 1;
