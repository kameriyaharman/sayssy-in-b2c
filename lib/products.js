import { getDb, plain, oid } from './db';
import { sortSizes } from './format';

export const PUBLIC_FIELDS = {
  name: 1, slug: 1, price: 1, mrp: 1, images: { $slice: 2 }, colour: 1, fabric: 1, sizes: 1, trackStock: 1, inStock: 1, categories: 1, sku: 1, group: 1, trending: 1, createdAt: 1,
};

export function isAvailable(p, size) {
  if (p.inStock === false) return false;
  if (!p.trackStock) return true;
  if (size) return (p.sizes || []).some((s) => s.size === size && s.stock > 0);
  return (p.sizes || []).some((s) => s.stock > 0);
}

export function buildFilter({ category, q, fabric, colour, size, min, max, ids } = {}) {
  const f = { status: 'active' };
  if (category) f.categories = category;
  if (fabric) f.fabric = { $in: [].concat(fabric) };
  if (colour) f.colourGroup = { $in: [].concat(colour).map((c) => c.toLowerCase()) };
  if (size) f['sizes.size'] = { $in: [].concat(size) };
  if (min || max) {
    f.price = {};
    if (min) f.price.$gte = Number(min);
    if (max) f.price.$lte = Number(max);
  }
  if (q) {
    const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    f.$or = [{ name: rx }, { sku: rx }, { fabric: rx }, { colour: rx }, { tags: rx }];
  }
  if (ids) f._id = { $in: ids };
  return f;
}

const SORTS = {
  new: { createdAt: -1 },
  'price-asc': { price: 1, createdAt: -1 },
  'price-desc': { price: -1, createdAt: -1 },
  popular: { sold: -1, createdAt: -1 },
};

