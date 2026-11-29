import { getDb } from './db';
import { saveImageFromUrl } from './media';
import { colourGroup, groupFromSku } from './products';
import { saveSettings } from './settings';

const src = () => (process.env.WP_SOURCE_URL || 'https://sayssy.in').replace(/\/$/, '');

async function getJson(path) {
  const res = await fetch(src() + path, { headers: { Accept: 'application/json', 'User-Agent': 'SayssyImporter/1.0' }, cache: 'no-store' });
  if (!res.ok) throw new Error(`WordPress ${res.status} for ${path}`);
  return { data: await res.json(), total: Number(res.headers.get('x-wp-total') || 0), pages: Number(res.headers.get('x-wp-totalpages') || 1) };
}

function attr(p, name) {
  const a = (p.attributes || []).find((x) => x.name?.toLowerCase() === name.toLowerCase());
  return a?.terms?.map((t) => t.name) || [];
}

function decode(s) {
  return String(s || '').replace(/&amp;/g, '&').replace(/&#8211;/g, '–').replace(/&#8217;/g, '’').replace(/&#8220;|&#8221;/g, '"').replace(/&quot;/g, '"').replace(/&#039;/g, "'");
}

export async function importCategories() {
  const db = await getDb();
  const { data } = await getJson('/wp-json/wc/store/v1/products/categories?per_page=100');
  let order = 0;
  for (const c of data) {
    let image = '';
    if (c.image?.src) {
      try {
        image = await saveImageFromUrl(c.image.src, c.slug);
      } catch {}
    }
    await db.collection('categories').updateOne(
      { slug: c.slug },
      { $set: { name: decode(c.name), slug: c.slug, description: c.description || '', wpId: c.id, ...(image ? { image } : {}) }, $setOnInsert: { order: order++, showInMenu: true, showOnHome: true } },
      { upsert: true }
    );
  }
  return data.length;
}

/** Import one page of products. Returns { page, pages, total, imported, skipped } */
export async function importProductsPage(page = 1, { perPage = 20, refreshImages = false } = {}) {
  const db = await getDb();
  const { data, total, pages } = await getJson(`/wp-json/wc/store/v1/products?per_page=${perPage}&page=${page}&orderby=date&order=desc`);
  let imported = 0, skipped = 0;
  for (const p of data) {
    const existing = await db.collection('products').findOne({ wpId: p.id }, { projection: { images: 1, imagesFromWp: 1 } });
    let images = existing?.images || [];
    if (!existing || refreshImages || !images.length) {
      images = [];
      for (const im of (p.images || []).slice(0, 8)) {
        try {
          images.push(await saveImageFromUrl(im.src, p.slug));
        } catch (e) {
          console.error('img', e.message);
        }
      }
    }
    const minor = p.prices?.currency_minor_unit ?? 2;
    const div = 10 ** minor;
    const price = Math.round(Number(p.prices?.sale_price || p.prices?.price || 0) / div);
    const mrp = Math.round(Number(p.prices?.regular_price || 0) / div) || price;
    const colour = attr(p, 'Colour')[0] || attr(p, 'Color')[0] || '';
    const sizes = attr(p, 'Size');
    const doc = {
      wpId: p.id,
      name: decode(p.name),
      slug: p.slug,
      sku: p.sku || '',
      group: groupFromSku(p.sku),
      description: p.description || '',
      shortDescription: p.short_description || '',
      price,
      mrp,
      images,
      categories: (p.categories || []).map((c) => c.slug),
      fabric: attr(p, 'Fabric')[0] || '',
      colour,
      colourGroup: colourGroup(colour),
      neckline: attr(p, 'Neckline')[0] || '',
      sleeves: attr(p, 'Sleeves')[0] || '',
      occasion: attr(p, 'Occasion').join(', '),
      inStock: p.is_in_stock !== false,
      updatedAt: new Date(),
    };
    const sizeDocs = sortSizeNames(sizes).map((s) => ({ size: s, stock: 10 }));
    await db.collection('products').updateOne(
      { wpId: p.id },
      {
        $set: doc,
        $setOnInsert: { sizes: sizeDocs, trackStock: false, status: 'active', trending: false, featured: false, tags: [], sold: 0, createdAt: new Date(Date.now() - (page - 1) * perPage * 1000 - imported * 1000) },
      },
      { upsert: true }
    );
    imported++;
  }
  return { page, pages, total, imported, skipped };
}

function sortSizeNames(list) {
  const order = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', 'Free Size'];
  return [...list].sort((a, b) => (order.indexOf(a) + 100) % 100 - (order.indexOf(b) + 100) % 100);
}

export async function importPages() {
  const db = await getDb();
  const { data } = await getJson('/wp-json/wp/v2/pages?per_page=50&_fields=id,slug,title,content,status');
  const skip = ['cart', 'checkout', 'my-account', 'shop', 'home', 'wishlist'];
  let n = 0;
  for (const pg of data) {
    if (skip.includes(pg.slug)) continue;
    await db.collection('pages').updateOne(
      { slug: pg.slug },
      { $set: { slug: pg.slug, title: decode(pg.title?.rendered || pg.slug), html: pg.content?.rendered || '', wpId: pg.id, updatedAt: new Date() } },
      { upsert: true }
    );
    n++;
  }
  return n;
}

export async function importLogo() {
  try {
    const url = await saveImageFromUrl(src() + '/wp-content/themes/sayssy-retail-theme/assets/img/logo.png', 'logo');
    await saveSettings({ logoUrl: url });
    return url;
  } catch {
    return null;
  }
}
