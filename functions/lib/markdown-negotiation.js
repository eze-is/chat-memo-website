// 静态 Markdown 路由映射与 RFC 9110 Accept 权重协商；由 Pages Middleware 与单元测试共用。
export const ORIGIN = 'https://chatmemo.ai';
const LOCALES = new Set(['en', 'zh-CN', 'ja', 'es']);
const PAGES = new Set(['welcome', 'updates', 'pricing', 'downloads', 'blog']);

function parseAcceptRanges(header) {
    if (typeof header !== 'string' || !header.trim()) return [];
    const ranges = [];
    for (const part of header.split(',')) {
        const segments = part.split(';').map(item => item.trim()).filter(Boolean);
        if (!segments.length) continue;
        const typeToken = segments[0].toLowerCase();
        const slash = typeToken.indexOf('/');
        if (slash <= 0 || slash === typeToken.length - 1) continue;
        const type = typeToken.slice(0, slash);
        const subtype = typeToken.slice(slash + 1);
        let q = 1;
        let valid = true;
        for (const param of segments.slice(1)) {
            const match = param.match(/^q\s*=\s*((?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+))$/i);
            if (!match) continue;
            const parsed = Number(match[1]);
            if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
                valid = false;
                break;
            }
            q = parsed;
        }
        if (!valid) continue;
        const specificity = type === '*' ? 0 : subtype === '*' ? 1 : 2;
        ranges.push({ type, subtype, q, specificity });
    }
    return ranges;
}

function qualityFor(ranges, targetType, targetSubtype) {
    let bestSpecificity = -1;
    let bestQ = 0;
    for (const range of ranges) {
        const matches =
            (range.type === targetType && range.subtype === targetSubtype) ||
            (range.type === targetType && range.subtype === '*') ||
            (range.type === '*' && range.subtype === '*');
        if (!matches) continue;
        if (range.specificity > bestSpecificity || (range.specificity === bestSpecificity && range.q > bestQ)) {
            bestSpecificity = range.specificity;
            bestQ = range.q;
        }
    }
    return bestQ;
}

// 仅当客户端显式声明接受 text/markdown（不能仅靠 */* 或 text/*），且其有效权重不低于 HTML 时返回 Markdown。
export function prefersMarkdown(acceptHeader) {
    const ranges = parseAcceptRanges(acceptHeader);
    const hasExplicitMarkdown = ranges.some(range => range.type === 'text' && range.subtype === 'markdown');
    if (!hasExplicitMarkdown) return false;
    const mdQ = qualityFor(ranges, 'text', 'markdown');
    if (mdQ <= 0) return false;
    const htmlQ = qualityFor(ranges, 'text', 'html');
    return mdQ >= htmlQ;
}

function canonicalUrl(locale, page) {
    const targetLocale = LOCALES.has(locale) ? locale : 'en';
    return page === 'home' ? `${ORIGIN}/${targetLocale}/` : `${ORIGIN}/${targetLocale}/${page}`;
}

export function resolveMarkdownTarget(pathname) {
    if (typeof pathname !== 'string') return null;

    // 显式 .md 请求：/index.md、/pricing.md、/en/index.md、/zh-CN/blog.md、/zh-CN/blog/<slug>.md 等
    const explicitBlogPost = pathname.match(/^\/(?:(en|zh-CN|ja|es)\/)?(blog\/[a-z0-9-]+)\.md$/);
    if (explicitBlogPost) {
        const locale = explicitBlogPost[1] || 'en';
        const page = explicitBlogPost[2];
        return { kind: 'explicit', markdownPath: pathname, canonical: canonicalUrl(locale, page) };
    }
    const explicitLocalized = pathname.match(/^\/(en|zh-CN|ja|es)\/(index|welcome|updates|pricing|downloads|blog)\.md$/);
    if (explicitLocalized) {
        const locale = explicitLocalized[1];
        const slug = explicitLocalized[2];
        const page = slug === 'index' ? 'home' : slug;
        return { kind: 'explicit', markdownPath: pathname, canonical: canonicalUrl(locale, page) };
    }
    const explicitRoot = pathname.match(/^\/(index|welcome|updates|pricing|downloads|blog)\.md$/);
    if (explicitRoot) {
        const slug = explicitRoot[1];
        const page = slug === 'index' ? 'home' : slug;
        return { kind: 'explicit', markdownPath: pathname, canonical: canonicalUrl('en', page) };
    }

    // 可协商 HTML 路由（只看 pathname，不改变查询串）
    const localizedBlogPost = pathname.match(/^\/(en|zh-CN|ja|es)\/(blog\/[a-z0-9-]+)(?:\.html)?\/?$/);
    if (localizedBlogPost) {
        const locale = localizedBlogPost[1];
        const page = localizedBlogPost[2];
        return { kind: 'negotiable', markdownPath: `/${locale}/${page}.md`, canonical: canonicalUrl(locale, page) };
    }
    const neutralBlogPost = pathname.match(/^\/(blog\/[a-z0-9-]+)(?:\.html)?\/?$/);
    if (neutralBlogPost) {
        const page = neutralBlogPost[1];
        return { kind: 'negotiable', markdownPath: `/${page}.md`, canonical: canonicalUrl('en', page) };
    }
    const localizedHome = pathname.match(/^\/(en|zh-CN|ja|es)(?:\/(?:index(?:\.html)?)?)?\/?$/);
    if (localizedHome) {
        const locale = localizedHome[1];
        return { kind: 'negotiable', markdownPath: `/${locale}/index.md`, canonical: canonicalUrl(locale, 'home') };
    }
    const localizedPage = pathname.match(/^\/(en|zh-CN|ja|es)\/(welcome|updates|pricing|downloads|blog)(?:\.html)?\/?$/);
    if (localizedPage) {
        const locale = localizedPage[1];
        const page = localizedPage[2];
        return { kind: 'negotiable', markdownPath: `/${locale}/${page}.md`, canonical: canonicalUrl(locale, page) };
    }
    if (pathname === '/' || pathname === '/index' || pathname === '/index.html') {
        return { kind: 'negotiable', markdownPath: '/index.md', canonical: canonicalUrl('en', 'home') };
    }
    const neutralPage = pathname.match(/^\/(welcome|updates|pricing|downloads|get|blog)(?:\.html)?\/?$/);
    if (neutralPage) {
        const page = neutralPage[1] === 'get' ? 'downloads' : neutralPage[1];
        if (PAGES.has(page)) {
            return { kind: 'negotiable', markdownPath: `/${page}.md`, canonical: canonicalUrl('en', page) };
        }
    }
    return null;
}

export function mergeVary(existing, token) {
    const parts = String(existing || '')
        .split(',')
        .map(item => item.trim())
        .filter(Boolean);
    if (!parts.some(item => item.toLowerCase() === token.toLowerCase())) parts.push(token);
    return parts.join(', ');
}
