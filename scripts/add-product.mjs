// 楽天アフィリエイトの商品リンクHTMLを貼り付けて、content/products.json に商品を登録する
//   npm run add-product
//   npm run add-product -- --file link.html --category earphones
import fs from 'node:fs/promises';
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { loadProducts, saveProducts, parseAffiliateHtml, PRODUCTS_FILE } from './products.mjs';

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

const config = JSON.parse(await fs.readFile('site.config.json', 'utf8'));
const rl = readline.createInterface({ input: stdin, output: stdout });

let html = opt('file') ? await fs.readFile(opt('file'), 'utf8') : '';
if (!html) {
  console.log('楽天アフィリエイトで作った「商品リンク」のHTMLを貼り付けて Enter を押してください：');
  html = await rl.question('> ');
}

let product;
try {
  product = parseAffiliateHtml(html);
} catch (err) {
  console.error(`✖ ${err.message}`);
  process.exit(1);
}

console.log(`\n商品名：${product.name}\n価格　：${product.price?.toLocaleString()}円（${product.priceDate}時点）\n`);

let category = opt('category');
if (!category) {
  config.categories.forEach((c, i) => console.log(`  ${i + 1}. ${c.icon} ${c.name} (${c.slug})`));
  const ans = await rl.question('カテゴリの番号：');
  category = config.categories[Number(ans) - 1]?.slug;
}
if (!config.categories.some((c) => c.slug === category)) {
  console.error(`✖ カテゴリ「${category}」は site.config.json にありません`);
  process.exit(1);
}

const short = opt('name') ?? (await rl.question('表示する商品名（短く。空欄なら元の名前のまま）：'));
const comment = opt('comment') ?? (await rl.question('ひとことコメント（任意。自分の感想など）：'));
rl.close();

const list = await loadProducts();
const entry = { ...product, category, name: short.trim() || product.name, title: product.name, comment: comment.trim() };
delete entry.itemUrl;

const idx = list.findIndex((p) => p.id === entry.id);
if (idx >= 0) list[idx] = { ...list[idx], ...entry };
else list.push(entry);
await saveProducts(list);

console.log(`\n✅ ${PRODUCTS_FILE} に「${entry.id}」を${idx >= 0 ? '更新' : '登録'}しました`);
console.log(`   記事では [[item:${entry.id}]] と書くと表示されます`);
