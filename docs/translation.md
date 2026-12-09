# 中文翻译：Index-Translate

Show HN、Product Hunt、GitHub 热榜和社区音量支持中文优先显示，卡片上有「查看原文 / 查看中文」按钮。选择保存在当前浏览器，并在这四个栏目间共享。

## 本地启用

普通开发使用 `.env.server`；Wrangler Pages 预览使用 `.dev.vars`。在对应文件中加入：

```dotenv
ENABLE_CACHE=true
INIT_TABLE=true
TRANSLATION_ENABLED=true
TRANSLATION_BASE_URL=https://index-translate.bilibili.com/v1
TRANSLATION_API_KEY=empty
TRANSLATION_MODEL=index-mt-9b
TRANSLATION_VERSION=zh-CN-v1
TRANSLATION_DAILY_REQUESTS=200
TRANSLATION_DAILY_CHARACTERS=100000
TRANSLATION_BATCH_SIZE=4
```

修改后重启开发/预览服务。两个本地配置文件均被 Git 忽略，不能提交真实密钥。未配置 `TRANSLATION_ENABLED=true` 时翻译关闭，榜单仍可正常加载。

以上接口来自用户提供的 Index-Translate 社区文章，使用 `POST /v1/chat/completions`、`Bearer empty`、`index-mt-9b`，并设置 `chat_template_kwargs.enable_thinking=false`。这里调用的是远程模型服务，并没有在 Cloudflare 里运行模型权重。服务的长期可用性和额度由提供方决定；示例配置不代表无限免费承诺。可通过服务端变量更换兼容接口、模型和密钥。

## 配置参考

以下变量仅用于服务端；除启用开关外，翻译变量均可省略以使用默认值。

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `TRANSLATION_ENABLED` | `false` | 仅设为 `true` 时启用翻译查询与后台任务 |
| `TRANSLATION_BASE_URL` | `https://index-translate.bilibili.com/v1` | 兼容 Chat Completions 的接口根地址，包含 `/v1`，不含 `/chat/completions` |
| `TRANSLATION_API_KEY` | `empty` | 作为 Bearer 凭据发送；更换服务时填写对应密钥 |
| `TRANSLATION_MODEL` | `index-mt-9b` | 模型名称 |
| `TRANSLATION_VERSION` | `zh-CN-v1` | 翻译策略版本；修改提示词后递增，以生成新的缓存键 |
| `TRANSLATION_DAILY_REQUESTS` | `200` | 全站每日调用尝试数，上限 2000；0 停止新增调用 |
| `TRANSLATION_DAILY_CHARACTERS` | `100000` | 全站每日原文字符预算，上限 1000000；0 停止新增调用 |
| `TRANSLATION_BATCH_SIZE` | `4` | 每批并行处理的文本数，范围 1–4 |

`ENABLE_CACHE=true` 是翻译的前提，因为翻译接口只读取来源缓存。`INIT_TABLE=true` 用于首次启用或升级后的建表，确认完成后可以关闭。翻译开关关闭后不再读取译文；若只想停止新调用并继续显示已有译文，应将每日预算设为 0。

## Cloudflare Pages + D1

1. 保持项目现有的 Pages 构建方式和 D1 绑定 **NEWSNOW_DB**，开启 `nodejs_compat`。
2. 在 Pages 项目的生产/预览环境分别添加以上运行时变量；真实 `TRANSLATION_API_KEY` 应作为密钥保存。不要加前端变量前缀，不要在浏览器里调用翻译提供方。
3. 首次使用设置 `INIT_TABLE=true`。首次中文列表请求会创建 `translations`、`translation_budget`、`translation_lock` 表及索引。旧部署也需要初始化新增表；只访问首页不保证这些表已创建。
4. 确认新增表及已有缓存/用户表完成初始化后，可将 `INIT_TABLE=false`，减少每次请求的建表检查。没有表时自动保留原文，不会阻塞榜单。
5. 本地 `.dev.vars` 不会同步到线上。没有有效 D1 绑定、关闭来源缓存或翻译接口不可用时，都显示原文。

