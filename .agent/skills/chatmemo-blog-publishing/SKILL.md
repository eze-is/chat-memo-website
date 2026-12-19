---
name: chatmemo-blog-publishing
description: >
  Chat Memo 官网（chatmemo.ai）博客发布、原稿迁移、多语言本地化、Markdown 排版与 SEO/GEO 规范。
  在官网新增博客文章、把飞书/本地 Markdown 原稿发布到官网、更新已有博客内容或配图、调整博客列表与详情页排版或验收博客发布质量时触发。
  触发关键词：发博客、官网博客、博客规范、把文章发到官网、飞书原稿发博客、博客配图、博客 SEO、blog。
metadata:
  author: 一泽Eze
  version: "1.0.0"
---

# Chat Memo 官网博客发布规范

## 核心哲学

Chat Memo 官网博客同时服务两类读者：**人类访客**（顺畅沉浸阅读、真实产品证据、自然了解并下载产品）与 **搜索引擎 / AI 检索系统**（清晰结构化数据、稳定多语言互链、纯净 Markdown 镜像）。

一篇文章对应一份**纯标准 Markdown 源稿**与一个**独立素材目录**。构建管线以 Markdown 为唯一事实源，一源多出地生成静态 HTML、同路径 Agent `.md` 镜像、结构化数据（JSON-LD）与 `sitemap.xml`。内容上完整忠实于原稿文字与实机素材；视觉上延续 Chat Memo 浅色 Prism 品牌调性，用排版层次与留白本身表达信息。

---

## 内容与素材规范

### 1. 目录与命名

| 资产类型 | 规范路径 | 说明 |
| --- | --- | --- |
| 文章源稿 | `content/blog/<slug>/<locale>.md` | `<slug>` 使用永久英文语义短语（如 `auto-save-ai-chats-shared-memory`）；遵循官网 `doc/I18N.md` 规范，提供 `zh-CN.md`、`en.md`、`ja.md`、`es.md` 四语地道正文译文 |
| 多媒体分语策略 | 中文 / 英文两套素材 | `zh-CN.md` 使用中文图片与中文视频；`en.md`、`ja.md`、`es.md` 的文字按目标语言本地化，多媒体素材（封面、配图、视频）统一复用英文版，控制维护成本 |
| 缺译兜底 | 自动回退 `en.md` | 若临时缺少某一语言译文，构建器自动回退 `en.md` 正文，同时保持页面导航、页脚与 `hreflang` 互链完整 |
| 文章配图与动图 | `resource/blog/<slug>/` | 使用英文语义化文件名（如 `mcp-cross-ai-connect.webp`），便于图片搜索与长期维护 |

### 2. Frontmatter 字段规范

每篇 `.md` 顶部使用标准 YAML Frontmatter，一源驱动页面标题、搜索摘要、社交卡片、JSON-LD 与 `sitemap.xml`：

```yaml
---
title: "Chat Memo：自动保存 AI 对话，让所有 AI 共享记忆"
seoTitle: "Chat Memo：自动保存 AI 对话，让所有 AI 共享记忆" # 可选；省略时复用 title
description: "120–155 字核心摘要，直接用于 meta description、列表简介与社交分享描述。"
publishedAt: "2026-12-17"
updatedAt: "2026-12-19"
category: "产品发布"
tags: ["AI记忆", "自动保存AI对话", "MCP"]
author: "一泽Eze"
cover: "/resource/home-prism/launch-film-cover.webp"
---
```

### 3. 图片、动图与媒体规范

- **封面图**：优先使用文章对应的官方视觉封面（如发布片原图 `/resource/home-prism/launch-film-cover.webp`），保持 16:10（列表页）与 16:9（文章页）比例，外加细腻 1px 浅边框与轻盈留白。
- **静态截图**：统一转为高清 WebP，写入真实描述性 `alt`；构建时自动写入显式 `width` / `height` 防止布局抖动（CLS = 0）。封面图高优先级加载（保 LCP），正文图采用 `loading="lazy" decoding="async"`。
- **动图与演示视频**：小于 1 MB 的轻量动图可直接保留 GIF；超过 1 MB 的大动图转为静音自动循环的 MP4/WebM（`<video autoplay loop muted playsinline>` 并配 WebP 海报帧），显著降低首屏与滚动加载体积，并在 `.md` 镜像中保留清晰媒体链接与说明。

### 4. Markdown 语法与排版规范

源稿使用标准 Markdown，直接兼容飞书等编辑器导出：

