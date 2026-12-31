# 官网发布与部署记录

官网由本仓 `main` 的已提交静态资产发布到 Cloudflare Pages，正式域名为 `chatmemo.ai`。它独立于桌面安装包和插件商店包；改官网才部署官网，不因 Desktop 发布新版本重发无关服务或插件。

## 三类记录

- `CHANGELOG.md`：官网自身完成了什么，尚未部署的变化放在 Unreleased；不把产品更新条目当作官网工程账本。
- `updates-data.json`：面向访客的产品更新说明。桌面端条目在 `desktopUpdates`，依据 Desktop 仓 `releases/<version>.json` 的已确认用户说明和实际公开日期整理；插件条目由插件仓 `doc/release-entry-<version>.json` 及 `scripts/prepare_release.py` 生成。两者保持各自版本与含义，不从工程 Changelog 自动复制全部内部细节。当前没有 Desktop 条目自动导入器，人工同步时须核对原说明。
- 本文件：发布流程、当前生产回执和专项证据入口。部署记录至少包含版本标识、实际发布时间（UTC+8）、环境、完整源码 SHA、Pages deployment ID、验收结果与限制；撤回或回滚另记结果，不覆盖原失败事实。长期专项证据引用原文，不再复制整套日志。

版本节点使用 `[源码短 SHA] — 实际生产部署成功时间 UTC+8`；发布时间读取 Pages 成功 deploy 阶段的结束时间，不使用 Git 提交时间或计划时间。未发布保留 Unreleased，不强行使用 Desktop 版本号。纯文档维护可引用已发布的页面运行内容基线，并通过 Cloudflare 部署记录查询该文档提交对应的后续 deployment；不把后续文档 SHA 回填成原产品部署 SHA，也不为在文档中记录自身部署反复推送。

## 发布步骤与确认边界