不需要 Cron Worker。中文模式的访客请求只读取本地缓存并安排有限后台任务，Cloudflare 使用 `waitUntil` 执行。本方案会消耗 Pages Functions 请求和 D1 读写额度；翻译预算不等于平台总额度保证。

升级已有部署时，无需清空原有来源缓存或用户表。新增表采用独立表名，可重复初始化。回退时设置 `TRANSLATION_ENABLED=false` 并重新部署即可恢复原文展示，已有译文可保留供下次启用。

## 数据与调用策略

- 抓取接口仍返回原文。页面先呈现榜单，再独立请求 `/api/translate` 获取缓存译文；新译文完成后页面刷新对应文字。
- 只处理这四个数据源服务端缓存里的文字，接口不接受任意客户端文本。每个来源最多处理前 30 条、单段不超过 1500 字符，已包含中文的段落跳过。
- Product Hunt 产品名、GitHub 仓库名保持原文，翻译简介。Show HN 已拆分的产品名保持原文，翻译简介；未拆分的句子标题按整句翻译。社区音量翻译推文正文，作者及账号保持原文。产品描述中的品牌名、专有名词由提示词要求保留；代码片段、URL、版本号会额外占位保护，无法保证模型对所有品牌都准确识别。
- 缓存键包括原文、目标语言、翻译版本、模型及接口地址。计数、日期、排名不进入缓存键；相同原文可跨来源复用。调整提示词后应提高 `TRANSLATION_VERSION`，旧译文会自然失效。
- 全站共享 D1 原子锁，每批最多 4 段并行，每段最多一次请求。单次超时 8 秒，无即时重试；失败从 15 分钟开始指数退避，最长 24 小时。租约 45 秒，进程中断后可恢复。
- 默认全站每日最多 200 次 API 尝试、100000 个原文字符；按 **UTC 日期**重置（北京时间 08:00）。这是调用次数和字符预算，**不是精确 token 预算**；失败调用和已预留但未完成的批次也计入预算。任一预算设为 0 可停止新增调用，缓存译文仍可用。
- 每次完成批次最多清理 100 条超过 90 天的缓存，预算记录保留约 7 天。
- 页面仅在任务待处理时每 15 秒检查，单个挂载的查询最多约 20 次，后台标签页停止定时轮询。失败/预算耗尽停止轮询，之后刷新页面可重新检查；服务端仍严格执行预算和退避。
- 原文模式不再发起新的翻译查询；已经被服务端接受的后台批次、其他访客触发的翻译仍可能继续。切回中文可复用已有译文。

## 验收与排查

1. 开启翻译后打开这四个栏目：原文立即出现，随后简介逐步变为中文，名称、头像、票数、日期保持原来的数据。
2. 点击「查看原文」应即时恢复原文，重新打开页面仍记住该选择；点击「查看中文」恢复缓存译文。
3. 只改变 Star 等指标不会增加翻译调用；改变原文/翻译版本才会产生新的缓存键。
4. 模型失败、断网或预算用完时查看提示；榜单应继续可用。控制台日志只记录简短的回退状态，不打印密钥或文章正文。

翻译专项测试：`pnpm exec vitest run server/translation/translation.test.ts`。覆盖真实 SQLite 的缓存、并发租约、预算、退避、保护字段及服务响应校验。

本次功能验证（2026-12-08）：

- 全量单元测试 12 个文件、124 项通过，其中翻译专项 18 项。
- 翻译相关代码 ESLint 检查和 Cloudflare 构建通过。
- 本地 Wrangler Pages + D1 预览已验证三个来源的真实译文与缓存写入；重复请求 GitHub 的别名和正式来源 ID，预算保持不变。
- 非支持来源返回 400，跨来源 Origin 请求返回 403。
- 全量类型检查仍有两个已有错误：`server/sources/nowcoder.ts` 的可选字段类型，以及 `src/components/common/toast.tsx` 的 `useRef` 参数。这些不属于本次翻译功能的修改范围。

以上验证不等于线上部署或视觉验收。部署后仍需按上述步骤检查生产环境的绑定、变量和翻译效果。
