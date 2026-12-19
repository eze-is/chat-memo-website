// 博客单源 Markdown 加载与渲染器：以 content/blog/<slug>/<locale>.md 为唯一事实源，一源生成 HTML 与 Agent Markdown。
import fs from 'node:fs';
import path from 'node:path';

const origin = 'https://chatmemo.ai';
const defaultRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function pickPostLocale(post, locale) {
    const map = post?.locales || {};
    if (locale === 'zh-CN' && map['zh-CN']) return { ...map['zh-CN'], contentLocale: 'zh-CN' };
    if (map[locale]) return { ...map[locale], contentLocale: locale };
    if (map.en) return { ...map.en, contentLocale: 'en' };
    if (map['zh-CN']) return { ...map['zh-CN'], contentLocale: 'zh-CN' };
    const firstKey = Object.keys(map)[0];
    return firstKey ? { ...map[firstKey], contentLocale: firstKey } : { contentLocale: 'en' };
}

export function formatBlogDate(isoDate, locale) {
    const match = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return isoDate || '';
    const [, y, m, d] = match;
    if (locale === 'zh-CN' || locale === 'ja') return `${y}年${Number(m)}月${Number(d)}日`;
    const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthsEs = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    if (locale === 'es') return `${Number(d)} ${monthsEs[Number(m) - 1]} ${y}`;
    return `${monthsEn[Number(m) - 1]} ${Number(d)}, ${y}`;
}

function stripYamlComment(raw) {
    let quote = null;
    let escaped = false;
    for (let i = 0; i < raw.length; i += 1) {
        const ch = raw[i];
        if (escaped) { escaped = false; continue; }
        if (ch === '\\' && quote === '"') { escaped = true; continue; }
        if ((ch === '"' || ch === "'") && !quote) { quote = ch; continue; }
        if (ch === quote) { quote = null; continue; }
        if (ch === '#' && !quote && (i === 0 || /\s/.test(raw[i - 1]))) {
            return raw.slice(0, i).trim();
        }
    }
    return raw.trim();
}

function unquoteYaml(raw) {
    const trimmed = stripYamlComment(String(raw || ''));
    if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
        return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    }
    if (trimmed.length >= 2 && trimmed.startsWith("'") && trimmed.endsWith("'")) {
        return trimmed.slice(1, -1).replace(/''/g, "'");
    }
    return trimmed;
}

function parseYamlInlineArray(raw) {
    const inner = raw.slice(1, -1).trim();
    if (!inner) return [];
    const items = [];
    let current = '';
    let quote = null;
    let escaped = false;
    for (let i = 0; i < inner.length; i += 1) {
        const ch = inner[i];
        if (escaped) { current += ch; escaped = false; continue; }
        if (ch === '\\' && quote === '"') { current += ch; escaped = true; continue; }
        if ((ch === '"' || ch === "'") && !quote) { quote = ch; current += ch; continue; }
        if (ch === quote) { quote = null; current += ch; continue; }
        if (ch === ',' && !quote) {
            items.push(unquoteYaml(current));
            current = '';
            continue;
        }
        current += ch;
    }
    if (current.trim()) items.push(unquoteYaml(current));
    return items;
}

export function parseFrontmatter(source) {
    const normalized = String(source || '').replace(/\r\n/g, '\n');
    const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    if (!match) return { data: {}, body: normalized.trim() };
    const [, rawMeta, body] = match;
    const data = {};
    let currentArrayKey = null;
    for (const line of rawMeta.split('\n')) {
        if (!line.trim() || line.trim().startsWith('#')) continue;
        const arrItem = line.match(/^\s*-\s+(.*)$/);
        if (arrItem && currentArrayKey) {
            data[currentArrayKey].push(unquoteYaml(arrItem[1]));
            continue;
        }
        currentArrayKey = null;
        const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
        if (!kv) continue;
        const [, key, rawVal] = kv;
        const val = stripYamlComment(rawVal);
        if (!val) {
            data[key] = [];
            currentArrayKey = key;
        } else if (val.startsWith('[') && val.endsWith(']')) {
            data[key] = parseYamlInlineArray(val);
        } else {
            data[key] = unquoteYaml(val);
        }
    }
    return { data, body: body.trim() };
}

