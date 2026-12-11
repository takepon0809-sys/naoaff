# ガジェットえらび（naoaff）— 作業メモ

楽天アフィリエイト用の「ガジェット・家電の選び方＋おすすめ商品」サイト。オーナーは日本語で会話する。返答は日本語、やさしい言葉で。

- 公開URL: https://takepon0809-sys.github.io/naoaff/
- リポジトリ: https://github.com/takepon0809-sys/naoaff （main に push すると GitHub Actions でビルド→GitHub Pages に公開。毎朝 5:17 JST にも自動ビルド）
- 静的サイト生成: Node（`npm run build` → `dist/`、`npm run dev` で http://localhost:8080 プレビュー）

## ファイル構成
- `site.config.json` … サイト名、カテゴリ（slug / 名前 / アイコン）、楽天APIのエンドポイント
- `content/articles/*.md` … 記事（ファイル名がURL）。frontmatter: title, description, date, updated, category, draft
- `content/products.json` … 手動登録した商品（id, name, price, priceFrom, priceDate, freeShipping, url, image, shop, shopCode, category, title, comment）
- `scripts/build.mjs` … ビルド本体 / `scripts/products.mjs` … 商品リンクHTMLの解析 / `scripts/add-product.mjs` … 商品登録 / `scripts/rakuten.mjs` … 楽天API
- `public/style.css` … デザイン

## 記事内のショートコード（1行に単独で書く）
- `[[item:商品ID]]` … 登録商品のカード
- `[[items:ID1,ID2]]` … 順位つきで並べる
- `[[rakuten:キーワード]]` / `[[rakuten-list:キーワード:3]]` … 楽天API（キーがあるときのみ。なければカテゴリの登録商品で代用）
- 記事間リンクは相対パスで書く（例 `[タイトル](../noise-cancelling-headphones-guide/)`）。`/naoaff` のサブパス配信のため `/articles/...` の絶対パスは使わない

## 商品の登録手順（オーナーが楽天アフィリエイトの「商品リンク（画像＋テキスト）」HTMLをチャットに貼る）
1. HTMLをファイルに保存し、非対話で登録:
   `npm run -s add-product -- --file link.html --category <slug> --name "短い表示名" --comment ""`
   - IDは商品URLから自動（`ショップID-商品ID`）。価格「○○円～」は priceFrom=true になり「〜」表示
2. ショップ名はHTMLに入っていないので、分かる場合は products.json の `shop` を手で入れる（例: 「Anker公式 楽天市場店」「アイリスプラザ（アイリスオーヤマ公式）」「くらしのeショップ（山善公式）」「タイガー魔法瓶 楽天市場店（公式）」「ビックカメラ楽天市場店」）。不明なら空のまま
3. 記事に見出し＋紹介文＋`[[item:ID]]` を追加 → `npm run build` → commit → push → `gh run list -R takepon0809-sys/naoaff -L 1` で公開成功を確認

## 守っているルール（重要）
- 紹介文は **商品名・リンクに書かれている仕様と一般的な知識だけ** で書く。使用感・レビューのでっち上げはしない。確認できない数字は書かない
- 機能の取り違えに注意（例: ENC＝通話の雑音低減で、ANC（ノイキャン）とは別物。ノイキャン非搭載の商品は非搭載と明記）
- 非公式ショップ・海外版（型番末尾 ZA/A など）・中古は要注意。オーナーに伝えて、公式店／量販店への差し替えを提案する。中古・海外版の AirPods Max は不採用にした
- 本文に具体的な価格を書くときは「2026/12/11時点」等の日付を添える。比較表は価格帯（「1万円前後」など）で書くのが基本。合計金額表は products.json の価格から計算
- 広告表記（全ページ上部・記事冒頭）は消さない
- 楽天APIキー・アクセスキーはチャットに貼らせない（GitHub Secrets: RAKUTEN_APP_ID / RAKUTEN_ACCESS_KEY / RAKUTEN_AFFILIATE_ID）

## 現在の記事
- how-to-choose-wireless-earphones（イヤホン: Technics / Anker Liberty Buds / お手頃モデル）
- noise-cancelling-headphones-guide（ヘッドホン6製品＋比較表）
- mobile-battery-guide（3製品）
- hitorigurashi-kitchen-appliances（新生活キッチン家電: 5家電×2択、おすすめ／最安セットの合計表）

## やり残し・次の候補
- **次の記事: 「一人暮らしの生活家電リスト」**（洗濯機・掃除機・ドライヤー、任意でサーキュレーター）。各「安い／高い」の2択＋合計表。候補として提案済み: 洗濯機＝アイリスオーヤマ5kg／シャープ ES-S7（コンパクトドラム）、掃除機＝アイリスオーヤマ スティック／ダイソン V12 Detect Slim（V8も可）、ドライヤー＝パナソニック イオニティ／ナノケア、サーキュレーター＝アイリスオーヤマ／バルミューダ。商品リンク待ち
- 未記事のカテゴリ: キーボード、ロボット掃除機
- Boseと Sonos の販売店が非公式（superdeal）。公式・量販店のリンクが見つかれば差し替え
- 運営者情報ページのお問い合わせ欄が仮（site.config.json の author / build.mjs の /about/）
- Google Search Console への登録（sitemap: /naoaff/sitemap.xml）
- 楽天ウェブサービス（API）は 2026年11月ごろから503が続いていた。復旧したらアプリ登録（ブラウザ向けの「Webアプリケーション」型ではなくサーバー側で使う種類）→ Secrets 登録で自動ランキングが有効になる
- `.env` の RAKUTEN_AFFILIATE_ID は商品リンクから推測した値で正しくない可能性あり（リンクごとに値が違った）。正しいIDは楽天ウェブサービスのアプリ画面で確認
