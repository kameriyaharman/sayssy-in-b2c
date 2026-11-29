import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { requestPickup } from '@/lib/delhivery';
import { getSettings } from '@/lib/settings';

export async function POST(req) {
  const deny = await requireAdmin(); if (deny) return deny;
  const b = await req.json();
  try {
    const s = await getSettings();
    const r = await requestPickup({ date: b.date, time: b.time || '14:00:00', count: Number(b.count) || 1, pickupName: s.delhiveryPickupName || process.env.DELHIVERY_PICKUP_NAME });
    return NextResponse.json({ ok: true, result: r });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
