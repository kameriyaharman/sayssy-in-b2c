import { NextResponse } from 'next/server';
import { getDb, oid } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { refundRazorpayPayment } from '@/lib/razorpay';

export async function POST(req, { params }) {
  const deny = await requireAdmin(); if (deny) return deny;
  const { id } = await params;
  const { amount } = await req.json().catch(() => ({}));
  const db = await getDb();
  const o = await db.collection('orders').findOne({ _id: oid(id) });
  if (!o?.razorpay?.paymentId) return NextResponse.json({ error: 'No online payment found for this order' }, { status: 400 });
  try {
    const amt = Number(amount) || o.total;
    const r = await refundRazorpayPayment(o.razorpay.paymentId, Math.round(amt * 100));
    await db.collection('orders').updateOne({ _id: o._id }, { $set: { paymentStatus: amt >= o.total ? 'refunded' : 'partially_refunded' }, $push: { refunds: { id: r.id, amount: amt, at: new Date() }, timeline: { at: new Date(), status: 'refund', note: `Refund of ₹${amt} initiated (${r.id})` } } });
    return NextResponse.json({ ok: true, refund: r.id });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
