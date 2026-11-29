import { NextResponse } from 'next/server';
import { getDb, oid, plain } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { normaliseProduct } from '@/lib/products';
import { slugify } from '@/lib/format';

export async function GET(_req, { params }) {
  const deny = await requireAdmin(); if (deny) return deny;
  const { id } = await params;
  const db = await getDb();
  const p = await db.collection('products').findOne({ _id: oid(id) });
  return p ? NextResponse.json(plain(p)) : NextResponse.json({ error: 'Not found' }, { status: 404 });
}

export async function PUT(req, { params }) {
  const deny = await requireAdmin(); if (deny) return deny;
  const { id } = await params;
  const body = await req.json();
  const db = await getDb();
  if (body.quick) {
    const allowed = ['status', 'trending', 'inStock', 'price', 'mrp', 'featured'];
    const set = Object.fromEntries(Object.entries(body.quick).filter(([k]) => allowed.includes(k)));
    await db.collection('products').updateOne({ _id: oid(id) }, { $set: { ...set, updatedAt: new Date() } });
    return NextResponse.json({ ok: true });
  }
  const doc = normaliseProduct(body);
  if (!doc.name || !doc.price) return NextResponse.json({ error: 'Name and price are required' }, { status: 400 });
  doc.slug = slugify(doc.slug || doc.name);
  const clash = await db.collection('products').findOne({ slug: doc.slug, _id: { $ne: oid(id) } });
  if (clash) return NextResponse.json({ error: 'Another product already uses this URL slug' }, { status: 400 });
  doc.updatedAt = new Date();
  await db.collection('products').updateOne({ _id: oid(id) }, { $set: doc });
  return NextResponse.json({ ok: true, slug: doc.slug });
}

export async function DELETE(_req, { params }) {
  const deny = await requireAdmin(); if (deny) return deny;
  const { id } = await params;
  const db = await getDb();
  await db.collection('products').deleteOne({ _id: oid(id) });
  return NextResponse.json({ ok: true });
}
