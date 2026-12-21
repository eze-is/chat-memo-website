# Chat Memo SEO / GEO 周期性巡检与复盘 SOP

> 任何新窗口收到「做一次 SEO 体检 / 发版后 SEO 核验 / 看一下近期 SEO 数据」时，按对应节奏直接执行，用真实命令与界面证据输出结论。

---

## 节奏 ①：发版 / 发新博客后（必跑，约 5 分钟）

适用时机：官网合并推送 `main`、新增博客、修改页面 meta / JSON-LD / sitemap 后。

1. **本地源码门禁（推送前）**：
   ```bash
   cd /Users/eze/Documents/Eze/Projects/ChatMemo/website
   npm run build:i18n && npm run check:i18n
   npm run check:legal && npm test
   ```
   确认 `check:i18n` 零漂移、全部单测通过（含博客 32 图/指纹/动图 VP8X/VideoObject/Accept 协商测试）。

2. **线上域名实测（推送上线后）**：
   - 运行通用契约巡检脚本：
     ```bash
     node /Users/eze/.agents/skills/agent-ready-seo/scripts/check-site.mjs --require-negotiation https://chatmemo.ai
     ```
   - 抽检新上线 URL 的实际响应头与关键字段：
     - HTML 返回 `HTTP/2 200`、无 `X-Robots-Tag: noindex`、`Vary: Accept`；
     - 显式 `.md` 与 `Accept: text/markdown` 返回最新纯净正文；
     - `/resource/blog/*` 与 `/resource/blog.css` 返回 `Cache-Control: public, max-age=31536000, immutable`；
     - `https://chatmemo.ai/sitemap.xml` 已包含新增 URL。

3. **搜索引擎发现与收录触发（Ego Lite）**：
   - 打开 Google Search Console（`https://search.google.com/search-console/sitemaps?resource_id=sc-domain%3Achatmemo.ai`）：
     - 若 `sitemap.xml` 上次读取日期早于本次发版或已发现页数未增加，重新提交 `https://chatmemo.ai/sitemap.xml`；
     - 用顶部「网址检查」抽查新增核心 URL（至少中/英两版）；若显示「网址未收录到 Google」，点击「请求编入索引」（遇登录或 CAPTCHA 立即停手交用户）。
   - 若已接入 Bing Webmaster Tools，确认同步发现新页面。

4. **站外深链同步**：
   - 按 `references/channel-distribution.md` 检查是否需要更新 `eze-is/Chat-Memo/README.md` 并向用户提供可直接附带的站外深链清单。

---

## 节奏 ②：每两周例行体检（约 15 分钟）

适用时机：每隔 2 周，或大版本发布后第 7 天 / 第 14 天。

### 检查项与动作触发规则

| 检查维度 | 怎么查 | 出现什么信号时触发动作 |
| --- | --- | --- |
| **GSC 索引健康** | Ego Lite 打开 GSC「编制索引 → 网页 / 视频 / 站点地图」 | 出现新增「已发现-尚未编入索引」「备用网页（有适当规范标签）」异常暴涨、或结构化数据严重错误 → 立刻排查对应 URL 的 canonical、内链与内容质量 |
| **GSC 查询词表现（近 14/28 天）** | GSC「效果 → Google 搜索结果」，按展示数、点击数、CTR、平均排名查看 | ① **高展示、低点击（CTR < 2% 且排名在前 20）** → 优先优化该页 `title` 与 `description`；<br>② **有展示但排名在 11–30 位** → 评估补强该词对应博客/专题页内容或增加站内/站外深链 |
| **页面级趋势异常** | GSC「效果 → 网页」对比前后两周 | 某核心页点击或展示骤降（>40%）→ 检查近期是否改过标题/路由/正文或被重定向影响 |
| **技术契约回归** | 跑 `check-site.mjs --require-negotiation https://chatmemo.ai` + 检查 `llms.txt` | 任意一项报错或出现空标题、4xx 链接 → 立即回官网仓修复 |
| **GEO 实测抽查** | 抽查 3–5 个核心场景提问（如「自动保存 ChatGPT Claude 对话工具」「跨 AI 共享记忆 工具」）观察主流 AI 搜索引用来源 | 若引用信息仍是旧版「仅浏览器插件」而非「桌面端 + 插件 + 跨 AI 共享记忆」→ 检查商店页、GitHub README、官网摘要是否还有陈旧描述 |

### 双周体检固定输出格式（给用户的一页纸结论）

1. **核心数据快照**：近 14 天总点击、总展示、已收录页数、Top 5 带来流量的词与页面。
2. **绿灯项**：技术基线与索引无异常的模块一句话带过。
3. **本轮发现的 1–3 个高杠杆动作**：按「预计收益 / 改动成本」排序，标清哪些需要用户授权。
4. **更新账本**：本轮结论同步刷新进 `references/status-and-roadmap.md`。

---

## 节奏 ③：每月 / 季度内容与渠道复盘

1. **评估下一批内容选题**：结合过去 30 天 GSC 词表与 `references/keyword-and-geo-matrix.md`，决定下个月最值得投入的 1–2 篇博客或专题页（优先顺序：高意图对比页 / 官方历史迁移教程 / 真实跨 Agent 工作流案例）。
2. **清理旧账本**：把已完成事项移入 `status-and-roadmap.md` 的「已落地基线」，把被新结论替代的旧假设直接删除。
3. **跨渠道口径对齐**：核对官网、Chrome/Edge 商店、`eze-is/Chat-Memo` README 的产品能力数字（如支持平台数、核心亮点）是否仍然一致。
