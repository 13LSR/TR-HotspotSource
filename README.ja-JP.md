# TR-HotspotSource

[简体中文](README.zh-CN.md) | [English](README.md) | 日本語

[13LSR](https://github.com/13LSR) が管理する、[NewsNow](https://github.com/ourongxing/newsnow) をベースにしたニュース・開発者トレンドのダッシュボードです。

- OpenRouter：日別トークン使用量の上位 20 モデル、開発元別の集計、過去 72 時間に追加されたモデルと料金。
- Show HN / Product Hunt：人気の新製品、ポイントまたは投票数、コメント数、公開日。
- GitHub Trending：作者のアバター、累計 Star、本日の増加数。
- CSDN / OSChina：中国の技術記事と開発者ニュース。

Node.js 24 と `package.json` 指定の pnpm を使用します。セットアップ、Cloudflare Pages + D1、環境変数については [English README](README.md) または [中国語 README](README.zh-CN.md) を参照してください。Product Hunt には Developer Token が必要です。

不具合の報告：[GitHub Issues](https://github.com/13LSR/TR-HotspotSource/issues)。

## ライセンスとクレジット

この統合版は [GNU AGPL v3](LICENSE) で配布します。変更部分：Copyright (c) 2026 13LSR。

NewsNow の Copyright (c) 2024 ourongxing と [MIT ライセンス全文](licenses/NewsNow-MIT.txt) を保持しています。CSDN と OSChina の実装は [TuTouPower/omni_trends](https://github.com/TuTouPower/omni_trends) から導入しました。同プロジェクトの LICENSE は AGPL v3 です。README の MIT 表記との不一致を含む詳細は [NOTICE.md](NOTICE.md) を参照してください。
