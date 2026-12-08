import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { getDb } from '@/lib/db';
import { getSettings } from '@/lib/settings';
import { saveTemp, cleanupOld, processJob } from '@/lib/tryon';

export const maxDuration = 60;

function clientKey(req) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  return crypto.createHash('sha256').update(ip + (process.env.AUTH_SECRET || '')).digest('hex').slice(0, 24);
}

export async function POST(req) {
  const s = await getSettings();
  if (!s.tryOnEnabled) return NextResponse.json({ error: 'Try-on is not available right now.' }, { status: 403 });
  const form = await req.formData();
  if (form.get('consent') !== 'yes') return NextResponse.json({ error: 'Please accept the photo consent to continue.' }, { status: 400 });
  const file = form.get('photo');
  const slug = String(form.get('slug') || '');
  if (!file || typeof file === 'string') return NextResponse.json({ error: 'Please upload your photo.' }, { status: 400 });
  if (file.size > 12 * 1024 * 1024) return NextResponse.json({ error: 'Photo is too large (max 12 MB).' }, { status: 400 });
  if (!/^image\//.test(file.type || 'image/')) return NextResponse.json({ error: 'Please upload a photo (JPG or PNG).' }, { status: 400 });

  const db = await getDb();
  const product = await db.collection('products').findOne({ slug, status: 'active' }, { projection: { _id: 1, tryOn: 1 } });
  if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  if (!s.tryOnAllProducts && !product.tryOn) return NextResponse.json({ error: 'Try-on is not available for this design yet.' }, { status: 403 });

  const key = clientKey(req);
  const since = new Date(Date.now() - 24 * 3600e3);
  const col = db.collection('tryons');
  const [mine, total, running] = await Promise.all([
    col.countDocuments({ key, createdAt: { $gte: since }, status: 'done' }),
    col.countDocuments({ createdAt: { $gte: since }, status: 'done' }),
    col.countDocuments({ status: { $in: ['queued', 'running'] }, createdAt: { $gte: new Date(Date.now() - 10 * 60e3) } }),
  ]);
  if (mine >= (Number(s.tryOnPerCustomer) || 5)) return NextResponse.json({ error: `You've used today's ${Number(s.tryOnPerCustomer) || 5} free try-ons. Please come back tomorrow.` }, { status: 429 });
  if (s.tryOnDailyCap && total >= Number(s.tryOnDailyCap)) return NextResponse.json({ error: 'Try-on is busy today. Please try again tomorrow.' }, { status: 429 });
  if (running >= 6) return NextResponse.json({ error: 'Many people are trying on right now. Please try again in a minute.' }, { status: 429 });

  cleanupOld().catch(() => {});
  let buf = Buffer.from(await file.arrayBuffer());
  try {
    const sharp = (await import('sharp')).default;
    buf = await sharp(buf).rotate().resize({ width: 1024, height: 1365, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
  } catch {}
  const person = await saveTemp(buf, 'jpg');
  const access = crypto.randomBytes(12).toString('hex');
  const phone = String(form.get('phone') || '').replace(/\D/g, '').slice(-10);
  const consentV = Number(form.get('consentV')) || 1;
  const r = await col.insertOne({ key, access, productId: String(product._id), productSlug: slug, person, phone: /^[6-9]\d{9}$/.test(phone) ? phone : '', consentV, status: 'queued', createdAt: new Date() });
  const prod = await db.collection('products').findOne({ _id: product._id }, { projection: { images: { $slice: 1 }, tryOnImage: 1, colour: 1, fabric: 1, categories: 1 } });
  const garment = prod.tryOnImage || prod.images?.[0] || '';
  const desc = [prod.colour, prod.fabric, (prod.categories || []).includes('kurta-sets') ? 'kurta set' : 'co-ord set'].filter(Boolean).join(' ');
  if (form.get('mode') === 'client') {
    await col.updateOne({ _id: r.insertedId }, { $set: { status: 'running', mode: 'client', startedAt: new Date() } });
    return NextResponse.json({ id: String(r.insertedId), access, garment, desc, space: 'yisol/IDM-VTON' });
  }
  processJob(r.insertedId).catch((e) => console.error('[tryon] job', e));
  return NextResponse.json({ id: String(r.insertedId), access });
}
