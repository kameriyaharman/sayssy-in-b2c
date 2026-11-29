import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { saveImage } from '@/lib/media';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { uploadDir } from '@/lib/media';

export async function POST(req) {
  const deny = await requireAdmin(); if (deny) return deny;
  const form = await req.formData();
  const files = form.getAll('files');
  const urls = [];
  for (const f of files) {
    if (!f || typeof f === 'string') continue;
    const buf = Buffer.from(await f.arrayBuffer());
    if (f.type?.startsWith('video/')) {
      await fs.mkdir(uploadDir(), { recursive: true });
      const name = `video-${crypto.randomBytes(6).toString('hex')}.mp4`;
      await fs.writeFile(path.join(uploadDir(), name), buf);
      urls.push(`/media/${name}`);
    } else {
      urls.push(await saveImage(buf, (f.name || 'img').replace(/\.[^.]+$/, '')));
    }
  }
  return NextResponse.json({ urls });
}
