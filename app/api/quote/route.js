import { NextResponse } from 'next/server';
import { quote, CheckoutError } from '@/lib/orders';

export async function POST(req) {
  try {
    const body = await req.json();
    const q = await quote({ items: body.items, couponCode: body.couponCode, paymentMethod: body.paymentMethod, phone: body.phone });
    return NextResponse.json(q);
  } catch (e) {
    if (e instanceof CheckoutError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error('quote', e);
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
