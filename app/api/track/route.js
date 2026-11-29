import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function POST(req) {
  const b = await req.json();
  const no = String(b.orderNo || '').trim().toUpperCase();
  const phone = String(b.phone || '').replace(/\D/g, '').slice(-10);
  const db = await getDb();
  const o = await db.collection('orders').findOne({ orderNo: no, 'customer.phone': phone }, { projection: { orderNo: 1, accessKey: 1 } });
  if (!o) return NextResponse.json({ error: 'No order found with this order number and phone.' }, { status: 404 });
  return NextResponse.json({ url: `/order/${o.orderNo}?k=${o.accessKey}` });
}
