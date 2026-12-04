import { NextResponse } from 'next/server';
import { checkPincode, delhiveryConfigured } from '@/lib/delhivery';

async function indiaPost(pin) {
  try {
    const r = await fetch(`https://api.postalpincode.in/pincode/${pin}`, { cache: 'force-cache' });
    const d = await r.json();
    const po = d?.[0]?.PostOffice?.[0];
    return po ? { city: po.District, state: po.State } : null;
  } catch {
    return null;
  }
}

export async function GET(req) {
  const pin = new URL(req.url).searchParams.get('pin') || '';
  if (!/^\d{6}$/.test(pin)) return NextResponse.json({ error: 'Invalid pincode' }, { status: 400 });
  const post = await indiaPost(pin);
  if (!(await delhiveryConfigured())) return NextResponse.json({ unknown: true, serviceable: true, cod: true, ...(post || {}) });
  try {
    const d = await checkPincode(pin);
    return NextResponse.json({ ...d, city: post?.city || d.city, state: post?.state || d.state });
  } catch (e) {
    return NextResponse.json({ unknown: true, serviceable: true, cod: true, ...(post || {}) });
  }
}