1. 先提醒用户须合入官网主干，说明合入状态、推送的自动上线影响及本次范围，核对授权。禁止从独立发布分支上线。普通源码提交不等于生产已生效；本仓 push `main` 会触发生产 Pages，须在已授权的官网发布范围内执行。一次已明确的发布授权覆盖同一范围的构建、推送和结果核验，不逐命令反复确认。
2. 将 Pages 当前生产提交与远端 `main`、本地待推送提交和工作区对照。推送前确认主干已保留线上功能且只带入批准的变化，保留其他任务改动。只提交本次已确认内容。官网自身内容可独立发布；产品更新记录在该产品的目标发布渠道已可获取后再公开，草稿包不写成正式发布，GitHub 插件包也不代表商店已上线。
3. 按 [I18N.md](I18N.md#发版与验收) 运行生成、测试与一致性检查；涉及法律文档时同时执行 `npm run build:legal` 和 `npm run check:legal`，涉及产品预览时执行相应 `build:hero` / `check:hero`。源文件和生成物一起核对，不手改派生 HTML。
4. 在授权范围推送 `main`，确认 Cloudflare Pages 的 **production** 部署成功且对应本次完整 SHA。仅 Preview 成功或 Git 已同步不算上线。
5. 回读受影响的正式页面、对应语言及关键交互；产品发布条目还要核对版本、文案和下载入口。保存部署回执。受限或未执行的浏览器、安装、商店验收明确写出，不以构建成功代替。
6. 部署失败时先保留原生产版本。需要回滚时使用已确认可用的 Pages 部署，并记录实际回滚 ID / SHA；回滚线上还需同步本仓源码，避免下一次自动部署覆盖修正。

App 更新包及 `/desktop/download`、`/desktop/updates` 下载服务的发布由 Desktop 仓拥有；官网入口保持固定，不因新包发布手工改成临时资产链接。下载页消费网关准备接口的结果。网关新增返回地址形式时，先上线能同时处理新旧地址的页面，再切换网关；页面开始调用新接口时，先上线并核验该接口，再发布页面。插件发版工具与商店步骤由插件仓的 release skill 拥有。本文件不新增跨仓自动发布器。

## 统计加载与本次发布检查

采集决策、事实边界、分析解释和资源验收遵循 [跨端规范](../../analytics/TELEMETRY-AND-ANALYTICS.md)；本节拥有官网统计加载与发布合同，实际生效状态以对应发布回执为准。

GA4 是官网营销页浏览量的唯一统计源。原有首页、欢迎页、更新页、定价页在页面 `load` 完成后独立加载 GA4；直接展示内容的根首页与固定语言营销页都只计一次浏览，仅作跳转的通用入口、法律页和嵌入的桌面演示不加载统计。官网点击只写有上限的本地队列，统计脚本和发送结果不参与菜单、语言、报价或下载。页面加载完成或队列发送前离开的访问可能少记，定价仍只排入一次去掉查询参数、片段和 referrer 的 GA4 浏览事件。下载入口上的 `?link=website` 仍标记下载服务的来源；下载请求与页面浏览分别计数。

首次发布这项变更时，须在授权的发布窗口停用官网的 Cloudflare Web Analytics，关闭 Pages 自动注入，并核对域名层没有另一条自动注入规则。部署后用真实浏览器确认各入口均未加载 Cloudflare beacon，且规范营销页在 `load` 后只加载一次 GA4。用测试访问对账一次页面浏览及原下载来源，并在阻断 GA4 的条件下复查跳转、菜单与报价。生产配置和 GA4 接收回执以该次发布实测为准。

## 2026-11-13 发版前源码核对

本轮只在本机保存和整合，没有 push 或部署。实时远端 `main` 与 Pages production canonical 均为 `68fb98e9f24dc87f9a101f6512faf2510463e85b`；部署 `89f60cc3-44c5-4a22-a1db-ebbdf0be116f` 于 2026-11-10 15:10:39（UTC+8）成功。该节点为下载菜单发布后的文档回执，运行内容仍由下方 `4c8feb8` 条目拥有。

本地主树此前停在 `f0ba617`，其中 `d881650` 保存的旧下载草稿与随后独立发布的源码分叉。本轮保留两条历史，页面、脚本、生成物与测试采用已发布的 `68fb98e`，保留本地跨端统计规范链接；不以旧草稿覆盖 Intel 下载、设备菜单或 1.0.8 更新记录。相对生产没有新增页面运行内容，无需随客户端机械重发官网。

首次 `check:hero` 的官网装配类型诊断为 0，但来源完整性断言因 Desktop 主线新增 `grok-bot` 而失败。核对 [演示契约](HERO-PRODUCT-PREVIEW.md#当前确认) 后确认，用户已选择 Grok 不加入备份记录示例；问题是检查把所有正式来源直接当作演示范围。本轮只让检查显式遵循既有 Google／Grok 排除范围，仍逐项核对其余来源和每来源三条记录；没有改测试数字、fixture 或已发布视觉。

最终本机 `npm test` 68 项、`check:i18n`、`check:legal`（6 页）、`check:hero`（0 装配诊断、14 来源／42 条对话及增量一致性）和 diff 检查通过。未重建 Hero 资产，也未重复浏览器、真机或下载统计入账验收；后续确需改变演示范围或正式组件时仍须重新构建与目视核对。

## 页面运行内容发布回执

### [7dabaa3] — 2026-12-31 10:20:12 UTC+8 · 定价页静态年价

- Cloudflare Pages production `926e061f-377b-485d-bb59-6ba8c438962b`，官网 `main` 源码 `7dabaa33bc7de45af851e688a1f07f16db8996ae`，前版生产部署 `df1b3983-e530-4416-88b3-611fd137ad72`。
- 英、日、西语定价页从生产公共目录生成可直接读取的 Pro 年价。启用脚本时解析到价格行即恢复原加载提示，随后按原流程选价。中文默认展示人民币。免费版与 Pro 的结构化报价、实际计费和购买逻辑保持不变。
- 143 项测试、四语生成一致性与官网内容协商检查通过。Ego Lite 本地延迟账号与地区响应时，英文卡片从加载提示切换到美元单价。正式域名四语 HTML 与源码一致，Markdown 和结构化数据核对通过。正式英文页关闭脚本读取两档年价，启用脚本后切换支付宝与国际付款分别显示 CNY 99 与 US$49。未发起付款，未核验第三方重新抓取或收录。

### [c953982] — 2026-12-28 09:14:25 UTC+8 · 四语定价页提前建连与并行账号/地区加载

- Cloudflare Pages production `ff3140e6-0a67-4a55-8a81-cff24afc5bc4`，远端 `main` 源码 `c9539821d0efab43c2b4866f76ed5402abef549a`（上一版运行内容部署 `46065b52-1ef6-4af3-a5fa-527c38deaf12`）。
- 规范四语定价页 `<head>` 为可信 API 域提前建立 `preconnect` 并启动单次带凭据 `GET /web/account` 请求，由 `site-account.js` 消费并清空引用；非中文多报价页并行探测 `/cdn-cgi/trace`，中文页保持零地区查询。保留跨标签换号、`bfcache` 失效、视觉文案与统计口径不变。
- 本机 142 项测试与在线 `check:i18n` 通过。正式域名四语定价页及带版本哈希的 `site-account.js`、`pricing-region.js` 共 6 个文件与部署提交逐字节一致；Ego Lite 实测已登录中文定价页首次 `1.62s`、热打开 `0.99s`（首字节后 21ms 发起唯一一次 `/web/account`，`traceCount=0`）。

### [7829691] — 2026-12-27 19:55:53 UTC+8 · 浏览器插件 2.2.2 四语更新日志

- Cloudflare Pages production `46065b52-1ef6-4af3-a5fa-527c38deaf12`，远端 `main` 源码 `782969175e1556c5360a70574eb9d1aff3ca6472`。
- [插件 2.2.2](https://github.com/eze-org/chat-memo-browser-extension/releases/tag/v2.2.2) 于 19:54:37 公开。官网按确认的单句展示插件发布条目的四语完整说明，省略商店短句。保留全部历史条目和 Desktop 1.0.20。浏览器商店独立送审。
- 135 项测试和四语生成一致性检查通过。更新数据、默认入口与四语 HTML 和 Markdown、站点地图共 12 个正式域名响应均返回 200，与部署提交逐字节一致。

### [8a22210] — 2026-12-27 15:31:48 UTC+8 · 首页多账号记忆备份

- Cloudflare Pages production `4844541a-433c-49a7-bf34-a551ee82e4a8`，远端 `main` 源码 `8a222102807cbd06c294ba13499a60639c6dec6c`。
- 首页第二张场景卡片更新中文、英文、日文和西班牙文的标题与说明。提示词和 FAQ 保持原样。
- 135 项测试和四语生成一致性检查通过。正式域名四语首页 HTML、Markdown 和语言文件共 12 项与发布提交逐字节一致。浏览器实测中文卡片展开后显示新说明，未逐语言手测复制操作和窄屏布局。

### [9ad409f] — 2026-12-26 14:42:04 UTC+8 · Desktop 1.0.20 四语更新日志

- Cloudflare Pages production `367f9f51-6d3b-4cd6-9b5b-340e32905eb8`，远端 `main` 源码 `9ad409fa49e01e96e3952a3a3d5229b56b42c293`。上一版部署为 `33c3498f-b457-4f0d-ba75-968b5abf5ae4`。
- [Desktop 1.0.20](https://github.com/eze-is/chatmemo-desktop-releases/releases/tag/v1.0.20) 于 14:39:06 公开。官网按客户端顺序先列出对话漏存和历史导入修复，再说明图片显示和跨 AI 互通改进。中英文沿用客户端四条原文，日语和西班牙语同步翻译。更新静态下载版本和站点地图，插件仍为 2.2.1。
- 135 项测试、四语生成和法律页一致性检查通过。正式域名回读 43 个文件，与发布提交逐字节一致。Ego Lite 核对[四语更新页](https://chatmemo.ai/zh-CN/updates)的条目和顺序，以及[中文下载页](https://chatmemo.ai/zh-CN/downloads)的三个 1.0.20 安装链接。安装及升级验收由 Desktop 单独记录。

### [342f527] — 2026-12-22 14:54:12 UTC+8 · 浏览器插件 2.2.1 四语更新日志

- Cloudflare Pages production `14d0f10a-4f49-44a3-b6ea-b86862afa418`，远端 `main` 源码 `342f52724583fd384c8c54524a5f30cce8d94074`。
- [插件 2.2.1](https://github.com/eze-org/chat-memo-browser-extension/releases/tag/v2.2.1) 于 14:46:59 公开后同步官网。仅发布插件版本说明与生成的更新页，保留 Desktop 1.0.19 及历史条目。Chrome、Edge 已分别送审，商店上线时间另计。
- 135 项测试与四语生成检查通过。正式域名的更新数据及默认入口、四语 HTML 和 Markdown 共 11 个文件返回 200，逐字节匹配本次提交。Ego Lite 打开[中文插件更新页](https://chatmemo.ai/zh-CN/updates#updates-extension)，确认 2.2.1 正文与两家商店入口。

### [d7dd9eb] — 2026-12-22 10:48:39 UTC+8 · Desktop 1.0.19 四语更新日志

- Cloudflare Pages production `2e17ae88-5c90-4479-b305-52e579dc998a`，远端 `main` 源码 `d7dd9eb86e8bd03875b80d71c4345c14469babd1`。
- [Desktop 1.0.19](https://github.com/eze-is/chatmemo-desktop-releases/releases/tag/v1.0.19) 于 10:47:06 公开后，同步 Google 登录和 Windows Grok Bot 两条说明。中英文沿用客户端发布原文，日语和西班牙语同步翻译。更新静态下载版本和站点地图，保留原有定价、登录与插件内容。
- 135 项自动化测试、四语生成和法律页一致性检查通过。正式域名 23 次请求覆盖 19 个文件，均与提交一致。浏览器已确认中文更新页内容和指向 1.0.19 的 Mac 下载链接。

### [afebce4] — 2026-12-22 09:52:19 UTC+8 · 官网定价页与账号登录

- Cloudflare Pages production `f8059c97-ec7a-4bec-aa8c-f9b3a720ee73`，远端 `main` 源码 `afebce4ccf38de9f16165d38a4a9ca3f896cf368`。
- 四语定价页上线邮箱验证码和 Google 登录、账号及 Pro 有效期展示、付款渠道选择和购买资格检查。保留首页语言选择和已发布的隐私说明。未发布桌面端，三种安装包的下载入口和更新清单仍对应 1.0.18。
- 135 项测试、四语生成一致性及 6 份法律页面检查通过。正式域名回读 38 项，32 项与构建文件完全相同，6 份法律页面仅移除了邮箱两侧的 HTML 注释。
- 正式站中文定价页可打开登录框。负责人在官网使用 Google 登录成功，确认 Pro 到期日与桌面端一致。未在官网实际收取邮箱验证码，未下单、支付或退款。

### [6366263] — 2026-12-19 15:21:40 UTC+8 · C2 通用方图

- Cloudflare Pages production `f6925549-6238-457d-8ce0-c999b41f6e1a`，源码 `6366263b83b007b35b26c6c9aa0db8505d1bf8f4`。
- 26 页只更换 `og:image` 地址，原图继续可访问。新图 `resource/social/chatmemo-brand-square-20261219-v2.png` 与定稿 `A12/b.png` 逐字节一致，SHA-256 为 `19963402594afec69c2c95121c1530e7a9339b248732ff825e8fc8267f7224c7`。
- 82 项测试、四语及法律页检查通过。正式域名核验 26 页分享标签和 8 个资源，包括新旧方图、四语 X 横图、ICO 和 PNG 网站图标。浏览器从中文首页加载并解码 1024×1024 方图，外围 40 像素底色一致。未验证第三方客户端的缓存刷新和裁切。

### [2bb214b] — 2026-12-19 13:54:30 UTC+8 · 日语和西班牙语分享卡片

- Cloudflare Pages production `5137bb55-636f-4806-adea-1a788281366b`，源码 `2bb214b5edb70d1327998335f4dcdd6b226305a6`。
- 新增日语、西语横图、对应替代文本，更新两地首页标题和摘要。分享图中的示例对话与接续提示按语言展示，保留英文桌面端的 Records 窗口栏。根地址沿用英文图，四语共用方图。
- 82 项测试、四语和法律页一致性检查通过。正式域名 26 页的分享标签及 5 张图片与构建一致。X 验证器加载日、西语成功。发帖框逐一粘贴四个规范首页链接，实测标题与 1200×630 横图均匹配语言，未发帖。截图汇总见家族资产 `2026-12-17-share-cards/A7/live.png`。编辑器底部标题会覆盖部分示例记录，未验证其他客户端缓存。

### [fae1e57] — 2026-12-19 13:46:01 UTC+8 · 中英文分享图增加平台图标

- Cloudflare Pages production `3755b702-bbdc-442e-9973-bb665d42ce5e`，源码 `fae1e570cedd5bf3489fcac17c914e53dff97c20`。
- A7 右版在标题下列出八个平台，右侧展示六条对话。中文接续入口使用 Claude、ChatGPT、WorkBuddy，英文使用 Claude、ChatGPT、Gemini。保留 9563eee 方图及此前资源。
- 82 项测试、四语与法律页检查通过。生产回读 26 个页面的分享标签和 5 张新旧图片与两次提交的文件一致。浏览器打开英文首页正常。
- X 发帖框最初未返回英文卡片，根地址和中文页仍显示旧卡。使用 [X Card Validator](https://cards-dev.x.com/validator) 逐个验证后，发帖框实测 `/` 和 `/en/` 显示新英文横图，`/zh-CN/` 显示新中文横图，均为 1200×630。未实际发帖，未验证其他客户端缓存。实测截图位于家族资产 `2026-12-17-share-cards/A7/` 目录的 `validated-en.png`、`validated-root-again.png` 和 `validated-zh-again.png`。

### [9563eee] — 2026-12-19 13:44:21 UTC+8 · 分享图首版

- Cloudflare Pages production `ae8fb585-3a42-4cc9-92f1-f6fbbbe18fa7`，源码 `9563eeef23b7e61df9d19af0f11d5d69ec02dc56`。
- 中英文横图展示多平台记录，通用方图包含 Chat Memo 字标。82 项测试、四语及法律页检查通过。正式域名回读 26 个页面与 3 张图片符合构建结果。X 编辑框仍显示根地址和中文旧卡，英文路径未返回卡片。未发帖。

### [b02eacf] — 2026-12-07 21:50:09 UTC+8 · 首页移动端整体排布优化（等大双按钮、DMG 四角等距、底部五标星弧）

- **环境与域名**：Cloudflare Pages production（`https://chatmemo.ai`）
- **源码完整 SHA**：`b02eacf8b5c218dc8e04938db512dff5be603a33`
- **Pages Deployment ID**：`cccf5f08-3488-4944-a0e3-a71f8da095e3`（`2026-12-07 21:50:09 UTC+8` `success`）
- **本地验收**：`npm run build:i18n`、`npm run check:i18n`、`npm run check:legal`（6 页）与 `npm test`（78/78）全部通过；Ego Lite 复核 `390×844` 中英文与 `1440×900` 桌面无回归。
- **线上回读**：
  - Ego Lite 实机核验 `https://chatmemo.ai/zh-CN/`（`390×844`）：首屏与底部 CTA 主副按钮均严格等大 `300×52px`、零横向溢出；二楼视频 8 张 DMG 图标全部命中内容哈希、0 破图，四角边距 `上 27–28 / 下 28–29 / 左 29 / 右 29px`、中心区 `上 48 / 下 48px` 等距；底部 CTA 五标星弧中心横坐标 `66 / 130 / 195 / 260 / 324px` 精准对称，区块总高收敛至 `482px`。
  - `check-site.mjs --require-negotiation https://chatmemo.ai` 通过（0 errors, 0 warnings）。

### [f9d97c7] — 2026-12-07 20:23:37 UTC+8 · 首页二楼产品发布片（R2 独立域三档自适应流式播放）与中文主标题更新

- **环境与域名**：Cloudflare Pages production（`https://chatmemo.ai`）+ Cloudflare R2 自定义资产域 `https://assets.chatmemo.ai`（桶 `chatmemo-website-assets`）
- **源码完整 SHA**：`f9d97c7b2dce85bf2438a52a6d77a5d194a4f341`
- **Pages Deployment ID**：`25c89600-3ad8-4be3-9421-baf2b9d06204`（`2026-12-07 20:23:37 UTC+8` `success`）
- **R2 资产核验**：中英文最新 V2 六份视频（`launch-film-{zh,en}-v2-{preview,1080p,4k}.mp4`）已上传并开启 `Cache-Control: public, max-age=31536000, immutable` 与 `Range` CORS；6 份直链均实测返回 `HTTP 206 Partial Content`（预览片 683 KB / 783 KB，1080p60 10.5 MB，原生 4K60 17.0 MB）。
- **本地验收**：`npm run build:i18n`、`npm run check:i18n`、`npm run check:legal`（6 页）与 `npm test`（78/78）全部通过；仓库 0 新增视频二进制。
- **线上回读**：
  - Ego Lite 实机核验 `https://chatmemo.ai/zh-CN/`：新版中文主标题「实时备份所有 AI 对话，让每个 AI 都记得你」生效；首屏顶部 `video.src === null`（0 字节视频流量）；滚入 `#launch-film` 9 张图片 0 破图并自动静默循环 `launch-film-zh-v2-preview.mp4`（`1280×720`）；点击画布任意处无缝切 `launch-film-zh-v2-4k.mp4`（`3840×2160`）从 `0:00` 有声播放。
  - Ego Lite 同步核验 `https://chatmemo.ai/en/`：自动拉 `launch-film-en-v2-preview.mp4` 并在点击后切换 `launch-film-en-v2-4k.mp4`（`3840×2160`）从 `0:00` 有声播放。
  - `check-site.mjs --require-negotiation https://chatmemo.ai` 通过（0 errors, 0 warnings）。

### [2b2e55c] — 2026-12-07 15:44:46 UTC+8 · 首页首屏文案、全平台轮播条、轻玻璃视觉与底部 CTA 星阵

- **环境与域名**：Cloudflare Pages production（`https://chatmemo.ai`）
- **源码完整 SHA**：`2b2e55c9c76d3ddf9796a3fe65da1610dec28696`（基于 `43fa5aa946a907c85c2deb9f57be104eb80b3240` 前进，完整保留构建期 GitCode 保底直链与下载预解析策略）
- **Pages Deployment ID**：`4517232a-7e89-47e5-af75-9bfb48c90a92`（`2026-12-07 15:44:46 UTC+8` `success`）
- **本地验收**：`npm run build:i18n`、`npm run check:i18n`、`npm run check:legal`（6 页）与 `npm test`（78/78，含 `43fa5aa` 下载策略 5 项测试）全部通过；核对 `git diff 43fa5aa -- site-download.js scripts/build-localized-pages.mjs tests/site-download.test.mjs` 为空。
- **线上回读**：
  - Ego Lite 实机核验 `https://chatmemo.ai/zh-CN/`：新版中文首屏标题/副标题、16 枚全平台图标轮播（零破图）、Chrome/Edge 插件下拉副标题字号与配色一致（`12px` / `#7a7a7a`）、底部 CTA 悬浮星阵（无中央 Logo、保持原版白蓝流光下载按钮）均生效。
  - Ego Lite 同步核验 `https://chatmemo.ai/zh-CN/` 与 `https://chatmemo.ai/zh-CN/downloads` 均加载 `/site-download.js?v=fdc0f1dc2f91`，主下载按钮保持 `https://gitcode.com/eze-is/chatmemo-desktop-releases/releases/download/v1.0.17/chatmemo-1.0.17-arm64.dmg` 直链策略。
  - `check-site.mjs --require-negotiation https://chatmemo.ai` 通过（0 errors, 0 warnings）。

### [215bf52] — 2026-12-07 08:37:28 UTC+8 · 定价页付款通道切换与计费说明同步

- **环境与域名**：Cloudflare Pages production（`https://chatmemo.ai`）
- **源码完整 SHA**：`215bf52ea865313910f5287c572b6255e2532945`
- **Pages Deployment ID**：`7e18d310-755b-41f1-b3b1-d0f235108b04`（`2026-12-07 08:37:28 UTC+8` `success`）
- **本地验收**：`npm run build:i18n`、`subset-pricing-font.py` 重建 `MiSans-pricing.woff2`、`npm test` 79/79 通过、`npm run check:i18n` 与 `npm run check:legal` 通过。
- **线上回读**：
  - Ego Lite 实机核验 `https://chatmemo.ai/zh-CN/pricing`（默认选中「支付宝」显示 `CNY 99／年 早鸟价`，点击「国际付款」切换至 `US$49／年`）与 `https://chatmemo.ai/en/pricing`（海外出口默认选中「International payments」显示 `US$49 / year`，点击「Alipay」切换至 `CNY 99 / year Early bird`），`MiSans` 字体与更新后的计费说明均生效。
  - `https://chatmemo.ai/zh-CN/pricing.md` 已同步两渠道计费说明；`check-site.mjs --require-negotiation https://chatmemo.ai` 通过（0 errors, 0 warnings）。

### [15f00a1] — 2026-12-06 23:43:39 UTC+8 · Agent 可读性与 SEO P0 底座

- Cloudflare Pages production 部署 `85aeccab-8837-40ef-bddb-e5b2b4201a7e` 对应官网 `main@15f00a137799728f4cacb84f1dfb7c48f78de7d7`，含 `/functions/_middleware.js` Worker 编译成功并上线至 `chatmemo.ai` 与 `www.chatmemo.ai`（持续 14 秒，状态 `success`）。
- 本地 `npm test` 77 项测试、`check:i18n` 与 `check:legal` 全部通过；正式域名实跑 `check-site.mjs --require-negotiation https://chatmemo.ai` 零错误零警告通过。
- 正式域名实测覆盖：`GET /` 与 `/zh-CN/pricing` 默认返回 HTML 并带 `Vary: Accept`；`Accept: text/markdown` 返回 `200 text/markdown; charset=utf-8`、`Link: <canonical>; rel="canonical"` 与 `X-Robots-Tag: noindex`；`Accept: text/markdown;q=.1, */*;q=1` 回退 HTML；`HEAD` 返回同状态与响应头且无正文；`/llms.txt` 与 `/robots.txt`（含 `Content-Signal`、`Claude-User`、`Perplexity-User`）返回 200；`/price`、`/changelog` 返回 301；`/does-not-exist.md` 与 `/does-not-exist` 返回真实 404。Ego Lite 实测正式站 `/zh-CN/pricing` 仅显示 `CNY 99／年 早鸟价`、`/en/pricing` 仅显示 `US$49 / year`，前端视觉与交互零回归。

### [e3671d5] — 2026-12-02 09:01:10 UTC+8 · Desktop 1.0.16 四语更新说明

- [Desktop 1.0.16 稳定版](https://github.com/eze-is/chatmemo-desktop-releases/releases/tag/v1.0.16) 于 09:00:04（UTC+8）公开。官网内容提交 `e3671d5f2a6fa584330b8389f37f0fb7a3fee442` 已由 Cloudflare Pages 部署到 production，部署 ID 为 `9a5c7135-ac27-41c7-afd8-5f237d4980f2`。
- 72 项网站测试和四语静态页一致性检查通过。从正式域名读回更新目录 JSON 及四种语言的 HTML，五份响应的 SHA-256 均与本地生成物一致。中文更新说明为「修复了一些问题。」[中文更新日志](https://chatmemo.ai/zh-CN/updates#updates-app)

### [1bb4435] — 2026-11-29 09:10:39 UTC+8 · Desktop 1.0.15 四语更新说明

- [Desktop 1.0.15 稳定版](https://github.com/eze-is/chatmemo-desktop-releases/releases/tag/v1.0.15) 于 08:58:05（UTC+8）公开。官网内容提交 `1bb4435fcb267090aa25feca7046bacbb78e94b2` 已由 Cloudflare Pages 部署到 production，部署 ID 为 `38ee76db-d8af-4dfd-9e18-1f92665afe13`。
- 72 项官网测试和四语静态页一致性检查通过。Ego Lite 从正式域名逐项核对中、英、日、西四篇日志的四组标题及正文、导入来源配图及原图链接、各语言下载页入口，并验证中文桌面端与插件更新页签可切换。[中文更新日志](https://chatmemo.ai/zh-CN/updates#updates-app)

### [e721604] — 2026-11-27 12:44:17 UTC+8 · 插件商店名称与推荐说明

- Cloudflare Pages production 部署 `e4076fb0-34d8-4c53-a531-b845064758f6` 对应官网 `main@e721604b6d9ae2d3402c624e22e669a8bd3682cb`。deploy 阶段于 `2026-11-27T04:44:17.778731Z` 成功。上一生产部署为 `200ef2be-49d2-4d86-9b6d-ef5e87b336d7`。
- 72 项官网测试与四语静态一致性检查通过。在正式域名回读四语首页及下载页、中立入口 `/get` 和下载页样式，10 个响应均为 200，SHA-256 均与本次提交对应文件相同。
- Ego Lite 实际展开正式中文首页的安装菜单，并经 `/get#downloads-extension-title` 进入中文插件下载区。卡片显示「Chrome 商店」「Microsoft Edge 商店」和「推荐·更新快」，两个入口分别指向各自官方商店。浏览器实装和已安装插件升级未在本次执行。

### [c927239] — 2026-11-26 08:44:31 UTC+8 · 插件入门 FAQ

- 官网仓 `main@c92723900e0b6a6dd52d5a7d48603ffe3d5a9067` 的 Cloudflare Pages production 部署为 `200ef2be-49d2-4d86-9b6d-ef5e87b336d7`，deploy 阶段于 `2026-11-26T00:44:31.467933Z` 完成。已从 Pages 项目核对为正式域名指向的部署。
- 发布前重建四语静态页，72 项测试与四语生成一致性检查通过。正式域名中、英、日、西四个入门页与词包均返回 200。剔除 Cloudflare 注入的统计脚本后，四页 HTML 与发布提交逐字节一致，词包也逐字节一致。中立入口 `/welcome` 同样包含新问答。
- Ego Lite 在桌面宽度检查中文页，在 390 像素宽度检查四语页，确认三条更新问答可展开、第一条可收起、正文无横向溢出，旧侧边栏问答已移除。两处反馈入口指向 `/feedback`，实际访问跳转成功并返回 200。[中文插件入门](https://chatmemo.ai/zh-CN/welcome)

### [5f142d0] — 2026-11-26 00:47:05 UTC+8 · Desktop 1.0.14 官网双图日志

- [Desktop 1.0.14 稳定版](https://github.com/eze-is/chatmemo-desktop-releases/releases/tag/v1.0.14) 于 00:45:12（UTC+8）公开。官网内容提交 `5f142d09dc52ea107fd997e4c43878b79b16c4cc` 随后发布到 production。Cloudflare Pages 部署 `8cda3648-b372-49d1-bab6-b2cc193e1453` 的 deploy 阶段于 `2026-11-25T16:47:05.302301Z` 完成。
- 用户确认双图预览。两张配图取自 Desktop 阅读界面的匿名示例，分别展示 Gemini 单摆图与公式、ChatGPT 对话中的生成风景图。Ego Lite 预览覆盖桌面与 390 px 手机布局，并点击两张图查看原件。
- 合并当时官网主干后，72 项测试和四语生成一致性通过。正式域名的中、英、日、西四个页面均含三项说明和两张配图。排除 Cloudflare 在页面末尾注入的统计脚本后，四份 HTML 与发布文件逐字节相同。`updates-data.json` 及两个 PNG 在正式域名返回 200，字节与提交一致。[中文更新日志](https://chatmemo.ai/zh-CN/updates)

### [660de8f] — 2026-11-26 00:17:48 UTC+8 · 插件 2.1.2 实拍配图

- 更新说明的四语正文先于 11 月 25 日 23:47:23 在生产环境部署，提交为 `976a67b9b0904046d1e267334083dc8dae2b1150`，Pages 部署 ID 为 `18e30e91-0bab-4dcd-b6f0-42d23caf1dc5`。
- 配图部署 `608a666e-4950-43a1-9fff-bec9f2427b7e` 对应 `main@660de8fca4fade747e137e50d4cb48150dc007be`，于 `2026-11-25T16:17:48.830074Z` 在生产环境完成。中、英、日、西四语页面均已回读，两张 PNG 的线上字节与发布文件一致。
- 两张截图取自实际安装 Chat Memo 2.1.2 的浏览器。第一张保留 Gemini 聊天流中的照片、提问、回答和插件侧栏，第二张展示原文与侧栏中的公式和表格。72 项官网测试和四语一致性检查通过。在正式站桌面窗口与 390 像素手机视口均核对了两图的纵向顺序。[官网插件更新日志](https://chatmemo.ai/zh-CN/updates#updates-extension)

### [9f079e2] — 2026-11-24 00:15:34 UTC+8 · 官网下载按钮与版本菜单

- Cloudflare Pages production 部署 `d6207263-9b0e-49de-9d49-f26a3446c01f` 对应 `main@9f079e2766f56ed915f27fd4241d9b7a4ce2e377`，deploy 阶段于 `2026-11-23T16:15:34.516986Z` 成功。
- 71 项官网测试和四语页面生成一致性检查通过。正式域名的中、英、日、西四语共 20 个营销页及下载脚本、样式均返回 HTTP 200，内容与发布文件逐字节一致。
- Ego Lite 在正式中文首页模拟浏览器不提供芯片信息，验证了首屏和导航栏下载按钮的不透明度均为 1，悬停显示三个版本，点击主按钮产生零个下载准备请求。手选 Intel 后捕获了对应请求地址，测试在发出请求前拦截。使用这台 Apple 芯片 Mac 的真实浏览器信息时，主按钮仍指向 Apple 芯片版。触屏箭头在本地模拟视口验证；本次未在 Safari 真机重测。

### [37c1d75] — 2026-11-23 22:15:56 UTC+8 · Desktop 1.0.13 四语更新说明

- [Desktop 1.0.13](https://github.com/eze-is/chatmemo-desktop-releases/releases/tag/v1.0.13) 于 22:15:24（UTC+8）公开为稳定版。官网更新页随后发布两条说明。简中和英文与桌面端最终发布稿逐句一致。
- Cloudflare Pages 的 production 部署 `a38573ef-8b1f-420d-85a0-857267ac0fa6` 对应 `main@37c1d7552c35abdc9dd65100db9f69beab3978ec`，部署于 `2026-11-23T14:15:56.616292Z` 成功。71 项官网测试及四语静态一致性检查通过。Ego Lite 在 375px 宽度检查四语卡片，标题和正文均完整显示。
- 22:16 从正式域名回读的简中、英文、日文、西班牙文更新页与 `updates-data.json` 均和生产提交逐字节相同。Ego Lite 已在正式英文页读到两个新标题。三个官网下载入口都返回 302，分别指向 1.0.13 对应平台的安装包；无效路径返回 404。[官网更新日志](https://chatmemo.ai/zh-CN/updates)

### [f9248b0] — 2026-11-23 19:01:05 UTC+8 · Desktop 1.0.12 四语更新说明

- [Desktop 1.0.12](https://github.com/eze-is/chatmemo-desktop-releases/releases/tag/v1.0.12) 于 18:59:28（UTC+8）公开。官网随后发布三项更新说明，覆盖 Antigravity 备份、远程查询来源分组及下载与重启。中文与英文正文逐条采用桌面发布说明，日文和西班牙文经过独立核对。
- Pages production 部署 `7ed63159-8f1c-4b7e-b22a-ed8050b0d94f` 对应 `main@f9248b0dca6ffabaa0469b3e1f0daec92237ef6f`，部署成功于 `2026-11-23T11:01:05.785986Z`。71 项测试及四语生成一致性通过。
- 正式域名的四语更新页、`updates-data.json` 均与发布文件逐字节一致。Ego Lite 从英文更新页切换至中文，新版本和正文正常显示。官网 Apple 芯片 Mac、Intel Mac 和 Windows 下载入口均返回 302，分别指向对应的 1.0.12 安装包；无效更新路径返回 404。[官网更新日志](https://chatmemo.ai/zh-CN/updates)

### [19d0867] — 2026-11-23 18:30:33 UTC+8 · 下载页接收 GitHub 固定版本直链

- 官网先行支持准备接口返回固定版本的 GitHub 安装包地址，并继续接收原有官网地址。仅接收公开包仓、标签和文件版本一致的三个正式安装包。
- Pages production 部署 `0fc199f7-0c5c-40ef-8896-23a14b0ed126` 对应 `main@19d08673bce95458f5fce16aa700acc9d1d050e0`，部署成功于 `2026-11-23T10:30:33.154636Z`。71 项测试及四语静态页一致性通过。生产下载页 HTML 与源码一致，Ego Lite 在正式域名实际加载 `/site-download.js?v=42523df1ac88`；脚本 SHA-256 与发布源码一致。

### [99403d9] — 2026-11-23 08:37:01 UTC+8 · 插件 2.1.1 四语更新说明

- Cloudflare Pages production 部署 `d86bd4db-14fb-4859-9f27-fa941981a2a3` 对应 `main@99403d93fd5146b70152a8ede218537aaff837f7`。部署阶段于 `2026-11-23T00:37:01.685811Z` 成功。
- 官网 70 项测试与四语生成一致性检查通过。正式域名的中文、英文、日文和西班牙文更新页均返回 HTTP 200，并回读到浏览器扩展 2.1.1 及对应的配对修复标题。

### [34ffe0b] — 2026-11-20 10:24:08 UTC+8 · 更新日志双栏字体与间距

- Cloudflare Pages production 部署 `2a26da50-6eaf-477b-8567-e56d4efcbcb2` 对应 `main@34ffe0b7e4aeb1f353bf33bb2c2c0a3598c33503`，deploy 阶段于 `2026-11-20T02:24:08.32695Z` 成功。
- 官网 70 项测试与四语生成一致性检查通过。正式站中、英、日、西四语更新页均返回 HTTP 200，HTML 的 SHA-256 与各自发布文件一致。语言菜单可从中文切换到英文更新页，无效更新路径返回 404。
- Ego Lite 在正式中文页测得日期与功能标题同为 16px，首行纵坐标相同，版本号为 13px。Desktop 1.0.11 三张截图均已加载。390px 模拟视口切换到插件页签后，日期与版本同行，正文另起一行且无横向溢出。

### [ea8074f] — 2026-11-20 09:26:26 UTC+8 · Desktop 1.0.11 更新说明配图与标题

- Cloudflare Pages production 部署 `73678b09-5068-4651-a584-0e8f3d3e1e86` 从 `main@ea8074f8bfc048321ae31ee12e05a7af836aedf6` 发布，deploy 阶段于 `2026-11-20T01:26:26.504144Z` 成功。
- 本地 70 项测试和四语生成一致性检查通过。从正式域名回读四语更新页 HTML，Desktop 1.0.11 均显示三个粗体功能标题，第一项含操作说明和两张导入截图，第二项含一张桌面截图，第三项仅显示标题。逐一读取三个原图链接，均返回 PNG，SHA-256 与发布文件一致。

### [814ad06] — 2026-11-20 09:15:44 UTC+8 · 插件入门指南标题

- Cloudflare Pages production 部署 `643b21e3-5f3c-4180-a4cd-04e191896f20` 从 `main@814ad06a035f72ae258b0b7264f87c81d14473fc` 发布，于 `2026-11-20T01:15:44.858057Z` 成功。
- 构建、70 项测试和四语生成一致性检查通过。回读正式域名中、英、日、西四种语言的首页，桌面和手机导航都指向本语言的指南地址。逐一访问这些地址均返回 HTTP 200，正文标题与对应译文一致，页脚指南链接指向同一地址。本次核验使用线上 HTML。

### [92e9f4a] — 2026-11-20 08:40:08 UTC+8 · 官网更新页发布浏览器插件 v2.1.0 说明

- 运行内容源码 `92e9f4afc64a3eeba68732ab2f8f9c09e50cbdd4`，Cloudflare Pages **production** 部署 `9a1e87ab-d86e-4f6a-8ae9-4442169c7897`；成功时间为 `2026-11-20T00:40:08.098384Z`（UTC+8 08:40:08）。
- 官网更新页已展示浏览器插件 v2.1.0 的三段说明与四张配图，覆盖中文、英文、日文和西班牙文。四语页面、更新数据及四张图片均从正式站回读成功（HTTP 200）；本地构建、70 项测试与四语一致性检查在运行内容提交前通过。
- 此记录只对应官网更新日志上线；未上传或发布 Chrome Web Store、Edge Add-ons 插件包。未做浏览器截图与视觉交互复核。

### [75df89b] — 2026-11-19 21:49:59 UTC+8 · 更新日志双栏样式

- 运行内容源码 `75df89b9e1bf242794ef9fd89b4c7de2a472f94a`，Cloudflare Pages **production** 部署 `998a2f99-d19e-4823-956f-f98b061b591d`；实际时间取 deploy 阶段 `ended_on=2026-11-19T13:49:59.294772Z`。
- 桌面端与浏览器插件更新条目改为左侧日期、版本号，右侧更新内容；版本之间保留分隔，手机窄屏使用单栏。原官网页头保持不变。
- `npm run build:i18n`、官网 70 项测试、`npm run check:i18n` 与 diff 检查通过。正式中、英、日、西四语更新页均返回 HTTP 200，并回读到新布局标记和 Desktop v1.0.11 条目。Mac 当前锁定，未能用 Ego Lite 做浏览器截图与交互复核；因此不声称本次完成视觉、键盘或响应式实机验收。页面交互脚本未改。

### [cfc04dc] — 2026-11-19 17:44:43 UTC+8 · Desktop 1.0.11 四语更新说明

- Desktop 1.0.11 公开后，官网同步了确认的三项说明：导入 DeepSeek 网页历史对话、保存 DeepSeek 图片与公式、Gemini 互通指引。插件发布记录仍以 v2.0.0 为最新条目。
- 运行内容源码 `cfc04dce91a12438576f877531b27406273b70a6`，Cloudflare Pages production 部署 `20506085-b493-4bdd-be28-877f22f52c41`。部署成功时间为 `2026-11-19T09:44:43.158791Z`。
- 官网 69 项测试与四语生成一致性检查通过。正式站四语更新页的首响应均与发布源码逐字节一致，逐页核对了版本、三项文案及三个下载入口。Ego Lite 通过语言菜单依次访问中文、英文、日文和西班牙文更新页。不存在的更新路径返回 404。

### [87d12dd] — 2026-11-13 21:48:02 UTC+8 · 更新日志页取消开屏动画

- 运行内容源码 `87d12dd90bdd8ea14f6801f15ce3d726b9a3d49b`，Cloudflare Pages production 部署 `13522a14-20ed-48dd-8956-7755183f1470`；实际时间取 deploy 阶段 `ended_on=2026-11-13T13:48:02.424092Z`。
- 更新页直接采用原动画结束后的 300px 页头；移除全屏初始布局、嵌套延时、正文隐藏、滚动锁定与已无消费者的动画入口。产品页签、更新文案及其他页面保持；导航初始化仍不等待运行时词包。
- 69 项官网测试、四语生成一致性和 diff 检查通过。Ego Lite 检查四语桌面、390px 手机模拟、页签点击和键盘切换；正式站浏览器确认页头 300px、过渡时长 0s、正文不透明度 1、无滚动锁定和入场动画。四语正式 HTML 与源码 SHA-256 一致。本机回执前缀 `/private/tmp/chatmemo-updates-no-intro-` 下分别保存 `deployment.json`、`readback.json`、`browser.json` 和 `browser-production.json`；未代表真手机或客户端安装升级验收。

### [360b18a] — 2026-11-13 21:13:44 UTC+8 · 1.0.9 保留功能标题

- 运行内容源码 `360b18a94d6b1c737469e1dc653a56b5285f49e5`，Cloudflare Pages production 部署 `1348fb2c-f14a-4e21-9169-5e3be2838514`；实际时间取 deploy 阶段 `ended_on=2026-11-13T13:13:44.667716Z`。
- 六项说明恢复中、英、日、西四语功能小标题；正文逐字保留上次已确认原文，不恢复额外摘要。不修改渲染器、样式或其他历史记录。
- 69 项官网测试、四语生成一致性、diff 检查通过。正式四语 HTML 与源码一致，六个标题及原文正文均已回读；回执为 `/private/tmp/chatmemo-website-109-titles-deployment.json` 和 `/private/tmp/chatmemo-website-109-titles-readback.json`。

### [3251d40] — 2026-11-13 21:11:09 UTC+8 · 1.0.9 沿用已确认原文

- 运行内容源码 `3251d4008888fec4c2cecbf4c52616b8285600b3`，Cloudflare Pages production 部署 `070d5bcd-a94c-4e55-9e0f-6b2ce8d056fb`；实际时间取 deploy 阶段 `ended_on=2026-11-13T13:11:09.479366Z`。
- 1.0.9 直接展示六条已确认说明，不另加摘要或功能小标题。中文和英文与 Desktop `releases/1.0.9.json` 中的 `notes`、`notesEn` 逐字一致，日文和西文忠实翻译。摘要、小标题省略时不生成空占位；既有历史条目数据与渲染输出逐字节保持。
- 69 项官网测试、四语生成一致性和 diff 检查通过；正式站四语 HTML 与发布源码 SHA-256 一致，六条原文及无额外标题均已回读。回执保存在 `/private/tmp/chatmemo-website-109-original-wording-deployment.json` 与 `/private/tmp/chatmemo-website-109-original-wording-readback.json`。未重新发布安装包或验收客户端升级。

### [7890dde] — 2026-11-13 21:04:13 UTC+8 · Desktop 1.0.9 四语说明

- Desktop v1.0.9 已于 2026-11-13 20:24:08（UTC+8）正式公开。官网运行内容源码 `7890ddef673255fdaeb0c14d5249333de0788115`，Cloudflare Pages **production** 部署 `d6daf003-e5ef-410c-a52e-d1848ef79c40`；实际时间取 Pages deploy 阶段 `ended_on=2026-11-13T13:04:13.470101Z`。[桌面版正式发布](https://github.com/eze-is/chatmemo-desktop-releases/releases/tag/v1.0.9)
- `desktopUpdates` 新增 1.0.9 六项说明及中、英、日、西四语译文，五份更新页由现有生成器生成。中文说明与 Desktop `releases/1.0.9.json` 逐字一致；既有桌面历史、插件记录和页面布局保持。使用独立 worktree 从实时 `origin/main` 发布，本地主树尚未发布的历史整合与 Hero 检查改动未混入。
- 68 项官网测试、四语生成一致性、6 个法律静态页面一致性及 diff 检查通过。正式站四语更新页 HTTP 200，全部 HTML 的 SHA-256 与该发布源码一致，版本、日期及六项译文均已核对；正式 `updates-data.json` 与源码一致。部署与回读凭据分别在本机 `/private/tmp/chatmemo-website-109-deployment.json`、`/private/tmp/chatmemo-website-109-readback.json`。
- 本次仅更新说明内容，没有重新构建或发布安装包，也未重复验收浏览器交互、下载、真实设备或客户端升级；文档回执的后续提交不替代上面的运行内容源码。[官网更新日志](https://chatmemo.ai/zh-CN/updates)

### [4c8feb8] — 2026-11-10 15:09:22 UTC+8 · 设备版本下载菜单

- 生产运行内容源码 `4c8feb894fdecfe6e91e05bdcfcdb49695124212`，Cloudflare Pages production deployment `4d65c4f8-baef-4e43-bd31-9ae73f4c45ad`。首页、页尾与导航支持选择 Apple 芯片、Intel 芯片和 Windows 版本；浏览器未提供可靠信息时不自动下载。已有下载网关与安装包未重新发布。
- 68 项官网测试、四语生成一致性、法律页面一致性与独立代码审计通过。正式站四语首页回读版本菜单及推荐标记；中文首页、下载脚本和样式与发布源码 SHA-256 一致。浏览器模拟未识别设备时验证主按钮禁用、手动选 Intel 的准备请求及模拟失败弹窗；本机 Apple 芯片 Chrome 验证推荐与悬停菜单。
- Intel Mac 真机、Windows 真机和真实屏幕阅读器未验收；未进行安装或升级测试。浏览器触摸模拟不代表真实手机验收。

### [0dc95c2] — 2026-11-10 11:22:08 UTC+8 · Intel Mac 下载入口

- 生产运行内容源码 `0dc95c2e3ccbc327f79a61f17e00b26975475ae5`，Cloudflare Pages production deployment `9769a597-810f-4c1a-905c-17fd2e87f356`。桌面下载页增加 Intel Mac，主下载保持 Apple 芯片版，并说明 macOS 12 及以上要求。
- 官网 67 项测试和四语生成一致性通过；Ego Lite 在本地检查桌面、平板和手机布局，并回读正式中文页面和链接。桌面 v1.0.8 Intel 包通过签名、公证和镜像完整读回，正式 Intel 接口 HEAD 和 Range 检查通过；Intel 真机安装与真实升级尚未验证。

### [21e70a2] — 2026-11-09 17:03:39 UTC+8 · Desktop 1.0.8 四语说明

- Desktop v1.0.8 于 2026-11-09 17:02:46（UTC+8）正式公开。官网生产运行内容源码为 `21e70a23d2710b07626dc52370db2a7cee53e5c3`，Cloudflare Pages production deployment `e2969ba4-f2ff-47d5-bf02-af322082d4d4` 于 17:03:39（UTC+8）成功。[桌面版正式发布](https://github.com/eze-is/chatmemo-desktop-releases/releases/tag/v1.0.8)
- 更新包含 `desktopUpdates` 的 1.0.8 条目和五份生成页面。三项中文与 Desktop 的 `releases/1.0.8.json` 逐字一致，旧桌面和插件条目逐项核对一致。66 项官网测试、四语生成与法律页一致性检查通过。
- Ego Lite 回读正式站四语更新页，四页均返回 200，首响应和渲染页面均包含正确版本、日期及三项说明。核对了双端下载入口、键盘切换桌面与插件页签、中文切换至英文，以及错误地址返回 404。本机回执见 `/tmp/chatmemo-website-108-deployment.json` 和 `/tmp/chatmemo-website-108-browser-readback.json`。[官网更新日志](https://chatmemo.ai/zh-CN/updates)

### [8234dfd] — 2026-11-09 09:50:06 UTC+8 · 顶部下载页入口

- 生产运行内容源码 `8234dfdc69420a64210c2541bf9a895cce7aeca5`；Cloudflare Pages production deployment `c2d067d4-adf1-4a70-8873-9b63d4e87329` 于 09:50:06（UTC+8）成功。桌面导航和手机菜单新增指向当前语言下载页的入口，原有桌面端直接下载按钮保留。
- 官网 66 项测试、四语静态生成与法律页一致性检查通过；Ego Lite 正式站回读四语导航，在 1024px 检查间距与文字，并实际从桌面导航和 390px 手机菜单进入中文下载页。UI Lab 的桌面和手机预览及构建通过；手机测试为浏览器模拟。本次没有发布新安装包。

### [db455e2] — 2026-11-08 23:37:08 UTC+8 · 下载页与可靠下载

- 生产运行内容源码 `db455e2e0eee3a17d75f17bf7b2a2f0700313699`，Cloudflare Pages production deployment `ce652365-383a-4bf5-b42a-b5a2ee7e45dd` 于 23:37:08（UTC+8）成功。官网与下载服务的源码分别推送至各自 main，未发布新 App 安装包。
- 首次功能提交 `e45b07ff58d07535fbcb0bf84d139ed75e57f3eb` 的生产部署 `93250ca5-0cc4-4a4d-a95f-c6023b181ab1` 于 23:30:36 成功，但旧服务的 `/download*` 路由拦截了新样式，页面样式异常。修复提交 `ecd17f3d55b6ad70059186dfd5abd736f82ff534` 的部署 `0cf12eed-c907-424d-98ce-e4d5eb072985` 于 23:34:24 成功，资源移至 `/resource/download-page/`。随后发现中立 `/downloads` 也被旧服务拦截，最终提交改用 `/get`；保留旧服务及 `/download/mac` 原行为。
- 66 项官网测试、四语生成一致性、6 个法律页面及 Hero 源码检查通过。正式站回读四语页面、样式和图片；Ego Lite 分别检查桌面与 375px 模拟窗口、两张配图对齐、四语系统选择弹窗、Escape 焦点恢复及 `/get` 语言选择，并打开 Chrome／Edge 官方商店详情页。主域及 www 准备接口的跨域行为通过检查。
- 下载服务运行源码 `942c47dd69afb2597713ecee764ab4a5d7373721`、Worker 版本 `a755977f-8aec-4c10-91db-de79e4764119`。正式 v1.0.7 双端安装包经网关全量下载并核对清单 SHA256；后续版本由发布流程维护镜像。真实设备安装／升级、真实下一版本公开流程与统计 RPC 实际入账未验证；浏览器接管文件后的传输中断不能由网页可靠检测。

### [ea8bc4d] — 2026-11-08 17:43:44 UTC+8 · 官网下载标识跨域

- 生产分支 `main` 的运行内容源码为 `ea8bc4dd6d2879cf23131715524d413c7e100d4d`。Cloudflare Pages production deployment `3eb93ffc-5e3c-484a-8842-989950609866` 于 2026-11-08 17:43:44（UTC+8）成功。
- 正式官网的短期下载标识改由主域和 `www` 共享；预览域仍限定当前主机。已存在的 host-only 标识在原到期前仍可能未识别，禁用 cookie 或不支持 Web Locks 时不推算浏览器人数。
- 发布前隔离工作树的 60 项网站测试、四语生成一致性、6 个法律静态页面及 diff 检查通过。发布后两个正式域名的 `site-nav.js` 均与提交逐字节一致；中文首页返回 200 且引用新版脚本哈希。
- 尚未在正式站用真实浏览器验证 cookie 跨域传递，也未用正式下载 GET 验证统计 RPC 落库；静态资源回读不代表这两项已通过。

### [15eaa80] — 2026-11-07 20:38:11 UTC+8 · 桌面演示玻璃 Tab 顺滑化

- 生产分支 `main` 的运行内容源码为 `15eaa80c1b58442429c1937384e0b1d611b5d8a2`。Cloudflare Pages production deployment `ddd5c982-51fe-48a9-8ab3-b85a5bf4f20c` 于 2026-11-07 20:38:11（UTC+8）成功。四语首页、Hero 入口及新 JS／CSS 共 7 项正式资源与提交逐字节一致，嵌入入口使用 `20261107-desktop-direct-render` 版本参数。
- 原因是官网先把正式 `1120×720` Desktop 组件投射为完整画布，再在桌面 iframe 内整体缩放；玻璃 Tab 因而在带模糊的缩放合成层内移动。当前 640px 及以上 iframe 直接以实际宽高渲染，不再给画布和弹窗增加变换；窄屏仍缩放完整桌面窗口，不修改正式 Desktop 组件、玻璃材质和三 Tab 交互。
- 正式站 1440px 浏览器中，Hero iframe 为 `1022×656`，画布 `transform` 为 `none`；首页、记录、连接连续切换，文档与正文均无横向溢出。390×844 触摸模拟中，画布仍按 `0.302778` 缩放，原型内 Tab 透明触控层为 `132×44` CSS px；三次触摸事件均命中并依次切到首页、记录和连接。
- 发布前 Hero 源码与 14 个来源／42 条对话 fixture 检查通过；官网 59 项测试、四语生成一致性、6 个法律静态页面及 Hero 资源闭包检查通过。构建在隔离工作区读取 Desktop 已提交 `HEAD`，未带入 Desktop 工作区的其他在途改动。
- 触摸证据来自 Ego Lite 的 Android Chrome 触摸模拟，不替代 Android 真机验收；自动化浏览器的帧调度也不作为真实设备达到固定帧率的证明。本机回执为 `/tmp/chatmemo-pill-production-deployments.json`、`/tmp/chatmemo-pill-production-browser.json`、`/tmp/chatmemo-pill-production-mobile-final.json`、`/tmp/chatmemo-pill-prod-assets.MnsprV/` 及对应桌面／手机截图。

### [f55491a] — 2026-11-07 20:03:28 UTC+8 · 手机原型触控纠正

- 生产分支 `main` 的运行内容源码为 `f55491a64dad28896bb602b76cb3e486eb33fbf4`。Cloudflare Pages production deployment `a5d55394-8558-47c4-9df7-efb83182bc8b` 于 2026-11-07 20:03:28（UTC+8）成功。四语首页、Hero 脚本与样式、演示入口和构建 JS／CSS 共 9 项正式资源与提交逐字节一致。Cloudflare Web Analytics 自动注入仍关闭。
- 真机反馈证明前两次浏览器模拟的结论不完整。桌面窗口缩到 390px 后，原型 Tab 约为 11×11 CSS px，续聊入口约 78×13 CSS px。Android Chrome 会显示胶囊按下反馈，但轻微触摸位移可能取消最终 click。旧编排在选页确认前就记录“用户已固定”，因此还会停止自动轮换。
- 本版撤下首页演示下方额外增加的三个可见 Tab。在原型窗口内原控件位置增加透明触控层，三个 Tab 连续区域为 132×44 CSS px，续聊入口高度为 44 CSS px。手机 `touchstart` 直接进入原选页或对比命令，触摸层不产生第二组可见导航。轮播只在正式选页回调完成后固定。
- 正式站浏览器验证通过普通动态设置下首页自动轮到记录、三个 Tab 和续聊入口触摸、3px 横向加 4px 纵向位移后的选页，以及减少动态时停播但手动选页可用。59 项测试、四语与法律静态页一致性和 Hero 源码检查通过。
- 当前机器没有连接 Android 设备。上述触摸证据来自 Android Chrome 触摸模拟，正式 Android Chrome 真机是否恢复由用户设备复核，当前不记为真机通过。本机证据为 `/tmp/chatmemo-mobile-correction-production.json` 和 `/tmp/chatmemo-mobile-correction.png`。

### [298a4dc] — 2026-11-07 19:48:06 UTC+8 · 记录页续聊按钮

- 生产分支 `main` 的运行内容源码为 `298a4dc8151c33b81badc14d4108498dc6ad6189`。Cloudflare Pages production deployment `13af8cc0-308b-4fa5-9ccb-da6f6aab91de` 于 2026-11-07 19:48:06（UTC+8）成功。正式域名回读的四语首页、Hero 脚本和样式、演示入口及其 JS、CSS 和字体共 10 项均与提交逐字节一致。Cloudflare Web Analytics 自动注入仍关闭。
- 发布前 59 项测试、四语与法律静态页一致性和 Hero 源码检查通过。正式站 Android Chrome 触摸模拟点击记录详情底部的「在别的 AI 里接着聊」后打开能力对比。弹窗在 5.1 秒观察期间保持打开、轮播暂停。点击关闭后继续演示，切换 Tab 时关闭弹窗。对比中的展示按钮保持在第一层。桌面键盘 Enter 打开、Escape 关闭并将焦点还给原按钮。
- 正式站冷缓存 390×844 触摸模拟使用下行 1.6 Mbps 和 150 ms 请求延迟。导航后约 1.4 秒可先点选 Tab，约 7.7 秒后演示已应用选择。该计时来自单次浏览器模拟。
- 正式站回归验证默认轮播、两段功能视频的播放与离屏暂停、桌面插件视频及切回演示、中英文各一个地区报价和带官网来源参数的 Mac／Windows 下载入口。手机覆盖使用浏览器模拟。
- 本机证据见 `/tmp/chatmemo-mobile-tabs.OsySwn/` 的 `production-cta.json`、`production-regression.json`、`production-http.json` 和 `cta-deployment.json`。
- 2026-11-07 后续 Android Chrome 真机反馈显示续聊入口仍无法可靠点击；本条只保留当时浏览器模拟事实，纠正见 `f55491a`。

### [1aa6b3c] — 2026-11-07 19:42:52 UTC+8 · 手机演示 Tab 触控修复

- 生产分支 `main` 的运行内容源码为 `1aa6b3ce2cf075edebb9f3ca0e8ac8a1c03fb4ef`。Cloudflare Pages production deployment `827fd0a3-e2c0-4e0b-b7f4-860697c81bd6` 于 2026-11-07 19:42:52（UTC+8）成功。
- 发布前 59 项测试、四语与法律静态页一致性和 Hero 源码检查通过。正式站 390×844 Android Chrome 触摸模拟核对三个新按钮，触控区各高 44 CSS px。暂停演示脚本请求时连续点两个 Tab，恢复请求后打开最后所选页。自动能力对比弹窗打开时可切到「连接」。1440px 下窗口内导航仍可点击。
- 本机证据见 `/tmp/chatmemo-mobile-tabs.OsySwn/` 的 `production-tabs.json` 和 `runtime-deployment.json`。
- 2026-11-07 后续 Android Chrome 真机反馈显示窗口内 Tab 仍无法可靠点击，且额外可见 Tab 偏离原型；本条只保留当时发布事实，纠正见 `f55491a`。

### [df2a6c2] — 2026-11-07 15:46:37 UTC+8：官网样式及首页演示提速

- 生产分支 `main` 的运行内容源码为 `df2a6c27eabcff8216407cf11bcea34ec9155d0a`。Cloudflare Pages production deployment `f12a5ac5-36ea-4471-9fdd-d424d74d5c03` 于 2026-11-07 15:46:37（UTC+8）成功。四类正式营销页面样本、演示入口与共享 CSS 回读均与提交逐字节一致，Cloudflare Web Analytics 自动注入保持关闭。
- 发布前 58 项测试、四语与法律静态页一致性和 Hero 源码检查通过。Ego Lite 正式站冷加载对照使用 390×844 触摸模拟、下行 1.6 Mbps、150 ms 请求延迟及禁用浏览器缓存，首屏显示后滚到演示。中文首页从导航开始到演示可操作由 16.90 秒降到 7.21 和 7.31 秒，发布后两个样本的海报分别在 1.25 和 2.24 秒可见。这是浏览器限速样本。
- 正式站验证通过限速后的三个演示 Tab 触摸切换、默认自动轮播、两段功能视频滚入播放和离屏暂停、桌面插件视频播放和切回桌面演示。三段 MP4 的前 64 KiB 均与发布产物一致，媒体索引在音视频数据之前。
- 中文定价只显示人民币档，英文定价在本次网络出口只显示美元档。移动菜单能打开带 `link=website` 的下载选择页，两平台入口均指向 1.0.7，安装包 URL 的 HEAD 最终返回 200。
- 本机验收数据见 `/tmp/chatmemo-site-speed-prod.hjtwPR/` 的 `before.json`、`after.json`、`throttled-tabs.json`、`verify.json` 和部署及 HTTP 回执。后续文档提交只补发布记录，最新部署身份以 Pages 项目与 Git 历史对账。

### [dbc678d] — 2026-11-07 14:57:41 UTC+8：官网首屏、演示资源和统计隔离

- 生产分支 `main` 的运行内容源码为 `dbc678d1edc7da3bfaaed8d2d8ab8966b2da9e16`。Cloudflare Pages production deployment `f6fa1509-520f-4ce8-aa74-22c197ae05e5` 于 2026-11-07 14:57:41（UTC+8）成功。推送前已在 Cloudflare 禁用 `chatmemo.ai` 的 Web Analytics 自动注入。API 回读确认规则关闭，Pages 项目无额外统计标签。
- 57 项测试、四语和法律静态页一致性、Hero 源码检查通过。正式域名回读的中立首页、中文首页、英文定价、演示 iframe 和 WebP 海报与发布源码逐字节一致。
- 正式浏览器抽查中立首页跳转后的中文首页、中文欢迎页、中文更新页及中英文定价。每页在 `load` 后各请求一次 GA4 SDK，浏览器各发出一次 `page_view`。样本均无 Cloudflare beacon，法律页和演示页没有统计请求。本机至 Google 收集端连接未收到成功回执，尚未核验 GA4 后台入账。
- 正式域名故障注入让 GA4 SDK 请求持续挂起，中文入口正常跳转并保留来源参数和锚点，人民币和美元报价、移动导航、带 `link=website` 的下载选择页、演示自动轮播、三个 Tab 及能力弹窗均通过。Mac 和 Windows 下载入口指向 1.0.7，跟随安装包地址的 HEAD 最终均返回 200。
- 本机回执在 `/tmp/chatmemo-website-perf-release.s0ZoAJ/` 的 `runtime-deployment.json`、`traffic.json`、`fault.json` 和 `download-head.json`。后续回执提交只补文档，Cloudflare 最新部署身份由 Pages 项目与 Git 历史对账。

### [f0251fb] — 2026-11-07 13:49:35 UTC+8：Desktop 1.0.7 四语说明

- 产品公开依据：[Desktop v1.0.7](https://github.com/eze-is/chatmemo-desktop-releases/releases/tag/v1.0.7)，实际公开时间 2026-11-07 13:48:27（UTC+8）；本官网版本与 App 包版本、发布时间分别记录。
- 官网源码：`f0251fb2c739058027f5569969d687766835fb0a`；Pages production deployment `c798ce06-fd19-402b-9554-18685e57b3d2` 于 2026-11-07 13:49:35（UTC+8）成功。
- 范围仅为 `desktopUpdates` 新条目及五份生成更新页。五项中文逐字取自 Desktop `releases/1.0.7.json`，英／日／西语经独立审阅；旧桌面与插件条目逐项比对保持。未修改定价、宣传资源或下载链接。
- 55 项测试、i18n 生成一致性及 diff 检查通过。正式浏览器回读四语版本、实际日期和五项内容，并通过页面 DOM 点击事件核对双 Tab 切换与返回；Desktop 共两条记录，插件保留 20 条且最新仍为 v2.0.0。Ego 跨导航的指针点击有未触发情况，本轮不将 DOM 事件验收称为物理键鼠验收；此次官网验收也不替代 App 安装／升级或插件商店验收。
- 本机回执：`/tmp/chatmemo-website-107-content-deployment.json`、`/tmp/chatmemo-website-107-browser-readback.json`。本文及 Changelog 的后续记录提交仅追加发布事实，页面运行内容仍为上述 SHA；文档提交对应的 Pages deployment 由下方项目部署列表核对，不反复修改本文以记录自身部署。

### [2ba8d11] — 2026-11-07 13:02:16 UTC+8：双 Tab 更新记录

- 环境：production；Pages 项目 `chat-memo-website`，生产分支 `main`。
- 源码：`2ba8d110f86911e99e46fc9d4bfff5d11303e9d1`。
- Deployment：`b892a5ff-f609-4833-aa11-0ac0ccdce48c`，2026-11-07 13:02:16（UTC+8）部署成功。2026-11-07 本轮流程检查通过 Cloudflare 只读管理接口再次核对 canonical production 与源码匹配。
- 既有验收：55 项测试、i18n / 法律生成检查，四语及窄宽屏、Tab / 键盘 / 历史导航与无 JavaScript 正文检查。原基线证据入口为 Desktop 仓 `docs/tasks/RELEASE-1.0.7-BASELINE.md`；本机回执 `~/Documents/Eze/Archive/Projects/ChatMemo/source-baseline-20261107/final-verification.json`。
- 本轮新增检查仅确认 Git 与云端部署身份；直接 HTTP 读取遇 403，未重复浏览器页面验收，不据此宣称页面异常或新增页面验收通过。
- 该版本官网展示 Desktop 1.0.6；当时 1.0.7 尚未加入。浏览器插件记录保留原内容，不将这次官网部署视为新的插件发布。

客服邮件及法律文档的此前生产版本为 `7b1fe56`，Pages deployment `a1918413-3948-4059-8858-ef1fa18d5cd9`，实际成功时间为 2026-11-07 11:04:17（UTC+8）；详细证据见 [DESKTOP-LEGAL.md](DESKTOP-LEGAL.md#2026-11-07正式客服邮件迁移)。

本轮流程文档提交不改变页面 HTML、脚本、样式或更新数据。上述条目记录页面运行内容的发布时间，不等同于文档提交后的最新 Pages deployment；后续部署身份以 [Cloudflare Pages 项目部署列表](https://dash.cloudflare.com/008df998c4e05d9ba380e310c79810c4/pages/view/chat-memo-website) 和 [Git 提交记录](https://github.com/eze-is/chat-memo-website/commits/main/) 对账。
