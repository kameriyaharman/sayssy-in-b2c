import { NextResponse } from 'next/server';
import { getDb, oid } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { getLabel } from '@/lib/delhivery';

export async function GET(_req, { params }) {
  const deny = await requireAdmin(); if (deny) return deny;
  const { id } = await params;
  const db = await getDb();
  const o = await db.collection('orders').findOne({ _id: oid(id) });
  if (!o?.shipment?.awb) return NextResponse.json({ error: 'No shipment yet' }, { status: 400 });
  try {
    const d = await getLabel(o.shipment.awb);
    const url = d?.packages?.[0]?.pdf_download_link || d?.pdf_download_link;
    if (url) return NextResponse.redirect(url);
    return NextResponse.json(d);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
