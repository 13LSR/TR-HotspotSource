# CSDN 与开源中国

这两个数据源迁自 [TuTouPower/omni_trends](https://github.com/TuTouPower/omni_trends) 项目（来源与许可证见 [NOTICE.md](../NOTICE.md)），沿用其采集方式，归入「科技」分类。可在「更多」中找到并关注。

| 数据源 | 采集方式 | 显示内容 |
| --- | --- | --- |
| CSDN | CSDN 博客热榜 JSON 接口 | 标题、文章链接、作者、热度 |
| 开源中国 | Google News 的 `site:oschina.net` 聚合 RSS | 标题、聚合链接、发布时间 |

两者均无需 API 密钥，使用项目现有缓存，刷新间隔为 30 分钟，无需新增 D1 表。

开源中国沿用原项目的 Google News RSS，不是开源中国官方直连接口。运行环境需要能够访问 `news.google.com`；若本地网络无法访问，会出现超时，Cloudflare 部署后的可用性也应单独验证。

本地 Cloudflare 预览启动后，可用以下路径检查真实数据：

- `/api/s?id=csdn`
- `/api/s?id=oschina`

重新构建前先停止旧的 Wrangler 预览，构建后重新启动，避免首页引用的资源文件与运行中的版本不一致。参见 `docs/github.md` 的本地预览说明。
