import fs from 'node:fs/promises';
import path from 'node:path';
import { uploadDir, MIME } from '@/lib/media';

export async function GET(_req, { params }) {
  const { path: parts } = await params;
  const name = parts.join('/');
  if (name.includes('..') || name.startsWith('tryon/')) return new Response('Not found', { status: 404 });
  try {
    const file = path.join(uploadDir(), name);
    const buf = await fs.readFile(file);
    const ext = name.split('.').pop().toLowerCase();
    return new Response(buf, { headers: { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'public, max-age=31536000, immutable' } });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
