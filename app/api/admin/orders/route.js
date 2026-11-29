import { NextResponse } from 'next/server';
import { getDb, plain } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function GET(req) {
  const deny = await requireAdmin(); if (deny) return deny;
  const sp = new URL(req.url).searchParams;
  const f = {};
  if (sp.get('status')) f.status = sp.get('status');
  if (sp.get('payment')) f.paymentMethod = sp.get('payment');
  if (sp.get('q')) {
    const q = sp.get('q').trim();
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    f.$or = [{ orderNo: rx }, { 'customer.name': rx }, { 'customer.phone': rx }, { 'shipment.awb': rx }];
  }
  const page = Math.max(1, Number(sp.get('page')) || 1), limit = 50;
  const db = await getDb();
  const [items, total, counts] = await Promise.all([
    db.collection('orders').find(f, { projection: { orderNo: 1, customer: 1, 'address.city': 1, 'address.state': 1, total: 1, status: 1, paymentMethod: 1, paymentStatus: 1, createdAt: 1, 'shipment.awb': 1, items: 1 } }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    db.collection('orders').countDocuments(f),
    db.collection('orders').aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]).toArray(),
  ]);
  if (sp.get('format') === 'csv') {
    const all = await db.collection('orders').find(f).sort({ createdAt: -1 }).limit(5000).toArray();
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['Order', 'Date', 'Name', 'Phone', 'City', 'State', 'Pincode', 'Items', 'Total', 'Payment', 'Status', 'AWB']].concat(
      all.map((o) => [o.orderNo, new Date(o.createdAt).toISOString(), o.customer.name, o.customer.phone, o.address.city, o.address.state, o.address.pincode, o.items.map((l) => `${l.name} ${l.size} x${l.qty}`).join('; '), o.total, o.paymentMethod, o.status, o.shipment?.awb || ''])
    );
    return new Response(rows.map((r) => r.map(esc).join(',')).join('\n'), { headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename=orders.csv' } });
  }
  return NextResponse.json({ items: plain(items), total, pages: Math.ceil(total / limit), page, counts: Object.fromEntries(counts.map((c) => [c._id, c.n])) });
}
