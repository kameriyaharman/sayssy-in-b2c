import { NextResponse } from 'next/server';
import { getDb, oid } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { createShipment } from '@/lib/delhivery';
import { getSettings } from '@/lib/settings';

export async function POST(req, { params }) {
  const deny = await requireAdmin(); if (deny) return deny;
  const { id } = await params;
  const db = await getDb();
  const o = await db.collection('orders').findOne({ _id: oid(id) });
  if (!o) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (o.shipment?.awb) return NextResponse.json({ error: `Already shipped with AWB ${o.shipment.awb}` }, { status: 400 });
  if (o.status === 'pending' || o.status === 'cancelled') return NextResponse.json({ error: 'Only confirmed orders can be shipped' }, { status: 400 });
  try {
    const s = await getSettings();
    const b = await req.json().catch(() => ({}));
    const order = b.weightGrams ? { ...o, items: o.items.map((l, i) => ({ ...l, weightGrams: i === 0 ? b.weightGrams / l.qty : 0 })) } : o;
    const { waybill } = await createShipment(order, s);
    await db.collection('orders').updateOne({ _id: o._id }, {
      $set: { shipment: { awb: waybill, courier: 'Delhivery', createdAt: new Date(), status: 'Manifested' }, status: o.status === 'confirmed' || o.status === 'packed' ? 'packed' : o.status, updatedAt: new Date() },
      $push: { timeline: { at: new Date(), status: 'packed', note: `Delhivery shipment created · AWB ${waybill}` } },
    });
    return NextResponse.json({ ok: true, awb: waybill });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
