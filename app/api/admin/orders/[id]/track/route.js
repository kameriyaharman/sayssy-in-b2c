import { NextResponse } from 'next/server';
import { getDb, oid } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { trackShipment, mapStatus } from '@/lib/delhivery';

export async function POST(_req, { params }) {
  const deny = await requireAdmin(); if (deny) return deny;
  const { id } = await params;
  const db = await getDb();
  const o = await db.collection('orders').findOne({ _id: oid(id) });
  if (!o?.shipment?.awb) return NextResponse.json({ error: 'No shipment yet' }, { status: 400 });
  try {
    const t = await trackShipment(o.shipment.awb);
    if (!t) return NextResponse.json({ error: 'No tracking data yet' }, { status: 404 });
    const st = mapStatus(t.status);
    const set = { 'shipment.status': t.status, 'shipment.location': t.location, 'shipment.updatedAt': new Date(), 'shipment.scans': t.scans.slice(0, 30) };
    const upd = { $set: set };
    if (st && st !== o.status && !['cancelled'].includes(o.status)) {
      set.status = st;
      if (st === 'delivered' && o.paymentMethod === 'cod') set.paymentStatus = 'paid';
      upd.$push = { timeline: { at: new Date(), status: st, note: `Delhivery: ${t.status}${t.location ? ' — ' + t.location : ''}` } };
    }
    await db.collection('orders').updateOne({ _id: o._id }, upd);
    return NextResponse.json({ ok: true, tracking: t });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
