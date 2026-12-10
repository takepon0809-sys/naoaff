// 静的サイトを dist/ に書き出すビルドスクリプト
//   npm run build
// 環境変数（または .env）に RAKUTEN_APP_ID / RAKUTEN_ACCESS_KEY / RAKUTEN_AFFILIATE_ID を入れると
// 楽天APIから実際の商品を取得します。未設定ならサンプル表示でビルドします。
import fs from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { marked } from 'marked';
import { searchItems, hasApiKeys } from './rakuten.mjs';
import { loadProducts, toCardItem } from './products.mjs';

// ---- .env 読み込み（依存を増やさないための簡易版） ----
if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const config = JSON.parse(await fs.readFile('site.config.json', 'utf8'));
const DIST = path.resolve('dist');
const BASE = (process.env.BASE_PATH ?? '').replace(/\/$/, ''); // GitHub Pages のサブパス用
const SITE_URL = (process.env.SITE_URL ?? config.siteUrl).replace(/\/$/, '');
const REFERER = process.env.RAKUTEN_REFERER ?? config.rakuten.referer;
const builtAt = new Date();
const USE_API = hasApiKeys();
const products = await loadProducts();
const productById = new Map(products.map((p) => [p.id, p]));
const manualItems = (slug) => products.filter((p) => p.category === slug).map(toCardItem);
// APIなしのときは、手動登録の商品があるカテゴリだけ表示する
const activeCategories = config.categories.filter((c) => USE_API || manualItems(c.slug).length);

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const yen = (n) => `${Number(n).toLocaleString('ja-JP')}円`;
const url = (p) => `${BASE}${p}`;
const fmtDate = (d) => new Date(d).toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric' });

// ---- 商品取得（同じキーワードは1回だけ） ----
const itemCache = new Map();
async function getItems(keyword, hits = config.itemsPerCategory) {
  const key = `${keyword}|${hits}`;
  if (!itemCache.has(key)) {
    console.log(`  🔎 ${keyword} (${hits}件)`);
    itemCache.set(
      key,
      await searchItems(keyword, {
        hits,
        endpoint: config.rakuten.itemSearchEndpoint,
        referer: REFERER,
      }),
    );
  }
  return itemCache.get(key);
}

// ---- 部品 ----
function stars(avg) {
  if (!avg) return '';
  const full = Math.round(avg);
  return `<span class="stars" aria-label="評価${avg}">${'★'.repeat(full)}${'☆'.repeat(5 - full)}</span>`;
}

function productCard(item, { rank, compact = false } = {}) {
  const img = item.image
    ? `<img src="${esc(item.image)}" alt="${esc(item.name)}" loading="lazy" width="150" height="150">`
    : `<div class="noimg" aria-hidden="true">No Image</div>`;
  const review = item.reviewCount
    ? `<div class="review">${stars(item.reviewAverage)} ${item.reviewAverage.toFixed(2)}（${item.reviewCount.toLocaleString()}件）</div>`
    : '';
  const badges = [
    item.postageFlag === 0 ? '<span class="badge">送料無料</span>' : '',
    item.pointRate > 1 ? `<span class="badge point">ポイント${item.pointRate}倍</span>` : '',
    item.sample ? '<span class="badge sample">サンプル</span>' : '',
  ].join('');
  return `<div class="product${compact ? ' compact' : ''}">
  ${rank ? `<div class="rank rank-${rank}">${rank}<small>位</small></div>` : ''}
  <a class="thumb" href="${esc(item.url)}" target="_blank" rel="nofollow sponsored noopener">${img}</a>
  <div class="info">
    <a class="name" href="${esc(item.url)}" target="_blank" rel="nofollow sponsored noopener">${esc(item.name.length > 80 ? item.name.slice(0, 80) + '…' : item.name)}</a>
    <div class="meta">${item.price ? `<span class="price">${yen(item.price)}${item.priceFrom ? '〜' : ''}</span>` : ''}${item.priceDate ? `<span class="price-date">（${esc(item.priceDate)}時点）</span>` : ''}${badges}</div>
    ${item.comment ? `<p class="comment">${esc(item.comment)}</p>` : ''}
    ${review}
    <div class="shop">${esc(item.shop)}</div>
    <a class="btn" href="${esc(item.url)}" target="_blank" rel="nofollow sponsored noopener">楽天市場で見る</a>
  </div>
</div>`;
}

