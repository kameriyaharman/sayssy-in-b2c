import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function GET() {
  const deny = await requireAdmin(); if (deny) return deny;
  const db = await getDb();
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
