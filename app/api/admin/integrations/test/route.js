import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { checkPincode, shippingCharges } from '@/lib/delhivery';
import { testRazorpay } from '@/lib/razorpay';
import { getSettings } from '@/lib/settings';

export async function POST(req) {
  const deny = await requireAdmin(); if (deny) return deny;
  const { service, pin, weight, cod } = await req.json();
  try {
    if (service === 'razorpay') {
      await testRazorpay();
      return NextResponse.json({ ok: true, message: 'Razorpay keys are working ✓' });
    }
    if (service === 'delhivery') {
      const p = String(pin || '110001');
      const r = await checkPincode(p);
      if (!r.serviceable && !r.city) return NextResponse.json({ ok: true, message: `Token works ✓ — pincode ${p} is not serviceable by Delhivery` });
      return NextResponse.json({ ok: true, message: `Token works ✓ — ${p} ${r.city ? '(' + r.city + ')' : ''}: ${r.serviceable ? 'deliverable' : 'not deliverable'}${r.cod ? ', COD available' : ', prepaid only'}` });
    }
    if (service === 'rate') {
      const s = await getSettings();
      const d = await shippingCharges({ originPin: s.pickupPincode, destPin: String(pin), weightGrams: Number(weight) || s.defaultWeightGrams || 500, cod: !!cod });
      const row = Array.isArray(d) ? d[0] : d;
      const amt = row?.total_amount ?? row?.gross_amount;
      if (amt == null) return NextResponse.json({ ok: false, message: 'Delhivery did not return a rate: ' + JSON.stringify(d).slice(0, 200) });
      return NextResponse.json({ ok: true, message: `Delhivery charge ${s.pickupPincode} → ${pin}, ${Number(weight) || s.defaultWeightGrams || 500} g${cod ? ', COD' : ''}: ₹${Math.round(amt)} (incl. GST)` });
    }
    return NextResponse.json({ ok: false, message: 'Unknown service' }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ ok: false, message: e.message }, { status: 200 });
  }
}