function layout({ title, description, body, pathName, ogType = 'website' }) {
  const fullTitle = title ? `${title} | ${config.siteName}` : `${config.siteName} - ${config.tagline}`;
  const canonical = `${SITE_URL}${pathName}`;
  const nav = activeCategories
    .map((c) => `<a href="${url(`/ranking/${c.slug}/`)}">${c.icon} ${esc(c.name)}</a>`)
    .join('');
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description ?? config.tagline)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description ?? config.tagline)}">
<meta property="og:type" content="${ogType}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:site_name" content="${esc(config.siteName)}">
<meta name="twitter:card" content="summary">
<link rel="stylesheet" href="${url('/style.css')}">
</head>
<body>
<div class="pr-bar">当サイトはアフィリエイト広告（楽天アフィリエイト）を利用しています</div>
<header class="site-header">
  <div class="wrap">
    <a class="logo" href="${url('/')}">${esc(config.siteName)}</a>
    <p class="tagline">${esc(config.tagline)}</p>
  </div>
  <nav class="cat-nav"><div class="wrap">${nav}</div></nav>
</header>
<main class="wrap">
${body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <nav><a href="${url('/')}">トップ</a><a href="${url('/articles/')}">記事一覧</a><a href="${url('/about/')}">運営者情報</a><a href="${url('/privacy/')}">プライバシーポリシー・免責事項</a></nav>
    <p class="note">価格・在庫・ポイント倍率などの商品情報は ${esc(fmtDate(builtAt))} 時点のものです。最新情報は各販売ページでご確認ください。</p>
    <p class="credit"><!-- 楽天ウェブサービスのクレジット表記（利用規約で必須） -->
      <a href="https://webservice.rakuten.co.jp/" target="_blank" rel="noopener">Supported by Rakuten Developers</a></p>
    <p>&copy; ${builtAt.getFullYear()} ${esc(config.siteName)}</p>
  </div>
</footer>
</body>
</html>`;
}

// RELATIVE_LINKS=1 のとき、サイト内リンクを相対パス（…/index.html）にする。
// サーバーなしでファイルを開くときや、サブフォルダで配信するプレビュー用。
function toRelative(pathName, html) {
  const depth = pathName.split('/').length - 2; // "/" → 0, "/a/b/" → 2, "/404.html" → 0
  const prefix = depth > 0 ? '../'.repeat(depth) : './';
  return html.replace(/(href|src)="\/(?!\/)([^"]*)"/g, (_, attr, target) => {
    const t = target === '' || target.endsWith('/') ? `${target}index.html` : target;
    return `${attr}="${prefix}${t}"`;
  });
}

async function writePage(pathName, html) {
  if (process.env.RELATIVE_LINKS === '1') {
    html = toRelative(pathName, html).replace(
      '</title>',
      `</title>\n<meta name="claude:search" content="ガジェット・家電の選び方記事とおすすめ商品を紹介する、楽天アフィリエイト用サイトのプレビュー。記事一覧、カテゴリ別のおすすめ商品カード、運営者情報のページを行き来できる。赤を基調にしたブログ型のレビューサイト。">`,
    );
  }
  const file = path.join(DIST, pathName.endsWith('/') ? `${pathName}index.html` : pathName);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, html);
}

// ---- 記事（Markdown） ----
function parseFrontmatter(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { data: {}, content: src };
  const data = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim().replace(/^["']|["']$/g, '');
    if (/^\[.*\]$/.test(v)) v = v.slice(1, -1).split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    data[kv[1]] = v;
  }
  return { data, content: m[2] };
}

// 本文中のショートコード（1行に単独で書く）
//   [[item:商品ID]]                 → 手動登録した商品（content/products.json）
//   [[items:ID1,ID2,ID3]]           → 手動登録した商品を順位つきで並べる
//   [[rakuten:キーワード]]          → 楽天APIの検索1位（APIキーが必要）
//   [[rakuten-list:キーワード:3]]   → 楽天APIの上位3件（APIキーが必要）
// APIキーが無いとき、rakuten系はその記事のカテゴリの手動登録商品で代用する（無ければ非表示）
const SHORTCODE = /^\[\[(item|items|rakuten|rakuten-list):([^\]]+)\]\]$/gm;

function cardsHtml(items, ranked) {
  if (!items.length) return '';
  return `<div class="products">${items.map((it, i) => productCard(it, { rank: ranked ? i + 1 : undefined })).join('')}</div>`;
}

async function renderShortcode(type, arg, article) {
  if (type === 'item' || type === 'items') {
    const ids = arg.split(',').map((s) => s.trim()).filter(Boolean);
    const items = ids.flatMap((id) => {
      const p = productById.get(id);
      if (!p) console.warn(`  ⚠ ${article.slug}: 商品ID「${id}」が products.json にありません`);
      return p ? [toCardItem(p)] : [];
    });
    return cardsHtml(items, type === 'items');
  }
  const [kw, nStr] = arg.split(':');
  const n = Number(nStr ?? (type === 'rakuten-list' ? 3 : 1));
  const items = USE_API
    ? (await getItems(kw.trim(), Math.max(n, config.itemsPerCategory))).slice(0, n)
    : manualItems(article.category).slice(0, n);
  return cardsHtml(items, type === 'rakuten-list' && USE_API);
}

async function renderArticleBody(article) {
  const jobs = [...article.content.matchAll(SHORTCODE)];
  const rendered = [];
  for (const m of jobs) rendered.push(await renderShortcode(m[1], m[2], article));
  let i = 0;
  const withMarkers = article.content.replace(SHORTCODE, () => `\n\n<!--PRODUCT_${i++}-->\n\n`);
  return marked.parse(withMarkers).replace(/<!--PRODUCT_(\d+)-->/g, (_, n) => rendered[Number(n)]);
}

async function loadArticles() {
  const dir = path.resolve('content/articles');
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.md'));
  const articles = [];
  for (const f of files) {
    const { data, content } = parseFrontmatter(await fs.readFile(path.join(dir, f), 'utf8'));
    if (data.draft === 'true') continue;
    articles.push({
      slug: f.replace(/\.md$/, ''),
      title: data.title ?? f,
      description: data.description ?? '',
      date: data.date ?? '1970-01-01',
      updated: data.updated ?? data.date,
      category: data.category,
      content,
    });
  }
  return articles.sort((a, b) => (a.date < b.date ? 1 : -1));
}

function articleListHtml(articles) {
  return `<ul class="article-list">${articles
    .map((a) => {
      const cat = config.categories.find((c) => c.slug === a.category);
      return `<li><a href="${url(`/articles/${a.slug}/`)}">
  <span class="a-cat">${cat ? `${cat.icon} ${esc(cat.name)}` : '記事'}</span>
  <span class="a-title">${esc(a.title)}</span>
  <span class="a-desc">${esc(a.description)}</span>
  <time datetime="${esc(a.date)}">${esc(fmtDate(a.date))}</time></a></li>`;
    })
    .join('')}</ul>`;
}

// ---- ビルド本体 ----
console.log(`\n🏗  ${config.siteName} をビルドします`);
console.log(USE_API ? '  ✅ 楽天APIキーあり：実データを取得します' : '  ℹ️  楽天APIキーなし：手動登録の商品（content/products.json）で作ります');
console.log(`  📦 手動登録の商品：${products.length}件`);
if (hasApiKeys() && !process.env.RAKUTEN_AFFILIATE_ID) console.warn('  ⚠ RAKUTEN_AFFILIATE_ID が未設定です（リンクに報酬が付きません）');

await fs.rm(DIST, { recursive: true, force: true });
await fs.mkdir(DIST, { recursive: true });
await fs.cp('public', DIST, { recursive: true });

const pages = [];
const articles = await loadArticles();

// カテゴリページ（APIあり：楽天の人気ランキング／APIなし：手動登録のおすすめ）
const categoryTop = {};
const catTitle = (c) => (USE_API ? `${c.name}の人気ランキング` : `おすすめの${c.name}`);
for (const c of activeCategories) {
  const items = USE_API ? await getItems(c.keyword) : manualItems(c.slug);
  categoryTop[c.slug] = items.slice(0, 3);
  const related = articles.filter((a) => a.category === c.slug);
  const p = `/ranking/${c.slug}/`;
  pages.push(p);
  await writePage(
    p,
    layout({
      title: catTitle(c),
      description: USE_API
        ? `楽天市場で人気の${c.name}をランキング形式で紹介。価格・レビュー評価・ショップを比較できます。`
        : `おすすめの${c.name}を紹介します。`,
      pathName: p,
      body: `<nav class="breadcrumb"><a href="${url('/')}">トップ</a> › ${esc(catTitle(c))}</nav>
<h1>${c.icon} ${esc(catTitle(c))}</h1>
<p class="lead">${
        USE_API
          ? `楽天市場の検索結果（標準順）をもとに、${esc(c.name)}の人気商品を表示しています。<small>（${esc(fmtDate(builtAt))}更新）</small>`
          : `${esc(c.name)}のおすすめ商品です。価格は掲載時点のものなので、最新の価格は楽天市場でご確認ください。`
      }</p>
${related.length ? `<section class="box"><h2>📝 ${esc(c.name)}の選び方・レビュー記事</h2>${articleListHtml(related)}</section>` : ''}
${cardsHtml(items, true)}`,
    }),
  );
}

// 記事ページ
for (const a of articles) {
  const p = `/articles/${a.slug}/`;
  pages.push(p);
  const cat = config.categories.find((c) => c.slug === a.category);
  const body = await renderArticleBody(a);
  await writePage(
    p,
    layout({
      title: a.title,
      description: a.description,
      pathName: p,
      ogType: 'article',
      body: `<nav class="breadcrumb"><a href="${url('/')}">トップ</a> › <a href="${url('/articles/')}">記事</a>${cat && activeCategories.includes(cat) ? ` › <a href="${url(`/ranking/${cat.slug}/`)}">${esc(cat.name)}</a>` : ''}</nav>
<article class="article">
  <h1>${esc(a.title)}</h1>
  <p class="dates">公開日：<time datetime="${esc(a.date)}">${esc(fmtDate(a.date))}</time>${a.updated && a.updated !== a.date ? `　更新日：${esc(fmtDate(a.updated))}` : ''}</p>
  <p class="pr-note">※この記事には広告（楽天アフィリエイト）を含みます。</p>
  ${body}
</article>
${cat && activeCategories.includes(cat) ? `<p class="more"><a class="btn outline" href="${url(`/ranking/${cat.slug}/`)}">${cat.icon} ${esc(catTitle(cat))}を見る →</a></p>` : ''}`,
    }),
  );
}

// 記事一覧
pages.push('/articles/');
await writePage(
  '/articles/',
  layout({ title: '記事一覧', pathName: '/articles/', body: `<h1>記事一覧</h1>${articleListHtml(articles)}` }),
);

// トップページ
pages.unshift('/');
await writePage(
  '/',
  layout({
    pathName: '/',
    body: `<section class="hero">
  <h1>${esc(config.tagline)}</h1>
  <p>人気のガジェット・家電を、実用目線の選び方ガイドとおすすめ商品で紹介します。</p>
</section>
<section>
  <h2 class="sec-title">新着記事</h2>
  ${articleListHtml(articles.slice(0, 6))}
  <p class="more"><a href="${url('/articles/')}">記事一覧へ →</a></p>
</section>
${activeCategories
  .map(
    (c) => `<section>
  <h2 class="sec-title">${c.icon} ${esc(USE_API ? `${c.name} 人気TOP3` : `おすすめの${c.name}`)}</h2>
  <div class="products">${categoryTop[c.slug].map((it, i) => productCard(it, { rank: USE_API ? i + 1 : undefined, compact: true })).join('')}</div>
  <p class="more"><a href="${url(`/ranking/${c.slug}/`)}">${esc(catTitle(c))}をもっと見る →</a></p>
</section>`,
  )
  .join('')}`,
  }),
);

// 固定ページ
const staticPages = {
  '/about/': {
    title: '運営者情報',
    body: `<h1>運営者情報</h1>
<table class="info-table"><tr><th>サイト名</th><td>${esc(config.siteName)}</td></tr>
<tr><th>運営者</th><td>${esc(config.author)}</td></tr>
<tr><th>サイトURL</th><td>${esc(SITE_URL)}</td></tr>
<tr><th>お問い合わせ</th><td>（お問い合わせフォームやメールアドレスをここに記載してください）</td></tr></table>
<p>当サイトでは、ガジェットや家電の選び方、おすすめ商品を紹介しています。</p>`,
  },
  '/privacy/': {
    title: 'プライバシーポリシー・免責事項',
    body: `<h1>プライバシーポリシー・免責事項</h1>
<h2>広告について</h2>
<p>当サイトは、楽天グループ株式会社が提供する「楽天アフィリエイト」に参加しています。当サイトのリンクから商品を購入された場合、当サイトに紹介料が支払われることがあります。紹介料は商品の価格に影響しません。</p>
<h2>アクセス解析・Cookieについて</h2>
<p>アフィリエイトプログラムでは、成果の計測のためにCookieが使われます。Cookieはブラウザの設定で無効にできます。</p>
<h2>商品情報について</h2>
<p>掲載している価格・在庫・ポイント倍率などは、楽天ウェブサービスから取得した時点の情報です。実際の内容と異なる場合がありますので、購入前に販売ページでご確認ください。</p>
<h2>免責事項</h2>
<p>当サイトの情報はできる限り正確に掲載するよう努めていますが、正確性や安全性を保証するものではありません。当サイトの情報を利用して生じた損害について、一切の責任を負いかねます。</p>`,
  },
};
for (const [p, v] of Object.entries(staticPages)) {
  pages.push(p);
  await writePage(p, layout({ title: v.title, pathName: p, body: v.body }));
}

await writePage(
  '/404.html',
  layout({ title: 'ページが見つかりません', pathName: '/404.html', body: `<h1>ページが見つかりません</h1><p><a href="${url('/')}">トップへ戻る</a></p>` }),
);

// sitemap.xml / robots.txt
const today = builtAt.toISOString().slice(0, 10);
await fs.writeFile(
  path.join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${esc(SITE_URL + p)}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`,
);
await fs.writeFile(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`);

console.log(`\n✨ 完了：${pages.length + 1} ページを dist/ に出力しました\n`);
