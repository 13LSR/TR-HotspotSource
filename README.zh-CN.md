# TR-HotspotSource

简体中文 | [English](README.md) | [日本語](README.ja-JP.md)

由 [13LSR](https://github.com/13LSR) 维护，基于 [NewsNow](https://github.com/ourongxing/newsnow) 扩展的热点聚合站。集中查看 AI 模型热度、新产品、开源项目以及国内外资讯。

![TR-HotspotSource](public/og-image.svg)

## 数据源与功能

| 栏目 | 展示内容 |
| --- | --- |
| OpenRouter 模型排名 | 按每日 token 用量排序的前 20 名，包含用量、份额、名次变化与开发方；支持前 20 名内按开发方汇总 |
| OpenRouter 模型上线 | 最近 72 小时上架的模型、输入/输出价格和上架日期 |
| Show HN | 热门新产品、得分、评论数与发布日期 |
| Product Hunt | 产品名称、赞数、评论数与发布日期，需要 Developer Token |
| GitHub Trending | 仓库作者头像、总 Star 与今日新增 Star |
| 中文翻译 | Show HN、Product Hunt、GitHub、社区音量支持 Index-Translate 翻译、D1 译文缓存与原文切换 |
| 社区音量 | 46 个模型发布源与 25 个产品发布源，去重采集 67 个 X 账号；按推文原文区分模型、产品与其他动态，模型按发布源地区、产品按内容方向筛选，显示正文、头像、日期、点赞与转发 |
| CSDN / 开源中国 | CSDN 热榜、通过 Google News RSS 聚合的开源中国资讯 |

保留 NewsNow 的多来源阅读、搜索、自定义栏目、PWA 与可选 GitHub 登录。来源可用性取决于部署环境网络及上游服务。OpenRouter 份额为前 20 名内部份额，「提供商」汇总按模型开发方统计，具体口径见 [OpenRouter 说明](docs/openrouter.md)。

## 本地运行

建议使用 Node.js 24，pnpm 版本以 `package.json` 为准。

```sh
corepack enable
pnpm install --frozen-lockfile
```

将 `example.env.server` 复制为 `.env.server`，按需填写服务端配置，然后运行：

```sh
pnpm dev
```

本地 Cloudflare 预览使用 `.dev.vars` 存放 `PRODUCTHUNT_API_TOKEN` 等密钥，执行 `pnpm preview`。上述本地配置已加入 Git 忽略，不应写入前端或提交到仓库。Product Hunt 配置见 [产品数据源说明](docs/product-sources.md)。

如需中文翻译，在所用的本地配置文件中设置 `TRANSLATION_ENABLED=true`，同时保持 `ENABLE_CACHE=true`。首次启用需要 `INIT_TABLE=true` 创建翻译缓存表。默认每天最多调用 200 次、处理 100000 个原文字符；完整配置与验收步骤见 [中文翻译说明](docs/translation.md)。

## 部署到 Cloudflare Pages + D1

项目使用 Pages 托管静态页面、API 函数抓取数据、D1 保存缓存，可按 Free 计划部署；实际用量取决于访问量、抓取频率及来源可用性。

1. 在 Pages 中连接本仓库。构建命令为 `pnpm run build`，输出目录为 `dist/output/public`；构建变量设置 `CF_PAGES=1`、`NODE_VERSION=24`。
2. 创建 D1 数据库，绑定名必须为 **`NEWSNOW_DB`**。分别检查生产和预览环境的绑定。
3. 开启 `nodejs_compat` 兼容标志，设置运行时变量 `ENABLE_CACHE=true`、`INIT_TABLE=true`。
4. 使用 Product Hunt 时，在 Pages 设置中添加密钥 `PRODUCTHUNT_API_TOKEN`。本地 `.dev.vars` 不会自动同步到云端。
5. 使用中文翻译时，添加运行时变量 `TRANSLATION_ENABLED=true`，并按 [翻译配置](docs/translation.md) 设置模型接口与每日预算。已有部署升级后也需要临时开启 `INIT_TABLE=true`，访问支持翻译的栏目以初始化新增的三张表。
6. 确认所需表已创建后，可将 `INIT_TABLE` 改为 `false`；如需 GitHub 登录，先完成用户表初始化。

社区音量需要配置 Bright Data 运行时密钥与 D1 表，详见 [社区音量配置与完整平台清单](docs/community.md)。免费额度取决于账户资格，按返回记录计量。

通过 Wrangler 部署时，将 `example.wrangler.toml` 复制为 `wrangler.toml`，填写真实数据库 ID。完整说明见 [Cloudflare 与 OpenRouter](docs/openrouter.md)。本仓库尚未配置上线域名，部署后请补充本站 canonical URL、社交分享图的绝对地址和 sitemap。

GitHub OAuth 登录为可选功能，需配置 `G_CLIENT_ID`、`G_CLIENT_SECRET`、`JWT_SECRET`，回调地址为 `https://你的域名/api/oauth/github`。

如使用 Docker，可执行 `docker compose up --build` 从当前代码构建。

## 开发与维护

- 数据源注册位于 `shared/pre-sources.ts`，抓取实现位于 `server/sources/`。
- 修改注册后执行 `pnpm presource`，自动生成来源 JSON 和搜索信息。
- 单元测试：`pnpm exec vitest run`；类型检查：`pnpm typecheck`。
- [贡献指南](CONTRIBUTING.md) · [问题反馈](https://github.com/13LSR/TR-HotspotSource/issues)
- [GitHub 热榜](docs/github.md) · [产品栏目](docs/product-sources.md) · [CSDN 与开源中国](docs/community-sources.md) · [抓取超时排查](docs/source-network.md)
- [社区音量：平台清单、分类与采集说明](docs/community.md)
- [中文翻译（Index-Translate）](docs/translation.md)

## 许可证与致谢

当前组合版本以 [GNU AGPL v3](LICENSE) 发布。TR-HotspotSource 的修改署名为 **Copyright (c) 2026 13LSR**。

保留 NewsNow 原作者 **Copyright (c) 2024 ourongxing** 及其完整 [MIT 许可证](licenses/NewsNow-MIT.txt)。CSDN、开源中国实现迁自 [TuTouPower/omni_trends](https://github.com/TuTouPower/omni_trends)；其 README 标注 MIT，但实际 LICENSE 文件为 AGPL v3，本项目按该许可证文件处理。来源与详细说明见 [NOTICE.md](NOTICE.md)。

页面底部提供当前版本的源代码入口。部署修改版时，应让该入口指向对应版本可获取的源代码。
