import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function GET(req) {
  const deny = await requireAdmin(); if (deny) return deny;
  const db = await getDb();
  if (new URL(req.url).searchParams.get('list')) return list(req, db);
  const since = new Date(Date.now() - 24 * 3600e3);
  const c = db.collection('tryons');
  const [today, done, failed, byModel, recentErrors] = await Promise.all([
    c.countDocuments({ createdAt: { $gte: since } }),
    c.countDocuments({ createdAt: { $gte: since }, status: 'done' }),
    c.countDocuments({ createdAt: { $gte: since }, status: 'failed' }),
    c.aggregate([{ $match: { status: 'done' } }, { $group: { _id: '$model', n: { $sum: 1 } } }]).toArray(),
    c.find({ status: 'failed' }, { projection: { error: 1, createdAt: 1 } }).sort({ createdAt: -1 }).limit(3).toArray(),
  ]);
  return NextResponse.json({ today, done, failed, byModel, recentErrors });
}

async function list(req, db) {
  const sp = new URL(req.url).searchParams;
  const page = Math.max(1, Number(sp.get('page')) || 1), limit = 30;
  const f = { selftest: { $ne: true } };
  if (sp.get('status')) f.status = sp.get('status');
  const c = db.collection('tryons');
  const [items, total] = await Promise.all([
    c.find(f, { projection: { access: 0, key: 0 } }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    c.countDocuments(f),
  ]);
  const ids = [...new Set(items.map((i) => i.productId))];
  const { oid } = await import('@/lib/db');
  const prods = await db.collection('products').find({ _id: { $in: ids.map(oid).filter(Boolean) } }, { projection: { name: 1, slug: 1, images: { $slice: 1 } } }).toArray();
  const pm = Object.fromEntries(prods.map((p) => [String(p._id), p]));
  const out = items.map((j) => {
    const canSee = (j.consentV || 1) >= 2 && !j.deleted;
    return {
      _id: String(j._id), createdAt: j.createdAt, status: j.status, model: j.model || '', phone: j.phone || '',
      secs: j.finishedAt ? Math.round((new Date(j.finishedAt) - new Date(j.createdAt)) / 1000) : null,
      product: pm[j.productId] ? { name: pm[j.productId].name, slug: pm[j.productId].slug, image: pm[j.productId].images?.[0] } : null,
      photos: canSee ? { person: !!j.person, result: !!j.result } : null,
      private: (j.consentV || 1) < 2, deleted: !!j.deleted, error: j.status === 'failed' ? String(j.error || '').slice(0, 200) : '',
    };
  });
  return NextResponse.json({ items: out, total, pages: Math.ceil(total / limit), page });
}
