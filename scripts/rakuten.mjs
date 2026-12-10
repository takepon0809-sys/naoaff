// 楽天市場 商品検索API のクライアント
// 2026年の仕様変更に対応（openapi.rakuten.co.jp ＋ applicationId / accessKey ＋ Referer 必須）。
// キーが未設定、またはAPIが失敗したときは、キャッシュかサンプルデータを返すので、ビルドは止まらない。
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const CACHE_DIR = path.resolve('.cache');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastRequestAt = 0;

export function hasApiKeys() {
  return Boolean(process.env.RAKUTEN_APP_ID && process.env.RAKUTEN_ACCESS_KEY);
}

function cacheFile(keyword, hits) {
  const h = crypto.createHash('sha1').update(`${keyword}|${hits}`).digest('hex').slice(0, 16);
  return path.join(CACHE_DIR, `search-${h}.json`);
}

function normalize(raw) {
  const it = raw.Item ?? raw; // formatVersion 1 / 2 の両方に対応
  const img = (it.mediumImageUrls ?? [])[0];
  const imageUrl = typeof img === 'string' ? img : img?.imageUrl;
  return {
    name: it.itemName,
    catchcopy: it.catchcopy ?? '',
    price: it.itemPrice,
    url: it.affiliateUrl || it.itemUrl,
    image: imageUrl ? imageUrl.replace(/_ex=\d+x\d+/, '_ex=300x300') : null,
    shop: it.shopName,
    reviewAverage: Number(it.reviewAverage ?? 0),
    reviewCount: Number(it.reviewCount ?? 0),
    pointRate: Number(it.pointRate ?? 1),
    postageFlag: it.postageFlag, // 0=送料込み
    sample: false,
  };
}

// 楽天のURLをアフィリエイトリンクに変換（IDが無ければそのまま返す）
export function affiliateLink(target) {
  const id = process.env.RAKUTEN_AFFILIATE_ID;
  if (!id) return target;
  return `https://hb.afl.rakuten.co.jp/hgc/${id}/?pc=${encodeURIComponent(target)}&m=${encodeURIComponent(target)}`;
}

function sampleItems(keyword, hits) {
  const base = keyword.split(/\s+/)[0];
  const searchUrl = affiliateLink(`https://search.rakuten.co.jp/search/mall/${encodeURIComponent(keyword)}/`);
  return Array.from({ length: hits }, (_, i) => ({
    name: `【サンプル表示】${base} モデル${String.fromCharCode(65 + i)}`,
    catchcopy: 'APIキーを設定すると、ここに実際の楽天市場の商品が表示されます',
    price: 2980 + i * 1500,
    url: searchUrl,
    image: null,
    shop: 'サンプルショップ',
    reviewAverage: 0,
    reviewCount: 0,
    pointRate: 1,
    postageFlag: 0,
    sample: true,
  }));
}

/**
 * キーワードで楽天市場の商品を検索する
 * @param {string} keyword
 * @param {object} opts { hits, sort, endpoint, referer }
 */
export async function searchItems(keyword, { hits = 10, sort = 'standard', endpoint, referer } = {}) {
  const file = cacheFile(keyword, hits);

  if (!hasApiKeys()) return sampleItems(keyword, hits);

  const params = new URLSearchParams({
    applicationId: process.env.RAKUTEN_APP_ID,
    accessKey: process.env.RAKUTEN_ACCESS_KEY,
    keyword,
    hits: String(hits),
    sort,
    imageFlag: '1',
    availability: '1',
    formatVersion: '2',
  });
  if (process.env.RAKUTEN_AFFILIATE_ID) params.set('affiliateId', process.env.RAKUTEN_AFFILIATE_ID);

  // 楽天APIの上限は1秒に1リクエスト程度なので間隔を空ける
  const wait = 1100 - (Date.now() - lastRequestAt);
  if (wait > 0) await sleep(wait);
  lastRequestAt = Date.now();

  try {
    const res = await fetch(`${endpoint}?${params}`, {
      headers: {
        Referer: referer,
        Origin: new URL(referer).origin,
        'X-Access-Key': process.env.RAKUTEN_ACCESS_KEY,
      },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`HTTP ${res.status} ${body.error ?? ''} ${body.error_description ?? ''}`.trim());
    const items = (body.Items ?? []).map(normalize);
    await fs.mkdir(CACHE_DIR, { recursive: true });
    await fs.writeFile(file, JSON.stringify(items, null, 2));
    return items;
  } catch (err) {
    console.warn(`  ⚠ 楽天API取得失敗「${keyword}」: ${err.message}`);
    try {
      const cached = JSON.parse(await fs.readFile(file, 'utf8'));
      console.warn('    → 前回のキャッシュを使います');
      return cached;
    } catch {
      console.warn('    → サンプルデータを使います');
      return sampleItems(keyword, hits);
    }
  }
}
