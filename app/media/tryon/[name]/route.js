import fs from 'node:fs/promises';
import path from 'node:path';
import { getDb } from '@/lib/db';
import { TRYON_DIR } from '@/lib/tryon';

// Try-on results are private: only the link with the job's access key opens them.
export async function GET(req, { params }) {
  const { name } = await params;
  const k = new URL(req.url).searchParams.get('k');
  if (!/^[\w.-]+$/.test(name) || !k) return new Response('Not found', { status: 404 });
  const db = await getDb();
  const ok = await db.collection('tryons').findOne({ result: name, access: k });
  if (!ok) return new Response('Not found', { status: 404 });
  try {
    const buf = await fs.readFile(path.join(TRYON_DIR(), name));
    return new Response(buf, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store' } });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
