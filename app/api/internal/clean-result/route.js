import { NextResponse } from 'next/server';
import { getDb, oid } from '@/lib/db';
import { internalOk } from '@/lib/internal';
import { saveImage } from '@/lib/media';

// Worker posts cleaned photos. Files are named img_<index>; indexes without a file keep the current photo.
export async function POST(req) {
  if (!internalOk(req.headers.get('x-internal-token'))) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const form = await req.formData();
  const type = form.get('type'), id = oid(form.get('id'));
  const db = await getDb();
  const col = db.collection(type === 'category' ? 'categories' : 'products');
  const doc = await col.findOne({ _id: id });
  if (!doc) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const current = type === 'category' ? [doc.image] : doc.images || [];
  const next = [...current];
  let changed = 0;
  for (let i = 0; i < current.length; i++) {
    const f = form.get(`img_${i}`);
    if (f && typeof f !== 'string') {
      next[i] = await saveImage(Buffer.from(await f.arrayBuffer()), `${doc.slug || 'img'}-clean`);
      changed++;
    }
  }
  const set = { textClean: 'done', textCleanAt: new Date() };
  if (changed) {
    if (type === 'category') {
      set.image = next[0];
      if (!doc.originalImage) set.originalImage = current[0];
    } else {
      set.images = next;
      if (!doc.originalImages?.length) set.originalImages = current;
    }
  }
  await col.updateOne({ _id: id }, { $set: set });
  return NextResponse.json({ ok: true, changed });
}
