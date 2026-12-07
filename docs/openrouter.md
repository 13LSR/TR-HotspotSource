# OpenRouter 数据源与 Cloudflare Pages + D1 部署

本次新增两个科技类数据源，可在来源菜单搜索 OpenRouter 后添加：

- `openrouter-ranking`：模型排名，按 OpenRouter 日榜的真实 token 用量取前 20 名，支持模型与开发方汇总视图。
- `openrouter-latest`：模型上线，最近 72 小时内上架的模型，展示名称、输入/输出价格及北京时间上架日期。

不需要 OpenRouter API Key，不调用付费推理接口，不新增数据库表或依赖。

## 统计口径

排名请求使用 `view=day`、`metric=tokens_excl_byok`，不包含 BYOK（用户自带提供商密钥）的用量。日榜时间范围由 OpenRouter 定义，本项目没有自行重算滚动 24 小时统计。

同一 `model_permaslug` 的不同调用变体合并后排序。模型份额为该模型用量除以接口返回的全榜总用量；提供商汇总份额为该开发方的上榜模型用量除以前 20 名总用量。这里“提供商”指模型开发方（例如 OpenAI、Anthropic），由模型命名空间识别，不能视为推理托管服务商份额。

名次变化由本项目保存的相邻日快照计算，不使用上游 `change` 字段（该字段不是名次差）。首次加载显示“暂无对比”；上一个快照距本次 24–48 小时才可比较；上次未进入前 20 名的模型显示“新入榜”。超过 48 小时未更新时不展示误导性的昨日变化。

模型上线使用模型目录的 `created`（加入 OpenRouter 的 Unix 秒时间戳），筛选请求时刻之前的最近 72 小时，按上架时间倒序。它不代表模型开发方首次发布的日期。价格取目录的 `pricing.prompt` 和 `pricing.completion`，转换为美元/百万 tokens；零价格显示“免费”，缺失或动态价格显示“未提供 / 动态定价”。缓存、图片、音频等其他费用以模型详情页为准。

## 更新与缓存

使用现有 D1 `cache` 表：`id`、`updated`、`data`，无需迁移。

- 排名缓存 24 小时，模型上线缓存 1 小时。
- 到期后的访问或刷新请求才触发抓取；没有后台定时任务，也没有新增客户端轮询。浏览器页面长期保持打开时可手动刷新。
- 正常请求命中缓存不重复调用 OpenRouter；“近期没有新模型”的合法空结果也缓存。
- 上游超时、格式变化或异常空榜保留旧快照，界面标注过期缓存。
- 前端对旧的上线列表再次执行 72 小时过滤，避免把过期模型继续显示为新上架。
- 使用缓存中的真实更新时间，批量读取缓存不会把旧数据伪装成新抓取结果。

这是面向低频刷新、复用缓存的接入方式；全站仍有其他数据源和用户请求，实际 Cloudflare 用量需在控制台观察。高并发下同时出现的首次请求/过期请求尚无跨实例互斥，可能重复抓取。

## 数据流与代码位置

```text
shared/pre-sources.ts → scripts/source.ts → shared/sources.json
                                                ↓
浏览器 Card → /api/s?id=... → D1 缓存 → server/getters.ts
                                                ↓
                       server/sources/openrouter/index.ts
                                                ↓
                            adapter.ts → 统一 NewsItem
                                                ↓
                  src/components/column/openrouter.tsx
```

| 文件 | 职责 |
| --- | --- |
| `shared/pre-sources.ts` | 可编辑的数据源元信息、刷新间隔、条数及空缓存策略 |
| `shared/sources.json` / `shared/pinyin.json` | 自动生成的来源与搜索数据；不要手工维护 |
| `server/sources/openrouter/index.ts` | 请求上游、读取上一份排名缓存 |
| `server/sources/openrouter/adapter.ts` | 校验、合并、排序、价格换算、时间窗口、名次比较 |
| `shared/openrouter.ts` | 开发方名称、聚合与格式化工具 |
| `shared/types.ts` | `NewsItem.extra.openrouter` 的类型定义 |
| `src/components/column/openrouter.tsx` | 排名切换、份额、价格、时间与空状态界面 |
| `server/api/s/index.ts` | 按来源控制条数与合法空结果缓存 |
| `public/_routes.json` | 发布目录中的 Pages Worker 路由，仅 `/api/*` 进入 Worker |

