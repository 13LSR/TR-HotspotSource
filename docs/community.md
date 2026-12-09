# 社区音量：Bright Data 官方 X 动态

聚合 AI 组织、模型及产品的官方发布账号。统一清单在 `shared/community.ts`，前后端共用；目前覆盖 46 个模型组织/发布源、25 个产品发布源，共 71 个分类条目，按账号忽略大小写去重后采集 67 个 X 账号（包含参考帖作者 @nvidia）。同一账号归属多个分类时只抓取、缓存和翻译一次。

## 展示与采集范围

- 显示头像、名称、账号、正文、发布时间、点赞、转发及原帖链接。缺失统计显示「—」。
- 每轮每个账号最多采样 1 条，合并此前内容，显示最近 72 小时内最新 240 条。不是全量推文流，也不按互动热度排序；上游返回的第一条不保证一定是最新帖。
- 每轮完成后至少间隔 24 小时，由下次访问触发；没有访问就不采集，不含 Cron。
- 不采集转帖。从主页发现帖子，再按需补取正文；只接受白名单账号的 X/Twitter 帖子 URL，正文按纯文本渲染。
- 复用中文翻译缓存和原文切换。正文超过 1500 字符或已含中文时保留原文；作者及统计不翻译。翻译服务有单独的预算。
- 失败保留缓存和原更新时间，旧缓存会显示提示。部分账号失败仍发布成功结果。

## 分类与完整账号清单

栏目内提供「模型 / 产品 / 其他动态」切换。模型按发布组织的美国、中国、其他地区分组；尚未维护地区的发布源也归入「其他」。产品按推文中提到的 AI 编程/Agent、多模态、音频/音乐、模型平台/生态等方向分组。完整采集发布源清单仅保留在本项目文档中，卡片不展示清单；清单中的账号领域不等于推文主题。

分类依据是每条推文的原文，规则在 `shared/community-topics.ts`。参考 `ai-daily-briefing` 的 `briefing.py` 中 `_looks_like_model_release` / `_looks_like_product_update`：先识别动态内容与发布/更新动作，再分配地区和产品方向。模型动态涵盖发布、能力升级、定价、API 开放、弃用等，不只限于首次发布；同时覆盖语言、3D、图像、视频、语音等模型。按句判断模型发布和产品发布，产品使用已有模型不等于发布模型，模型公告附带 Studio/API 体验入口也不等于发布产品。比如华为云 Agentic Cloud 产品组合进入「产品」，不会因为账号在华为盘古的采集清单中就进入「模型」；OpenAI 的 Codex 应用公告也进入「产品」。例如 `Hy3D PolyGen 3.0 is live, in Pro and flash` 进入「模型 / 中国」，即使后文给出 Tencent Hy 3D Studio 和 API 入口；桌面应用接入 Hy3D 则进入「产品」。有明确模型能力讨论、产品使用入口、产品合作或平台用量数据的内容，也按主题归类，不要求必须发布新品。纯活动邀约、泛泛观点、正文信息不足的内容进入「其他动态 / 其它」，明确同时发布模型和产品的内容进入其中的「模型与产品综合发布」。

参考项目的自动收集阶段也使用关键词/事件规则，其日报工作流另外由 Codex 做编辑筛选。本项目采用本地文本规则，并未接入那一步语义编辑；未知模型名且缺少模型特征、复杂混合公告等仍可能漏判，不能保证所有推文都识别准确。规则不调用额外 API、不消耗翻译 token；直接对已有缓存原文分类，切换中文/原文不会改变分类。每条推文只属于一个主栏目，产品可属于多个方向，因此主栏目计数可相加，产品方向计数可能重叠。

### 本地缓存整批复核（2026-12-09）

本次逐条检查 54 条缓存原文，包含原先全部 34 条「其他动态」，并将全批原文与预期分类保存为回归样本：

| 主栏目 | 修正前 | 修正后 |
| --- | ---: | ---: |
| 模型 | 8 | 12 |
| 产品 | 12 | 28 |
| 其他动态 | 34 | 14 |

首轮修正 19 条：从「其他动态」移入模型 3 条、产品 14 条；另将一条展会日程和一条玩笑提问移回「其他动态」。新增识别覆盖 S3-Avatar、Muse Ember、Hy4 flash 的模型能力，以及产品接入模型、功能升级、API 平台与硬件产品。正文中的明确产品账号（如 @GeminiApp）保留为内容线索，作者账号仍不决定主题。展会日程中提及模型名称不能单独视为模型发布。

