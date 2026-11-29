import { NextResponse } from 'next/server';
import { getDb, plain } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function GET() {
  const deny = await requireAdmin(); if (deny) return deny;
  const db = await getDb();
  const o = db.collection('orders');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const d30 = new Date(Date.now() - 30 * 864e5);
  const real = { status: { $nin: ['pending', 'cancelled'] } };
  const sum = async (match) => (await o.aggregate([{ $match: match }, { $group: { _id: null, n: { $sum: 1 }, t: { $sum: '$total' } } }]).toArray())[0] || { n: 0, t: 0 };
  const [t, m, all, toShip, products, out, recent, daily, top] = await Promise.all([
    sum({ ...real, createdAt: { $gte: today } }),
    sum({ ...real, createdAt: { $gte: d30 } }),
    sum(real),
    o.countDocuments({ status: { $in: ['confirmed', 'packed'] } }),
    db.collection('products').countDocuments({ status: 'active' }),
    db.collection('products').countDocuments({ status: 'active', $or: [{ inStock: false }, { trackStock: true, 'sizes.stock': { $not: { $gt: 0 } } }] }),
    o.find({}, { projection: { orderNo: 1, 'customer.name': 1, total: 1, status: 1, paymentMethod: 1, createdAt: 1 } }).sort({ createdAt: -1 }).limit(8).toArray(),
    o.aggregate([{ $match: { ...real, createdAt: { $gte: d30 } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } }, n: { $sum: 1 }, t: { $sum: '$total' } } }, { $sort: { _id: 1 } }]).toArray(),
    o.aggregate([{ $match: { ...real, createdAt: { $gte: d30 } } }, { $unwind: '$items' }, { $group: { _id: '$items.name', q: { $sum: '$items.qty' }, t: { $sum: '$items.lineTotal' } } }, { $sort: { q: -1 } }, { $limit: 6 }]).toArray(),
  ]);
  return NextResponse.json(plain({ today: t, month: m, all, toShip, products, out, recent, daily, top }));
}