- **标题树**：文章标题作为全页唯一 `H1`；正文章节从 `##` 开始，`H2` 自动生成稳定隐形锚点 `id`（支持直链跳转与搜索引擎抓章节）。
- **行内格式**：支持 `**加粗**`、`*斜体*`、`` `行内代码` ``、`[锚文本](https://...)`；所有行内解析先做 HTML 转义再生成安全标签。
- **标准块元素**：无序/有序列表、`>` 强调块（飞书/Notion 风格四角 12px 圆角浅色 Callout 卡片 + 1px 细腻浅紫边框）、GFM 表格（支持横向滚动）、`---` 分割线。
- **可复制提示词 / 代码块**：使用标准 fenced code block（如 ```` ```prompt 换号恢复上下文 ````），渲染为**标准浅色 Markdown 代码块**——统一浅灰底、紧凑略深顶栏、低调小号标签、无边框轻量 `复制` 按钮（悬停显浅底，点击反馈 `已复制` / `复制失败`）、12px 圆角。

---

## 视觉、布局与 SEO / GEO 契约

### 页面布局

- **列表页（`/<locale>/blog`）**：顶部保留浅色 Prism 折光天幕，单行页面标题 `博客` 与下方 1020px 内容画布**左对齐**；首篇置顶采用无框左右分栏特色布局（左封面 + 右三层文字：`类别 · 日期` / 标题 / 摘要），第 2 篇起在下方展开 3 列画廊式无框文章网格。
- **详情页（`/<locale>/blog/<slug>`）**：顶部保留与全站统一的浅色 Prism 折光顶栏背景；采用官方产品博客居中页头（仅保留居中 `类别 · 日期` 与居中主标题，不放个人博客式的 `← 博客` 面包屑或堆叠导语），下方直接衔接封面图；正文为纯单栏 680px 居中沉浸阅读（不放侧边可见目录），配图与视频严格与 680px 正文栏等宽对齐；正文末尾通过 Frontmatter `author` / `authorRole` / `authorAvatar` 渲染克制有人文感的居中落款（居中短 Prism 细笔触 + 圆形头像 + 姓名与身份，与居中页头首尾呼应），直接衔接共享页脚。
- **贴底页脚**：博客页面使用 `min-height: 100vh` 纵向弹性布局，确保内容较短时共享 Footer 始终紧贴视口底部。

### SEO 与 GEO 信号

- **规范链与多语言**：输出 4 语 `hreflang`、`x-default` 与自引用 `canonical`。
- **社交卡片**：文章页输出 `og:type="article"`、`article:published_time`、`article:modified_time`、`og:image`（含 `og:image:width`、`og:image:height`、`og:image:alt`）与 `twitter:card="summary_large_image"`。
- **结构化数据与 Agent 镜像**：自动输出 `BlogPosting` + `BreadcrumbList` JSON-LD、同路径 `.md` 镜像，以及按 `updatedAt` 更新的 `sitemap.xml`。
- **自然内链**：在正文中自然链接至 `/downloads`、`/pricing`、`/updates` 及相关博客文章，将博客搜索权重导流给核心产品与下载页。

### 明确边界（需要避免的事项）

- 避免在 URL slug 中写入发布日期，保证常青文章更新后链接稳定。
- 避免手工删减或过度浓缩原稿正文与关键实机配图；仅剔除公众号尾部二维码、关注引导等纯站外平台元素。
- 避免在博客列表页与详情页插入全屏底部 `#cta` 横幅，保持阅读收口克制。
- 避免在正文或封面中使用无意义次级标签（如多余的阅读时长徽章、重复作者栏、卡片外框阴影）。
- 未经用户明确授权，不执行 `git commit`、`git push` 或线上发布。

---

## 分阶段发布工作流

### 阶段 1：采集原稿与整理素材
1. 从飞书文档或用户提供的 Markdown 原稿完整提取正文与全部图片/动图。
2. 过滤纯站外元素（如公众号关注二维码），将有效静态图压缩为语义化命名的 WebP，大 GIF 转为静音循环视频 + 海报帧，存入 `resource/blog/<slug>/`。
3. 按 Frontmatter 与标准 Markdown 规范写入 `content/blog/<slug>/zh-CN.md`。

### 阶段 2：多语言与 SEO 补齐
1. 生成或校对 `en.md`（重点发布文章可同步补齐 `ja.md`、`es.md`），保证标题、摘要、图片 `alt` 与正文自然地道。
2. 核对自然内链（下载页、定价页、更新日志）、封面图路径与 `updatedAt`。

### 阶段 3：静态构建与自动化校验
在 `website/` 根目录运行并确保全部通过：
```bash
npm run build:i18n
npm run check:i18n
npm run check:legal
npm test
```

### 阶段 4：实机视觉验收
启动本地静态预览服务，在 Ego Lite 中逐屏核验并查看截图：
- 列表页：居中 Prism Hero、封面清晰度、无框排版、短页 Footer 贴底；
- 详情页：首屏层次、全部实机配图加载完整、大动图流畅循环、标准浅灰代码块复制正常、移动端（390px）与桌面端（1440px）无横向溢出。

---

## 成功标准

- `content/blog/<slug>/` 中的 Markdown 源稿完整还原原稿内容与有效视觉素材，零死链、零缺失图片。
- `npm run check:i18n`、`npm run check:legal` 与 `npm test` 全部通过。
- Ego Lite 实机截图确认列表页、详情页、配图、代码块与贴底页脚均符合浅色 Prism 视觉契约。
- 仅修改本次博客相关文件，保留工作区无关改动未受影响。
