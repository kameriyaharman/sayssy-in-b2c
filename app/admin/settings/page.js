'use client';
import { useEffect, useState } from 'react';
import { api } from '@/components/admin/api';
import { uploadFiles } from '@/components/admin/ProductForm';

const TABS = ['Homepage', 'Checkout & shipping', 'Store info', 'FAQ', 'Integrations'];

export default function Settings() {
  const [s, setS] = useState(null);
  const [tab, setTab] = useState('Homepage');
  const [msg, setMsg] = useState(null);
  const [cats, setCats] = useState([]);
  useEffect(() => {
    api('/api/admin/settings').then(setS).catch((e) => setMsg({ err: e.message }));
    api('/api/admin/categories').then(setCats).catch(() => {});
  }, []);
  if (!s) return msg ? <div className="msg err">{msg.err}</div> : <p>Loading…</p>;

  const set = (k, v) => setS({ ...s, [k]: v });
  const setHero = (k, v) => setS({ ...s, hero: { ...s.hero, [k]: v } });
  const save = async () => {
    setMsg(null);
    try { const r = await api('/api/admin/settings', { method: 'PUT', body: s }); setS({ ...r, _env: s._env }); setMsg({ ok: 'Settings saved — live on the site now' }); } catch (e) { setMsg({ err: e.message }); }
    window.scrollTo(0, 0);
  };
  const T = ({ k, label, help, type = 'text', obj }) => (
    <div key={k} className="f"><label>{label}</label>
      <input className="in" type={type} value={(obj ? s[obj][k] : s[k]) ?? ''} onChange={(e) => (obj ? setHero(k, e.target.value) : set(k, type === 'number' ? e.target.value : e.target.value))} />
      {help && <small>{help}</small>}
    </div>
  );
  const catOpts = cats.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>);
  const upd = (key, i, patch) => { const a = [...(s[key] || [])]; a[i] = { ...a[i], ...patch }; set(key, a); };

  return (
    <>
      <div className="ah"><div><h1>Settings</h1><p>Everything here updates the live site instantly</p></div><button className="ab o" onClick={save}>Save settings</button></div>
      {msg && <div className={`msg ${msg.err ? 'err' : 'ok'}`}>{msg.err || msg.ok}</div>}
      <div className="tabs2">{TABS.map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>

      {tab === 'Homepage' && (<>
        <div className="card">
          <h3>Announcement bar</h3>
          <textarea rows={4} value={(s.announcements || []).join('\n')} onChange={(e) => set('announcements', e.target.value.split('\n'))} />
          <small style={{ color: '#8a8398' }}>One message per line. They scroll at the top of every page.</small>
        </div>
        <div className="card">
          <h3>Hero banner</h3>
          <div className="fg2">
            {T({ obj: 'hero', k: 'pill', label: 'Top badge text', help: 'e.g. Festive Sale is live · Upto 25% off (leave empty to hide)' })}
            {T({ obj: 'hero', k: 'sealText', label: 'Round offer seal', help: 'e.g. 25% (leave empty to hide)' })}
            {T({ obj: 'hero', k: 'title1', label: 'Heading line 1' })}
            {T({ obj: 'hero', k: 'titleAccent', label: 'Heading orange word' })}
            {T({ obj: 'hero', k: 'title2', label: 'Heading line 3' })}
            <div className="f"><label>Sub-heading</label><input className="in" value={s.hero.subtitle} onChange={(e) => setHero('subtitle', e.target.value)} /></div>
            <div className="f"><label>Main button</label><div className="fl"><input className="in" style={{ flex: 1 }} value={s.hero.primaryCta?.label || ''} onChange={(e) => setHero('primaryCta', { ...s.hero.primaryCta, label: e.target.value })} /><input className="in" style={{ flex: 1 }} value={s.hero.primaryCta?.href || ''} onChange={(e) => setHero('primaryCta', { ...s.hero.primaryCta, href: e.target.value })} placeholder="/c/festive-season" /></div></div>
            <div className="f"><label>Second button</label><div className="fl"><input className="in" style={{ flex: 1 }} value={s.hero.secondaryCta?.label || ''} onChange={(e) => setHero('secondaryCta', { ...s.hero.secondaryCta, label: e.target.value })} /><input className="in" style={{ flex: 1 }} value={s.hero.secondaryCta?.href || ''} onChange={(e) => setHero('secondaryCta', { ...s.hero.secondaryCta, href: e.target.value })} /></div></div>
            <div className="f" style={{ gridColumn: '1/-1' }}><label>Hero products (3 product URL slugs, one per line — centre, left, right)</label><textarea rows={3} value={(s.hero.productSlugs || []).join('\n')} onChange={(e) => setHero('productSlugs', e.target.value.split('\n').map((x) => x.trim().replace(/^.*\/p\//, '')).filter(Boolean))} /><small>Paste product links. Empty = trending products.</small></div>
          </div>
        </div>
        <div className="card">
          <h3>Promo banners (2)</h3>
          {(s.promos || []).map((b, i) => (
            <div key={i} className="fg2" style={{ borderBottom: '1px solid #f1ecf5', paddingBottom: 14, marginBottom: 14 }}>
              <div className="f"><label>Image</label><div className="fl">{b.image && <img src={b.image} alt="" style={{ width: 120, height: 68, objectFit: 'cover', borderRadius: 8 }} />}<label className="ab sm">Change<input hidden type="file" accept="image/*" onChange={async (e) => { const [u] = await uploadFiles(e.target.files); upd('promos', i, { image: u }); }} /></label></div></div>
              <div className="f"><label>Small text</label><input className="in" value={b.kicker} onChange={(e) => upd('promos', i, { kicker: e.target.value })} /></div>
              <div className="f"><label>Title</label><input className="in" value={b.title} onChange={(e) => upd('promos', i, { title: e.target.value })} /></div>
              <div className="f"><label>Text</label><input className="in" value={b.text} onChange={(e) => upd('promos', i, { text: e.target.value })} /></div>
              <div className="f"><label>Button</label><input className="in" value={b.cta} onChange={(e) => upd('promos', i, { cta: e.target.value })} /></div>
              <div className="f"><label>Link</label><input className="in" value={b.href} onChange={(e) => upd('promos', i, { href: e.target.value })} /></div>
            </div>
          ))}
        </div>
        <div className="card">
          <h3>Product rows &amp; spotlight</h3>
          {(s.homeRows || []).map((r, i) => (
            <div key={i} className="fl" style={{ marginBottom: 10 }}>
              <input className="in" value={r.title} onChange={(e) => upd('homeRows', i, { title: e.target.value, kicker: 'SHOP ' + e.target.value.toUpperCase() })} />
              <select value={r.category} onChange={(e) => upd('homeRows', i, { category: e.target.value })}>{catOpts}</select>
              <button className="ab sm r" onClick={() => set('homeRows', s.homeRows.filter((_, j) => j !== i))}>Remove</button>
            </div>
          ))}
          <button className="ab sm" onClick={() => set('homeRows', [...(s.homeRows || []), { title: 'New row', kicker: 'SHOP', category: cats[0]?.slug || '' }])}>+ Add row</button>
          <div className="fg2" style={{ marginTop: 16 }}>
            <div className="f"><label>Spotlight section category</label><select style={{ width: '100%' }} value={s.spotlightCategory} onChange={(e) => set('spotlightCategory', e.target.value)}>{catOpts}</select></div>
            <div className="f"><label>Video (optional, shows a video section)</label><div className="fl"><input className="in" style={{ flex: 1 }} value={s.videoUrl || ''} onChange={(e) => set('videoUrl', e.target.value)} placeholder="Upload MP4 or paste URL" /><label className="ab sm">Upload<input hidden type="file" accept="video/mp4" onChange={async (e) => { const [u] = await uploadFiles(e.target.files); set('videoUrl', u); }} /></label></div></div>
          </div>
        </div>
      </>)}

      {tab === 'Checkout & shipping' && (
        <div className="card">
          <h3>Charges</h3>
          <div className="fg3">
            {T({ k: 'shippingFee', type: 'number', label: 'Shipping fee (₹)', help: '0 = free shipping' })}
            {T({ k: 'freeShippingAbove', type: 'number', label: 'Free shipping above (₹)', help: '0 = not used' })}
            {T({ k: 'codCharge', type: 'number', label: 'COD extra fee (₹)' })}
            {T({ k: 'codMaxOrder', type: 'number', label: 'Max order value for COD (₹)', help: '0 = no limit' })}
          </div>
          <div className="fl" style={{ margin: '16px 0' }}>
            <label className="chk"><input type="checkbox" checked={s.codEnabled !== false} onChange={(e) => set('codEnabled', e.target.checked)} />Cash on Delivery enabled</label>
            <label className="chk"><input type="checkbox" checked={s.onlineEnabled !== false} onChange={(e) => set('onlineEnabled', e.target.checked)} />Online payment (Razorpay) enabled</label>
          </div>
          <h3 style={{ marginTop: 10 }}>Delhivery package defaults</h3>
          <div className="fg3">
            {T({ k: 'delhiveryPickupName', label: 'Delhivery pickup location name', help: 'Exactly as registered in your Delhivery panel (warehouse name)' })}
            {T({ k: 'pickupPincode', label: 'Pickup pincode' })}
            {T({ k: 'defaultWeightGrams', type: 'number', label: 'Weight per piece (grams)' })}
            {T({ k: 'packageL', type: 'number', label: 'Box length (cm)' })}
            {T({ k: 'packageB', type: 'number', label: 'Box width (cm)' })}
            {T({ k: 'packageH', type: 'number', label: 'Box height (cm)' })}
          </div>
        </div>
      )}

      {tab === 'Store info' && (
        <div className="card">
          <div className="fg2">
            {T({ k: 'storeName', label: 'Store name' })}{T({ k: 'tagline', label: 'Tagline' })}
            {T({ k: 'phone', label: 'Phone' })}{T({ k: 'email', label: 'Email' })}
            {T({ k: 'whatsapp', label: 'WhatsApp number (with 91, digits only)', help: 'e.g. 918319332405' })}{T({ k: 'whatsappDisplay', label: 'WhatsApp (display)' })}
            {T({ k: 'gstin', label: 'GSTIN' })}{T({ k: 'supportHours', label: 'Support hours' })}
            <div className="f" style={{ gridColumn: '1/-1' }}><label>Address</label><textarea rows={2} value={s.address} onChange={(e) => set('address', e.target.value)} /></div>
            <div className="f"><label>Logo (colour)</label><div className="fl"><img src={s.logoUrl} alt="" style={{ height: 50 }} /><label className="ab sm">Change<input hidden type="file" accept="image/*" onChange={async (e) => { const [u] = await uploadFiles(e.target.files); set('logoUrl', u); }} /></label></div></div>
            <div className="f"><label>Logo (white, for footer)</label><div className="fl" style={{ background: '#2c0f45', padding: 8, borderRadius: 10 }}><img src={s.logoWhiteUrl} alt="" style={{ height: 50 }} /><label className="ab sm">Change<input hidden type="file" accept="image/*" onChange={async (e) => { const [u] = await uploadFiles(e.target.files); set('logoWhiteUrl', u); }} /></label></div></div>
          </div>
        </div>
      )}

      {tab === 'FAQ' && (
        <div className="card">
          {(s.faq || []).map((f, i) => (
            <div key={i} style={{ borderBottom: '1px solid #f1ecf5', paddingBottom: 12, marginBottom: 12 }}>
              <div className="fl"><input className="in" style={{ flex: 1 }} value={f.q} onChange={(e) => upd('faq', i, { q: e.target.value })} placeholder="Question" /><button className="ab sm r" onClick={() => set('faq', s.faq.filter((_, j) => j !== i))}>Remove</button></div>
              <textarea rows={2} style={{ marginTop: 8 }} value={f.a} onChange={(e) => upd('faq', i, { a: e.target.value })} placeholder="Answer" />
            </div>
          ))}
          <button className="ab sm" onClick={() => set('faq', [...(s.faq || []), { q: '', a: '' }])}>+ Add question</button>
        </div>
      )}

      {tab === 'Integrations' && (
        <div className="card">
          <h3>Connections</h3>
          <p style={{ color: '#71697d', marginBottom: 14 }}>API keys are kept safely in Railway → your service → Variables (never stored in the database).</p>
          <table className="t"><tbody>
            <tr><td><b>Razorpay</b></td><td>{s._env.razorpay ? `✅ Connected (${s._env.razorpayMode} mode)` : '⚠️ Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET'}</td></tr>
            <tr><td><b>Razorpay webhook</b></td><td>{s._env.razorpayWebhook ? '✅ Secret set' : '⚠️ Add RAZORPAY_WEBHOOK_SECRET'} — URL: <code>{typeof window !== 'undefined' ? window.location.origin : ''}/api/razorpay/webhook</code> (events: payment.captured, payment.failed)</td></tr>
            <tr><td><b>Delhivery</b></td><td>{s._env.delhivery ? `✅ Connected (${s._env.delhiveryMode})` : '⚠️ Add DELHIVERY_TOKEN'}</td></tr>
            <tr><td><b>Image storage</b></td><td>{s._env.uploadDir}</td></tr>
          </tbody></table>
        </div>
      )}
      <button className="ab o" style={{ marginTop: 8 }} onClick={save}>Save settings</button>
    </>
  );
}
