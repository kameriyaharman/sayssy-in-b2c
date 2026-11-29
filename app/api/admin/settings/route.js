import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getSettings, saveSettings } from '@/lib/settings';

export async function GET() {
  const deny = await requireAdmin(); if (deny) return deny;
  const s = await getSettings();
  return NextResponse.json({ ...s, _env: {
    razorpay: !!process.env.RAZORPAY_KEY_ID && !!process.env.RAZORPAY_KEY_SECRET,
    razorpayMode: String(process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_live') ? 'live' : 'test',
    razorpayWebhook: !!process.env.RAZORPAY_WEBHOOK_SECRET,
    delhivery: !!process.env.DELHIVERY_TOKEN,
    delhiveryMode: process.env.DELHIVERY_MODE === 'staging' ? 'staging' : 'live',
    uploadDir: process.env.UPLOAD_DIR || '(local folder — set UPLOAD_DIR to a Railway volume)',
  } });
}
export async function PUT(req) {
  const deny = await requireAdmin(); if (deny) return deny;
  const body = await req.json();
  delete body._env;
  const num = ['shippingFee', 'freeShippingAbove', 'codCharge', 'codMaxOrder', 'defaultWeightGrams', 'packageL', 'packageB', 'packageH'];
  num.forEach((k) => { if (k in body) body[k] = Number(body[k]) || 0; });
  return NextResponse.json(await saveSettings(body));
}
