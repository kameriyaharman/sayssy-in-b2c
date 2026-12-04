import crypto from 'node:crypto';
import { getSecrets } from './secrets';

async function auth() {
  const { razorpayKeyId: id, razorpayKeySecret: secret } = await getSecrets();
  if (!id || !secret) throw new Error('Razorpay keys are not set — add them in Admin → Settings → Integrations');
  return 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64');
}

export async function createRazorpayOrder({ amountPaise, receipt, notes }) {
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { Authorization: await auth(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt, notes, payment_capture: 1 }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.description || 'Razorpay order failed');
  return data;
}

export async function fetchRazorpayPayment(paymentId) {
  const res = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}`, { headers: { Authorization: await auth() } });
  return res.json();
}

export async function refundRazorpayPayment(paymentId, amountPaise) {
  const res = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`, {
    method: 'POST',
    headers: { Authorization: await auth(), 'Content-Type': 'application/json' },
    body: JSON.stringify(amountPaise ? { amount: amountPaise } : {}),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.description || 'Refund failed');
  return data;
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export async function verifyPaymentSignature({ orderId, paymentId, signature }) {
  const expected = crypto.createHmac('sha256', (await getSecrets()).razorpayKeySecret || '').update(`${orderId}|${paymentId}`).digest('hex');
  return safeEqual(expected, signature);
}

export async function verifyWebhookSignature(rawBody, signature) {
  const secret = (await getSecrets()).razorpayWebhookSecret;
  if (!secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqual(expected, signature);
}

export async function testRazorpay() {
  const res = await fetch('https://api.razorpay.com/v1/orders?count=1', { headers: { Authorization: await auth() } });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d?.error?.description || `Razorpay said ${res.status}`);
  return true;
}
