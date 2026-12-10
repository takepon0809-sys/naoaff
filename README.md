# ガジェットえらび（楽天アフィリエイトサイト）

ガジェット・家電の **選び方記事 ＋ 楽天市場の人気ランキング** を組み合わせた静的サイトです。
ビルドのたびに楽天APIから商品情報を取得し、GitHub Actions で毎日自動更新・公開します。

## できること
- カテゴリ別ランキングページ（`site.config.json` の `categories` で設定）
- Markdown で書く記事に、楽天の商品カードを埋め込み
- PR表記（ステマ規制対応）・運営者情報・プライバシーポリシー・sitemap.xml・robots.txt を自動生成
- APIキーが無い／API障害時は、キャッシュかサンプル表示でビルドを継続

## まずはローカルで確認
```bash
npm install
npm run dev      # ビルド → http://localhost:8080
```

## 準備するもの（すべて無料）
1. **楽天アフィリエイトID** … https://affiliate.rakuten.co.jp/ に楽天会員でログインして取得
2. **楽天ウェブサービスのアプリID・アクセスキー** … https://webservice.rakuten.co.jp/ でアプリを新規登録
   - 2026年の仕様変更で、`applicationId` と `accessKey` の両方が必要です。古いアプリIDは使えません
   - アプリ設定の「許可するWebサイトURL」に、公開するサイトのURLを登録してください（`site.config.json` の `rakuten.referer` と合わせる）
3. `.env.example` を `.env` にコピーして、3つの値を入れる → `npm run dev`

> API仕様（エンドポイントのバージョンなど）が変わったときは `site.config.json` の `rakuten.itemSearchEndpoint` を書き換えてください。

## 商品の登録（APIなしで使える）
楽天アフィリエイトのマイページで商品を検索し、「商品リンク」→ 画像＋テキストのHTMLをコピーして：

```bash
npm run add-product      # HTMLを貼り付け → カテゴリ・短い商品名・ひとことコメントを入力
```

`content/products.json` に保存されます（直接編集してもOK）。`comment` に自分の感想を書くとカードに表示されます。
APIキーが無いときは、商品が登録されているカテゴリだけがメニューとトップに表示されます。

## 記事の書き方
`content/articles/○○.md` を作ります（ファイル名がURLになります）。

```markdown
---
title: 記事タイトル
description: 検索結果に出る説明文
date: 2026-12-10
category: earphones      # site.config.json のカテゴリ slug
---

本文（Markdown）

[[item:商品ID]]                 ← 登録した商品のカード
[[items:ID1,ID2,ID3]]           ← 登録した商品を順位つきで表示
[[rakuten:キーワード]]          ← 楽天APIの検索1位（APIキーが必要）
[[rakuten-list:キーワード:3]]   ← 楽天APIの上位3件（APIキーが必要）
```

`draft: true` を付けると公開されません。

## 公開（GitHub Pages）
1. GitHub にリポジトリを作って push
2. Settings → Pages → Source を **GitHub Actions** にする
3. Settings → Secrets and variables → Actions
   - **Secrets**: `RAKUTEN_APP_ID` / `RAKUTEN_ACCESS_KEY` / `RAKUTEN_AFFILIATE_ID`
   - **Variables**: `SITE_URL`（例 `https://ユーザー名.github.io/リポジトリ名`）、`BASE_PATH`（例 `/リポジトリ名`）、`RAKUTEN_REFERER`（例 `https://ユーザー名.github.io/`）
4. push すると公開され、以後は毎日 5:17（日本時間）に自動更新されます

Cloudflare Pages / Netlify でも、ビルドコマンド `npm run build`、出力先 `dist` で同じように公開できます。

## 運用のコツ
- 楽天アフィリエイトの規約上、**サイトに広告である旨の表記が必要**です（全ページ上部と記事冒頭に自動表示しています）
- ランキングだけのページより、**自分で使った感想・比較・写真**のある記事のほうが検索で評価されやすく、成果にもつながります
- 価格は変わるので、記事本文に金額を書き込まず、商品カード（自動更新）に任せるのがおすすめ
- `site.config.json` の `siteName` / `author` と、運営者情報ページのお問い合わせ欄を自分の内容に書き換えてください
