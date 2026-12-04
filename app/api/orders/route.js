import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { getDb } from '@/lib/db';
import { quote, CheckoutError, nextOrderNo, confirmOrder } from '@/lib/orders';
import { createRazorpayOrder } from '@/lib/razorpay';
import { getSecrets } from '@/lib/secrets';

const clean = (s, n = 200) => String(s || '').trim().slice(0, n);

export async function POST(req) {
  try {
    const b = await req.json();
    const customer = { name: clean(b.customer?.name, 80), phone: clean(b.customer?.phone, 15).replace(/\D/g, '').slice(-10), email: clean(b.customer?.email, 120) };
    const a = b.address || {};
    const address = { line1: clean(a.line1), line2: clean(a.line2), landmark: clean(a.landmark), city: clean(a.city, 60), state: clean(a.state, 60), pincode: clean(a.pincode, 6) };
    if (customer.name.length < 2) throw new CheckoutError('Please enter your full name.');
    if (!/^[6-9]\d{9}$/.test(customer.phone)) throw new CheckoutError('Please enter a valid 10-digit mobile number.');
    if (!address.line1 || !address.city || !address.state) throw new CheckoutError('Please complete your delivery address.');
    if (!/^\d{6}$/.test(address.pincode)) throw new CheckoutError('Please enter a valid 6-digit pincode.');
    const method = b.paymentMethod === 'cod' ? 'cod' : 'razorpay';

    const q = await quote({ items: b.items, couponCode: b.couponCode, paymentMethod: method, phone: customer.phone });
    if (q.problems.length) throw new CheckoutError(q.problems[0]);
    if (!q.lines.length) throw new CheckoutError('Your cart is empty.');
    if (b.couponCode && q.couponError) throw new CheckoutError(q.couponError);
    if (method === 'cod' && !q.codAllowed) throw new CheckoutError('Cash on Delivery is not available for this order.');
    if (method === 'razorpay' && !q.onlineEnabled) throw new CheckoutError('Online payment is not available right now. Please choose Cash on Delivery.');

    const db = await getDb();
    const orderNo = await nextOrderNo();
    const accessKey = crypto.randomBytes(12).toString('hex');
    const now = new Date();
    const order = {
      orderNo, accessKey, customer, address, notes: clean(b.notes, 500),
      items: q.lines.map(({ categories, ...l }) => l),
      subtotal: q.subtotal, discount: q.discount, couponCode: q.couponCode, shipping: q.shipping, codCharge: q.codCharge, total: q.total,
      paymentMethod: method, paymentStatus: method === 'cod' ? 'cod' : 'pending', status: 'pending',
      timeline: [{ at: now, status: 'placed', note: method === 'cod' ? 'Order placed (Cash on Delivery)' : 'Awaiting online payment' }],
      createdAt: now, updatedAt: now,
    };
    const ins = await db.collection('orders').insertOne(order);
    const id = String(ins.insertedId);

    if (method === 'cod') {
      await confirmOrder(id, {}, 'Order confirmed (COD)');
      return NextResponse.json({ orderNo, accessKey, done: true });
    }
    const rp = await createRazorpayOrder({ amountPaise: Math.round(q.total * 100), receipt: orderNo, notes: { orderNo } });
    await db.collection('orders').updateOne({ _id: ins.insertedId }, { $set: { 'razorpay.orderId': rp.id } });
    return NextResponse.json({ orderNo, accessKey, razorpay: { key: (await getSecrets()).razorpayKeyId, orderId: rp.id, amount: rp.amount, currency: 'INR' }, customer });
  } catch (e) {
    if (e instanceof CheckoutError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error('order', e);
    return NextResponse.json({ error: 'Could not place the order. Please try again.' }, { status: 500 });
  }
}
