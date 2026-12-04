import { NextResponse } from 'next/server';
import { getDb, oid, plain } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { restock, confirmOrder } from '@/lib/orders';
import { cancelShipment, delhiveryConfigured } from '@/lib/delhivery';
import { ORDER_STATUSES } from '@/lib/format';

export async function GET(_req, { params }) {
  const deny = await requireAdmin(); if (deny) return deny;
  const { id } = await params;
  const db = await getDb();
  const o = await db.collection('orders').findOne({ _id: oid(id) });
  return o ? NextResponse.json(plain(o)) : NextResponse.json({ error: 'Not found' }, { status: 404 });
}

export async function PUT(req, { params }) {
  const deny = await requireAdmin(); if (deny) return deny;
  const { id } = await params;
  const b = await req.json();
  const db = await getDb();
  const o = await db.collection('orders').findOne({ _id: oid(id) });
  if (!o) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const set = { updatedAt: new Date() };
  const push = [];
  if (b.adminNote !== undefined) set.adminNote = String(b.adminNote);
  if (b.paymentStatus) { set.paymentStatus = b.paymentStatus; push.push({ at: new Date(), status: 'payment', note: `Payment marked ${b.paymentStatus}` }); }
  if (b.address) set.address = { ...o.address, ...b.address };
  if (b.status && ORDER_STATUSES.includes(b.status) && b.status !== o.status) {
    if (b.status === 'cancelled' || b.status === 'returned') {
      await restock(o);
      if (b.status === 'cancelled' && o.shipment?.awb && (await delhiveryConfigured())) {
        try { await cancelShipment(o.shipment.awb); push.push({ at: new Date(), status: 'shipment', note: `Delhivery shipment ${o.shipment.awb} cancelled` }); } catch {}
      }
    }
    if (o.status === 'pending' && ['confirmed', 'packed', 'shipped'].includes(b.status)) {
      await confirmOrder(o._id, {}, 'Confirmed manually by admin');
    }
    set.status = b.status;
    push.push({ at: new Date(), status: b.status, note: b.note || 'Status updated by admin' });
  }
  await db.collection('orders').updateOne({ _id: o._id }, { $set: set, ...(push.length ? { $push: { timeline: { $each: push } } } : {}) });
  return NextResponse.json({ ok: true });
}