// 统一校验素材路径归属：只允许 /resource/ 下的真实文件，拒绝任何 .. 路径穿越。
export function resolveSafeAssetPath(relSrc, root = defaultRoot) {
    if (typeof relSrc !== 'string' || !/^\/resource\/[\w./-]+\.(?:webp|png|jpe?g|gif)$/i.test(relSrc)) return null;
    const segments = relSrc.split('/').filter(Boolean);
    if (segments.some((s) => s === '.' || s === '..')) return null;
    const resourceRoot = path.resolve(root, 'resource');
    const resolved = path.resolve(root, ...segments);
    if (!resolved.startsWith(resourceRoot + path.sep)) return null;
    return resolved;
}

// 零依赖读取 WebP / PNG / JPEG / GIF 二进制头宽高，保证 <img> 与 og:image 零 CLS 精确尺寸。
export function readImageSize(relSrc, root = defaultRoot) {
    const filePath = resolveSafeAssetPath(relSrc, root);
    if (!filePath || !fs.existsSync(filePath)) return null;
    const buf = fs.readFileSync(filePath);
    if (buf.length < 30) return null;
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
        return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), mime: 'image/png' };
    }
    if (buf.toString('ascii', 0, 3) === 'GIF') {
        return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8), mime: 'image/gif' };
    }
    if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
        const chunk = buf.toString('ascii', 12, 16);
        if (chunk === 'VP8X' && buf.length >= 30) {
            const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
            const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
            return { width, height, mime: 'image/webp' };
        }
        if (chunk === 'VP8 ' && buf.length >= 30) {
            return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff, mime: 'image/webp' };
        }
        if (chunk === 'VP8L' && buf.length >= 25) {
            const bits = buf.readUInt32LE(21);
            return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1, mime: 'image/webp' };
        }
    }
    if (buf[0] === 0xff && buf[1] === 0xd8) {
        let offset = 2;
        while (offset + 9 < buf.length) {
            if (buf[offset] !== 0xff) { offset += 1; continue; }
            const marker = buf[offset + 1];
            const len = buf.readUInt16BE(offset + 2);
            if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb)) {
                return { width: buf.readUInt16BE(offset + 7), height: buf.readUInt16BE(offset + 5), mime: 'image/jpeg' };
            }
            if (len < 2) break;
            offset += 2 + len;
        }
    }
    return null;
}

export function loadBlogPosts(root = defaultRoot) {
    const blogDir = path.join(root, 'content', 'blog');
    if (!fs.existsSync(blogDir)) return [];
    const slugs = fs.readdirSync(blogDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
        .map((d) => d.name)
        .sort();

    const posts = [];
    for (const slug of slugs) {
        const dir = path.join(blogDir, slug);
        const mdFiles = fs.readdirSync(dir).filter((f) => f.endsWith('.md'));
        if (!mdFiles.length) continue;
        const locales = {};
        for (const file of mdFiles) {
            const locale = file.replace(/\.md$/, '');
            const filePath = path.join(dir, file);
            const raw = fs.readFileSync(filePath, 'utf8');
            const { data, body } = parseFrontmatter(raw);
            if (!data.title || !data.publishedAt) {
                throw new Error(`Blog frontmatter missing required title or publishedAt: ${filePath}`);
            }
            locales[locale] = {
                title: data.title,
                seoTitle: data.seoTitle || '',
                description: data.description || '',
                lead: data.lead || '',
                publishedAt: data.publishedAt,
                updatedAt: data.updatedAt || data.publishedAt,
                category: data.category || '',
                tags: Array.isArray(data.tags) ? data.tags : [],
                author: data.author || 'Chat Memo',
                authorRole: data.authorRole || '',
                authorAvatar: data.authorAvatar || '',
                cover: data.cover || '',
                coverVideo: data.coverVideo || '',
                body
            };
        }
        const primary = locales.en || locales['zh-CN'] || Object.values(locales)[0];
        const latestUpdatedAt = Object.values(locales)
            .map((entry) => entry.updatedAt || entry.publishedAt)
            .filter(Boolean)
            .sort()
            .at(-1) || primary.publishedAt;
        posts.push({
            slug,
            publishedAt: primary.publishedAt,
            updatedAt: latestUpdatedAt,
            locales
        });
    }
    return posts.sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)) || a.slug.localeCompare(b.slug));
}

