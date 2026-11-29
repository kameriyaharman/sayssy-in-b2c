import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

export function uploadDir() {
  return process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
}

/**
 * Save an image buffer as optimised WebP (max 1400px) and return its public URL.
 * Falls back to the original bytes if sharp cannot process the file.
 */
export async function saveImage(buffer, hint = 'img') {
  const dir = uploadDir();
  await fs.mkdir(dir, { recursive: true });
  const base = `${slugPart(hint)}-${crypto.randomBytes(5).toString('hex')}`;
  try {
    const sharp = (await import('sharp')).default;
    const out = await sharp(buffer).rotate().resize({ width: 1400, withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
    const name = `${base}.webp`;
    await fs.writeFile(path.join(dir, name), out);
    return `/media/${name}`;
  } catch (e) {
    const ext = sniffExt(buffer);
    const name = `${base}.${ext}`;
    await fs.writeFile(path.join(dir, name), buffer);
    return `/media/${name}`;
  }
}

export async function saveImageFromUrl(url, hint) {
  const res = await fetch(url, { headers: { 'User-Agent': 'SayssyImporter/1.0' } });
  if (!res.ok) throw new Error(`Image download failed ${res.status} ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  return saveImage(buf, hint);
}

function slugPart(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'img';
}

function sniffExt(b) {
  if (b[0] === 0x89 && b[1] === 0x50) return 'png';
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpg';
  if (b.slice(0, 4).toString() === 'RIFF') return 'webp';
  if (b.slice(0, 3).toString() === 'GIF') return 'gif';
  return 'bin';
}

export const MIME = { webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', svg: 'image/svg+xml', mp4: 'video/mp4' };
