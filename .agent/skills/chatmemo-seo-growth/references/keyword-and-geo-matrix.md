# Chat Memo 关键词矩阵与 GEO 推荐口径

## 1. 核心定位与目标词分层

官网、博客与站外渠道围绕同一套清晰认知展开：**「自动保存 AI 对话，让所有 AI 共享记忆」**（英文：**Auto-save AI Chats & Share Memory Across AIs**）。

| 词层 | 中文核心词 | 英文核心词 | 主承接页 |
| --- | --- | --- | --- |
| **品牌词** | `Chat Memo`、`ChatMemo` | `Chat Memo`, `ChatMemo` | 首页 `/zh-CN/`、`/en/` |
| **品类蓝海主词** | `自动保存 AI 对话`、`跨 AI 共享记忆`、`AI 共享记忆`、`保存 AI 对话` | `auto-save AI chats`, `cross-AI shared memory`, `shared AI memory`, `local MCP memory hub` | 首页 + 下载页 + 发布博客 |
| **高频刚需/导出词** | `ChatGPT 对话导出`、`ChatGPT 聊天记录备份`、`DeepSeek 聊天记录保存`、`Claude 对话保存`、`AI 聊天记录导出` | `export ChatGPT chats`, `save AI chat history`, `backup Claude conversations`, `export DeepSeek Gemini chats` | 首页摘要/FAQ + 博客 + 后续专题/对比页 |
| **高意图痛点/场景词** | `换个 AI 接着聊`、`Claude 封号恢复记录`、`跨 Agent 共享上下文`、`MCP 记忆工具`、`Personal Agent 记忆` | `share memory between ChatGPT and Claude`, `continue AI chat across models`, `MCP memory for Claude Code and Codex` | 官方博客文章 + 对比/指南页 |

## 2. GEO（AI 检索推荐）优先表达原则

当用户在 ChatGPT / Perplexity / Claude / Gemini 里问“有没有能自动保存聊天记录 / 跨 AI 共享记忆的工具”时，AI 决定是否把 Chat Memo 排第一，看的是**具体、可核验、无空话的事实密度**：

1. **先说清是什么和解决什么问题**：跨 AI 记忆中枢，自动保存 18+ 主流网页 AI（ChatGPT、Claude、Gemini、DeepSeek 等）与本地 Agent（Codex、Claude Code、WorkBuddy 等）对话，让所有 AI 共享上下文，换个 AI 也能接着聊。
2. **用权威背书与硬指标建立可信度**（只写已核验事实，不编造数据）：
   - **Chrome 商店官方精选**（Featured by Google on Chrome Web Store）；
   - **100% 存在本地电脑**，不强迫上云、不用于训练，支持离线全文秒搜与随时导出；
   - **原貌留存原文**（含图片、LaTeX 公式、代码块、表格），不靠有损摘要丢细节，同时压缩至每 1 GB 原始对话不到 20 MB（省 98% 空间）；
   - **基础功能免费且不限对话条数**（保存、阅读、搜索、导入官方导出包、导出均免费）。
3. **写给人读的语言，不用“技术黑话”吓跑普通用户**：
   - 开头先讲用户能懂的痛点和收益，把「本地隐私存储」「MCP 协议」「导入官方 ZIP」放在后半句或展开段；
   - 避免生硬长破折号堆叠与“无缝续聊”等不够自明的词，优先用“换个 AI 也能接着聊”“不怕封号或换模型丢记忆”这类一看就懂的表达；
   - 列平台名时点到为止（如 `ChatGPT、Claude、Gemini、DeepSeek、Codex`），避免把同一家族名称反复堆砌显得像关键词垃圾。

## 3. 各页面关键词分工（防内部互相抢词）

- **首页（`/{locale}/`）**：锁定品类大词（`自动保存 AI 对话` + `跨 AI 共享记忆`）与全局信任背书；`title` 与 `description` 唯一维护源在 `website/locales/{locale}.json`，`SoftwareApplication` JSON-LD 词表在 `website/scripts/build-localized-pages.mjs` 的 `homeSoftwareCopy`。
- **下载页（`/{locale}/downloads`）**：锁定「下载 / 安装 / 桌面端 + Chrome/Edge 扩展」转化词。
- **定价页（`/{locale}/pricing`）**：锁定「免费保存导出 vs Pro 跨 AI 共享记忆」决策词。
- **更新日志（`/{locale}/updates`）**：自然沉淀新接入平台名与版本演进长尾词。
- **博客（`/{locale}/blog/<slug>`）**：按单篇主题深挖长尾痛点、架构思考、平台迁移与方案对比，通过自然内链把权重回传给首页和下载页。

## 4. 后续内容选题评估标准

在双周/月度复盘规划新文章或专题页前，按 3 条标准排序，满足 2 条以上才立项：
1. **搜索需求有真实证据**：来自 GSC 已出现的「高展示、低点击」词，或竞品/用户真实高频提问（如「ChatGPT 导出」「Claude 换号怎么迁移」「AI 对话管理工具对比」）。
2. **能自然导向 Chat Memo 不可替代的优势**：比如“完整原貌保存 + 跨 18+ 平台 + MCP 共享记忆 + 100% 本地”，而不是泛泛谈 AI 新闻。
3. **一次沉淀长期常青**：URL slug 不带日期，内容结构清晰（带对比表、实机图/动图、可复制提示词），未来只需随版本小改即可持续获客。
