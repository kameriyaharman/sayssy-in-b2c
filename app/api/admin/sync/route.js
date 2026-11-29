import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { trackShipment, mapStatus } from '@/lib/delhivery';

// Refresh Delhivery status for all open shipments.
export async function POST() {
  const deny = await requireAdmin(); if (deny) return deny;
  const db = await getDb();
  const open = await db.collection('orders').find({ 'shipment.awb': { $exists: true }, status: { $in: ['packed', 'shipped', 'out_for_delivery'] } }).limit(100).toArray();
  let updated = 0;
  for (const o of open) {
    try {
      const t = await trackShipment(o.shipment.awb);
      if (!t) continue;
      const st = mapStatus(t.status);
      const set = { 'shipment.status': t.status, 'shipment.location': t.location, 'shipment.updatedAt': new Date() };
      const upd = { $set: set };
      if (st && st !== o.status) {
        set.status = st;
        if (st === 'delivered' && o.paymentMethod === 'cod') set.paymentStatus = 'paid';
        upd.$push = { timeline: { at: new Date(), status: st, note: `Delhivery: ${t.status}` } };
        updated++;
      }
      await db.collection('orders').updateOne({ _id: o._id }, upd);
    } catch {}
  }
  return NextResponse.json({ checked: open.length, updated });
}
