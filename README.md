# TR-HotspotSource

[简体中文](README.zh-CN.md) | English | [日本語](README.ja-JP.md)

A news and developer-trends dashboard maintained by [13LSR](https://github.com/13LSR), built on [NewsNow](https://github.com/ourongxing/newsnow). Follow AI model usage, new products, open-source projects, and news from China and around the world in one place.

![TR-HotspotSource](public/og-image.svg)

## Sources and features

| Source | What you can see |
| --- | --- |
| OpenRouter rankings | Daily top 20 models by token usage, volume, share, rank changes and provider summaries within the top 20 |
| OpenRouter new models | Models added in the past 72 hours, input/output prices and listing dates |
| Show HN | Popular new products, points, comments and publication dates |
| Product Hunt | Product names, votes, comments and launch dates; requires a Developer Token |
| GitHub Trending | Owner avatars, total stars and stars gained today |
| Chinese translation | Index-Translate for Show HN, Product Hunt, GitHub and 社区音量, with D1 translation caching and an original-text toggle |
| CSDN / OSChina | CSDN hot articles and OSChina news aggregated through Google News RSS |
| 社区音量 | 46 model publishers and 25 product publishers across 67 unique X accounts, with original-text topic classification (models, products, other updates), publisher-region/product-direction filters, post text, avatars, dates, likes and reposts; [complete coverage and setup](docs/community.md) |

Also retains the upstream source catalog, search, customizable columns, PWA support and optional GitHub login. Actual source availability depends on the deployment network and upstream responses. OpenRouter ranking share covers the top 20 only; provider grouping means model developers. See [statistical definitions](docs/openrouter.md).

## Local development

Use Node.js 24 and the pnpm version declared in `package.json`.

```sh
corepack enable
pnpm install --frozen-lockfile
```

Copy `example.env.server` to `.env.server`, fill in any needed server secrets, then run:

```sh
pnpm dev
```

For local Cloudflare preview, put secrets such as `PRODUCTHUNT_API_TOKEN` in `.dev.vars` and run `pnpm preview`. These local configuration files are ignored by Git. Never put tokens in frontend code or commit them. See [product source configuration](docs/product-sources.md).

To enable Chinese translation, set `TRANSLATION_ENABLED=true` and keep `ENABLE_CACHE=true` in the local configuration file used by your server. Keep `INIT_TABLE=true` on first use to create the translation tables. The defaults allow up to 200 API attempts and 100000 source characters per day. See the [translation setup and verification guide (Chinese)](docs/translation.md).

## Cloudflare Pages + D1

The project is configured for Pages static assets plus API functions and a D1 cache. It is intended for use within the Free plan; traffic and upstream access determine actual resource usage.

1. Connect this repository to Pages. Use `pnpm run build` as the build command and `dist/output/public` as the output directory. Set build variables `CF_PAGES=1` and `NODE_VERSION=24`.
2. Create a D1 database and bind it as **`NEWSNOW_DB`**. Configure production and preview bindings separately.
3. Enable the `nodejs_compat` compatibility flag. Set runtime variables `ENABLE_CACHE=true` and `INIT_TABLE=true`.
4. To enable Product Hunt, add the secret `PRODUCTHUNT_API_TOKEN` in Pages settings. Local `.dev.vars` is not uploaded to Cloudflare.
5. For Chinese translation, set the runtime variable `TRANSLATION_ENABLED=true` and configure the model endpoint and daily budgets using the [translation guide](docs/translation.md). Existing deployments must also temporarily enable `INIT_TABLE=true` and open a supported source in Chinese mode to initialize the three new tables.
6. For 社区音量, configure Bright Data runtime secrets and initialize its D1 table following [the community feed guide](docs/community.md). Free credits are account dependent and count records, not HTTP requests.
7. After confirming the required tables exist, `INIT_TABLE` can be set to `false`. If you enable GitHub login, initialize the user tables before disabling it.

For CLI deployments, copy `example.wrangler.toml` to `wrangler.toml` and fill in your database ID. Detailed instructions: [Cloudflare and OpenRouter](docs/openrouter.md). No live deployment domain is configured in this repository yet; set your own canonical URL, absolute social-preview image URL and sitemap when deploying.

Optional GitHub OAuth uses `G_CLIENT_ID`, `G_CLIENT_SECRET` and `JWT_SECRET`, with callback `https://YOUR_DOMAIN/api/oauth/github`.

Docker users can build this version locally with `docker compose up --build`; the compose file does not depend on a pre-published image.

## Development notes

- Source registration: `shared/pre-sources.ts`; fetching: `server/sources/`.
- Regenerate source metadata with `pnpm presource`; generated JSON files are not edited directly.
- Run tests with `pnpm exec vitest run` and type checks with `pnpm typecheck`.
- [Contributing](CONTRIBUTING.md) · [Issues](https://github.com/13LSR/TR-HotspotSource/issues)
- [GitHub source](docs/github.md) · [Products](docs/product-sources.md) · [Community sources](docs/community-sources.md) · [Network troubleshooting](docs/source-network.md)
- [社区音量 (Bright Data)](docs/community.md)
- [Chinese translation (Index-Translate)](docs/translation.md)

## License and attribution

This combined version is distributed under [GNU AGPL v3](LICENSE). Copyright (c) 2026 13LSR for this project's changes.

NewsNow's original **Copyright (c) 2024 ourongxing** and full [MIT license](licenses/NewsNow-MIT.txt) are preserved. The CSDN and OSChina adapters were imported from [TuTouPower/omni_trends](https://github.com/TuTouPower/omni_trends), whose checked-in LICENSE is AGPL v3 despite an inconsistent MIT label in its README. See [NOTICE.md](NOTICE.md) for provenance and licensing details.

The source link in the website footer points to this repository. When deploying a modified version, keep it pointing to the corresponding available source.
