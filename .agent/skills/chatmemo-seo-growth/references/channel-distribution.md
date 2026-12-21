# 站外渠道矩阵与深链分发 SOP

## 核心原则：官网唯一全文源，站外只做摘要与深链

- **唯一全文源**：所有完整发布稿、深度文章与产品说明只以 `https://chatmemo.ai` 为权威版本（自带 `canonical`、四语 `hreflang`、JSON-LD 与 `.md` 镜像）。
- **禁止全文镜像**：绝不把官网博客全文原样复制到 GitHub 公开仓库、Medium、知乎等不设 `canonical` 指向 `chatmemo.ai` 的高权重第三方平台，防止高权重平台把官网压到搜索结果下方。
- **深链优先（Deep Linking）**：发版公告、特定主题长推或深度分享帖，直接链到对应的**博客详情页**（中文渠道用 `/zh-CN/blog/<slug>`，海外渠道用 `/en/blog/<slug>`），让文章本身吃外链权重，再通过文章内链反哺首页和下载页。日常一句话安利、个人简介、导航站则直接给首页 `https://chatmemo.ai`。

---

## 各渠道职责与维护标准

| 渠道 | 实际地址 / 归属 | 定位与内容写法 | 更新触发时机 |
| --- | --- | --- | --- |
| **官网（权威主站）** | `https://chatmemo.ai`（`eze-is/chat-memo-website`） | 承载完整正文、下载、定价、更新日志、博客与 Agent `.md` 镜像 | 每次发版、发博客或 SEO 优化 |
| **GitHub 产品门面仓** | `https://github.com/eze-is/Chat-Memo`（Public） | 开发者信任背书与强外链入口；`README.md` 保持中英双语、顶部含 `[Blog]`/`[官方博客]` 入口，并保留最新 1–3 条「标题 + 官网博客直链」导览；可随大版本发精简 GitHub Release 摘要 + 官网直链 | 每次发布重磅博客或大版本时同步更新 `README.md` |
| **GitHub 桌面安装包仓** | `https://github.com/eze-is/chatmemo-desktop-releases`（Public） | 仅托管安装包与更新元数据；Release Notes 精简客观，可附官网更新日志或发布博客链接 | 随 Desktop 正式发版 |
| **Chrome Web Store** | ID `memnnheiikbfdcobfkghhfihnegkfici` | 承接浏览器插件搜索流量；标题、简介、官网链接与「自动保存 AI 对话 + 跨 AI 共享记忆 + 本地隐私」核心口径保持一致 | 重大定位升级或插件大版本发版（改文案前须用户确认） |
| **Microsoft Edge Add-ons** | ID `cfmmkmfimmmfikomegalpmgookideojo` | 与 Chrome 商店保持同版本、同口径同步，不长期滞后 | 与 Chrome 商店同步 |
| **X (Twitter) / Product Hunt / 海外社区** | 站外社媒 | 3–5 句痛点与核心亮点 + 英文 01:21 宣传片或动图 + 英文博客深链 `https://chatmemo.ai/en/blog/<slug>` | 每次大版本或重磅博客上线 |
| **公众号 / 知乎 / V2EX / 即刻** | 中文内容渠道 | 公众号可发完整中文版并在「阅读原文」挂 `https://chatmemo.ai/zh-CN/blog/<slug>`；社区帖放真实故事/案例摘要 + 官网博客深链 | 每次大版本或重点文章发布 |

---

## 发版 / 发博客外链自检清单

每次重要博客上线后，按此清单核对（涉及远端写入须先获用户授权）：

1. [ ] `eze-is/Chat-Memo/README.md` 英文与简体中文区均已更新最新博客深链，且无正文全文复制。
2. [ ] 准备发出的中文站外帖链接指向 `https://chatmemo.ai/zh-CN/blog/<slug>`，英文站外帖指向 `https://chatmemo.ai/en/blog/<slug>`。
3. [ ] 社交分享卡片（`og:image` / `twitter:image`）在对应语言下展示清晰、零中文穿帮。
4. [ ] 检查 Chrome / Edge 商店页官网链接与核心卖点是否和当前官网口径一致。
