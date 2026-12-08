import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { getDb, oid } from './db';
import { uploadDir } from './media';
import { getSecrets } from './secrets';

/**
 * Virtual try-on using free Hugging Face Spaces (Gradio).
 * Customer photos and results live in UPLOAD_DIR/tryon and are deleted after 24 hours.
 */
export const TRYON_DIR = () => path.join(uploadDir(), 'tryon');

const SPACES = {
  kolors: {
    id: 'Kwai-Kolors/Kolors-Virtual-Try-On',
    endpoint: '/tryon',
    args: (person, garment, h) => [h(person), h(garment), 0, true],
  },
  idm: {
    id: 'yisol/IDM-VTON',
    endpoint: '/tryon',
    args: (person, garment, h, desc) => [{ background: h(person), layers: [], composite: null }, h(garment), desc || 'kurta set', true, true, 30, 42],
  },
};

export async function saveTemp(buffer, ext = 'jpg') {
  const dir = TRYON_DIR();
  await fs.mkdir(dir, { recursive: true });
  const name = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${ext}`;
  await fs.writeFile(path.join(dir, name), buffer);
  return name;
}

export async function cleanupOld(hours = 24) {
  try {
    const dir = TRYON_DIR();
    const files = await fs.readdir(dir);
    const cutoff = Date.now() - hours * 3600e3;
    await Promise.all(files.map(async (f) => {
      const st = await fs.stat(path.join(dir, f)).catch(() => null);
      if (st && st.mtimeMs < cutoff) await fs.unlink(path.join(dir, f)).catch(() => {});
    }));
    const db = await getDb();
    await db.collection('tryons').updateMany({ createdAt: { $lt: new Date(cutoff) }, deleted: { $ne: true } }, { $set: { deleted: true }, $unset: { person: '', result: '' } });
  } catch {}
}

async function loadGarment(product) {
  const src = product.tryOnImage || product.images?.[0];
  if (!src) throw new Error('This product has no photo for try-on');
  if (src.startsWith('/media/')) return fs.readFile(path.join(uploadDir(), src.replace('/media/', '')));
  const r = await fetch(src);
  return Buffer.from(await r.arrayBuffer());
}

async function runSpace(key, personBuf, garmentBuf, desc, token) {
  const { Client, handle_file } = await import('@gradio/client');
  const sp = SPACES[key];
  const app = await Client.connect(sp.id, token ? { hf_token: token } : {});
  const h = (buf) => handle_file(new Blob([buf], { type: 'image/jpeg' }));
  let endpoint = sp.endpoint;
  try {
    const api = await app.view_api();
    if (!api?.named_endpoints?.[endpoint]) {
      // Space renamed/unnamed its try-on function: pick the endpoint that takes two images.
      const pickImg = (eps) => Object.entries(eps || {}).find(([, e]) => (e.parameters || []).filter((x) => /image|file/i.test(`${x.type?.type || ''} ${x.python_type?.type || ''} ${x.component || ''}`)).length >= 2);
      const named = pickImg(api?.named_endpoints);
      const un = pickImg(api?.unnamed_endpoints);
      if (named) endpoint = named[0];
      else if (un) endpoint = Number(un[0]);
      console.log('[tryon]', key, 'using endpoint', endpoint);
    }
  } catch {}
  const res = await app.predict(endpoint, sp.args(personBuf, garmentBuf, h, desc));
  const out = Array.isArray(res?.data) ? res.data.find((d) => d && (d.url || d.path)) : null;
  if (!out) throw new Error('No image returned');
  const url = out.url || out.path;
  const img = await fetch(url, token ? { headers: { Authorization: `Bearer ${token}` } } : {});
  if (!img.ok) throw new Error(`Result download failed (${img.status})`);
  return Buffer.from(await img.arrayBuffer());
}

/** Process a queued job in the background. */
export async function processJob(jobId) {
  const db = await getDb();
  const col = db.collection('tryons');
  const job = await col.findOne({ _id: oid(jobId) });
  if (!job) return;
  await col.updateOne({ _id: job._id }, { $set: { status: 'running', startedAt: new Date() } });
  const errors = [];
  try {
    const product = await db.collection('products').findOne({ _id: oid(job.productId) });
    const personBuf = await fs.readFile(path.join(TRYON_DIR(), job.person));
    const garmentBuf = await loadGarment(product);
    const settings = (await db.collection('settings').findOne({ _id: 'store' })) || {};
    const order = (settings.tryOnModels || 'idm,kolors').split(',').map((s) => s.trim()).filter((k) => SPACES[k]);
    const token = (await getSecrets()).hfToken;
    const desc = [product.colour, product.fabric, (product.categories || []).includes('kurta-sets') ? 'kurta set' : 'co-ord set'].filter(Boolean).join(' ');
    for (const key of order) {
      try {
        const buf = await runSpace(key, personBuf, garmentBuf, desc, token);
        const name = await saveTemp(buf, 'jpg');
        await col.updateOne({ _id: job._id }, { $set: { status: 'done', result: name, model: key, finishedAt: new Date() } });
        return;
      } catch (e) {
        console.error('[tryon]', key, e?.message || e);
        errors.push(`${key}: ${e?.message || e}`);
      }
    }
    throw new Error(errors.join(' | '));
  } catch (e) {
    await col.updateOne({ _id: job._id }, { $set: { status: 'failed', error: String(e.message || e).slice(0, 500), finishedAt: new Date() } });
  }
}

/** Boot-time check (TRYON_SELFTEST=1): try a product's model photo with another design, log the outcome. */
export async function selfTest() {
  const db = await getDb();
  const prods = await db.collection('products').find({ status: 'active', 'images.0': { $exists: true } }, { projection: { images: 1, slug: 1 } }).sort({ createdAt: -1 }).limit(2).toArray();
  if (prods.length < 2) return console.log('[tryon-selftest] not enough products');
  const person = prods[0].images[0], garmentP = prods[1];
  const personBuf = person.startsWith('/media/') ? await fs.readFile(path.join(uploadDir(), person.replace('/media/', ''))) : Buffer.from(await (await fetch(person)).arrayBuffer());
  const name = await saveTemp(personBuf, 'jpg');
  const r = await db.collection('tryons').insertOne({ key: 'selftest', access: crypto.randomBytes(12).toString('hex'), productId: String(garmentP._id), person: name, status: 'queued', createdAt: new Date(), selftest: true });
  const t0 = Date.now();
  await processJob(r.insertedId);
  const j = await db.collection('tryons').findOne({ _id: r.insertedId });
  console.log(`[tryon-selftest] status=${j.status} model=${j.model || '-'} secs=${Math.round((Date.now() - t0) / 1000)} error=${j.error || '-'} result=${j.result ? `/media/tryon/${j.result}?k=${j.access}` : '-'}`);
}