再次逐条复核首轮剩余的 19 条，另将 2 条移入模型、3 条移入产品：

| 原帖 ID / 账号 | 分类 | 原文依据 |
| --- | --- | --- |
| 2130560696266211422 / @Baidu_Inc | 产品 | 明确 Baidu AI Cloud 云产品合作，产品动态不限于功能发布 |
| 2130478154963992655 / @OpenBMB | 模型 | 正文明确讨论小模型在资源有限行业的作用，另附活动邀约 |
| 2130357485814866228 / @LumaLabsAI | 产品 | 正文明确引导使用 Luma，产品指代清楚 |
| 2130109459586547816 / @NVIDIAAI | 模型 | 正文具体描述开放模型的试验、微调和本地运行能力 |
| 2130040419996340275 / @OpenRouter | 产品 | 正文给出 OpenRouter 平台 token 用量份额变化，另附直播邀约 |

仍保留在「其他动态 / 其它」的 14 条如下。理由仅依据已缓存正文，未补抓链接或推文上下文；短回复有足够上下文后可能重新分类。

| 原帖 ID / 账号 | 保留理由 |
| --- | --- |
| 2130564119715856493 / @Kling_ai | 创作挑战预告，没有模型能力或产品功能信息 |
| 2130429245608599986 / @togethercompute | 展会日程列举 Nemotron 等议题，没有模型发布 |
| 2130419623757496408 / @IBMResearch | 人物纪念 |
| 2130419013385908339 / @PrimeIntellect | 开放超级智能观点，没有具体模型或产品 |
| 2130414751377170714 / @awscloud | 体育互动回复 |
| 2130413086062346464 / @cohere | 仅链接引导，正文不足以识别指代 |
| 2130380804639375667 / @AnthropicAI | 天体发现的后续说明，没有模型或产品信息 |
| 2130059797835776248 / @awscloud | re:Invent 活动报名 |
| 2130050593519784115 / @togethercompute | 展会讲座日程 |
| 2130029641360392583 / @AdobeFirefly | 咖啡因玩笑提问，没有实际产品能力更新 |
| 2130014554193027311 / @SalesforceDevs | 工作坊及挑战赛报名，产品名只是活动内容 |
| 2130004887278624796 / @IBMResearch | 量子安全话题讨论邀约，没有具体产品发布 |
| 2129989597614510302 / @nvidia | 人物采访，开放模型只是话题 |
| 2129970329221222599 / @runwayml | 仅 Try it now，正文不足以识别指代 |

回归样本位于 `shared/fixtures/community-topics-cache.json`，仅含公开原文、账号、预期分类与复核理由；测试位于 `shared/community-topics.test.ts`。此次复核读取本地缓存，不发起采集或翻译调用。上述数量是本批快照的审核结果，并非未来动态的固定数量。

### 模型

