# 数据源超时与本地网络排查

## 数据从哪里抓取

| 数据源 | 当前上游 | 本次排查结果 |
| --- | --- | --- |
| 开源中国 | Google News 的 `site:oschina.net` RSS | 本机直连 `news.google.com` 连接超时 |
| V2EX | V2EX 官方 `create`、`ideas`、`programmer`、`share` 四个 JSON Feed | 本机四个地址均连接超时，不经过 Google |
| AIHOT | `aihot.news/feed/all.xml` 原站 RSS | 本地 Cloudflare 运行时缺少压缩请求头，返回 HTTP 406 |

以上为本次排查时的结果，不代表上游永久不可用。前端显示获取失败时，应结合服务端日志区分 HTTP 拒绝、连接超时和解析错误。

RSS 请求已显式发送 `Accept-Encoding: gzip`，满足 AIHOT 的压缩要求。响应由 fetch 运行时解压，再交给 XML 解析器。

V2EX 四个节点独立请求：部分节点失败时保留成功节点的内容，同一帖子去重并保留最新修改版本，按更新时间倒序。如果全部失败或没有可用帖子，抛出错误以使用 API 已有的旧缓存回退；不会生成虚假的成功快照。仍然需要至少一个节点能够连接。

## 为什么扩展项目线上可以显示

本机 `omni_trends` 中，开源中国与本项目使用同一个 Google News RSS 地址；V2EX 也是原站四个 JSON Feed；没有找到 AIHOT 实现。

扩展项目 README 将其主站描述为 Cloudflare Tunnel 连接容器/服务器，并另外列出 Pages 部署。主站的抓取网络出口取决于容器或服务器。其 Node 抓取工具还支持代理，因此与本机 Wrangler 预览的网络环境不同。

排查时主站 `/api/s?id=oschina` 返回 30 条 `status: "cache"` 数据，快照时间为北京时间 2026-12-08 04:40:15。页面有内容只能证明有可用缓存，不能证明刚刚成功抓取了上游。本次从本机访问扩展项目 Pages 地址超时，尚未验证它的实时抓取情况。

## 本地 Node 开发模式使用代理

当前 `npm run dev` 已带 `NODE_OPTIONS=--use-env-proxy`。先使用支持该开关的 Node（本次验证环境为 Node 24.11.1），再在**启动开发服务器的同一个 PowerShell 会话**里设置代理：

```powershell
# 示例端口，必须改为自己的代理软件实际 HTTP / mixed 端口
$env:HTTP_PROXY = 'http://127.0.0.1:7897'
$env:HTTPS_PROXY = 'http://127.0.0.1:7897'
$env:NO_PROXY = 'localhost,127.0.0.1,::1'
npm run dev
```

本项目默认不开启任何代理，也不假定 7897 上存在代理服务。仅在浏览器里配置代理不能保证 Node 后端能够访问外网。变量应在启动进程前设置，已有进程需要重启。不要把带账号密码的代理地址提交到仓库。

这里的命令用于 Node/Vite 开发模式。Wrangler CLI 使用代理与本地 workerd 的业务 fetch 使用代理是两件事，不能把上述设置当作 Wrangler 出站流量已走代理的保证。要验证 Pages 运行时行为，仍需在 Wrangler 预览或实际 Pages 部署中检查接口。

## Pages + D1 验证

不需要新增付费服务、依赖或 D1 表。本次改动保留现有超时与缓存策略；连接本身不可达时，延长等待只会让用户等得更久。

部署后分别检查 `/api/s?id=aihot`、`/api/s?id=v2ex-share`、`/api/s?id=oschina` 的 HTTP 状态、`items`、`status` 和 `updatedTime`，并查看服务端错误。已有快照在刷新间隔内会直接复用，即便 `status: "success"` 也不一定是本次新抓取；应结合时间戳和服务端抓取日志判断。`latest=true` 也不会绕过最小刷新间隔。

本地预览重新构建前先停止旧 Wrangler 进程，再构建、重启并运行 `node scripts/check-preview.mjs http://127.0.0.1:8788/`，防止旧服务引用已被替换的前端资源。
