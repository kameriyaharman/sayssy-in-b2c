'use client';
import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { api } from './api';

const EMPTY = { name: '', sku: '', slug: '', price: '', mrp: '', images: [], categories: [], fabric: '', colour: '', neckline: '', sleeves: '', occasion: '', sizes: ['M', 'L', 'XL', 'XXL'].map((size) => ({ size, stock: 10 })), trackStock: false, inStock: true, status: 'active', trending: false, featured: false, tags: '', description: '', shortDescription: '', weightGrams: '', tryOn: false, tryOnImage: '' };

export async function uploadFiles(files) {
  const fd = new FormData();
  [...files].forEach((f) => fd.append('files', f));
  const r = await api('/api/admin/upload', { method: 'POST', body: fd });
  return r.urls;
}

/** Make 3 extra detail shots (upper body, design close-up, lower) from one photo, in the browser. */
async function makeDetailShots(url) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const W = img.naturalWidth, H = img.naturalHeight;
  const crops = [
    [W * 0.08, H * 0.08, W * 0.84, H * 0.55],
    [W * 0.25, H * 0.22, W * 0.5, H * 0.33],
    [W * 0.1, H * 0.45, W * 0.8, H * 0.55],
  ];
  const blobs = [];
  for (const [x, y, w, h] of crops) {
    const outW = 1200, outH = Math.round((outW * 4) / 3);
    const c = document.createElement('canvas');
    c.width = outW; c.height = outH;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    const r = Math.max(outW / w, outH / h);
    const sw = outW / r, sh = outH / r;
    g.drawImage(img, x + (w - sw) / 2, y + (h - sh) / 2, sw, sh, 0, 0, outW, outH);
    blobs.push(await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.92)));
  }
  return blobs.map((b, i) => new File([b], `detail-${i + 1}.jpg`, { type: 'image/jpeg' }));
}

