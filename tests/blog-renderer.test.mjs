import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'parse5';
import {
    loadBlogPosts,
    parseFrontmatter,
    readImageSize,
    renderBlogPostMarkdown,
    renderMarkdownToHtml,
    resolveSafeAssetPath,
    slugifyHeading
} from '../scripts/blog-renderer.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(path.join(root, file), 'utf8');
const posts = loadBlogPosts(root);
const post = posts.find((p) => p.slug === 'auto-save-ai-chats-shared-memory');

test('纯 Markdown 博客管线：列表与详情直连页脚、官方封面、OG 文章元数据、31 张配图、llms.txt 与 .md 镜像一致', () => {
    assert.ok(post, 'launch post loaded from content/blog/<slug>/*.md');
    const llms = read('llms.txt');
    assert.match(llms, /\[Chat Memo: Auto-Save Every AI Chat, Let Every AI Share Your Memory\]\(https:\/\/chatmemo\.ai\/en\/blog\/auto-save-ai-chats-shared-memory\.md\)/);
    assert.match(llms, /\[Chat Memo：自动保存 AI 对话，让所有 AI 共享记忆\]\(https:\/\/chatmemo\.ai\/zh-CN\/blog\/auto-save-ai-chats-shared-memory\.md\)/);

    for (const locale of ['', 'zh-CN', 'en', 'ja', 'es']) {
        const prefix = locale ? `${locale}/` : '';
        const detail = `${prefix}blog/${post.slug}`;
        for (const file of [`${prefix}blog.html`, `${detail}.html`]) {
            const html = read(file);
            assert.doesNotMatch(html, /id="cta"|\/resource\/download-cta\./, file);
            assert.match(html, /<\/main>\s*<div id="footer-container">\s*(?:<!--[\s\S]*?-->)?\s*<footer class="cm-site-footer /, file);
            assert.match(html, /\/resource\/home-prism\/launch-film-cover\.webp/, file);
        }
        const lang = locale || 'en';
        // 列表页 Blog JSON-LD 必须与页面语言一致，且使用官方封面图
        const indexHtml = read(`${prefix}blog.html`);
        assert.match(indexHtml, /class="cm-blog-poster-img"/);
        assert.match(indexHtml, new RegExp(`"@type":"Blog"[^<]*"url":"https://chatmemo\\.ai/${lang}/blog"[^<]*"inLanguage":"${lang}"`));

        const canonical = `https://chatmemo.ai/${lang}/blog/${post.slug}`;
        const md = read(`${detail}.md`);
        assert.equal(md, renderBlogPostMarkdown(post, lang, canonical));
        // 日语/西语 Markdown 内链与 HTML 保持同语言路由
        assert.ok(md.includes(`https://chatmemo.ai/${lang}/downloads`), `${detail}.md internal downloads link`);

        const html = read(`${detail}.html`);
        assert.match(html, /property="og:type" content="article"/);
        assert.match(html, /property="article:published_time" content="2026-12-17"/);
        assert.match(html, /property="article:modified_time" content="2026-12-19"/);
        assert.match(html, /<h2 id="[^"]+">/);
        assert.match(html, /<figure class="cm-blog-cover cm-blog-video">\s*<video controls="" preload="metadata" playsinline="" poster="\/resource\/home-prism\/launch-film-cover\.webp\?v=[a-f0-9]{12}"/);

        const expectedContentLang = lang;
        assert.match(html, new RegExp(`"@type":"BlogPosting"[^<]*"inLanguage":"${expectedContentLang}"`));
        assert.match(html, new RegExp(`"@type":"VideoObject"[^<]*"contentUrl":"https://assets\\.chatmemo\\.ai/website/videos/launch-film-[^"]+\\.mp4"[^<]*"inLanguage":"${expectedContentLang}"`));

        const figures = [...html.matchAll(/<figure class="cm-blog-figure">\s*<img src="([^"]+)" alt="([^"]+)" width="(\d+)" height="(\d+)" loading="lazy" decoding="async"/g)];
        const expectedFigures = lang === 'zh-CN' ? 32 : 31;
        assert.equal(figures.length, expectedFigures, `${detail} should have ${expectedFigures} figures`);
        for (const [, rawSrc, alt, w, h] of figures) {
            assert.match(rawSrc, /\?v=[a-f0-9]{12}$/, `cache-busted asset URL for ${rawSrc}`);
            const src = rawSrc.split('?')[0];
            assert.ok(Number(w) > 0 && Number(h) > 0, `valid dimensions for ${src}`);
            assert.ok(readImageSize(src, root), `image exists on disk: ${src}`);
            assert.ok(md.includes(`https://chatmemo.ai${src}`), `md includes ${src}`);
            assert.ok(alt.length > 0, `non-empty alt for ${src}`);
            if (lang === 'zh-CN') {
                assert.ok(!src.includes('/en/'), `zh-CN should use Chinese visuals: ${src}`);
            } else {
                assert.ok(src.includes('/en/') || src.endsWith(`-${lang}.png`), `${lang} should use non-Chinese visuals: ${src}`);
            }
        }
    }
});

test('YAML Frontmatter 解析支持行尾注释、含逗号引号数组与正文分离', () => {
    const { data, body } = parseFrontmatter(`---
title: "Hello: World"
seoTitle: "SEO Title" # optional comment
tags: ["A, B", "C"]
publishedAt: "2026-12-17"
---

Body paragraph.`);
    assert.equal(data.title, 'Hello: World');
    assert.equal(data.seoTitle, 'SEO Title');
    assert.deepEqual(data.tags, ['A, B', 'C']);
    assert.equal(data.publishedAt, '2026-12-17');
    assert.equal(body, 'Body paragraph.');
});

test('Markdown 解析器对四反引号、含空格图片与弯引号绝不死循环', () => {
    const tricky = [
        '````md Demo',
        '```js',
        'console.log(1)',
        '```',
        '````',
        '',
        '![alt](/resource/no space.webp)',
        '',
        '![alt](/resource/demo.webp “弯引号说明”)'
    ].join('\n');
    const html = renderMarkdownToHtml(tricky, { locale: 'zh-CN', root, strictAssets: false });
    assert.ok(html.includes('console.log(1)'));
    assert.ok(html.includes('<p>![alt](/resource/no space.webp)</p>'));
    assert.ok(html.includes('弯引号说明'));
});

test('素材路径校验严格拦截目录穿越（..），防止读取 resource 外文件', () => {
    const subRoot = path.join(root, 'content');
    assert.equal(resolveSafeAssetPath('/resource/../home-prism/launch-film-cover.webp', root), null);
    assert.equal(readImageSize('/resource/../../resource/home-prism/launch-film-cover.webp', subRoot), null);
    assert.throws(() => renderMarkdownToHtml('![x](/resource/../icons/logo.png)', { locale: 'en', root }));
});

test('H2 锚点基于标题内容确定性生成，前置插节不改变已有锚点', () => {
    const html1 = renderMarkdownToHtml('## Core Feature\n\n## Core Feature', { locale: 'en', root, strictAssets: false });
    const html2 = renderMarkdownToHtml('## New Intro\n\n## Core Feature\n\n## Core Feature', { locale: 'en', root, strictAssets: false });
    assert.ok(html1.includes('<h2 id="core-feature">'));
    assert.ok(html1.includes('<h2 id="core-feature-2">'));
    assert.ok(html2.includes('<h2 id="core-feature">'));
    assert.ok(html2.includes('<h2 id="core-feature-2">'));
    assert.equal(slugifyHeading('各家 AI 都有记忆？', new Set()), '各家-ai-都有记忆');
});

test('行内 Markdown 只生成安全标签，拒绝脚本、危险协议与双斜杠外链', () => {
    const md = [
        '**A & B** `**literal**` [docs](https://example.org/?a=1&b=2) [dl](/zh-CN/downloads) [bad](//evil.example/x)',
        '',
        '<script>alert(1)</script> **<img onerror="x">** [x](javascript:alert) [y](data:text/html,foo)',
        '',
        '```prompt Sample',
        '[code-link](/en/downloads) </code>',
        '```'
    ].join('\n');
    const html = renderMarkdownToHtml(md, { locale: 'en', root, strictAssets: false });
    assert.match(html, /<strong>A &amp; B<\/strong> <code>\*\*literal\*\*<\/code>/);
    assert.ok(html.includes('<a href="https://example.org/?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">docs</a>'));
    assert.ok(html.includes('<a href="/zh-CN/downloads">dl</a>'));
    assert.ok(!html.includes('href="//evil.example/x"'));
    const links = [];
    function visit(node) {
        assert.ok(!['script', 'svg'].includes(node.tagName));
        assert.ok(!node.attrs?.some((a) => a.name.startsWith('on')));
        if (node.tagName === 'a') links.push(node.attrs.find((a) => a.name === 'href').value);
        node.childNodes?.forEach(visit);
    }
    visit(parse(html));
    assert.deepEqual(links, ['https://example.org/?a=1&b=2', '/zh-CN/downloads']);

    // Markdown 镜像不改写代码块内的示例链接
    const fakePost = { slug: 'demo', publishedAt: '2026-12-17', updatedAt: '2026-12-17', locales: { en: { title: 'Demo', description: 'Desc', author: 'Eze', body: md } } };
    const mdOut = renderBlogPostMarkdown(fakePost, 'ja', 'https://chatmemo.ai/ja/blog/demo');
    assert.ok(mdOut.includes('[code-link](/en/downloads)'));
    assert.ok(mdOut.includes('[dl](https://chatmemo.ai/ja/downloads)'));
});

test('中英文博客关键演示素材均为多帧动画 WebP（VP8X animation flag）', () => {
    const animatedAssets = [
        'resource/blog/auto-save-ai-chats-shared-memory/01-cross-ai-sync-demo.webp',
        'resource/blog/auto-save-ai-chats-shared-memory/04-web-to-local-agent-handoff.webp',
        'resource/blog/auto-save-ai-chats-shared-memory/11-chatmemo-1-0-extension.webp',
        'resource/blog/auto-save-ai-chats-shared-memory/17-lossless-chat-reading.webp',
        'resource/blog/auto-save-ai-chats-shared-memory/22-local-privacy-storage-demo.webp',
        'resource/blog/auto-save-ai-chats-shared-memory/en/01-cross-ai-sync-demo.webp',
        'resource/blog/auto-save-ai-chats-shared-memory/en/04-web-to-local-agent-handoff.webp',
        'resource/blog/auto-save-ai-chats-shared-memory/en/11-chatmemo-1-0-extension.webp',
        'resource/blog/auto-save-ai-chats-shared-memory/en/17-lossless-chat-reading.webp',
        'resource/blog/auto-save-ai-chats-shared-memory/en/22-local-privacy-storage-demo.webp'
    ];
    for (const rel of animatedAssets) {
        const buf = readFileSync(path.join(root, rel));
        assert.equal(buf.toString('ascii', 0, 4), 'RIFF', rel);
        assert.equal(buf.toString('ascii', 8, 12), 'WEBP', rel);
        assert.equal(buf.toString('ascii', 12, 16), 'VP8X', `${rel} should use extended VP8X header`);
        assert.ok((buf[20] & 0x02) !== 0, `${rel} should have WebP animation bit set`);
    }
});
