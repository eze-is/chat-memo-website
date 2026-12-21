# Chat Memo SEO / GEO 当前状态与路线账本

> **维护规则**：本文件是 Chat Memo 官网 SEO / GEO 的唯一活账本。每次完成巡检、上线新页面或确认新策略后，直接覆盖更新对应条目与日期；不再有效的旧项直接删除，保持打开即看懂现状。
>
> 最近核验日期：**2026-12-21**

## 1. 已落地基线（已上线并核验）

| 模块 | 当前状态 | 核验事实（2026-12-21） |
| --- | --- | --- |
| **四语静态架构 & Agent 可读性** | 已完成 | `zh-CN` / `en` / `ja` / `es` 静态直出，`canonical` + `hreflang` + `x-default` 完整；全部公开页提供同路径 `.md` 镜像与 `Accept: text/markdown` 内容协商（`Vary: Accept`）；`/llms.txt` 完整无空标题；`robots.txt` 允许搜索与 AI 爬虫并声明 `Content-Signal` |
| **首页 & 核心页 SEO/GEO 文案** | 已完成 | 首页、定价、下载、更新日志与博客元信息围绕「自动保存 AI 对话」「跨 AI 共享记忆」「18+ 网页与本机 AI」「Chrome 商店精选」「100% 本地隐私」「导入官方导出包」统一收口，结构化数据（`SoftwareApplication` / `Organization` / `WebSite` / `VideoObject` / `FAQPage`）与可见正文同源 |
| **纯 Markdown 官方博客管线** | 已完成 | 单源 `content/blog/<slug>/<locale>.md` + 中英双套净边素材（动图同等动效）+ 四语 `Blog` / `BlogPosting` / `BreadcrumbList` / `VideoObject` JSON-LD + `sitemap.xml` 自动纳入 + `_headers` 1 年 `immutable` 缓存与 `?v=<hash>` 指纹 |
| **首篇发布博客上线与 Google 收录** | 已收录 | `auto-save-ai-chats-shared-memory` 四语全文与 62 张中英素材已上线；GSC `sitemap.xml` 已刷新至 **28 页**（2026-12-21），中/英/日/西文章页及中/英列表页在 GSC 实时网址检查中均为「网址已收录到 Google」 |
| **GitHub 门面仓库导流** | 已对齐 | `eze-is/Chat-Memo` 设为公开门面仓（19 个核心 topics + 双语 README），只放摘要与官网深链（含官网博客入口与最新发布直链），不放全文镜像 |
| **自动化防回归测试** | 已覆盖 | `website/tests/` 89 项测试全绿，覆盖 Accept 权重、`.md` 镜像、`llms.txt`、`sitemap.xml`、博客 32 图尺寸/指纹、`VideoObject` 与中英动图 VP8X 标志位 |

## 2. 待推进事项（按优先级排序）

| 优先级 | 事项 | 目的与验收判据 | 状态 |
| --- | --- | --- | --- |
| **P1** | **接入 Bing Webmaster Tools（从 GSC 一键导入）** | 覆盖 Bing 及依赖 Bing 索引的 AI 搜索（ChatGPT Search 等）；验收：Bing 后台 `sitemap.xml` 状态正常且发现 28 页 | 待用户登录一次 Bing |
| **P1** | **发版公告外链落地** | 在 X、公众号（阅读原文）、V2EX、Product Hunt、知乎发正式发布帖时附博客深链，给 `chatmemo.ai` 注入高权重外链 | 随正式公告节奏推进 |
| **P2** | **修齐两处视频元数据细节** | ① 给 R2 中文宣传片 `launch-film-zh-v3-1080p.mp4` 补 `Cache-Control: public, max-age=31536000, immutable`；② 博客 `VideoObject` 的 `uploadDate` 补成带时区 ISO 时间以消除 GSC 非严重提示 | 待顺手处理 |
| **P2** | **规划第 2–3 篇高意图内容（方案对比 / 迁移指南）** | 在首篇发布页跑出 2 周 GSC 数据后，优先围绕「ChatGPT / DeepSeek / Gemini 聊天记录导出与迁移」「Chat Memo vs 浏览器导出插件 / 平台自带记忆对比」承接高意图搜索词 | 待双周复盘后立项 |
| **P3** | **接入 IndexNow 推送脚本（可选）** | 后续博客发文频率上升时，发版后一行脚本主动推送新 URL 给 Bing / Yandex 等支持 IndexNow 的引擎 | 按需启用 |

## 3. 明确不做的边界（防走偏）

以下方向经竞品（YouMind 等）与产品定位评估后**明确不做**，新窗口不要主动提议：
- **不做海量空壳 SEO 小工具页**（如与核心产品无关的免费工具农场）：流量杂、维护重、稀释品牌与专业心智；内容扩张只围绕真实使用场景、对比决策与平台迁移指南。
- **不把博客全文同步到 GitHub 公开仓库或无 canonical 的第三方镜像**：避免高权重平台压过 `chatmemo.ai` 官网主排名。
- **不在官网顶部/首页堆叠关键词或次级说明标签**：首页保持克制高级感与主转化路径，长尾词由博客与资源子页承接。
- **不在无用户授权时自动发布内容、修改商店文案或向外部平台发文**。
