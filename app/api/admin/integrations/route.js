import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { saveSecrets, secretsStatus } from '@/lib/secrets';
import { saveSettings } from '@/lib/settings';

export async function GET() {
  const deny = await requireAdmin(); if (deny) return deny;
  return NextResponse.json(await secretsStatus());
}

export async function PUT(req) {
  const deny = await requireAdmin(); if (deny) return deny;
  const b = await req.json();
  await saveSecrets(b);
  const s = {};
  if ('delhiveryPickupName' in b) s.delhiveryPickupName = String(b.delhiveryPickupName || '').trim();
  if ('pickupPincode' in b) s.pickupPincode = String(b.pickupPincode || '').replace(/\D/g, '').slice(0, 6);
  if (Object.keys(s).length) await saveSettings(s);
  return NextResponse.json(await secretsStatus());
}
