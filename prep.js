// Build step: takes product photos from the store, cuts out only the clothes
// (no model, no background) with a free AI model, and saves them for the rail.
import { pipeline, RawImage } from '@huggingface/transformers';
import sharp from 'sharp';
import fs from 'node:fs/promises';

const STORE = 'https://web-production-5e88543a.up.railway.app';
const OUT = 'public/cut';
const KEEP = new Set(['Upper-clothes', 'Skirt', 'Pants', 'Dress', 'Scarf', 'Belt']);
const QUERIES = ['kurta', 'co-ord', 'cotton', 'silk', 'rayon', 'printed', 'set', 'roman', 'embroidered'];
const MAX = 40;

const j = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };

async function products() {
  const seen = new Map();
  for (const q of QUERIES) {
    try { (await j(`${STORE}/api/search?q=${encodeURIComponent(q)}`)).products.forEach((p) => seen.set(p.slug, p)); } catch (e) { console.log('search', q, e.message); }
    if (seen.size >= MAX) break;
  }
  const out = [];
  for (const slug of [...seen.keys()].slice(0, MAX)) {
    try {
      const p = await j(`${STORE}/api/product/${slug}`);
      out.push({ n: p.name, s: p.slug, p: p.price, m: p.mrp, i: p.images?.[0], c: p.colour || '', f: p.fabric || '', sl: p.sleeves || '', sku: p.sku || '', z: (p.sizes || []).map((x) => x.size) });
    } catch (e) { console.log('product', slug, e.message); }
  }
  return out.filter((p) => p.i);
}

// connected components on a small grid
function components(mask, w, h) {
  const lab = new Int32Array(w * h).fill(-1); const comps = [];
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || lab[s] >= 0) continue;
    const c = { id: comps.length, n: 0, x0: w, x1: 0, y0: h, y1: 0 }; const st = [s]; lab[s] = c.id;
    while (st.length) {
      const k = st.pop(), x = k % w, y = (k / w) | 0; c.n++;
      if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const nk = ny * w + nx; if (mask[nk] && lab[nk] < 0) { lab[nk] = c.id; st.push(nk); }
      }
    }
    comps.push(c);
  }
  return { lab, comps };
}

async function cut(seg, p) {
  const buf = Buffer.from(await (await fetch(STORE + p.i)).arrayBuffer());
  const { data, info } = await sharp(buf).rotate().resize({ height: 1000, withoutEnlargement: true }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const res = await seg(new RawImage(new Uint8ClampedArray(data), W, H, 3));
  const full = new Uint8Array(W * H);
  for (const r of res) {
    if (!KEEP.has(r.label)) continue;
    const m = r.mask;
    for (let y = 0; y < H; y++) { const my = Math.min(m.height - 1, (y * m.height / H) | 0); for (let x = 0; x < W; x++) { const mx = Math.min(m.width - 1, (x * m.width / W) | 0); if (m.data[my * m.width + mx] > 127) full[y * W + x] = 1; } }
  }
  // pick the tallest, fullest figure (photos are often collages of 2–3 poses)
  const S = 4, w = Math.ceil(W / S), h = Math.ceil(H / S), small = new Uint8Array(w * h);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (full[y * W + x]) small[((y / S) | 0) * w + ((x / S) | 0)] = 1;
  const { lab, comps } = components(small, w, h);
  if (!comps.length) throw new Error('no clothes found');
  const score = (c) => (c.y1 - c.y0) * Math.sqrt(c.n) * (c.y1 >= h - 3 ? 0.85 : 1);
  const main = comps.reduce((a, b) => (score(b) > score(a) ? b : a));
  const keep = new Set([main.id]);
  for (const c of comps) {
    if (c.id === main.id || c.n < 40) continue;
    // only small loose bits of the same outfit (e.g. trousers split by a hand), never a second pose
    const mw = main.x1 - main.x0, pad = mw * 0.12;
    const inside = c.x0 >= main.x0 - pad && c.x1 <= main.x1 + pad && c.y0 >= main.y0 && c.y1 <= main.y1 + (main.y1 - main.y0) * 0.6;
    if (inside && c.n < main.n * 0.35) keep.add(c.id);
  }
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let k = 0; k < w * h; k++) if (lab[k] >= 0 && keep.has(lab[k])) { const x = k % w, y = (k / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const rgba = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, sl = lab[((y / S) | 0) * w + ((x / S) | 0)];
    rgba[i * 4] = data[i * 3]; rgba[i * 4 + 1] = data[i * 3 + 1]; rgba[i * 4 + 2] = data[i * 3 + 2];
    rgba[i * 4 + 3] = full[i] && sl >= 0 && keep.has(sl) ? 255 : 0;
  }
  const L = Math.max(0, x0 * S - 4), T = Math.max(0, y0 * S - 4), R = Math.min(W, (x1 + 1) * S + 4), B = Math.min(H, (y1 + 1) * S + 4);
  // soften the cut edge slightly
  const alpha = await sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).extractChannel(3).blur(0.8).raw().toBuffer();
  for (let i = 0; i < W * H; i++) rgba[i * 4 + 3] = alpha[i];
  const img = sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).extract({ left: L, top: T, width: R - L, height: B - T }).resize({ height: 700, withoutEnlargement: true });
  const file = `${p.s}.webp`;
  const meta = await img.webp({ quality: 86, alphaQuality: 90 }).toFile(`${OUT}/${file}`);
  // shoulder line: where the hanger should sit
  const topRows = [];
  for (let y = y0; y <= Math.min(y1, y0 + Math.round((y1 - y0) * 0.12)); y++) {
    let a = -1, b = -1; for (let x = x0; x <= x1; x++) if (lab[y * w + x] >= 0 && keep.has(lab[y * w + x])) { if (a < 0) a = x; b = x; }
    if (a >= 0) topRows.push([a, b]);
  }
  const mid = topRows.length ? topRows.reduce((s, [a, b]) => s + (a + b) / 2, 0) / topRows.length : (x0 + x1) / 2;
  const sw = topRows.length ? Math.max(...topRows.map(([a, b]) => b - a)) : (x1 - x0) * 0.6;
  return { cut: '/cut/' + file, w: meta.width, h: meta.height, neck: (mid - x0) / (x1 - x0 + 1), shoulder: sw / (x1 - x0 + 1) };
}

await fs.mkdir(OUT, { recursive: true });
const list = await products();
console.log('products', list.length);
const seg = await pipeline('image-segmentation', 'Xenova/segformer_b2_clothes');
const done = [];
for (const p of list) {
  try { const r = await cut(seg, p); done.push({ ...p, ...r }); console.log('ok', p.s); }
  catch (e) { console.log('skip', p.s, e.message); }
}
await fs.writeFile('public/products.json', JSON.stringify(done));
console.log('done', done.length);
