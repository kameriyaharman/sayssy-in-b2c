import { NextResponse } from 'next/server';
import { getDb, oid, plain } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { normaliseProduct } from '@/lib/products';
import { slugify } from '@/lib/format';

export async function GET(req) {
  const deny = await requireAdmin(); if (deny) return deny;
  const sp = new URL(req.url).searchParams;
  const f = {};
  if (sp.get('q')) {
    const rx = new RegExp(sp.get('q').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    f.$or = [{ name: rx }, { sku: rx }, { fabric: rx }, { colour: rx }];
  }
  if (sp.get('category')) f.categories = sp.get('category');
  if (sp.get('status')) f.status = sp.get('status');
  if (sp.get('stock') === 'out') f.$or = [{ inStock: false }, { trackStock: true, 'sizes.stock': { $not: { $gt: 0 } } }];
  const page = Math.max(1, Number(sp.get('page')) || 1), limit = 50;
  const db = await getDb();
  const [items, total] = await Promise.all([
    db.collection('products').find(f, { projection: { name: 1, slug: 1, sku: 1, price: 1, mrp: 1, images: { $slice: 1 }, status: 1, categories: 1, sizes: 1, trackStock: 1, inStock: 1, trending: 1, sold: 1 } }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    db.collection('products').countDocuments(f),
  ]);
  return NextResponse.json({ items: plain(items), total, pages: Math.ceil(total / limit), page });
}

export async function POST(req) {
  const deny = await requireAdmin(); if (deny) return deny;
  const body = await req.json();
  const db = await getDb();
  if (body.bulk) {
    const ids = (body.ids || []).map(oid).filter(Boolean);
    const set = {
      activate: { status: 'active' }, draft: { status: 'draft' }, trending: { trending: true }, untrend: { trending: false }, outofstock: { inStock: false }, instock: { inStock: true },
    }[body.bulk];
    if (body.bulk === 'delete') await db.collection('products').deleteMany({ _id: { $in: ids } });
    else if (body.bulk === 'addcat' && body.category) await db.collection('products').updateMany({ _id: { $in: ids } }, { $addToSet: { categories: body.category } });
    else if (body.bulk === 'removecat' && body.category) await db.collection('products').updateMany({ _id: { $in: ids } }, { $pull: { categories: body.category } });
    else if (body.bulk === 'discount' && body.percent >= 0) {
      const list = await db.collection('products').find({ _id: { $in: ids } }, { projection: { mrp: 1, price: 1 } }).toArray();
      for (const p of list) { const mrp = p.mrp || p.price; await db.collection('products').updateOne({ _id: p._id }, { $set: { mrp, price: Math.round(mrp * (100 - body.percent) / 100) } }); }
    } else if (set) await db.collection('products').updateMany({ _id: { $in: ids } }, { $set: set });
    return NextResponse.json({ ok: true });
  }
  const doc = normaliseProduct(body);
  if (!doc.name) return NextResponse.json({ error: 'Name is required' }, { status: 400 });
  if (!doc.price) return NextResponse.json({ error: 'Price is required' }, { status: 400 });
  let slug = slugify(doc.slug || `${doc.name}${doc.sku ? '-' + doc.sku : ''}`);
  if (await db.collection('products').findOne({ slug })) slug = `${slug}-${Date.now().toString(36)}`;
  doc.slug = slug;
  doc.createdAt = new Date(); doc.updatedAt = new Date(); doc.sold = 0;
  const r = await db.collection('products').insertOne(doc);
  return NextResponse.json({ _id: String(r.insertedId), slug });
}
