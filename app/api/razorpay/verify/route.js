import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { verifyPaymentSignature } from '@/lib/razorpay';
import { confirmOrder } from '@/lib/orders';

export async function POST(req) {
  const b = await req.json();
  const db = await getDb();
  const o = await db.collection('orders').findOne({ orderNo: b.orderNo, accessKey: b.accessKey });
  if (!o) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  if (o.razorpay?.orderId !== b.razorpay_order_id) return NextResponse.json({ error: 'Order mismatch' }, { status: 400 });
  const ok = await verifyPaymentSignature({ orderId: b.razorpay_order_id, paymentId: b.razorpay_payment_id, signature: b.razorpay_signature });
  if (!ok) return NextResponse.json({ error: 'Payment could not be verified' }, { status: 400 });
  await confirmOrder(o._id, { paymentStatus: 'paid', 'razorpay.paymentId': b.razorpay_payment_id, 'razorpay.signature': b.razorpay_signature, paidAt: new Date() }, 'Payment received (Razorpay)');
  return NextResponse.json({ ok: true });
}
