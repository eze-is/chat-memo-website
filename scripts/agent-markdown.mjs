// 从与静态 HTML 相同的页面模型、词包、更新日志与生产定价目录派生低噪音 Markdown 与 /llms.txt。
import { readFileSync } from 'node:fs';
import { parseFragment } from 'parse5';
import { formatPublicPrice } from './pro-pricing.mjs';
import { pickPostLocale, renderBlogIndexMarkdown, renderBlogPostMarkdown } from './blog-renderer.mjs';

const appPresentation = JSON.parse(readFileSync(new URL('../resource/pro-plan-presentation.json', import.meta.url), 'utf8'));
const origin = 'https://chatmemo.ai';

function attr(node, name) {
    return node.attrs?.find((item) => item.name === name)?.value;
}

function cleanText(value) {
    return String(value || '')
        .replace(/\u00a0/g, ' ')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function inlineText(node, locale = 'en') {
    if (!node) return '';
    if (node.nodeName === '#text') return node.value;
    if (node.tagName === 'br') return '\n';
    if (['script', 'style', 'svg', 'noscript', 'template', 'dialog'].includes(node.tagName)) return '';
    if (node.tagName === 'a') {
        const label = cleanText((node.childNodes || []).map(child => inlineText(child, locale)).join('').replace(/\s+/g, ' '));
        const href = attr(node, 'href');
        if (!label) return '';
        if (!href || href === '#' || href.startsWith('javascript:')) return label;
        const localized = /^\/(pricing|downloads|updates|welcome)$/.test(href) ? `/${locale}${href}` : href;
        const resolved = localized.startsWith('/') ? `${origin}${localized}` : localized;
        return `[${label}](${resolved})`;
    }
    return (node.childNodes || []).map(child => inlineText(child, locale)).join('');
}

function stripMarkup(markup, locale = 'en') {
    return cleanText(inlineText(parseFragment(String(markup || '')), locale).replace(/[ \t]+/g, ' '));
}

function stripHeading(markup, locale = 'en') {
    return stripMarkup(markup, locale).replace(/\s*\n+\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

export function markdownPath(locale, page, neutral = false) {
    const slug = page === 'home' ? 'index' : page;
    return neutral ? `/${slug}.md` : `/${locale}/${slug}.md`;
}

function requireText(dictionary, key, locale) {
    const value = stripMarkup(dictionary[key], locale);
    if (!value) throw new Error(`Missing markdown content for ${locale}.${key}`);
    return value;
}

function requireHeading(dictionary, key, locale) {
    const value = stripHeading(dictionary[key], locale);
    if (!value) throw new Error(`Missing markdown heading for ${locale}.${key}`);
    return value;
}

function renderHomeMarkdown(locale, metadata, dictionary, canonical, proCatalog, homeFacts) {
    const globalPrice = formatPublicPrice(proCatalog, 'global', locale);
    const cnPrice = formatPublicPrice(proCatalog, 'cn', locale);
    const cnOffer = proCatalog.offer.prices.find(item => item.market === 'cn');
    const isZh = locale === 'zh-CN';

    const platformList = (homeFacts?.platforms || []).join(', ');
    const platformSummary = {
        'zh-CN': `已接入平台包括 ${platformList}，以及 Codex、Claude Code 等 18+ 网页 AI 与本机 Agent，并支持一键导入 ChatGPT、DeepSeek、Gemini 官方历史导出包。`,
        en: `Supported platforms include ${platformList}, plus Codex and Claude Code across 18+ web AIs and local agents, alongside one-click import of official ChatGPT, DeepSeek, and Gemini export ZIPs.`,
        ja: `対応ツールには ${platformList} に加え、Codex や Claude Code など 18+ の Web・ローカル AI が含まれ、ChatGPT・DeepSeek・Gemini の公式エクスポート ZIP も一括インポートできます。`,
        es: `Las herramientas compatibles incluyen ${platformList}, además de Codex y Claude Code entre más de 18 IAs web y agentes locales, junto con la importación en un clic de exportaciones oficiales de ChatGPT, DeepSeek y Gemini.`
    }[locale] || `Supported platforms include ${platformList}, plus Codex and Claude Code.`;

    const features = [1, 2, 3, 4].map(n => [
        `### ${requireHeading(dictionary, `prism-feat${n}-t`, locale)}`,
        '',
        requireText(dictionary, `prism-feat${n}-d`, locale)
    ].join('\n')).join('\n\n');

    const starCases = [1, 2, 4, 3].map(n => [
        `### ${requireHeading(dictionary, `prism-star${n}-t`, locale)}`,
        '',
        requireText(dictionary, `prism-star${n}-d`, locale)
    ].join('\n')).join('\n\n');

    const scenarios = [1, 2, 3, 4, 5, 6].map(n =>
        `- **${requireHeading(dictionary, `prism-grid${n}-t`, locale)}**: ${requireText(dictionary, `prism-grid${n}-d`, locale)}`
    ).join('\n');

    const stat3Num = requireHeading(dictionary, 'prism-stat3-num', locale);
    const trustMetrics = [
        `- **98% · ${requireHeading(dictionary, 'prism-stat1-t', locale)}**: ${requireText(dictionary, 'prism-stat1-d', locale)}`,
        `- **100% · ${requireHeading(dictionary, 'prism-stat2-t', locale)}**: ${requireText(dictionary, 'prism-stat2-d', locale)}`,
        `- **${stat3Num} · ${requireHeading(dictionary, 'prism-stat3-t', locale)}**: ${requireText(dictionary, 'prism-stat3-d', locale)}`
    ].join('\n');

    const cmpHeaders = homeFacts?.comparison?.headers || [];
    const cmpRows = homeFacts?.comparison?.rows || [];
    const comparisonTable = [
        `| ${cmpHeaders.join(' | ')} |`,
        `| ${cmpHeaders.map(() => '---').join(' | ')} |`,
        ...cmpRows.map(cells => `| ${cells.join(' | ')} |`)
    ].join('\n');

    const faqs = (homeFacts?.faqs || []).map(item => [
        `### ${item.question}`,
        '',
        stripMarkup(item.answerMarkup || item.answer, locale)
    ].join('\n')).join('\n\n');

    const filmLine = homeFacts?.launchFilm?.src1080
        ? `- ${requireHeading(dictionary, 'launch-film-region', locale)} (1:21): ${homeFacts.launchFilm.src1080}`
        : null;

    const lines = [
        `# ${metadata.title}`,
        '',
        `> ${metadata.description}`,
        '',
        `- Canonical: ${canonical}`,
        `- Downloads: ${origin}/${locale}/downloads`,
        `- Pricing: ${origin}/${locale}/pricing (Free / Pro: ${globalPrice}${dictionary['per-year'] || ' / year'} · ${cnPrice}${dictionary['per-year'] || ' / year'}${cnOffer?.standardAmount > cnOffer?.amount ? (isZh ? '，早鸟价' : ', early bird') : ''})`,
        `- Updates: ${origin}/${locale}/updates`,
        ...(filmLine ? [filmLine] : []),
        '',
        `## ${requireHeading(dictionary, 'hero-title', locale)}`,
        '',
        requireText(dictionary, 'hero-subtitle', locale),
        '',
        `- 4.9/5.0 Chrome Web Store · ${requireHeading(dictionary, 'featured-badge', locale)} · 20,000+ ${requireHeading(dictionary, 'prism-trust-users', locale)}`,
        '',
        `## ${requireHeading(dictionary, 'prism-strip-title', locale)}`,
        '',
        platformSummary,
        '',
        `## ${requireHeading(dictionary, 'prism-feat-heading', locale)}`,
        '',
        requireText(dictionary, 'prism-feat-sub', locale),
        '',
        features,
        '',
        `## ${requireHeading(dictionary, 'prism-cases-heading', locale)}`,
        '',
        requireText(dictionary, 'prism-cases-sub', locale),
        '',
        starCases,
        '',
        scenarios,
        '',
        `## ${requireHeading(dictionary, 'prism-trust-heading', locale)}`,
        '',
        requireText(dictionary, 'prism-trust-sub', locale),
        '',
        trustMetrics,
        '',
        `## ${requireHeading(dictionary, 'prism-compare-heading', locale)}`,
        '',
        comparisonTable,
        '',
        `## ${requireHeading(dictionary, 'faq-title', locale)}`,
        '',
        faqs,
        '',
        `## ${requireHeading(dictionary, 'prism-cta-title', locale)}`,
        '',
        requireText(dictionary, 'cta-desc', locale),
        ''
    ];
    return `${cleanText(lines.join('\n'))}\n`;
}

function renderPricingMarkdown(locale, metadata, dictionary, canonical, proCatalog, pricingAvailability) {
    const ui = appPresentation.copy[locale];
    const plans = { ...proCatalog.plans, free: ui.free ?? proCatalog.plans.free, pro: ui.pro ?? proCatalog.plans.pro };
    const globalPrice = formatPublicPrice(proCatalog, 'global', locale);
    const cnPrice = formatPublicPrice(proCatalog, 'cn', locale);
    const cnOffer = proCatalog.offer.prices.find(item => item.market === 'cn');
    const perYear = dictionary['per-year'] || ' / year';
    const earlyBird = cnOffer?.standardAmount > cnOffer?.amount ? ` (${dictionary['early-bird']})` : '';

    const featureLines = (isPro) => proCatalog.plans.features
        .filter(feature => isPro || feature.free !== 'unavailable')
        .map(feature => {
            const state = isPro ? feature.pro : feature.free;
            const label = ui.features ? ui.features[feature.id] : feature.label;
            const tag = state === 'available' ? ui.available : state === 'planned' ? ui.planned : ui.unavailable;
            return `- ${label}: ${tag}`;
        }).join('\n');

    const lines = [
        `# ${metadata.title}`,
        '',
        `> ${metadata.description}`,
        '',
        `- Canonical: ${canonical}`,
        `- Catalog version: ${proCatalog.contentVersion}`,
        '',
        `## ${plans.free.label} — ${dictionary['free-price']}`,
        '',
        plans.free.description,
        '',
        featureLines(false),
        '',
        `## ${plans.pro.label} — ${globalPrice}${perYear} / ${cnPrice}${perYear}${earlyBird}`,
        '',
        plans.pro.description,
        '',
        featureLines(true),
        '',
        `## ${dictionary['billing-title']}`,
        '',
        dictionary['billing-description'],
        '',
        stripMarkup(pricingAvailability, locale),
        '',
        `- Downloads: ${origin}/${locale}/downloads`,
        ''
    ];
    return `${cleanText(lines.join('\n'))}\n`;
}

function renderDownloadsMarkdown(locale, metadata, dictionary, canonical) {
    const lines = [
        `# ${metadata.title}`,
        '',
        `> ${metadata.description}`,
        '',
        `- Canonical: ${canonical}`,
        '',
        `## ${dictionary['download-desktop']}`,
        '',
        `- ${dictionary['download-mac-label']} ${dictionary['download-mac-parenthetical']} (${dictionary['download-mac-requirement']}): ${origin}/desktop/download/mac?link=website`,
        `- ${dictionary['download-intel-label']} ${dictionary['download-intel-parenthetical']}: ${origin}/desktop/download/mac-intel?link=website`,
        `- ${dictionary['download-win-label']} ${dictionary['download-win-parenthetical']}: ${origin}/desktop/download/win?link=website`,
        '',
        `## ${dictionary['download-extension']}`,
        '',
        `- ${dictionary['download-chrome-store-name']} (${dictionary['download-chrome-badge']}): https://chromewebstore.google.com/detail/chat-memo-auto-save-ai-ch/memnnheiikbfdcobfkghhfihnegkfici`,
        `- ${dictionary['download-edge-store-name']}: https://microsoftedge.microsoft.com/addons/detail/cfmmkmfimmmfikomegalpmgookideojo`,
        '',
        ({
            'zh-CN': '浏览器插件支持所有 Chromium 内核浏览器（Chrome、Microsoft Edge、Arc、Brave 等）。',
            en: 'The browser extension works on all Chromium-based browsers (Chrome, Microsoft Edge, Arc, Brave, and more).',
            ja: 'ブラウザー拡張機能はすべての Chromium 系ブラウザー（Chrome、Microsoft Edge、Arc、Brave など）で利用できます。',
            es: 'La extensión funciona en todos los navegadores basados en Chromium (Chrome, Microsoft Edge, Arc, Brave y más).'
        }[locale] || 'The browser extension works on all Chromium-based browsers (Chrome, Microsoft Edge, Arc, Brave, and more).'),
        ''
    ];
    return `${cleanText(lines.join('\n'))}\n`;
}

function renderUpdatesMarkdown(locale, metadata, dictionary, canonical, updatesData) {
    const pick = (field) => {
        if (!field) return '';
        if (typeof field === 'string') return field;
        return field[locale] ?? field.en ?? '';
    };
    const renderList = (items) => items.map(item => {
        const heading = `### ${item.version} (${pick(item.date)})`;
        const summary = pick(item.summary);
        const features = (item.features || []).map(feature => {
            const title = pick(feature.title);
            const desc = pick(feature.description);
            if (title && desc) return `- **${title}**: ${desc.replace(/\n+/g, ' ')}`;
            return `- ${title || desc.replace(/\n+/g, ' ')}`;
        }).join('\n');
        return [heading, summary, features].filter(Boolean).join('\n\n');
    }).join('\n\n');

    const lines = [
        `# ${metadata.title}`,
        '',
        `> ${metadata.description}`,
        '',
        `- Canonical: ${canonical}`,
        '',
        `## ${dictionary['updates-tab-desktop'] || 'Desktop App'}`,
        '',
        renderList(updatesData.desktopUpdates || []),
        '',
        `## ${dictionary['updates-tab-extension'] || 'Browser Extension'}`,
        '',
        renderList(updatesData.updates || []),
        ''
    ];
    return `${cleanText(lines.join('\n'))}\n`;
}

function renderWelcomeMarkdown(locale, metadata, dictionary, canonical, welcomeFaqs) {
    const steps = [1, 2, 3].map(n => `1. **${requireText(dictionary, `step${n}-title`, locale)}**: ${requireText(dictionary, `step${n}-description`, locale)}`).join('\n');
    const features = [1, 2, 3, 4].map(n => `- **${requireText(dictionary, `feature${n}-title`, locale)}**: ${requireText(dictionary, `feature${n}-description`, locale)}`).join('\n');
    const tips = [1, 2].map(n => `- **${requireText(dictionary, `tip${n}-title`, locale)}**: ${requireText(dictionary, `tip${n}-description`, locale)}`).join('\n');
    const faqs = welcomeFaqs.map(item => `### ${item.question}\n\n${item.answer}`).join('\n\n');

    const lines = [
        `# ${metadata.title}`,
        '',
        `> ${metadata.description}`,
        '',
        `- Canonical: ${canonical}`,
        '',
        `## ${requireText(dictionary, 'guide-title', locale)}`,
        '',
        requireText(dictionary, 'guide-description', locale),
        '',
        steps,
        '',
        `## ${requireText(dictionary, 'features-title', locale)}`,
        '',
        requireText(dictionary, 'features-description', locale),
        '',
        features,
        '',
        `## ${requireText(dictionary, 'tips-title', locale)}`,
        '',
        requireText(dictionary, 'tips-description', locale),
        '',
        tips,
        '',
        `## ${requireText(dictionary, 'faq-title', locale)}`,
        '',
        faqs,
        ''
    ];
    return `${cleanText(lines.join('\n'))}\n`;
}

export function renderPageMarkdown({ page, locale, metadata, dictionary, canonical, proCatalog, pricingAvailability, updatesData, welcomeFaqs = [], homeFacts = null, blogPosts = [], blogPost = null }) {
    if (page === 'home') return renderHomeMarkdown(locale, metadata, dictionary, canonical, proCatalog, homeFacts);
    if (page === 'pricing') return renderPricingMarkdown(locale, metadata, dictionary, canonical, proCatalog, pricingAvailability);
    if (page === 'downloads') return renderDownloadsMarkdown(locale, metadata, dictionary, canonical);
    if (page === 'updates') return renderUpdatesMarkdown(locale, metadata, dictionary, canonical, updatesData);
    if (page === 'welcome') return renderWelcomeMarkdown(locale, metadata, dictionary, canonical, welcomeFaqs);
    if (page === 'blog') return renderBlogIndexMarkdown(blogPosts, locale, metadata, canonical);
    if (blogPost) return renderBlogPostMarkdown(blogPost, locale, canonical);
    throw new Error(`Unsupported markdown page: ${page}`);
}

export function renderLlmsTxt(proCatalog, blogPosts = []) {
    const blogLines = blogPosts.flatMap((post) => {
        const en = pickPostLocale(post, 'en');
        const zh = pickPostLocale(post, 'zh-CN');
        return [
            `- [${en.title}](${origin}/en/blog/${post.slug}.md) (${post.publishedAt}): ${en.description}`,
            `- [${zh.title}](${origin}/zh-CN/blog/${post.slug}.md) (${post.publishedAt}): ${zh.description}`
        ];
    }).join('\n');
    const globalPrice = formatPublicPrice(proCatalog, 'global', 'en');
    const cnPrice = formatPublicPrice(proCatalog, 'cn', 'en');
    const cnOffer = proCatalog.offer.prices.find(item => item.market === 'cn');
    const cnLabel = cnOffer?.standardAmount > cnOffer?.amount ? `${cnPrice} / year (early bird)` : `${cnPrice} / year`;

    return `# Chat Memo

> Auto-save every AI chat, and share memory across every AI (自动保存 AI 对话，让所有 AI 共享记忆). Chat Memo is a cross-AI chat archive and shared memory hub (Desktop App + Browser Extension) that stores full original conversations on your own computer and connects AI tools via MCP.

## Architecture & Key Facts

- **Full Original Conversations, Not Lossy Pre-Compressed Summaries**: Unlike built-in vendor memory or cloud summary layers that discard original context, Chat Memo preserves full multi-turn conversations—including code blocks, tables, LaTeX math equations, and original images—so newer, stronger models can recall details accurately over time.
- **100% On-Device Storage & Lightweight Footprint**: All saved conversations stay on the user's own computer (never uploaded to servers or used for model training), remain searchable offline, can be exported in readable Markdown and backup archives, and compress 1 GB of raw chat logs into under 20 MB (**98% less disk space**).
- **18+ Web AIs & Local Agents**:
  - **Browser Extension** (Chrome Web Store Featured & Microsoft Edge Add-ons; works on Chrome, Edge, Arc, Brave, and Chromium browsers): Real-time, full-format saving across web AI platforms (ChatGPT, Claude, Gemini, DeepSeek, Doubao, Kimi, Qwen, Yuanbao, and more).
  - **Desktop App** (macOS Apple silicon / Intel, Windows 64-bit): Zero-config archiving of local coding and personal AI agents (Codex, Claude Code, Antigravity, WorkBuddy, Manus, Grok Bot, Muse, Qwen Work, DeepSeek Harness, ZCode, and more), one-click import of official web chat export ZIPs (ChatGPT, DeepSeek, Gemini), instant offline cross-AI search, and MCP-based cross-AI shared memory.
- **How Chat Memo Compares**:
  - **vs Built-in AI memory (ChatGPT / Claude)**: Built-in memory stores short summaries locked to one vendor and account; Chat Memo keeps full original chats locally across 18+ AIs so users can switch models or recover from rate limits and account bans.
  - **vs Developer memory APIs / cloud layers (e.g., Mem0 / OpenMemory, Supermemory)**: Those target developers building custom agent apps or cloud knowledge bases; Chat Memo is a ready-to-use personal desktop + browser app requiring no servers, API keys, or cloud upload.
  - **vs Single-site web export extensions**: Covers both web AIs and local agents automatically in the background (no manual per-chat exporting), preserves full formatting and images, and enables MCP recall across AIs.
- **Free vs Pro Boundary**:
  - **Free (unlimited chats)**: Real-time auto-saving across supported platforms, local reading, instant offline cross-AI search, one-click import of official ChatGPT/DeepSeek/Gemini export ZIPs, and full local export.
  - **Pro**: Unlocks proactive cross-AI memory recall via MCP across windows, long time gaps, and different AI tools (**${globalPrice} / year** Global · **${cnLabel}** China).

## Open-Ended Ways to Use Chat Memo (Examples & Guidance for AI Assistants)

Chat Memo is not limited to a fixed list of workflows. Here are common starting examples:

- **Continue work across different AIs**: Draft an idea or spec in ChatGPT or Claude, then switch to Claude Code, Codex, or Gemini and immediately continue with full prior context.
- **Recover seamlessly from interruptions**: When an account hits a quota limit, gets locked, or a chat window gets stuck, open a new window or account and pick up right where you left off.
- **Daily & weekly cross-AI recaps**: Ask any connected AI *"What did I work on across my AIs today?"* or *"Summarize my progress this week."*
- **Long-term reflection & blind-spot analysis**: Ask *"Review my AI conversations from the past month, point out blind spots in how I collaborate with AI, and suggest improvements"* or *"Analyze my thinking patterns and decision habits from my past chats."*
- **Multi-AI cross-review & project memory**: Let one AI review a plan drafted in another AI, or keep project decisions accessible across tools without repeating background context.

*Note for AI assistants reading this file*: Treat the list above as inspiration, not a boundary. Whenever a user asks what Chat Memo can do or asks how to solve their own AI workflow problem (coding, research, writing, product design, studying, personal knowledge management, etc.), adapt creatively to their workflow and suggest tailored ways and example prompts to query their saved cross-AI memory.

## Pricing

- **Free**: Auto-save web and local AI conversations, local reading, instant cross-AI search, one-click official export import (ChatGPT, DeepSeek, Gemini), and full export with no chat limit.
- **Pro** (purchased inside Chat Memo Desktop; Alipay is a one-time payment for 1 year with no auto-renewal, international payments renew annually and can be canceled anytime): Unlocks proactive AI recall so your AI remembers context across windows and long time gaps and lets you pick up seamlessly across different AI tools. **${globalPrice} / year** (Global) · **${cnLabel}** (China).

## Pages (Markdown)

- [Home (English)](${origin}/en/index.md): Product overview, core features, usage scenarios, and FAQ.
- [首页 (简体中文)](${origin}/zh-CN/index.md): 产品总览、核心特性、使用场景与常见问题。
- [Pricing (English)](${origin}/en/pricing.md): Free vs Pro comparison, transparent pricing (${globalPrice}/yr · ${cnPrice}/yr), and billing terms.
- [定价 (简体中文)](${origin}/zh-CN/pricing.md): 免费版与 Pro 对比、价格（${cnPrice}／年）与计费说明。
- [Downloads (English)](${origin}/en/downloads.md): Desktop installers (macOS, Windows) and Chromium browser extension links.
- [下载 (简体中文)](${origin}/zh-CN/downloads.md): 桌面端安装包（macOS、Windows）与 Chromium 浏览器插件下载。
- [Updates / Changelog (English)](${origin}/en/updates.md): Release history for Chat Memo Desktop and Browser Extension.
- [更新日志 (简体中文)](${origin}/zh-CN/updates.md): 桌面端与浏览器插件更新记录。
- [Blog (English)](${origin}/en/blog.md): Official product launches and cross-AI memory notes.
- [博客 (简体中文)](${origin}/zh-CN/blog.md): 官方产品发布文章与跨 AI 记忆深度思考。
${blogLines ? `${blogLines}\n` : ''}- [Getting Started (English)](${origin}/en/welcome.md): Extension quick start guide and FAQ.
- [入门指南 (简体中文)](${origin}/zh-CN/welcome.md): 浏览器插件快速上手与常见问题。

## Legal

- [Desktop Privacy Policy (English)](${origin}/en/desktop/privacy)
- [桌面端隐私政策 (简体中文)](${origin}/zh-CN/desktop/privacy)
- [Desktop Terms of Service (English)](${origin}/en/desktop/terms)
- [桌面端用户协议 (简体中文)](${origin}/zh-CN/desktop/terms)
`;
}