| 区域 | 组织 / 发布源 | X 账号 | 说明 |
| --- | --- | --- | --- |
| 美国 | OpenAI | [@OpenAI](https://x.com/OpenAI) | — |
| 美国 | Anthropic / Claude | [@AnthropicAI](https://x.com/AnthropicAI)、[@claudeai](https://x.com/claudeai) | — |
| 美国 | Google DeepMind | [@GoogleDeepMind](https://x.com/GoogleDeepMind) | — |
| 美国 | Meta AI / Llama | [@AIatMeta](https://x.com/AIatMeta) | — |
| 美国 | xAI / Grok | [@SpaceXAI](https://x.com/SpaceXAI)、[@grok](https://x.com/grok) | — |
| 美国 | Microsoft AI / Phi | [@MicrosoftAI](https://x.com/MicrosoftAI) | — |
| 美国 | NVIDIA | [@NVIDIAAI](https://x.com/NVIDIAAI)、[@nvidia](https://x.com/nvidia) | — |
| 美国 | Ai2 | [@allen_ai](https://x.com/allen_ai) | — |
| 美国 | Amazon Nova | [@AWSCloud](https://x.com/AWSCloud) | — |
| 美国 | Perplexity | [@perplexity_ai](https://x.com/perplexity_ai) | — |
| 美国 | IBM Granite | [@IBMResearch](https://x.com/IBMResearch) | — |
| 美国 | Salesforce | [@SalesforceDevs](https://x.com/SalesforceDevs) | — |
| 美国 | Snowflake | [@SnowflakeDB](https://x.com/SnowflakeDB) | — |
| 美国 | Liquid AI | [@LiquidAI](https://x.com/LiquidAI) | — |
| 美国 | Nous Research | [@NousResearch](https://x.com/NousResearch) | — |
| 美国 | Cerebras | [@Cerebras](https://x.com/Cerebras) | — |
| 美国 | Prime Intellect | [@PrimeIntellect](https://x.com/PrimeIntellect) | — |
| 美国 | Inception | [@_inception_ai](https://x.com/_inception_ai) | — |
| 美国 | Stability AI | [@StabilityAI](https://x.com/StabilityAI) | — |
| 美国 | Black Forest Labs | [@bfl_ai](https://x.com/bfl_ai) | — |
| 中国 | Qwen | [@Alibaba_Qwen](https://x.com/Alibaba_Qwen) | — |
| 中国 | DeepSeek | [@deepseek_ai](https://x.com/deepseek_ai) | — |
| 中国 | Z.ai / GLM | [@Zai_org](https://x.com/Zai_org) | — |
| 中国 | Kimi | [@Kimi_Moonshot](https://x.com/Kimi_Moonshot) | — |
| 中国 | MiniMax | [@MiniMax_AI](https://x.com/MiniMax_AI) | — |
| 中国 | 腾讯混元 | [@TencentHunyuan](https://x.com/TencentHunyuan) | — |
| 中国 | 字节 Seed | [@ByteDanceSeed](https://x.com/ByteDanceSeed) | — |
| 中国 | 阶跃星辰 | [@StepFun_ai](https://x.com/StepFun_ai) | — |
| 中国 | 百川 | [@BaichuanAI](https://x.com/BaichuanAI) | — |
| 中国 | 01.AI | [@01AI_Yi](https://x.com/01AI_Yi) | — |
| 中国 | 小米 MiMo | [@XiaomiMiMo](https://x.com/XiaomiMiMo) | — |
| 中国 | InternLM | [@intern_lm](https://x.com/intern_lm) | — |
| 中国 | 百度文心 | [@Baidu_Inc](https://x.com/Baidu_Inc) | — |
| 中国 | 华为盘古 | [@HuaweiCloud1](https://x.com/HuaweiCloud1) | — |
| 中国 | 讯飞星火 | [@iflytek1999](https://x.com/iflytek1999) | 讯飞企业官方账号 |
| 中国 | 商汤日日新 | [@SenseTimeGroup](https://x.com/SenseTimeGroup) | — |
| 中国 | 美团 LongCat | [@Meituan_LongCat](https://x.com/Meituan_LongCat) | — |
| 中国 | 快手 Kolors | [@Kwai_Kolors](https://x.com/Kwai_Kolors) | — |
| 中国 | OpenBMB / MiniCPM | [@OpenBMB](https://x.com/OpenBMB) | — |
| 中国 | OpenGVLab / InternVL | [@opengvlab](https://x.com/opengvlab) | — |
| 中国 | BAAI | [@BAAIBeijing](https://x.com/BAAIBeijing) | — |
| 中国 | Ant Ling | [@AntLingAGI](https://x.com/AntLingAGI) | — |
| 中国 | Wan | [@Alibaba_Wan](https://x.com/Alibaba_Wan) | 官方 GitHub 仍链接该账号 |
| 中国 | Skywork | [@Skywork_ai](https://x.com/Skywork_ai) | — |
| 其他 | Mistral AI | [@MistralAI](https://x.com/MistralAI) | — |
| 其他 | Cohere Labs | [@cohere](https://x.com/cohere) | — |

### 产品

| 产品方向 | 组织 / 发布源 | X 账号 | 说明 |
| --- | --- | --- | --- |
| AI 编程/Agent | Claude Code | [@claudeai](https://x.com/claudeai) | — |
| AI 编程/Agent | OpenAI Codex | [@OpenAI](https://x.com/OpenAI) | — |
| AI 编程/Agent | Cursor | [@cursor_ai](https://x.com/cursor_ai) | — |
| AI 编程/Agent | GitHub Copilot | [@GitHubCopilot](https://x.com/GitHubCopilot) | — |
| AI 编程/Agent | Cognition / Devin | [@cognition_labs](https://x.com/cognition_labs) | — |
| AI 编程/Agent | Replit | [@Replit](https://x.com/Replit) | — |
| AI 编程/Agent | Manus | [@ManusAI](https://x.com/ManusAI) | — |
| 多模态 | Runway | [@runwayml](https://x.com/runwayml) | — |
| 多模态 | Stability AI | [@StabilityAI](https://x.com/StabilityAI) | — |
| 多模态 | Black Forest Labs / FLUX | [@bfl_ai](https://x.com/bfl_ai) | — |
| 多模态 | Midjourney | [@midjourney](https://x.com/midjourney) | — |
| 多模态 | Ideogram | [@ideogram_ai](https://x.com/ideogram_ai) | — |
| 多模态 | Luma | [@LumaLabsAI](https://x.com/LumaLabsAI) | — |
| 多模态 | Pika | [@pika_labs](https://x.com/pika_labs) | — |
| 多模态 | Adobe Firefly | [@AdobeFirefly](https://x.com/AdobeFirefly) | — |
| 多模态 | Kling | [@Kling_ai](https://x.com/Kling_ai) | — |
| 多模态 | Vidu | [@ViduAI_official](https://x.com/ViduAI_official) | — |
| 多模态 | Wan | [@Alibaba_Wan](https://x.com/Alibaba_Wan) | 官方 GitHub 仍链接该账号 |
| 音频/音乐 | ElevenLabs | [@ElevenLabs](https://x.com/ElevenLabs) | — |
| 音频/音乐 | Suno | [@suno_ai_](https://x.com/suno_ai_) | — |
| 模型平台/生态 | Hugging Face | [@huggingface](https://x.com/huggingface) | — |
| 模型平台/生态 | OpenRouter | [@OpenRouter](https://x.com/OpenRouter) | — |
| 模型平台/生态 | Together AI | [@togethercompute](https://x.com/togethercompute) | — |
| 模型平台/生态 | Snowflake Cortex | [@SnowflakeDB](https://x.com/SnowflakeDB) | — |
| 模型平台/生态 | Salesforce AI | [@SalesforceDevs](https://x.com/SalesforceDevs) | — |

此次补齐小米 MiMo、InternLM、讯飞、Kolors、OpenGVLab 的账号。核对入口分别为 [XiaomiMiMo](https://github.com/XiaomiMiMo)、[InternLM](https://github.com/InternLM)、[讯飞英文官网](https://www.iflytek.com/en/)、[Kwai-Kolors](https://huggingface.co/Kwai-Kolors)、[OpenGVLab](https://github.com/OpenGVLab) 的官方社交链接。讯飞使用企业官方账号，不宣称是星火专属账号。账号名称可能变更，保留无法核实项的说明。

## 配置

普通开发使用被 Git 忽略的 `.env.server`；Wrangler Pages 本地预览使用 `.dev.vars`。不要提交真实密钥。

```dotenv
ENABLE_CACHE=true
INIT_TABLE=true
BRIGHTDATA_API_KEY=
BRIGHTDATA_BILLING_API_KEY=
BRIGHTDATA_MONTHLY_RECORDS=0
```

1. 在 Bright Data 控制台确认账号实际享有免费套餐，创建可调用 Scraper API 的密钥，填入 BRIGHTDATA_API_KEY。
2. 提交前调用 GET /trials/free_tier 读取免费余额。密钥需要 billing.read 权限（参见官方 Admin/Finance 权限说明）；也可提供单独的 BRIGHTDATA_BILLING_API_KEY，留空则使用主密钥。无法确认免费额度时不会提交采集任务。
3. Cloudflare Pages 配置同名运行时 Secret；D1 绑定 NEWSNOW_DB，ENABLE_CACHE=true。本地配置文件不会上传到 Pages。
4. 首次 INIT_TABLE=true，访问一次栏目创建 community_brightdata 表，再按原有部署流程设置 INIT_TABLE=false。
5. 修改本地配置后重启服务。密钥只用于服务端请求。

月预算允许 0–4000 的整数，默认 0，停止新提交；非法配置也按 0 处理。确认账户免费资格及服务商硬性消费上限后，可显式设置为 4000 启用采集。已提交任务仍可查询和完成。

预算为 0 时显示「尚未启用自动抓取」，不会调用 Bright Data 检查账户或提交新任务；这不代表账户已激活或免费额度已用完。正数预算不足以提交下一批时才显示月度预算不足的提示。

## 免费额度的实际含义

官方免费套餐说明：符合资格的账号每月可有 5,000 credits，跨产品共用，月初重置；Scraper 按返回记录扣减，不按 HTTP 请求次数。账号资格、实际消耗和套餐变化以控制台为准。免费额度耗尽后可能继续消耗余额或产生欠费，平台默认行为不能保证零成本。

每次提交前检查 is_enabled 和 left_credits，保留至少 100 credits 余量，D1 持久化本项目预算。主页发现和正文补抓分别预留；按最坏两阶段估算，每天每账号最多预留 2 条。POST 前先保存预算，失败不退还，UTC 月份变更后重置。num_of_posts 和 limit_per_input 均限制为 1；实际返回超过预期则暂停后续提交。

这些保护不是供应商账单的硬上限：其他应用可能同时消耗同一账号额度，上游也可能改变计费规则。建议专用账号/密钥并开启控制台可用的消费限制。若严格要求绝无费用，请先确认供应商账户级硬停机制，确认前保持 BRIGHTDATA_MONTHLY_RECORDS=0。

## 异步流程与恢复

D1 原子锁防止访客并发重复提交；提交前保存预算和“不确定”状态。POST 超时或缺少 snapshot_id 不自动重发。每次请求只推进一步，不在 Pages 中长时间等待。浏览器前台最多自动检查 20 次，后台标签停止轮询；长任务稍后可手动刷新继续查询。

接口失败通常退避 15 分钟；明确失败/取消的任务 24 小时后才能再提交。运行超过 6 小时、提交结果不确定或返回数量超出预期时停止自动提交。

人工恢复步骤：

1. 先设置 BRIGHTDATA_MONTHLY_RECORDS=0，备份 community_brightdata 表 id=main 的 state JSON。
2. 在控制台核对原任务及用量。不要删除该行或清空 used，否则会丢失月预算。
3. 找到原任务时保留 month、used、items、updated、limit、pending、errors、diagnostics、started；snapshot 改为原任务 ID，phase 恢复为对应 discover 或 collect，nextAt=0。确认没有请求执行后更新该行，owner 清空、lease_until=0。刷新只查询原任务。
4. 只有确认原任务不会继续执行且没有待恢复输出时，才将 phase 设为 idle、nextAt 设为至少当前时间加 24 小时；仍保留月预算及缓存。核对费用后再恢复非零预算。

不要把查询失败当成创建新任务的理由。

## 2026-12-08 采集异常核对

已保存快照的采集窗口为 2026-12-05 至 2026-12-08。旧提示把 26 条错误行全部称为“未能取得正文”，实际包括：

- 24 条：上游返回 `No public posts were found in the profile for the specified period.`，表示采集器在该窗口未找到公开帖子，不能据此判断用户名错误，也不能证明账号确实没有发帖。
- 2 条：上游页面返回 404，涉及 @cursor_ai 和 @Alibaba_Wan。

[Cursor 官网](https://cursor.com) 的社交链接仍指向 @cursor_ai，因此保留该账号，单次采集 404 不足以证明它已改名。[Wan 官方 GitHub](https://github.com/Wan-Video) 也仍链接 @Alibaba_Wan。直接访问两个 X 主页受工具访问限制，无法据此确认具体 404 成因；两者均保留官方指向的用户名，不能把采集器的单次 404 当成账号改名。

这轮返回 60 行，其中 34 行有正文，9 条转帖按规则排除，25 条进入展示。旧批次原计划 62 个账号，未返回行不能当成成功。两个错误类型都使用 `dead_page` 错误码，因此代码结合错误正文区分原因，并把账号和原因保存在 D1 的 `state.diagnostics`，不在榜单显示旧的失败数量提示。此前缓存的同一提示也会被过滤。

后续仍按每日采样节奏处理，未为排查额外提交付费采集。新增账号等待下一轮采样；扩大展示上限与翻译候选范围不改变每日预算、单批翻译限制和失败退避。

## 验证边界

自动测试使用内存 SQLite 和模拟接口。未配置真实密钥时页面展示配置提示，不生成虚构推文。实际账号权限、上游排序、日期边界及真实计费须配置后联调。

官方依据（核对日期：2026-12-08）：

- [中文入口](https://docs.brightdata.com/cn/introduction)
- [免费套餐](https://docs.brightdata.com/general/account/billing-and-pricing/free-tier)
- [读取免费额度](https://docs.brightdata.com/api-reference/account-management-api/Get_free_tier_credits)
- [异步采集](https://docs.brightdata.com/api-reference/rest-api/scraper/asynchronous-requests)
- [X 帖子字段与采集方式](https://docs.brightdata.com/scrapers/gd_lwxkxvnf1cynvib9co.json)
