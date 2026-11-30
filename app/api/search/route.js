import { NextResponse } from 'next/server';
import { getDb, plain } from '@/lib/db';
import { buildFilter } from '@/lib/products';

// Predictive search for the header dropdown
export async function GET(req) {
  const q = (new URL(req.url).searchParams.get('q') || '').trim().slice(0, 60);
  if (q.length < 2) return NextResponse.json({ products: [], categories: [], total: 0 });
  const db = await getDb();
  const f = buildFilter({ q });
  const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const [products, total, categories] = await Promise.all([
    db.collection('products').find(f, { projection: { name: 1, slug: 1, price: 1, mrp: 1, images: { $slice: 1 }, sku: 1 } }).sort({ trending: -1, createdAt: -1 }).limit(6).toArray(),
    db.collection('products').countDocuments(f),
    db.collection('categories').find({ name: rx }, { projection: { name: 1, slug: 1 } }).limit(3).toArray(),
  ]);
  return NextResponse.json({ products: plain(products), categories: plain(categories), total });
}
