// 手動登録の商品（content/products.json）を扱う
// 楽天アフィリエイトのマイページで作った「商品リンク（画像＋テキスト）」のHTMLから商品情報を取り出す。
import fs from 'node:fs/promises';

export const PRODUCTS_FILE = 'content/products.json';

export async function loadProducts() {
  try {
    return JSON.parse(await fs.readFile(PRODUCTS_FILE, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw new Error(`${PRODUCTS_FILE} の書式が正しくありません: ${err.message}`);
  }
}

export async function saveProducts(list) {
  await fs.writeFile(PRODUCTS_FILE, JSON.stringify(list, null, 2) + '\n');
}

const decodeEntities = (s) =>
  s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** 楽天アフィリエイトの商品リンクHTMLを解析する */
export function parseAffiliateHtml(html) {
  const hrefs = [...html.matchAll(/href="(https:\/\/hb\.afl\.rakuten\.co\.jp\/[^"]+)"/g)].map((m) => decodeEntities(m[1]));
  if (!hrefs.length) throw new Error('楽天アフィリエイトのリンク（hb.afl.rakuten.co.jp）が見つかりません');
  const url = hrefs[0];

  const img = html.match(/<img[^>]+src="(https:\/\/hbb\.afl\.rakuten\.co\.jp\/[^"]+)"/);
  const title = html.match(/<p[^>]*>\s*<a[^>]*>([^<]+)<\/a>/);
  const price = html.match(/価格：\s*([\d,]+)\s*円/);
  const date = html.match(/\((\d{4}\/\d{1,2}\/\d{1,2})時点\)/);

  // リンク先の商品ページURL（pc=…）から、ショップIDと商品IDを取り出す
  let itemUrl = '';
  try {
    itemUrl = new URL(url).searchParams.get('pc') ?? '';
  } catch {}
  const m = itemUrl.match(/item\.rakuten\.co\.jp\/([^/]+)\/([^/?]+)/);

  return {
    id: m ? `${m[1]}-${m[2]}` : `item-${Date.now()}`,
    name: title ? decodeEntities(title[1]).trim() : '',
    price: price ? Number(price[1].replace(/,/g, '')) : null,
    priceFrom: /価格：\s*[\d,]+\s*円\s*[～〜~]/.test(html), // 「○○円～」（バリエーションで価格が変わる）
    priceDate: date ? date[1] : new Date().toLocaleDateString('ja-JP'),
    freeShipping: /送料無料/.test(html),
    url,
    image: img ? decodeEntities(img[1]) : null,
    shop: '', // ショップ名はリンクHTMLに含まれないので、必要なら手で書く
    shopCode: m ? m[1] : '',
    itemUrl,
  };
}

/** products.json の1件を、商品カード用の形にする */
export function toCardItem(p) {
  return {
    name: p.name,
    catchcopy: '',
    price: p.price,
    priceFrom: Boolean(p.priceFrom),
    priceDate: p.priceDate,
    url: p.url,
    image: p.image,
    shop: p.shop ?? '',
    reviewAverage: 0,
    reviewCount: 0,
    pointRate: 1,
    postageFlag: p.freeShipping ? 0 : 1,
    comment: p.comment ?? '',
    manual: true,
    sample: false,
  };
}
