'use client';
import { useEffect, useRef, useState } from 'react';
import { useStore } from './StoreProvider';
import { Close } from './Icons';
import { sortSizes } from '@/lib/format';

const LINES = ['Reading your photo…', 'Finding your pose…', 'Draping the fabric…', 'Matching colours & print…', 'Adding the final touches…'];

export default function TryOn({ p }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn tryon-btn full" onClick={() => setOpen(true)}>
        <span>✨</span> Try it on — see how it looks on you
      </button>
      {open && <TryOnModal p={p} onClose={() => setOpen(false)} />}
    </>
  );
}

function TryOnModal({ p, onClose }) {
  const { addToCart } = useStore();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [consent, setConsent] = useState(false);
  const [phone, setPhone] = useState('');
  const [stage, setStage] = useState('upload'); // upload | working | done | error
  const [err, setErr] = useState('');
  const [result, setResult] = useState('');
  const [secs, setSecs] = useState(0);
  const [size, setSize] = useState('');
  const timer = useRef();
  const sizes = sortSizes(p.sizes || []);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    const esc = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', esc); clearInterval(timer.current); };
  }, [onClose]);

  // Fixes phone-photo rotation (EXIF) and fits the image into the 3:4 frame the AI model expects.
  const prep = async (blob) => {
    let bmp;
    try { bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
    catch { bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(blob); }); }
    const W = 768, H = 1024, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    const sc = Math.min(W / bmp.width, H / bmp.height);
    const w = bmp.width * sc, h = bmp.height * sc;
    g.drawImage(bmp, (W - w) / 2, (H - h) / 2, w, h);
    const out = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92));
    return { blob: out, w: bmp.width, h: bmp.height };
  };

  const pick = async (f) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) return setErr('Please choose a photo (JPG or PNG).');
    setErr('');
    try {
      const r = await prep(f);
      if (r.w > r.h * 1.05) { setFile(null); setPreview(''); return setErr('Please use a vertical (portrait) photo where you are standing — not a sideways or close-up selfie.'); }
      const nf = new File([r.blob], 'photo.jpg', { type: 'image/jpeg' });
      setFile(nf);
      setPreview(URL.createObjectURL(nf));
    } catch {
      setErr('Could not read this photo. Please try another one.');
    }
  };

  const friendly = (m) => {
    const t = String(m || '');
    if (/quota|exceeded/i.test(t)) {
      const m2 = t.match(/again in (\d+):(\d+):\d+/);
      const when = m2 ? (Number(m2[1]) > 0 ? `${Number(m2[1])} hr ${Number(m2[2])} min` : `${Number(m2[2]) || 1} min`) : '';
      return `You've used the free try-ons available on this internet connection for now.${when ? ` Please try again in about ${when}.` : ' Please try again later.'}`;
    }
    if (/queue|busy|capacity|GPU/i.test(t)) return 'The free AI service is busy right now. Please try again in a few minutes.';
    return 'We could not create your try-on this time. Please try again with a clear, front-facing photo.';
  };
  const start = async () => {
    if (!file) return setErr('Please add your photo first.');
    if (!consent) return setErr('Please tick the consent box to continue.');
    setErr(''); setStage('working'); setSecs(0);
    const t0 = Date.now();
    clearInterval(timer.current);
    timer.current = setInterval(() => setSecs(Math.round((Date.now() - t0) / 1000)), 1000);
    const fd = new FormData();
    fd.append('photo', file); fd.append('slug', p.slug); fd.append('consent', 'yes'); fd.append('consentV', '2'); fd.append('mode', 'client'); if (phone) fd.append('phone', phone);
    let job;
    try {
      const r = await fetch('/api/tryon', { method: 'POST', body: fd });
      job = await r.json();
      if (!r.ok) throw new Error(job.error || 'Could not start try-on');
    } catch (e) {
      clearInterval(timer.current); setErr(e.message); setStage('error'); return;
    }
    const report = async (data) => {
      const f2 = new FormData(); f2.append('k', job.access);
      Object.entries(data).forEach(([k, v]) => f2.append(k, v));
      return fetch(`/api/tryon/${job.id}`, { method: 'POST', body: f2 }).then((r) => r.json()).catch(() => ({}));
    };
    try {
      // Runs from the customer's own browser, so each customer uses their own free Hugging Face quota.
      const { Client, handle_file } = await import('@gradio/client');
      const garmentBlob = (await prep(await fetch(job.garment).then((r) => r.blob()))).blob;
      const app = await Client.connect(job.space);
      const res = await app.predict('/tryon', [{ background: handle_file(file), layers: [], composite: null }, handle_file(garmentBlob), job.desc || 'kurta set', true, true, 30, 42]);
      const out = Array.isArray(res?.data) ? res.data.find((d) => d && (d.url || d.path)) : null;
      if (!out) throw new Error('No image returned');
      const blob = await fetch(out.url || out.path).then((r) => { if (!r.ok) throw new Error('download ' + r.status); return r.blob(); });
      setResult(URL.createObjectURL(blob));
      setStage('done');
      clearInterval(timer.current);
      report({ result: new File([blob], 'result.jpg', { type: blob.type || 'image/jpeg' }), model: 'idm' });
    } catch (e) {
      clearInterval(timer.current);
      const msg = [e?.title, e?.message || (typeof e === 'object' ? JSON.stringify(e) : String(e))].filter(Boolean).join(': ');
      report({ error: msg });
      setErr(friendly(msg)); setStage('error');
    }
  };

  return (
    <div className="qv" onClick={onClose}>
      <div className="qv-box to-box" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Virtual try-on">
        <button className="qv-x" onClick={onClose} aria-label="Close"><Close /></button>
        <div className="to-hd"><small className="k">Virtual try-on · Beta</small><h3>See <b>{p.name}</b> on you</h3></div>

        {stage === 'upload' && (
          <div className="to-grid">
            <div>
              <label className={`to-drop ${preview ? 'has' : ''}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }}>
                {preview ? <img src={preview} alt="Your photo" /> : (<><div style={{ fontSize: 40 }}>📷</div><b>Upload your photo</b><span>or take one with your camera</span></>)}
                <input type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
              </label>
              {preview && <button className="to-change" onClick={() => { setFile(null); setPreview(''); }}>Change photo</button>}
            </div>
            <div>
              <div className="to-tips">
                <b>For the best result</b>
                <ul>
                  <li>✅ Stand straight, facing the camera</li>
                  <li>✅ Full body or waist-up, arms slightly away</li>
                  <li>✅ Good light, plain background</li>
                  <li>❌ No close-up selfies — your body (at least till the waist) must be visible</li>
                  <li>❌ No group photos, no side poses</li>
                </ul>
              </div>
              <div className="to-garm">{p.tryOnImage || p.images?.[0] ? <img src={p.tryOnImage || p.images[0]} alt="" /> : null}<span>Trying on<br /><b>{p.name}</b></span></div>
              <div className="fld" style={{ marginBottom: 12 }}><label style={{ fontSize: 12.5 }}>Mobile number (optional — for size &amp; style help)</label><input inputMode="numeric" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit mobile" style={{ height: 44 }} /></div>
              <label className="to-consent"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>I agree my photo is used to create this preview. The Sayssy team may view it to help with size and style. It is not shared outside Sayssy and is deleted automatically within 24 hours.</span></label>
              {err && <div className="err-box">{err}</div>}
              <button className="btn bo full" style={{ marginTop: 14, height: 54 }} disabled={!file || !consent} onClick={start}>✨ Show me in this dress</button>
              <p className="to-note">Free AI preview — takes about 1 minute. Fit and colour may differ slightly from the real piece.</p>
            </div>
          </div>
        )}

        {stage === 'working' && (
          <div className="to-work">
            <div className="to-spin">{preview && <img src={preview} alt="" />}<i /></div>
            <h4>{LINES[Math.min(LINES.length - 1, Math.floor(secs / 12))]}</h4>
            <p>{secs}s · usually ready in 20–90 seconds. Please keep this window open.</p>
            <div className="to-bar"><div style={{ width: `${Math.min(95, (secs / 90) * 100)}%` }} /></div>
          </div>
        )}

        {stage === 'done' && (
          <div className="to-res">
            <div className="to-pair">
              <figure><img src={preview} alt="Your photo" /><figcaption>Your photo</figcaption></figure>
              <figure className="main"><img src={result} alt="You wearing this design" /><figcaption>✨ You in {p.name}</figcaption></figure>
            </div>
            <div className="to-act">
              {sizes.length > 0 && (
                <select className="sel" value={size} onChange={(e) => setSize(e.target.value)} aria-label="Size">
                  <option value="">Select size</option>
                  {sizes.map((s) => <option key={s.size} value={s.size} disabled={p.trackStock && !(s.stock > 0)}>{s.size}</option>)}
                </select>
              )}
              <button className="btn bo" onClick={() => { if (sizes.length && !size) return setErr('Please select a size'); addToCart({ productId: p._id, slug: p.slug, name: p.name, price: p.price, mrp: p.mrp, image: p.images?.[0] || '', size, qty: 1 }); onClose(); }}>Love it — add to bag</button>
              <a className="btn bl" href={result} download={`sayssy-tryon-${p.slug}.jpg`}>Download</a>
              <button className="btn bl" onClick={() => { setStage('upload'); setResult(''); }}>Try another photo</button>
            </div>
            {err && <div className="err-box">{err}</div>}
            <p className="to-note">AI preview. The real fabric, fit and colour may look slightly different.</p>
          </div>
        )}

        {stage === 'error' && (
          <div className="to-work">
            <div style={{ fontSize: 44 }}>😕</div>
            <h4>Couldn&apos;t create your try-on</h4>
            <p>{err}</p>
            <button className="btn bo" style={{ marginTop: 14 }} onClick={() => setStage('upload')}>Try again</button>
          </div>
        )}
      </div>
    </div>
  );
}
