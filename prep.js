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

// Where the model's hands/arms covered the outfit the cut-out has holes. Close those gaps
// (but not the neckline) and paint them with the surrounding fabric colour.
function fillHoles(rgba, W, H, r, topY, botY, arm) {
  if (r < 3) return;
  const M = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) M[i] = rgba[i * 4 + 3] > 0 ? 1 : 0;
  const integ = (a) => { const I = new Int32Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += a[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row; } } return I; };
  const box = (I, x, y) => { const a = Math.max(0, x - r), b = Math.max(0, y - r), c = Math.min(W, x + r + 1), d = Math.min(H, y + r + 1); return [I[d * (W + 1) + c] - I[b * (W + 1) + c] - I[d * (W + 1) + a] + I[b * (W + 1) + a], (c - a) * (d - b)]; };
  const I1 = integ(M), D = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) D[y * W + x] = box(I1, x, y)[0] > 0 ? 1 : 0;
  const I2 = integ(D), F = new Uint8Array(W * H);
  let todo = 0;
  for (let y = Math.max(0, topY); y < Math.min(H, botY); y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (M[i]) continue;
    if (!arm[i]) continue;
    const [s, n] = box(I2, x, y); if (s === n) { F[i] = 1; todo++; }
  }
  // any fully enclosed gap (not reachable from the outside) is a hole too, whatever its size
  const out = new Uint8Array(W * H), st = [];
  for (let x = 0; x < W; x++) { st.push(x, (H - 1) * W + x); }
  for (let y = 0; y < H; y++) { st.push(y * W, y * W + W - 1); }
  while (st.length) { const i = st.pop(); if (out[i] || M[i]) continue; out[i] = 1; const x = i % W; if (x > 0) st.push(i - 1); if (x < W - 1) st.push(i + 1); if (i >= W) st.push(i - W); if (i < W * (H - 1)) st.push(i + W); }
  for (let i = topY * W; i < W * H; i++) if (!M[i] && !out[i] && !F[i]) { F[i] = 1; todo++; }
  // the cut edge next to a hand carries some skin colour: widen the area to repaint by a few
  // pixels so the fill only borrows colour from real fabric
  const e = Math.max(4, Math.round(r * 0.25));
  const IF = integ(F);
  const known = M;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!M[i]) continue;
    const a = Math.max(0, x - e), b = Math.max(0, y - e), c = Math.min(W, x + e + 1), d = Math.min(H, y + e + 1);
    if (IF[d * (W + 1) + c] - IF[b * (W + 1) + c] - IF[d * (W + 1) + a] + IF[b * (W + 1) + a] > 0) { F[i] = 2; known[i] = 0; todo++; }
  }
  let guard = 0;
  while (todo > 0 && guard++ < 400) {
    const layer = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; if (!F[i]) continue;
      if (known[i - 1] || known[i + 1] || known[i - W] || known[i + W]) layer.push(i);
    }
    if (!layer.length) break;
    const cols = layer.map((i) => {
      const x = i % W, y = (i / W) | 0; let R = 0, G = 0, B = 0, n = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const j = yy * W + xx; if (!known[j]) continue; R += rgba[j * 4]; G += rgba[j * 4 + 1]; B += rgba[j * 4 + 2]; n++;
      }
      return [R / n, G / n, B / n];
    });
    layer.forEach((i, k) => { const [R, G, B] = cols[k]; const t = (Math.random() - 0.5) * 6; rgba[i * 4] = R + t; rgba[i * 4 + 1] = G + t; rgba[i * 4 + 2] = B + t; rgba[i * 4 + 3] = 255; known[i] = 1; F[i] = 0; todo--; });
  }
}

async function cut(seg, p) {
  const buf = Buffer.from(await (await fetch(STORE + p.i)).arrayBuffer());
  const { data, info } = await sharp(buf).rotate().resize({ height: 1000, withoutEnlargement: true }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const res = await seg(new RawImage(new Uint8ClampedArray(data), W, H, 3));
  const full = new Uint8Array(W * H), face = new Uint8Array(W * H), arm = new Uint8Array(W * H);
  for (const r of res) {
    const isKeep = KEEP.has(r.label), isFace = r.label === 'Face', isArm = r.label === 'Left-arm' || r.label === 'Right-arm';
    if (!isKeep && !isFace && !isArm) continue;
    const m = r.mask, dst = isKeep ? full : isFace ? face : arm;
    for (let y = 0; y < H; y++) { const my = Math.min(m.height - 1, (y * m.height / H) | 0); for (let x = 0; x < W; x++) { const mx = Math.min(m.width - 1, (x * m.width / W) | 0); if (m.data[my * m.width + mx] > 127) dst[y * W + x] = 1; } }
  }
  // Collage photos show 2–3 poses that overlap. Give every clothes pixel to the face it most likely
  // belongs to (closest, scaled by face size, and above it), then keep the full-length pose only.
  {
    const S2 = 4, w2 = Math.ceil(W / S2), h2 = Math.ceil(H / S2), fs = new Uint8Array(w2 * h2);
    for (let y = 0; y < H; y += S2) for (let x = 0; x < W; x += S2) if (face[y * W + x]) fs[(y / S2) * w2 + x / S2] = 1;
    const faces = components(fs, w2, h2).comps.filter((c) => c.n > 12).map((c) => ({ cx: (c.x0 + c.x1) / 2 * S2, cy: (c.y0 + c.y1) / 2 * S2, fw: (c.x1 - c.x0 + 1) * S2, fh: (c.y1 - c.y0 + 1) * S2, top: H, bot: 0, n: 0 }));
    if (faces.length > 1) {
      const owner = new Int16Array(W * H).fill(-1);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x; if (!full[i]) continue;
        let best = -1, bd = 1e9;
        faces.forEach((f, k) => { if (y < f.cy) return; const d = Math.abs(x - f.cx) / f.fw + Math.max(0, (y - f.cy) / f.fh) * 0.04; if (d < bd) { bd = d; best = k; } });
        if (best >= 0) { owner[i] = best; const f = faces[best]; f.n++; if (y < f.top) f.top = y; if (y > f.bot) f.bot = y; }
      }
      const fit = (f) => (f.n > 2000 ? (f.bot - f.top) / f.fh : 0);
      const pickF = faces.reduce((a, b, k) => (fit(b) > fit(faces[a]) ? k : a), 0);
      if (fit(faces[pickF]) > 3) for (let i = 0; i < W * H; i++) if (full[i] && owner[i] !== pickF) full[i] = 0;
    }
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
  // side notches (hand on hip) only in the upper body; the gap between the legs must stay open
  fillHoles(rgba, W, H, Math.round((y1 - y0) * S * 0.06), y0 * S + Math.round((y1 - y0) * S * 0.12), y0 * S + Math.round((y1 - y0) * S * 0.62), arm);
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
