# 产品发现数据源

## Show HN 热门新产品

- 来源：https://news.ycombinator.com/show ，保留官网热度排序，最多 30 条，每 30 分钟缓存刷新一次（访问时按需更新）。
- 展示标题、标题中已有的简介、points 得分、评论总数、发布时间。没有独立简介的帖子保留完整标题，不生成介绍。
- 点击标题访问产品，点击评论访问 HN 讨论。日期按北京时间显示。
- 无需密钥；优先只请求一个官方页面。页面超时或结构变化时，使用官方 Firebase API 的 showstories 列表，最多读取 30 个条目，每批并发 5 个、禁用重试；整次刷新最多 32 次外部请求，复用已有 D1 缓存。两条路径均失败时，现有接口保留旧缓存。

## Product Hunt

- 配置服务端环境变量 `PRODUCTHUNT_API_TOKEN` 后，使用官方 GraphQL API 的当天 RANKING 列表（洛杉矶时区），最多 30 条。
- 字段：name、tagline、votesCount、commentsCount、createdAt、url。▲ 表示赞数，不是排名变化。日期使用创建/发布时间，不使用抓取时间。
- 未配置 Token、API 出错或当天榜单尚为空时使用官方 Atom feed。Feed 有产品名称、简介和 published 日期，但没有赞数和评论数，界面显示「—」，不伪造为 0。RSS 顺序为官方 feed 顺序，不声称为按赞数排序。
- API 与 RSS 共用 30 分钟缓存；配置 Token 后，已有 RSS 缓存需要到期刷新才会获得统计。
- 官方字段文档：https://api-v2-docs.producthunt.com/object/post/
- Token 管理入口：https://www.producthunt.com/v2/oauth/applications

## 本地与 Cloudflare Pages

将 Token 作为服务端 secret 配置，切勿使用 VITE_ 前缀或提交到仓库。Cloudflare Pages 在项目设置的 Variables and Secrets 中添加 PRODUCTHUNT_API_TOKEN，并在对应环境重新部署。继续使用项目已有 NEWSNOW_DB D1 binding，无需新增表。

本地 Vite 开发可通过 .env 配置。Wrangler Pages 预览在项目根目录的 .dev.vars 中配置 PRODUCTHUNT_API_TOKEN（已加入 Git 忽略），然后重启预览服务。没有 Token 也可以查看真实 RSS 和完整 Show HN 数据。

本地预览地址：http://localhost:8788/ 。从「更多」选择 Show HN 或 Product Hunt，也可以在科技分类找到两者。