function renderPosterVisual(post, locale, variant = 'card', root = defaultRoot) {
    const entry = pickPostLocale(post, locale);
    const coverSrc = entry.cover || '';
    if (coverSrc) {
        const dims = readImageSize(coverSrc, root);
        if (!dims) throw new Error(`Missing or invalid blog cover image: ${coverSrc}`);
        const priority = variant === 'article' ? ' fetchpriority="high"' : '';
        return `<div class="cm-blog-poster cm-blog-poster--${variant}">
    <img src="${coverSrc}" alt="${escapeHtml(entry.title)}" width="${dims.width}" height="${dims.height}"${priority} class="cm-blog-poster-img" decoding="async">
</div>`;
    }
    return `<div class="cm-blog-poster cm-blog-poster--${variant}" aria-hidden="true">
    <div class="cm-blog-poster-aurora"></div>
    <div class="cm-blog-poster-content">
        <span class="cm-blog-poster-eyebrow">Introducing</span>
        <div class="cm-blog-poster-brand">
            <img src="/resource/icons/logo.png" alt="" width="40" height="40" decoding="async">
            <span>Chat Memo</span>
        </div>
    </div>
</div>`;
}

export function renderBlogIndexHtml(posts, locale, root = defaultRoot) {
    const prefix = `/${locale}/blog/`;
    const [featured, ...rest] = posts;
    const parts = [];
    if (featured) {
        const entry = pickPostLocale(featured, locale);
        const dateLabel = formatBlogDate(featured.publishedAt, locale);
        const href = `${prefix}${featured.slug}`;
        parts.push(`<article class="cm-blog-featured">
    <a href="${escapeHtml(href)}" class="cm-blog-featured-link">
        <div class="cm-blog-featured-media">${renderPosterVisual(featured, locale, 'featured', root)}</div>
        <div class="cm-blog-featured-body">
            <div class="cm-blog-meta">
                <span>${escapeHtml(entry.category)}</span>
                <span class="cm-blog-dot" aria-hidden="true">·</span>
                <time datetime="${escapeHtml(featured.publishedAt)}">${escapeHtml(dateLabel)}</time>
            </div>
            <h2 class="cm-blog-featured-title">${escapeHtml(entry.title)}</h2>
            <p class="cm-blog-featured-desc">${escapeHtml(entry.description)}</p>
        </div>
    </a>
</article>`);
    }
    if (rest.length) {
        const gridCards = rest.map((post) => {
            const entry = pickPostLocale(post, locale);
            const dateLabel = formatBlogDate(post.publishedAt, locale);
            const href = `${prefix}${post.slug}`;
            return `<article class="cm-blog-grid-item">
    <a href="${escapeHtml(href)}" class="cm-blog-grid-link">
        <div class="cm-blog-grid-media">${renderPosterVisual(post, locale, 'grid', root)}</div>
        <h3 class="cm-blog-grid-title">${escapeHtml(entry.title)}</h3>
        <div class="cm-blog-meta">
            <span>${escapeHtml(entry.category)}</span>
            <span class="cm-blog-dot" aria-hidden="true">·</span>
            <time datetime="${escapeHtml(post.publishedAt)}">${escapeHtml(dateLabel)}</time>
        </div>
    </a>
</article>`;
        }).join('\n');
        parts.push(`<div class="cm-blog-grid">${gridCards}</div>`);
    }
    return parts.join('\n');
}

// 基于标题内容生成稳定锚点，插入前置章节不改变原有直链，重复标题自动追加数字后缀。
export function slugifyHeading(text, usedIds = new Set()) {
    const plain = String(text || '')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s-]/gu, '')
        .trim()
        .replace(/[\s_-]+/g, '-');
    const base = plain || 'section';
    let candidate = base;
    let suffix = 2;
    while (usedIds.has(candidate)) {
        candidate = `${base}-${suffix}`;
        suffix += 1;
    }
    usedIds.add(candidate);
    return candidate;
}

