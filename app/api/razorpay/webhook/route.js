import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { verifyWebhookSignature } from '@/lib/razorpay';
import { confirmOrder } from '@/lib/orders';

// Configure in Razorpay Dashboard → Webhooks: URL = <site>/api/razorpay/webhook, events: payment.captured, payment.failed
export async function POST(req) {
  const raw = await req.text();
  if (!(await verifyWebhookSignature(raw, req.headers.get('x-razorpay-signature')))) return NextResponse.json({ error: 'bad signature' }, { status: 400 });
  const evt = JSON.parse(raw);
  const pay = evt?.payload?.payment?.entity;
  if (!pay?.order_id) return NextResponse.json({ ok: true });
  const db = await getDb();
  const o = await db.collection('orders').findOne({ 'razorpay.orderId': pay.order_id });
  if (!o) return NextResponse.json({ ok: true });
  if (evt.event === 'payment.captured' || evt.event === 'order.paid') {
    await confirmOrder(o._id, { paymentStatus: 'paid', 'razorpay.paymentId': pay.id, paidAt: new Date() }, 'Payment captured (webhook)');
  } else if (evt.event === 'payment.failed' && o.status === 'pending') {
    await db.collection('orders').updateOne({ _id: o._id }, { $set: { paymentStatus: 'failed' }, $push: { timeline: { at: new Date(), status: 'payment_failed', note: pay.error_description || 'Payment failed' } } });
  }
  return NextResponse.json({ ok: true });
}
