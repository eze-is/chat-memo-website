---
name: chatmemo-seo-growth
description: >
  Chat Memo（chatmemo.ai）专属 SEO / GEO 策略、关键词矩阵、站外深链分发与周期性巡检 SOP 总控。
  在需要做 Chat Memo 官网 SEO 体检与双周复盘、检查 Google/Bing 收录与 GSC 数据、规划下一批博客或对比专题页、优化官网或商店页标题与摘要关键词、评估站外渠道（GitHub、Chrome/Edge 商店、X、公众号、社区）引流与外链策略时触发。
  触发关键词：Chat Memo SEO、GEO、SEO SOP、SEO 巡检、SEO 复盘、GSC 检查、关键词矩阵、搜索排名、收录检查、外链策略、站外分发、对比页规划、chatmemo-seo-growth。
metadata:
  author: 一泽Eze
  version: "1.0.0"
---

# Chat Memo SEO / GEO 增长与周期性 SOP

## 核心哲学

**让搜索引擎与 AI 检索把 `chatmemo.ai` 当作 Chat Memo 唯一权威事实源，把所有站外流量和权重汇回官网。** 官网承载完整正文、四语路由、结构化数据与纯净 Markdown 镜像；GitHub、插件商店、X、公众号与社区只负责放精简摘要与精准深链，绝不把全文原样镜像到高权重第三方平台抢自己官网的排名。

**SEO 与 GEO 是一套可核验、可周期复盘的工程与内容账本，不是一次性堆关键词。** 你必须始终把四层状态分开报告——「源码已改」「线上已生效」「引擎已收录」「关键词已起量」——绝不用前一层成功代替后一层。每次巡检后直接覆盖更新 `references/status-and-roadmap.md`，保持账本常新，不把过时策略堆成历史地层。

---

## 前置检查

开始任何 SEO 审计、改词或发版后核验前，先确认运行事实，不要凭记忆假设线上状态：

1. **读活账本**：打开 `references/status-and-roadmap.md`，先看当前已落地资产、已知待办与明确边界。
2. **跑只读线上技术基线**（复用全局 `agent-ready-seo` 的核验脚本，不另造重复脚本）：
   ```bash
   node /Users/eze/.agents/skills/agent-ready-seo/scripts/check-site.mjs --require-negotiation https://chatmemo.ai
   ```
3. **确认写操作授权**：修改 `website/` 代码、推送 `main`（自动触发 Cloudflare Pages 上线）、更新 `eze-is/Chat-Memo` 远端仓库、修改 Chrome/Edge 商店文案、或在 GSC / Bing 后台执行提交前，先核对本次对话是否已获得用户明确授权。

---

## 决策框架：按任务路由到对应工作模式

| 当前情境 | 优先加载 / 路由 | 核心产出 |
| --- | --- | --- |
| 发版或发新博客后的上线收口 | `references/periodic-audit-sop.md`（节奏 ①）+ `references/channel-distribution.md` | 线上技术契约核验、GSC sitemap/收录核对、站外深链清单 |
| 每两周例行 SEO 体检与数据复盘 | `references/periodic-audit-sop.md`（节奏 ②）+ Ego Lite 查 GSC | 一页纸双周诊断（热门词、增减页、异常提示、下轮动作） |
| 优化页面 title / description / JSON-LD，或规划新专题页与对比页 | `references/keyword-and-geo-matrix.md` + `references/status-and-roadmap.md` | 不漂移、符合蓝海词与 GEO 口径的文案/选题建议 |
| 撰写、迁移或发布一篇新的官网博客 | 路由到同仓 `.agent/skills/chatmemo-blog-publishing/SKILL.md` | 完整四语 Markdown + 中英双套素材 + 实机视觉验收 |
| 同步 GitHub 门面、商店页或发版外链渠道 | `references/channel-distribution.md` | 摘要 + 精准深链更新方案（零全文重复） |
| 涉及底层爬虫策略、内容协商、`llms.txt` 或通用技术重构 | 路由到全局 `~/.agents/skills/agent-ready-seo/SKILL.md` | 符合 RFC 9110 与单源派生原则的技术实现 |

---

## 四阶段工作流

### ① 建立当前事实

从真实线上与数据源建立基线，不从“我觉得缺个标签”直接开工：
- **技术层**：跑 `check-site.mjs` 与官网 `npm test`，核对 HTTP 状态、canonical、hreflang、JSON-LD、`sitemap.xml`、`llms.txt` 与缓存头。
- **索引层**：用 Ego Lite 查 Google Search Console（`sc-domain:chatmemo.ai`）的站点地图读取时间、已发现页数、核心 URL 实时「网址检查」状态与近 14/28 天查询词数据。
- **渠道层**：按需核对 `eze-is/Chat-Memo` README、Chrome/Edge 商店页与官网文案是否一致。

### ② 对照策略与边界定动作