// 先做完整 HTML 转义，再解析行内代码、加粗、斜体与安全链接（仅允许 https:// 与单斜杠站内路径 /...）。
export function renderInline(text) {
    const token = /`([^`\n]+)`|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|\[([^\]\n]+)\]\(((?:https:\/\/|\/(?!\/))[^\s()]+)\)/g;
    return escapeHtml(text).replace(token, (raw, code, bold, italic, label, url) => {
        if (code) return `<code>${code}</code>`;
        if (bold) return `<strong>${bold}</strong>`;
        if (italic) return `<em>${italic}</em>`;
        if (/&(?:quot|lt|gt|#39);/.test(url)) return raw;
        if (url.startsWith('https://')) {
            if (!URL.canParse(url)) return raw;
            return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
        }
        return `<a href="${url}">${label}</a>`;
    });
}

function parseTableRow(line) {
    return line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}

const FENCE_RE = /^(`{3,})([^\s`]*)(?:\s+(.*))?$/;
const HEADING_RE = /^(#{2,4})\s+(.+)$/;
const MEDIA_RE = /^!\[([^\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)$/;
const HR_RE = /^---+$/;
const QUOTE_RE = /^>\s?/;
const UL_RE = /^[-*]\s+/;
const OL_RE = /^\d+\.\s+/;
const TABLE_SEP_RE = /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/;

export function renderMarkdownToHtml(markdown, { locale = 'en', root = defaultRoot, strictAssets = true } = {}) {
    const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
    const html = [];
    const usedIds = new Set();
    let i = 0;
    const zh = locale === 'zh-CN';

    const startsBlock = (index) => {
        const t = lines[index].trim();
        if (!t) return true;
        if (FENCE_RE.test(t) || HR_RE.test(t) || HEADING_RE.test(t) || MEDIA_RE.test(t) || QUOTE_RE.test(t) || UL_RE.test(t) || OL_RE.test(t)) return true;
        if (t.includes('|') && index + 1 < lines.length && TABLE_SEP_RE.test(lines[index + 1].trim())) return true;
        return false;
    };

    while (i < lines.length) {
        const trimmed = lines[i].trim();
        if (!trimmed) { i += 1; continue; }

        // Fenced code / prompt block (supports 3+ backticks)
        const fence = trimmed.match(FENCE_RE);
        if (fence) {
            const ticks = fence[1];
            const lang = (fence[2] || '').toLowerCase();
            const customLabel = (fence[3] || '').trim();
            const buf = [];
            i += 1;
            while (i < lines.length && !new RegExp(`^${ticks}\\s*$`).test(lines[i].trim())) {
                buf.push(lines[i]);
                i += 1;
            }
            if (i < lines.length) i += 1;
            const isPrompt = lang === 'prompt' || lang === 'text' || !lang;
            const label = customLabel || (lang && lang !== 'text' ? lang : (zh ? '提示词' : 'Prompt'));
            const copyLabel = zh ? '复制' : 'Copy';
            html.push(`<div class="cm-blog-prompt${isPrompt ? '' : ' cm-blog-code'}">
    <div class="cm-blog-prompt-head">
        <span class="cm-blog-prompt-label">${escapeHtml(label)}</span>
        <button type="button" class="cm-blog-copy-btn" data-blog-copy="" aria-live="polite" data-copied-label="${zh ? '已复制' : 'Copied'}" data-failed-label="${zh ? '复制失败' : 'Copy failed'}">${copyLabel}</button>
    </div>
    <pre><code>${escapeHtml(buf.join('\n'))}</code></pre>
</div>`);
            continue;
        }

        if (HR_RE.test(trimmed)) {
            html.push('<hr>');
            i += 1;
            continue;
        }

        const heading = trimmed.match(HEADING_RE);
        if (heading) {
            const level = heading[1].length;
            const text = heading[2].trim();
            if (level === 2) {
                const id = slugifyHeading(text, usedIds);
                html.push(`<h2 id="${escapeHtml(id)}">${renderInline(text)}</h2>`);
            } else {
                html.push(`<h${level}>${renderInline(text)}</h${level}>`);
            }
            i += 1;
            continue;
        }

        const media = trimmed.match(MEDIA_RE);
        if (media) {
            const [, altRaw, src, caption] = media;
            if (altRaw.startsWith('video:') && /^https:\/\/assets\.chatmemo\.ai\/[\w./-]+\.mp4$/.test(src)) {
                const videoTitle = altRaw.slice(6).trim() || 'Video';
                const poster = caption || '/resource/home-prism/launch-film-cover.webp';
                if (strictAssets && !readImageSize(poster, root)) {
                    throw new Error(`Missing or invalid video poster: ${poster}`);
                }
                html.push(`<figure class="cm-blog-figure cm-blog-video">
    <video controls preload="metadata" playsinline poster="${poster}" aria-label="${escapeHtml(videoTitle)}">
        <source src="${src}" type="video/mp4">
    </video>
</figure>`);
            } else {
                const safePath = resolveSafeAssetPath(src, root);
                if (!safePath) throw new Error(`Invalid blog image path: ${src}`);
                const dims = readImageSize(src, root);
                if (strictAssets && !dims) throw new Error(`Missing blog image file: ${src}`);
                const sizeAttr = dims ? ` width="${dims.width}" height="${dims.height}"` : '';
                html.push(`<figure class="cm-blog-figure">
    <img src="${src}" alt="${escapeHtml(altRaw)}"${sizeAttr} loading="lazy" decoding="async">${caption ? `\n    <figcaption>${escapeHtml(caption)}</figcaption>` : ''}
</figure>`);
            }
            i += 1;
            continue;
        }

        if (QUOTE_RE.test(trimmed)) {
            const qLines = [];
            while (i < lines.length && QUOTE_RE.test(lines[i].trim())) {
                qLines.push(lines[i].trim().replace(QUOTE_RE, ''));
                i += 1;
            }
            const paragraphs = qLines.join('\n').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
            html.push(`<blockquote class="cm-blog-quote">${paragraphs.map((p) => `<p>${renderInline(p.replace(/\n/g, ' '))}</p>`).join('')}</blockquote>`);
            continue;
        }

        if (UL_RE.test(trimmed)) {
            const items = [];
            while (i < lines.length && UL_RE.test(lines[i].trim())) {
                items.push(lines[i].trim().replace(UL_RE, ''));
                i += 1;
            }
            html.push(`<ul>${items.map((item) => `<li>${renderInline(item)}</li>`).join('')}</ul>`);
            continue;
        }

        if (OL_RE.test(trimmed)) {
            const items = [];
            while (i < lines.length && OL_RE.test(lines[i].trim())) {
                items.push(lines[i].trim().replace(OL_RE, ''));
                i += 1;
            }
            html.push(`<ol>${items.map((item) => `<li>${renderInline(item)}</li>`).join('')}</ol>`);
            continue;
        }

        if (trimmed.includes('|') && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1].trim())) {
            const headers = parseTableRow(trimmed);
            i += 2;
            const rows = [];
            while (i < lines.length && lines[i].trim().includes('|') && !startsBlock(i)) {
                rows.push(parseTableRow(lines[i]));
                i += 1;
            }
            const renderRow = (cells, tag) => `<tr>${cells.map((c) => `<${tag}>${renderInline(c)}</${tag}>`).join('')}</tr>`;
            html.push(`<div class="cm-blog-table"><table><thead>${renderRow(headers, 'th')}</thead><tbody>${rows.map((r) => renderRow(r, 'td')).join('')}</tbody></table></div>`);
            continue;
        }

        // Paragraph: 严格保证至少消费当前行，杜绝任何未匹配语法导致的死循环。
        const pLines = [trimmed];
        i += 1;
        while (i < lines.length && !startsBlock(i)) {
            pLines.push(lines[i].trim());
            i += 1;
        }
        html.push(`<p>${renderInline(pLines.join(' '))}</p>`);
    }

    return html.join('\n');
}

export function renderBlogPostHtml(post, locale, dictionary, root = defaultRoot) {
    const entry = pickPostLocale(post, locale);
    const dateLabel = formatBlogDate(post.publishedAt, locale);
    const backLabel = dictionary['nav-blog'] || (locale === 'zh-CN' ? '博客' : 'Blog');
    const bodyHtml = renderMarkdownToHtml(entry.body, { locale, root, strictAssets: true });

    const avatarPath = entry.authorAvatar && resolveSafeAssetPath(entry.authorAvatar, root) ? entry.authorAvatar : '';
    const signoffHtml = entry.author ? `
    <footer class="cm-blog-signoff">
        <span class="cm-blog-signoff-mark" aria-hidden="true"></span>
        <div class="cm-blog-signoff-row">${avatarPath ? `
            <img src="${avatarPath}" alt="${escapeHtml(entry.author)}" width="40" height="40" class="cm-blog-signoff-avatar" loading="lazy" decoding="async">` : ''}
            <div class="cm-blog-signoff-text">
                <span class="cm-blog-signoff-name">${escapeHtml(entry.author)}</span>${entry.authorRole ? `
                <span class="cm-blog-signoff-role">${escapeHtml(entry.authorRole)}</span>` : ''}
            </div>
        </div>
    </footer>` : '';

    const hasCoverVideo = entry.coverVideo && /^https:\/\/assets\.chatmemo\.ai\/[\w./-]+\.mp4$/.test(entry.coverVideo);
    const coverHtml = hasCoverVideo
        ? `<figure class="cm-blog-cover cm-blog-video">
        <video controls preload="metadata" playsinline poster="${entry.cover || '/resource/home-prism/launch-film-cover.webp'}" aria-label="${escapeHtml(entry.title)}">
            <source src="${entry.coverVideo}" type="video/mp4">
        </video>
    </figure>`
        : `<figure class="cm-blog-cover">${renderPosterVisual(post, locale, 'article', root)}</figure>`;

    return `<div class="cm-blog-glow cm-blog-glow--article" data-prism-bg="" data-prism-mode="balanced" data-prism-intensity="1.45" data-prism-particles="false" data-prism-sleep="1" aria-hidden="true"></div>
<article class="cm-blog-article">
    <header class="cm-blog-article-head">
        <div class="cm-blog-meta">
            <span>${escapeHtml(entry.category)}</span>
            <span class="cm-blog-dot" aria-hidden="true">·</span>
            <time datetime="${escapeHtml(post.publishedAt)}">${escapeHtml(dateLabel)}</time>
        </div>
        <h1 class="cm-blog-article-title">${escapeHtml(entry.title)}</h1>
    </header>
    ${coverHtml}
    <div class="cm-blog-prose">${entry.lead ? `
        <p>${renderInline(entry.lead)}</p>` : ''}
        ${bodyHtml}
    </div>${signoffHtml}
</article>`;
}

export function renderBlogIndexMarkdown(posts, locale, metadata, canonical) {
    const lines = [
        `# ${metadata.title}`,
        '',
        `> ${metadata.description}`,
        '',
        `- Canonical: ${canonical}`,
        '',
        locale === 'zh-CN' ? '## 全部文章' : '## Articles',
        ''
    ];
    for (const post of posts) {
        const entry = pickPostLocale(post, locale);
        const url = `${origin}/${locale}/blog/${post.slug}`;
        const mdUrl = `${origin}/${locale}/blog/${post.slug}.md`;
        lines.push(`- [${entry.title}](${url}) (${post.publishedAt} · [Markdown](${mdUrl})): ${entry.description}`);
    }
    lines.push('');
    return lines.join('\n');
}

