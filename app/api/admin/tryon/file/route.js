import fs from 'node:fs/promises';
import path from 'node:path';
import { getDb, oid } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { TRYON_DIR } from '@/lib/tryon';

// Admin-only view of a try-on photo. Only for customers who agreed the team may see it (consentV >= 2).
export async function GET(req) {
  const deny = await requireAdmin(); if (deny) return deny;
  const sp = new URL(req.url).searchParams;
  const db = await getDb();
  const j = await db.collection('tryons').findOne({ _id: oid(sp.get('id')) });
  const which = sp.get('w') === 'result' ? 'result' : 'person';
  if (!j || (j.consentV || 1) < 2 || !j[which]) return new Response('Not available', { status: 404 });
  try {
    const buf = await fs.readFile(path.join(TRYON_DIR(), j[which]));
    return new Response(buf, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store' } });
  } catch {
    return new Response('Deleted', { status: 404 });
  }
}
