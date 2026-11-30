import { NextResponse } from 'next/server';
import { getDb, plain } from '@/lib/db';
import { internalOk } from '@/lib/internal';

// Worker pulls items whose photos still need text removal.
export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  if (!internalOk(req.headers.get('x-internal-token'))) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  if (process.env.CLEANER_ENABLED !== '1') return NextResponse.json({ remaining: 0, items: [] });
  const limit = Math.min(Number(sp.get('limit')) || 10, 50);
  const db = await getDb();
  const cats = await db.collection('categories').find({ image: { $nin: [null, ''] }, textClean: { $ne: 'done' } }, { projection: { image: 1 } }).limit(limit).toArray();
  const prods = await db.collection('products').find({ 'images.0': { $exists: true }, textClean: { $ne: 'done' } }, { projection: { images: 1 } }).sort({ createdAt: -1 }).limit(limit).toArray();
  const remaining = await db.collection('products').countDocuments({ 'images.0': { $exists: true }, textClean: { $ne: 'done' } });
  return NextResponse.json({
    remaining,
    items: plain([...cats.map((c) => ({ type: 'category', id: c._id, images: [c.image] })), ...prods.map((p) => ({ type: 'product', id: p._id, images: p.images }))]),
  });
}
