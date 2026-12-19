// 博客列表页与文章详情页渲染器：HTML 与 Agent Markdown 共用同一份 blog-data.json 事实源。
const origin = 'https://chatmemo.ai';

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function pickLocaleField(field, locale) {
    if (!field || typeof field !== 'object') return String(field ?? '');
    if (locale === 'zh-CN' && field['zh-CN']) return field['zh-CN'];
    return field[locale] || field.en || field['zh-CN'] || '';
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

function renderPosterVisual(post, locale, variant = 'card') {
    const coverSrc = post.cover ? pickLocaleField(post.cover, locale) : '';
    if (coverSrc && /^\/resource\/[\w/-]+\.(?:webp|png|jpe?g)$/.test(coverSrc)) {
        const alt = pickLocaleField(post.title, locale);
        return `<div class="cm-blog-poster cm-blog-poster--${variant}">
    <img src="${coverSrc}" alt="${escapeHtml(alt)}" class="cm-blog-poster-img" decoding="async">
</div>`;
    }
    const eyebrow = post.posterEyebrow ? pickLocaleField(post.posterEyebrow, locale) : 'Introducing';
    const headline = post.posterTitle ? pickLocaleField(post.posterTitle, locale) : 'Chat Memo';
    return `<div class="cm-blog-poster cm-blog-poster--${variant}" aria-hidden="true">
    <div class="cm-blog-poster-aurora"></div>
    <div class="cm-blog-poster-content">
        <span class="cm-blog-poster-eyebrow">${escapeHtml(eyebrow)}</span>
        <div class="cm-blog-poster-brand">
            <img src="/resource/icons/logo.png" alt="" width="40" height="40" decoding="async">
            <span>${escapeHtml(headline)}</span>
        </div>
    </div>
</div>`;
}

export function renderBlogIndexHtml(posts, locale) {
    const prefix = `/${locale}/blog/`;
    const [featured, ...rest] = posts;
    const parts = [];
    if (featured) {
        const title = pickLocaleField(featured.title, locale);
        const desc = pickLocaleField(featured.description, locale);
        const category = pickLocaleField(featured.category, locale);
        const dateLabel = formatBlogDate(featured.publishedAt, locale);
        const href = `${prefix}${featured.slug}`;
        parts.push(`<article class="cm-blog-featured">
    <a href="${escapeHtml(href)}" class="cm-blog-featured-link">
        <div class="cm-blog-featured-media">${renderPosterVisual(featured, locale, 'featured')}</div>
        <div class="cm-blog-featured-body">
            <div class="cm-blog-meta">
                <span>${escapeHtml(category)}</span>
                <span class="cm-blog-dot" aria-hidden="true">·</span>
                <time datetime="${escapeHtml(featured.publishedAt)}">${escapeHtml(dateLabel)}</time>
            </div>
            <h2 class="cm-blog-featured-title">${escapeHtml(title)}</h2>
            <p class="cm-blog-featured-desc">${escapeHtml(desc)}</p>
        </div>
    </a>
</article>`);
    }
    if (rest.length) {
        const gridCards = rest.map((post) => {
            const title = pickLocaleField(post.title, locale);
            const category = pickLocaleField(post.category, locale);
            const dateLabel = formatBlogDate(post.publishedAt, locale);
            const href = `${prefix}${post.slug}`;
            return `<article class="cm-blog-grid-item">
    <a href="${escapeHtml(href)}" class="cm-blog-grid-link">
        <div class="cm-blog-grid-media">${renderPosterVisual(post, locale, 'grid')}</div>
        <h3 class="cm-blog-grid-title">${escapeHtml(title)}</h3>
        <div class="cm-blog-meta">
            <span>${escapeHtml(category)}</span>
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

// 先转义，再一次匹配三种行内标记，避免重复解析代码内容或生成的 HTML。
function renderInline(text) {
    const token = /`([^`\n]+)`|\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\((https:\/\/[^\s()]+)\)/g;
    return escapeHtml(text).replace(token, (raw, code, bold, label, url) => {
        if (code) return `<code>${code}</code>`;
        if (bold) return `<strong>${bold}</strong>`;
        if (/&(?:quot|lt|gt|#39);/.test(url) || !URL.canParse(url)) return raw;
        return `<a href="${url}">${label}</a>`;
    });
}

function figureContent(block, locale) {
    const src = pickLocaleField(block.src, locale);
    if (!/^\/resource\/[\w/-]+\.(?:webp|png|jpe?g)$/.test(src)) throw new Error(`Invalid blog image: ${src}`);
    return { src, alt: pickLocaleField(block.alt, locale), caption: pickLocaleField(block.caption, locale) };
}

function renderBlockHtml(block, locale) {
    if (['p', 'h3', 'h4'].includes(block.type)) {
        return `<${block.type}>${renderInline(block.text)}</${block.type}>`;
    }
    if (block.type === 'ul' || block.type === 'ol') {
        const items = block.items.map(item => `<li>${renderInline(item)}</li>`).join('');
        return `<${block.type}>${items}</${block.type}>`;
    }
    if (block.type === 'image') {
        const { src, alt, caption } = figureContent(block, locale);
        const size = Number.isInteger(block.width) && Number.isInteger(block.height)
            ? ` width="${block.width}" height="${block.height}"` : '';
        return `<figure class="cm-blog-figure">
    <img src="${src}" alt="${escapeHtml(alt)}"${size} loading="lazy" decoding="async">
    ${caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : ''}
</figure>`;
    }
    if (block.type === 'hr') return '<hr>';
    if (block.type === 'table') {
        const row = (cells, tag) => `<tr>${cells.map(cell => `<${tag}>${renderInline(cell)}</${tag}>`).join('')}</tr>`;
        return `<div class="cm-blog-table"><table><thead>${row(block.headers, 'th')}</thead><tbody>${block.rows.map(cells => row(cells, 'td')).join('')}</tbody></table></div>`;
    }
    if (block.type === 'quote') {
        return `<blockquote class="cm-blog-quote"><p>${renderInline(block.text)}</p></blockquote>`;
    }
    if (block.type === 'prompt' || block.type === 'code') {
        const zh = locale === 'zh-CN';
        const prompt = block.type === 'prompt';
        const copyLabel = zh ? '复制' : 'Copy';
        return `<div class="cm-blog-prompt${prompt ? '' : ' cm-blog-code'}">
    <div class="cm-blog-prompt-head">
        <span class="cm-blog-prompt-label">${escapeHtml(block.label || (prompt ? 'Prompt' : 'Code'))}</span>
        <button type="button" class="cm-blog-copy-btn" data-blog-copy="" aria-live="polite" data-copied-label="${zh ? '已复制' : 'Copied'}" data-failed-label="${zh ? '复制失败' : 'Copy failed'}">${copyLabel}</button>
    </div>
    <pre><code>${escapeHtml(block.text)}</code></pre>
</div>`;
    }
    return '';
}

export function renderBlogPostHtml(post, locale, dictionary) {
    const title = pickLocaleField(post.title, locale);
    const lead = pickLocaleField(post.lead, locale);
    const category = pickLocaleField(post.category, locale);
    const dateLabel = formatBlogDate(post.publishedAt, locale);
    const backLabel = dictionary['nav-blog'] || (locale === 'zh-CN' ? '博客' : 'Blog');
    const sections = post.sections?.[locale] || post.sections?.en || post.sections?.['zh-CN'] || [];

    const bodyHtml = sections.map(section => {
        if (section.type === 'intro') {
            return `<div class="cm-blog-intro">${(section.paragraphs || []).map(p => `<p>${renderInline(p)}</p>`).join('')}</div>`;
        }
        const num = section.number ? `<span class="cm-blog-sec-num">${escapeHtml(section.number)}</span>` : '';
        const blocks = (section.blocks || []).map(b => renderBlockHtml(b, locale)).join('\n');
        return `<section class="cm-blog-section">
    <h2>${num}<span>${renderInline(section.heading)}</span></h2>
    ${blocks}
</section>`;
    }).join('\n');

    return `<article class="cm-blog-article">
    <div class="cm-blog-crumb">
        <a href="/${escapeHtml(locale)}/blog">← ${escapeHtml(backLabel)}</a>
    </div>
    <header class="cm-blog-article-head">
        <div class="cm-blog-meta">
            <span>${escapeHtml(category)}</span>
            <span class="cm-blog-dot" aria-hidden="true">·</span>
            <time datetime="${escapeHtml(post.publishedAt)}">${escapeHtml(dateLabel)}</time>
        </div>
        <h1 class="cm-blog-article-title">${escapeHtml(title)}</h1>
        <p class="cm-blog-article-lead">${renderInline(lead)}</p>
    </header>
    <figure class="cm-blog-cover">${renderPosterVisual(post, locale, 'article')}</figure>
    <div class="cm-blog-prose">
        ${bodyHtml}
    </div>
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
        const title = pickLocaleField(post.title, locale);
        const desc = pickLocaleField(post.description, locale);
        const url = `${origin}/${locale}/blog/${post.slug}`;
        const mdUrl = `${origin}/${locale}/blog/${post.slug}.md`;
        lines.push(`- [${title}](${url}) (${post.publishedAt} · [Markdown](${mdUrl})): ${desc}`);
    }
    lines.push('');
    return lines.join('\n');
}

export function renderBlogPostMarkdown(post, locale, canonical) {
    const title = pickLocaleField(post.title, locale);
    const desc = pickLocaleField(post.description, locale);
    const author = pickLocaleField(post.author, locale);
    const sections = post.sections?.[locale] || post.sections?.en || post.sections?.['zh-CN'] || [];

    const lines = [
        `# ${title}`,
        '',
        `> ${desc}`,
        '',
        `- Canonical: ${canonical}`,
        `- Published: ${post.publishedAt}`,
        `- Author: ${author}`,
        ''
    ];

    for (const section of sections) {
        if (section.type === 'intro') {
            for (const p of section.paragraphs || []) lines.push(p, '');
            continue;
        }
        const prefix = section.number ? `${section.number} · ` : '';
        lines.push(`## ${prefix}${section.heading}`, '');
        for (const block of section.blocks || []) {
            if (block.type === 'p') lines.push(block.text, '');
            else if (block.type === 'h3' || block.type === 'h4') {
                lines.push(`${block.type === 'h3' ? '###' : '####'} ${block.text}`, '');
            } else if (block.type === 'ul' || block.type === 'ol') {
                block.items.forEach((item, index) => lines.push(`${block.type === 'ul' ? '-' : `${index + 1}.`} ${item}`));
                lines.push('');
            } else if (block.type === 'image') {
                const { src, alt, caption } = figureContent(block, locale);
                const label = alt.replace(/[\\[\]]/g, '\\$&');
                lines.push(`![${label}](${origin}${src})`, '');
                if (caption) lines.push(caption, '');
            } else if (block.type === 'hr') {
                lines.push('---', '');
            } else if (block.type === 'table') {
                const row = cells => `| ${cells.map(cell => cell.replaceAll('|', '\\|')).join(' | ')} |`;
                lines.push(row(block.headers), row(block.headers.map(() => '---')), ...block.rows.map(row), '');
            } else if (block.type === 'quote') {
                lines.push(`> ${block.text}`, '');
            } else if (block.type === 'prompt' || block.type === 'code') {
                const label = block.label || (block.type === 'prompt' ? 'Prompt' : 'Code');
                const fence = '`'.repeat(Math.max(3, ...Array.from(block.text.matchAll(/`+/g), m => m[0].length + 1)));
                lines.push(`**${label}**`, '', fence + 'text', block.text, fence, '');
            }
        }
    }
    return lines.join('\n').trimEnd() + '\n';
}