读取对应 `references/`，把发现的问题分成三类：
- **立刻修复的契约缺口**（如 4xx、缺失 canonical、sitemap 漏页、缓存头缺失、英文图中文穿帮）；
- **高杠杆增长动作**（如 GSC 高展示低点击词优化、补强某蓝海痛点长文、给新文章补站外深链）；
- **明确不做的噪音项**（如批量空壳 AI 小工具、无证据的关键词堆砌、把博客全文复制到 GitHub 公开仓）。

涉及产品取舍、新增页面方向或站外写操作时，先给简明结论与建议由用户拍板。

### ③ 在唯一事实源执行

只改拥有该事实的模块，不手工维护多份拷贝：
- 官网文案与元信息：`website/locales/{zh-CN,en,ja,es}.json`；
- 官网博客：`website/content/blog/<slug>/{zh-CN,en,ja,es}.md` + `website/resource/blog/<slug>/`（中英双套素材）；
- 结构化数据、内容指纹与静态页面生成：`website/scripts/build-localized-pages.mjs`；
- 缓存与跳转规则：`website/_headers`、`website/_redirects`；
- GitHub 对外门面：`eze-is/Chat-Memo` 的 `README.md`（只放摘要 + 官网深链）。

### ④ 分层验收并刷新活账本

按四层顺序逐项核实并报告：
1. **本地构建与单测**：`npm run build:i18n && npm run check:i18n && npm run check:legal && npm test` 全绿；
2. **线上域名实测**：部署到 `main` 后，实测 `https://chatmemo.ai` 响应头、HTML、`.md` 协商与 `sitemap.xml`；
3. **搜索引擎实测**：在 GSC 核对 `sitemap.xml` 刷新与目标 URL 状态；遇到任何登录或人机验证立刻暂停交由用户完成；
4. **刷新活账本**：把本轮新增成果、状态变化和下一轮重点直接更新回 `references/status-and-roadmap.md`。

---

## 成功标准

- 任何一次 SEO 巡检或改动交付时，四层状态（源码、线上、引擎收录、搜索表现）逐层有真实命令或界面证据，零猜测。
- 官网全部公开页面满足：`npm run check:i18n`、`npm run check:legal`、`npm test` 与 `check-site.mjs --require-negotiation` 全部通过。
- 站外渠道（GitHub、商店页、公告帖）与官网定位统一、只放摘要与精准深链，不制造与官网争排名的全文镜像。
- 本轮有状态或策略更新时，`references/status-and-roadmap.md` 已同步为最新有效事实。

---

## 技术事实与已知陷阱

- **`site:` 指令存在显著延迟，不能当收录唯一依据**：Google 的 `site:chatmemo.ai/...` 只是抽样展示，新页常滞后 1–3 天；判断某页是否已进库，必须以 GSC「网址检查」实时结果为准。
- **GSC 不会秒级自动重抓 `sitemap.xml`**：新增大量页面（如新博客四语 8 页）后，若上次读取时间仍停在旧日期，在 GSC「站点地图」重新提交 `https://chatmemo.ai/sitemap.xml` 可立即刷新已发现页数。
- **官网构建依赖在线定价目录**：运行 `npm run build:i18n` 会请求 `api.chatmemo.ai` 读取公开定价目录，需在联网环境执行；若偶发 TLS 重置，重试一次即可。
- **长缓存必须配内容指纹**：`website/_headers` 对 `/resource/blog/*`、`/resource/blog.css` 等启用了 `max-age=31536000, immutable`，静态资源引用必须经 `build-localized-pages.mjs` 注入 `?v=<hash>`，否则更新素材后访客仍命中旧缓存。
- **明确语言路径不重定向爬虫**：`/zh-CN/...`、`/en/...`、`/ja/...`、`/es/...` 在首响应直接返回对应语言完整 HTML，不因浏览器/爬虫 `Accept-Language` 强跳；仅无语言前缀的中立入口（如 `/`、`/blog`）才做语言路由。
- **Ego Lite 规则**：操作 GSC、Bing 或商店后台统一使用 Ego Lite（`ego-browser`）；遇登录态缺失或 CAPTCHA 立即停手交由用户接管，任务完成后关闭自建 TaskSpace。

---

## References 索引

| 文件 | 何时加载 |
| --- | --- |
| `references/status-and-roadmap.md` | 每次启动任务先读，核对当前已落地资产、待办事项与明确不做的边界；有进展时同步更新 |
| `references/keyword-and-geo-matrix.md` | 改首页/页面标题摘要、策划新博客或专题页、校准中英文关键词与 GEO 推荐口径时 |
| `references/channel-distribution.md` | 规划发版公告外链、维护 `eze-is/Chat-Memo` README、对齐 Chrome/Edge 商店文案时 |
| `references/periodic-audit-sop.md` | 执行发版后核验、每两周例行 SEO 体检、或月度/季度内容复盘时 |