export default function ProductForm({ id }) {
  const router = useRouter();
  const [p, setP] = useState(id ? null : EMPTY);
  const [cats, setCats] = useState([]);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [upl, setUpl] = useState(false);
  const fileRef = useRef();

  useEffect(() => {
    api('/api/admin/categories').then(setCats).catch(() => {});
    if (id) api(`/api/admin/products/${id}`).then((x) => setP({ ...EMPTY, ...x, tags: (x.tags || []).join(', '), weightGrams: x.weightGrams || '' })).catch((e) => setMsg({ err: e.message }));
  }, [id]);
  if (!p) return <p>Loading…</p>;
  const set = (k) => (e) => setP({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const addImages = async (files) => {
    if (!files?.length) return;
    setUpl(true);
    try {
      const urls = await uploadFiles(files);
      setP((x) => ({ ...x, images: [...x.images, ...urls] }));
    } catch (e) { setMsg({ err: e.message }); }
    setUpl(false);
  };
  const autoShots = async () => {
    if (!p.images[0]) return;
    setUpl(true);
    try {
      const files = await makeDetailShots(p.images[0]);
      const urls = await uploadFiles(files);
      setP((x) => ({ ...x, images: [...x.images, ...urls] }));
      setMsg({ ok: '3 detail images added from the first photo. Remove any you do not like.' });
    } catch (e) { setMsg({ err: 'Could not create images: ' + e.message }); }
    setUpl(false);
  };
  const move = (i, d) => { const a = [...p.images]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; setP({ ...p, images: a }); };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const body = { ...p };
      if (id) {
        await api(`/api/admin/products/${id}`, { method: 'PUT', body });
        setMsg({ ok: 'Saved' });
      } else {
        const r = await api('/api/admin/products', { method: 'POST', body });
        router.push(`/admin/products/${r._id}?created=1`);
      }
    } catch (e2) { setMsg({ err: e2.message }); }
    setBusy(false);
  };
  const del = async () => {
    if (!confirm('Delete this product permanently?')) return;
    await api(`/api/admin/products/${id}`, { method: 'DELETE' });
    router.push('/admin/products');
  };

  return (
    <form onSubmit={save}>
      <div className="ah">
        <div><h1>{id ? 'Edit product' : 'Add product'}</h1>{id && <p><a href={`/p/${p.slug}`} target="_blank" style={{ color: '#f16322' }}>View on site ↗</a></p>}</div>
        <div className="fl">{id && <button type="button" className="ab r" onClick={del}>Delete</button>}<button className="ab o" disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button></div>
      </div>
      {msg && <div className={`msg ${msg.err ? 'err' : 'ok'}`}>{msg.err || msg.ok}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.6fr) minmax(0,1fr)', gap: 18 }} className="pgrid">
        <div>
          <div className="card">
            <h3>Basic details</h3>
            <div className="f" style={{ marginBottom: 14 }}><label>Product name *</label><input className="in" required value={p.name} onChange={set('name')} placeholder="e.g. Yellow Dabu Cotton Co-ord Set" /></div>
            <div className="fg3">
              <div className="f"><label>Selling price (₹) *</label><input className="in" type="number" required value={p.price} onChange={set('price')} /></div>
              <div className="f"><label>MRP (₹)</label><input className="in" type="number" value={p.mrp} onChange={set('mrp')} /><small>{p.mrp > p.price && p.price ? `${Math.round(((p.mrp - p.price) / p.mrp) * 100)}% off shown` : 'Shown crossed out'}</small></div>
              <div className="f"><label>Design no. / SKU</label><input className="in" value={p.sku} onChange={set('sku')} placeholder="JS-1078-1" /><small>Same design, different colours: JS-1078-1, JS-1078-2…</small></div>
            </div>
          </div>
          <div className="card">
            <h3>Photos <span style={{ fontWeight: 400, color: '#8a8398', fontSize: 13 }}>— first photo is the main one</span></h3>
            <div className="imgs">
              {p.images.map((src, i) => (
                <div key={src + i} className={`it ${i === 0 ? 'first' : ''}`}>
                  {/\.mp4$/.test(src) ? <video src={src} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <img src={src} alt="" />}
                  <span className="x" onClick={() => setP({ ...p, images: p.images.filter((_, j) => j !== i) })}>×</span>
                  <div className="mv"><button type="button" onClick={() => move(i, -1)}>◀</button><button type="button" onClick={() => move(i, 1)}>▶</button></div>
                </div>
              ))}
              <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addImages(e.dataTransfer.files); }}>
                {upl ? 'Uploading…' : <>+<br />Add photos</>}
                <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addImages(e.target.files)} />
              </label>
            </div>
            {p.originalImages?.length > 0 && (
              <div className="fl" style={{ marginTop: 12, background: '#f6f3f9', padding: 10, borderRadius: 12 }}>
                <span style={{ fontSize: 13 }}>Text was removed automatically from these photos.</span>
                <button type="button" className="ab sm" onClick={() => setP({ ...p, images: [...p.originalImages] })}>↺ Restore original photos</button>
                <span style={{ fontSize: 12, color: '#8a8398' }}>(then Save)</span>
              </div>
            )}
            {p.images.length > 0 && p.images.length < 5 && (
              <button type="button" className="ab sm" style={{ marginTop: 12 }} disabled={upl} onClick={autoShots}>✨ Make 3 detail photos from the first photo</button>
            )}
          </div>
          <div className="card">
            <h3>Sizes &amp; stock</h3>
            <div className="fl" style={{ marginBottom: 12 }}>
              <label className="chk"><input type="checkbox" checked={p.trackStock} onChange={set('trackStock')} />Track stock per size</label>
              <label className="chk"><input type="checkbox" checked={p.inStock} onChange={set('inStock')} />In stock</label>
            </div>
            <div className="fl">
              {p.sizes.map((s, i) => (
                <div key={i} style={{ border: '1.5px solid #ebe3f0', borderRadius: 12, padding: 8, display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input className="in" style={{ width: 64 }} value={s.size} onChange={(e) => { const a = [...p.sizes]; a[i] = { ...s, size: e.target.value.toUpperCase() }; setP({ ...p, sizes: a }); }} />
                  {p.trackStock && <input className="in" type="number" style={{ width: 70 }} value={s.stock} onChange={(e) => { const a = [...p.sizes]; a[i] = { ...s, stock: e.target.value }; setP({ ...p, sizes: a }); }} />}
                  <button type="button" style={{ color: '#b42318' }} onClick={() => setP({ ...p, sizes: p.sizes.filter((_, j) => j !== i) })}>×</button>
                </div>
              ))}
              <button type="button" className="ab sm" onClick={() => setP({ ...p, sizes: [...p.sizes, { size: '', stock: 10 }] })}>+ Size</button>
            </div>
          </div>
          <div className="card">
            <h3>Description</h3>
            <div className="f" style={{ marginBottom: 12 }}><label>Short description</label><textarea rows={2} value={p.shortDescription} onChange={set('shortDescription')} /></div>
            <div className="f"><label>Full description (HTML allowed)</label><textarea rows={6} value={p.description} onChange={set('description')} /></div>
          </div>
        </div>
        <div>
          <div className="card">
            <h3>Visibility</h3>
            <div className="f" style={{ marginBottom: 12 }}><label>Status</label><select value={p.status} onChange={set('status')} style={{ width: '100%' }}><option value="active">Live on site</option><option value="draft">Hidden</option></select></div>
            <label className="chk" style={{ marginBottom: 8 }}><input type="checkbox" checked={p.trending} onChange={set('trending')} />Show in “Trending” on homepage</label>
          </div>
          <div className="card">
            <h3>✨ Virtual try-on</h3>
            <label className="chk" style={{ marginBottom: 10 }}><input type="checkbox" checked={!!p.tryOn} onChange={set('tryOn')} />Allow try-on for this design</label>
            <small style={{ color: '#8a8398', display: 'block', marginBottom: 10 }}>Only needed if Settings → Try-on is set to “selected designs”.</small>
            <div className="f"><label>Try-on photo (optional)</label>
              <div className="fl">
                {(p.tryOnImage || p.images[0]) && <img src={p.tryOnImage || p.images[0]} alt="" style={{ width: 64, height: 84, objectFit: 'cover', borderRadius: 10 }} />}
                <label className="ab sm">Upload<input type="file" accept="image/*" hidden onChange={async (e) => { const [u] = await uploadFiles(e.target.files); setP((x) => ({ ...x, tryOnImage: u })); }} /></label>
                {p.tryOnImage && <button type="button" className="ab sm r" onClick={() => setP({ ...p, tryOnImage: '' })}>Use main photo</button>}
              </div>
              <small>Best: one model, front-facing, plain background, no text or collage. If empty, the main photo is used.</small>
            </div>
          </div>
          <div className="card">
            <h3>Categories</h3>
            {cats.map((c) => (
              <label key={c._id} className="chk" style={{ marginBottom: 8 }}>
                <input type="checkbox" checked={p.categories.includes(c.slug)} onChange={() => setP({ ...p, categories: p.categories.includes(c.slug) ? p.categories.filter((x) => x !== c.slug) : [...p.categories, c.slug] })} />{c.name}
              </label>
            ))}
            {!cats.length && <p style={{ color: '#8a8398' }}>Create categories first.</p>}
          </div>
          <div className="card">
            <h3>Attributes</h3>
            <div style={{ display: 'grid', gap: 12 }}>
              {[['fabric', 'Fabric', 'Roman, Vatican, Dabu Cotton…'], ['colour', 'Colour', 'Pink, Rama, Mustard Yellow…'], ['neckline', 'Neckline', ''], ['sleeves', 'Sleeves', ''], ['occasion', 'Occasion', 'Festive, Daily wear…'], ['tags', 'Search tags (comma separated)', '']].map(([k, l, ph]) => (
                <div key={k} className="f"><label>{l}</label><input className="in" value={p[k]} onChange={set(k)} placeholder={ph} /></div>
              ))}
              <div className="f"><label>Package weight (grams)</label><input className="in" type="number" value={p.weightGrams} onChange={set('weightGrams')} placeholder="Default from settings" /></div>
              <div className="f"><label>URL slug</label><input className="in" value={p.slug} onChange={set('slug')} placeholder="auto from name" /></div>
            </div>
          </div>
        </div>
      </div>
      <style>{`@media(max-width:900px){.pgrid{grid-template-columns:1fr!important}}`}</style>
    </form>
  );
}