模型目录：`https://openrouter.ai/api/v1/models`

日榜接口：`https://openrouter.ai/api/frontend/v1/public/stats/rankings/models?view=day&metric=tokens_excl_byok`

模型目录是公开 API；排名接口来自 OpenRouter 网站使用的公开前端接口，并非有稳定契约保证的正式文档 API。若它变更，应维护 adapter；此时已有缓存可继续展示。

## Cloudflare Pages + D1

### 构建与绑定

1. 使用 `package.json` 声明的 pnpm 版本安装依赖：`pnpm install --frozen-lockfile`。
2. 创建 D1 数据库，并将它绑定到 Pages 项目，变量名必须为 **`NEWSNOW_DB`**。生产与预览环境分别检查绑定。
3. Pages 构建命令：`pnpm run build`；输出目录：**`dist/output/public`**。构建环境需有 `CF_PAGES=1`，以选择 Cloudflare Pages 构建分支。
4. 运行时启用 **`nodejs_compat`** 兼容标志。项目的 Cloudflare 构建分支也开启了相应支持。
5. 设置运行时变量 `ENABLE_CACHE=true`、`INIT_TABLE=true`，首次部署后访问两个 OpenRouter 栏目以建立缓存表。
6. 确认所需表初始化后，可设置 `INIT_TABLE=false` 并重新部署，减少每次请求的建表检查。如果要启用 GitHub OAuth，需先完成用户表初始化，再关闭初始化；只访问来源 API 不会创建用户表。

可在 Pages 控制台配置 D1 绑定和变量；使用 Wrangler 时，将 `example.wrangler.toml` 复制为 `wrangler.toml`，填写项目名、数据库名及真实 `database_id`，并按需增加：

```toml
[vars]
ENABLE_CACHE = "true"
INIT_TABLE = "true"
```

`wrangler.toml` 已被 Git 忽略。OpenRouter 接入不要求配置 GitHub OAuth；站点若启用登录，按原项目的 OAuth 文档配置即可。

`public/_routes.json` 会随 Vite 构建进入实际发布目录，让页面、JS、CSS、图标通过 Pages 静态资源服务，只有 API 请求进入 Worker。当前 Nitro 插件还会在发布目录的父目录生成另一个路由文件，部署时以 `dist/output/public/_routes.json` 为准。

### 本地验证

PowerShell 构建：

```powershell
$env:CF_PAGES = '1'
pnpm run build
```

启动本地 Pages 与本地 D1（不会部署到线上）：

```sh
pnpm exec wrangler pages dev dist/output/public --port 8788 --d1 NEWSNOW_DB --compatibility-date 2024-10-03 --compatibility-flags nodejs_compat --binding ENABLE_CACHE=true --binding INIT_TABLE=true
```

检查 `http://localhost:8788/api/s?id=openrouter-ranking` 与 `http://localhost:8788/api/s?id=openrouter-latest`。再次请求时 `updatedTime` 应保持不变；近期无模型时 `items: []` 是合法成功结果。首次抓取响应时间与随后缓存的写入时间可能有秒级差异，应比较两次缓存命中响应。

本地测试：

```sh
pnpm exec vitest run
pnpm exec eslint shared/openrouter.ts shared/types.ts shared/pre-sources.ts server/sources/openrouter server/api/s/index.ts server/api/s/entire.post.ts src/components/column/openrouter.tsx src/components/column/card.tsx test/source-api.test.ts nitro.config.ts
```

本次验证覆盖 76 项单元测试、Cloudflare 构建、真实上游数据转换、本地 Pages + D1 请求与缓存，以及浏览器中的榜单/提供商切换和新模型空状态。全项目类型检查另有现存错误：`server/sources/nowcoder.ts` 的可空条目字段，以及 `src/components/common/toast.tsx` 的无初值 `useRef`；不属于 OpenRouter 接入。
