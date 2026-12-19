import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'parse5';
import { renderBlogPostHtml, renderBlogPostMarkdown } from '../scripts/blog-renderer.mjs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const post = JSON.parse(read('blog-data.json')).posts.find(p => p.slug === 'auto-save-ai-chats-shared-memory');

test('博客列表与详情直接接共享页脚，四语配图与 Markdown 镜像一致', () => {
    for (const locale of ['', 'zh-CN', 'en', 'ja', 'es']) {
        const prefix = locale ? locale + '/' : '';
        const detail = prefix + 'blog/' + post.slug;
        for (const file of [prefix + 'blog.html', detail + '.html']) {
            const html = read(file);
            assert.doesNotMatch(html, /id="cta"|\/resource\/download-cta\./, file);
            assert.match(html, /<\/main>\s*<div id="footer-container">\s*(?:<!--[\s\S]*?-->)?\s*<footer class="cm-site-footer /, file);
            assert.match(html, /class="cm-blog-poster-img"/, file);
            assert.match(html, /\/resource\/home-prism\/launch-film-cover\.webp/, file);
        }
        const lang = locale || 'en';
        const canonical = `https://chatmemo.ai/${lang}/blog/${post.slug}`;
        const md = read(detail + '.md');
        assert.equal(md, renderBlogPostMarkdown(post, lang, canonical));
        const html = read(detail + '.html');
        const figures = [...html.matchAll(/<figure class="cm-blog-figure">\s*<img src="([^"]+)" alt="([^"]+)"[^>]*loading="lazy" decoding="async"/g)];
        assert.equal(figures.length, 4);
        for (const [, src, alt] of figures) {
            assert.ok(src.endsWith(lang === 'zh-CN' ? '-zh.webp' : '-en.webp'));
            assert.equal(readFileSync(new URL('..' + src, import.meta.url)).toString('ascii', 8, 12), 'WEBP');
            assert.ok(md.includes(`![${alt}](https://chatmemo.ai${src})`));
        }
        assert.match(html, /<strong>[^<]+<\/strong>/);
        assert.match(html, /<code>MCP<\/code>/);
    }
});

function example(blocks) {
    return { ...post, sections: { en: [{ heading: 'Example', blocks }] } };
}

test('行内格式只生成安全标签，代码、原始 HTML 和非 HTTPS 地址保持字面内容', () => {
    const article = example([
        { type: 'p', text: '**A & B** `**literal**` [docs](https://example.org/?a=1&b=2)' },
        { type: 'p', text: '<script>alert(1)</script> **<img onerror="x">** [x](javascript:alert) [y](data:text/html,foo)' },
        { type: 'quote', text: '[<svg onload=x>](https://example.org/"onload="x)' },
        { type: 'prompt', text: '**literal** [docs](https://example.org) </code>' }
    ]);
    const html = renderBlogPostHtml(article, 'en', {});
    assert.match(html, /<strong>A &amp; B<\/strong> <code>\*\*literal\*\*<\/code>/);
    assert.ok(html.includes('<a href="https://example.org/?a=1&amp;b=2">docs</a>'));
    assert.ok(html.includes('<pre><code>**literal** [docs](https://example.org) &lt;/code&gt;</code></pre>'));
    const links = [];
    function visit(node) {
        assert.ok(!['script', 'svg'].includes(node.tagName));
        assert.ok(!node.attrs?.some(a => a.name.startsWith('on')));
        if (node.tagName === 'a') links.push(node.attrs.find(a => a.name === 'href').value);
        node.childNodes?.forEach(visit);
    }
    visit(parse(html));
    assert.deepEqual(links, ['/en/blog', 'https://example.org/?a=1&b=2']);
});

test('表格、有序列表、代码和本地化插图支持双格式输出', () => {
    const article = example([
        { type: 'h4', text: 'Steps' },
        { type: 'ol', items: ['**Connect**', 'Search'] },
        { type: 'table', headers: ['Name', 'Value'], rows: [['A|B', '`MCP`']] },
        { type: 'hr' },
        { type: 'code', text: 'a < b' },
        { type: 'image', src: { 'zh-CN': '/resource/demo-zh.webp', en: '/resource/demo-en.webp' }, alt: '[demo]', caption: 'A & B' }
    ]);
    const html = renderBlogPostHtml(article, 'zh-CN', {});
    assert.ok(html.includes('<h4>Steps</h4>'));
    assert.ok(html.includes('<ol><li><strong>Connect</strong></li><li>Search</li></ol>'));
    assert.ok(html.includes('<td>A|B</td><td><code>MCP</code></td>'));
    assert.ok(html.includes('<pre><code>a &lt; b</code></pre>'));
    assert.ok(html.includes('src="/resource/demo-zh.webp"'));
    assert.ok(html.includes('<figcaption>A &amp; B</figcaption>'));
    const md = renderBlogPostMarkdown(article, 'es', 'https://chatmemo.ai/es/blog/example');
    assert.ok(md.includes('#### Steps\n\n1. **Connect**\n2. Search'));
    assert.ok(md.includes('| A\\|B | `MCP` |\n\n---\n\n'));
    assert.ok(md.includes('![\\[demo\\]](https://chatmemo.ai/resource/demo-en.webp)\n\nA & B'));
});