// 仅在代码块外将相对资源与站内链接规范化为绝对地址，并对齐当前页面语言路径。
function absolutizeMarkdownLinksOutsideFences(body, locale) {
    const lines = String(body || '').replace(/\r\n/g, '\n').split('\n');
    let fenceTicks = null;
    return lines.map((line) => {
        const trimmed = line.trim();
        if (!fenceTicks) {
            const open = trimmed.match(FENCE_RE);
            if (open) { fenceTicks = open[1]; return line; }
        } else {
            if (new RegExp(`^${fenceTicks}\\s*$`).test(trimmed)) fenceTicks = null;
            return line;
        }
        return line
            .replace(/(!\[[^\]]*\]\()(\/resource\/[^\s)]+)/g, `$1${origin}$2`)
            .replace(/(\[[^\]]+\]\()\/(?:zh-CN|en|ja|es)(\/[^\s)]+)/g, `$1${origin}/${locale}$2`);
    }).join('\n');
}

export function renderBlogPostMarkdown(post, locale, canonical) {
    const entry = pickPostLocale(post, locale);
    const absoluteBody = absolutizeMarkdownLinksOutsideFences(entry.body, locale);
    const lines = [
        `# ${entry.title}`,
        '',
        `> ${entry.description}`,
        '',
        `- Canonical: ${canonical}`,
        `- Published: ${post.publishedAt}`,
        `- Updated: ${entry.updatedAt || post.updatedAt || post.publishedAt}`,
        `- Author: ${entry.author}`,
        '',
        absoluteBody,
        ''
    ];
    return lines.join('\n');
}