export async function listProducts(params = {}) {
  const db = await getDb();
  const limit = Math.min(Number(params.limit) || 24, 60);
  const page = Math.max(Number(params.page) || 1, 1);
  const filter = buildFilter(params);
  const sort = SORTS[params.sort] || SORTS.new;
  const col = db.collection('products');
  const [items, total] = await Promise.all([
    col.find(filter, { projection: PUBLIC_FIELDS }).sort(sort).skip((page - 1) * limit).limit(limit).toArray(),
    col.countDocuments(filter),
  ]);
  return { items: plain(items), total, page, pages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getProductBySlug(slug) {
  const db = await getDb();
  const p = await db.collection('products').findOne({ slug, status: 'active' });
  return plain(p);
}

export async function getSiblings(p) {
  if (!p?.group) return [];
  const db = await getDb();
  const list = await db
    .collection('products')
    .find({ group: p.group, status: 'active', _id: { $ne: oid(p._id) } }, { projection: { name: 1, slug: 1, colour: 1, images: { $slice: 1 } } })
    .limit(12)
    .toArray();
  return plain(list);
}

export async function getRelated(p, limit = 8) {
  const db = await getDb();
  const list = await db
    .collection('products')
    .find({ status: 'active', categories: { $in: (p.categories || []).filter((c) => c !== 'new-arrivals') }, _id: { $ne: oid(p._id) }, group: { $ne: p.group || '__' } }, { projection: PUBLIC_FIELDS })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();
  return plain(list);
}

export async function getCategories({ withCounts = false, menuOnly = false } = {}) {
  const db = await getDb();
  const f = menuOnly ? { showInMenu: { $ne: false } } : {};
  const cats = await db.collection('categories').find(f).sort({ order: 1, name: 1 }).toArray();
  if (withCounts) {
    const counts = await db
      .collection('products')
      .aggregate([{ $match: { status: 'active' } }, { $unwind: '$categories' }, { $group: { _id: '$categories', n: { $sum: 1 } } }])
      .toArray();
    const m = Object.fromEntries(counts.map((c) => [c._id, c.n]));
    cats.forEach((c) => (c.count = m[c.slug] || 0));
  }
  // Fallback image: latest product photo from the category
  const missing = cats.filter((c) => !c.image);
  if (missing.length) {
    const used = new Set();
    for (const c of missing) {
      const list = await db
        .collection('products')
        .find({ status: 'active', categories: c.slug, 'images.0': { $exists: true } }, { projection: { images: { $slice: 1 } } })
        .sort({ trending: -1, createdAt: -1 })
        .limit(6)
        .toArray();
      const pick = list.find((p) => !used.has(p.images[0])) || list[0];
      if (pick) {
        c.image = pick.images[0];
        used.add(pick.images[0]);
      }
    }
  }
  return plain(cats);
}

export async function getFacets(category) {
  const db = await getDb();
  const match = { status: 'active', ...(category ? { categories: category } : {}) };
  const [fab, col, sizes, price] = await Promise.all([
    db.collection('products').aggregate([{ $match: match }, { $group: { _id: '$fabric', n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 30 }]).toArray(),
    db.collection('products').aggregate([{ $match: match }, { $group: { _id: '$colourGroup', n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 40 }]).toArray(),
    db.collection('products').aggregate([{ $match: match }, { $unwind: '$sizes' }, { $group: { _id: '$sizes.size', n: { $sum: 1 } } }]).toArray(),
    db.collection('products').aggregate([{ $match: match }, { $group: { _id: null, min: { $min: '$price' }, max: { $max: '$price' } } }]).toArray(),
  ]);
  return {
    fabrics: fab.filter((x) => x._id).map((x) => ({ name: x._id, count: x.n })),
    colours: col.filter((x) => x._id).map((x) => ({ name: x._id, count: x.n })),
    sizes: sortSizes(sizes.filter((x) => x._id).map((x) => x._id)),
    price: price[0] || { min: 0, max: 0 },
  };
}

/** Normalise a product document coming from the admin form. */
export function normaliseProduct(input) {
  const num = (v) => (v === '' || v == null ? 0 : Number(v));
  const sizes = (input.sizes || [])
    .filter((s) => s && s.size)
    .map((s) => ({ size: String(s.size).trim(), stock: num(s.stock) }));
  const colour = String(input.colour || '').trim();
  return {
    name: String(input.name || '').trim(),
    slug: String(input.slug || '').trim(),
    sku: String(input.sku || '').trim(),
    group: String(input.group || '').trim() || groupFromSku(input.sku),
    description: input.description || '',
    shortDescription: input.shortDescription || '',
    price: num(input.price),
    mrp: num(input.mrp),
    images: (input.images || []).filter(Boolean),
    video: input.video || '',
    categories: (input.categories || []).filter(Boolean),
    fabric: String(input.fabric || '').trim(),
    colour,
    colourGroup: colourGroup(colour),
    neckline: input.neckline || '',
    sleeves: input.sleeves || '',
    occasion: input.occasion || '',
    sizes,
    trackStock: !!input.trackStock,
    inStock: input.inStock !== false,
    status: input.status === 'draft' ? 'draft' : 'active',
    trending: !!input.trending,
    featured: !!input.featured,
    tags: (Array.isArray(input.tags) ? input.tags : String(input.tags || '').split(',')).map((t) => t.trim()).filter(Boolean),
    weightGrams: num(input.weightGrams) || null,
    tryOn: !!input.tryOn,
    tryOnImage: input.tryOnImage || '',
  };
}

export function groupFromSku(sku) {
  const s = String(sku || '').trim();
  if (!s) return '';
  const m = s.match(/^(.*?)-\d+$/);
  return (m ? m[1] : s).toUpperCase();
}

export function colourGroup(colour) {
  const c = String(colour || '').toLowerCase().trim();
  if (!c) return '';
  const map = [
    ['rani', 'Rani Pink'], ['pink', 'Pink'], ['rama', 'Rama'], ['green', 'Green'], ['pista', 'Green'], ['mehndi', 'Mehndi'], ['mehandi', 'Mehndi'], ['olive', 'Mehndi'],
    ['rust', 'Rust'], ['orange', 'Orange'], ['sky', 'Sky Blue'], ['navy', 'Blue'], ['blue', 'Blue'], ['firozi', 'Rama'], ['teal', 'Rama'],
    ['mustard', 'Mustard'], ['mustred', 'Mustard'], ['yellow', 'Yellow'], ['lavender', 'Purple'], ['lovender', 'Purple'], ['purple', 'Purple'], ['wine', 'Wine'], ['maroon', 'Wine'],
    ['red', 'Red'], ['peach', 'Peach'], ['grey', 'Grey'], ['gray', 'Grey'], ['black', 'Black'], ['white', 'White'], ['cream', 'Cream'], ['beige', 'Cream'], ['brown', 'Brown'],
  ];
  for (const [k, v] of map) if (c.includes(k)) return v.toLowerCase();
  return c;
}
