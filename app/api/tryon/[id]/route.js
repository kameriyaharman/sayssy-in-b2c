import { NextResponse } from 'next/server';
import { getDb, oid } from '@/lib/db';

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
