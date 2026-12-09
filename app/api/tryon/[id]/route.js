import { NextResponse } from 'next/server';
import { getDb, oid } from '@/lib/db';
import { saveTemp } from '@/lib/tryon';

export async function GET(req, { params }) {
  const { id } = await params;
  const access = new URL(req.url).searchParams.get('k');
  const db = await getDb();
  const j = await db.collection('tryons').findOne({ _id: oid(id), access });
  if (!j) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const waited = Math.round((Date.now() - new Date(j.createdAt).getTime()) / 1000);
  if (['queued', 'running'].includes(j.status) && waited > 300) {
    await db.collection('tryons').updateOne({ _id: j._id }, { $set: { status: 'failed', error: 'timeout' } });
    return NextResponse.json({ status: 'failed', error: 'It took too long. Please try again.' });
  }
  return NextResponse.json({
    status: j.status,
    waited,
    result: j.status === 'done' && j.result ? `/media/tryon/${j.result}?k=${access}` : null,
    error: j.status === 'failed' ? 'We could not create your try-on right now — the free AI service is busy. Please try again in a few minutes.' : null,
  });
}

// Browser-side try-on reports its result (or error) here so it appears in the admin log.
export async function POST(req, { params }) {
  const { id } = await params;
  const form = await req.formData();
  const db = await getDb();
  const col = db.collection('tryons');
  const j = await col.findOne({ _id: oid(id), access: String(form.get('k') || '') });
  if (!j) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const f = form.get('result');
  if (f && typeof f !== 'string' && f.size > 0 && f.size < 15 * 1024 * 1024) {
    const name = await saveTemp(Buffer.from(await f.arrayBuffer()), 'jpg');
    await col.updateOne({ _id: j._id }, { $set: { status: 'done', result: name, model: String(form.get('model') || 'idm'), finishedAt: new Date() } });
    return NextResponse.json({ ok: true, result: `/media/tryon/${name}?k=${j.access}` });
  }
  console.error('[tryon] client failed', String(form.get('error') || '').slice(0, 400));
  await col.updateOne({ _id: j._id }, { $set: { status: 'failed', error: String(form.get('error') || 'browser error').slice(0, 400), finishedAt: new Date() } });
  return NextResponse.json({ ok: true });
}
