'use client';
import { useState } from 'react';
import { api } from './api';

function Secret({ label, value, onChange, saved, help, placeholder }) {
  const [show, setShow] = useState(false);
  return (
    <div className="f">
      <label>{label} {saved && <span style={{ color: '#1b7a43', fontWeight: 600 }}>· saved {saved}</span>}</label>
      <div className="fl" style={{ flexWrap: 'nowrap' }}>
        <input className="in" style={{ flex: 1 }} type={show ? 'text' : 'password'} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} placeholder={saved ? 'Leave blank to keep the saved key' : placeholder} />
        <button type="button" className="ab sm" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
      </div>
      {help && <small>{help}</small>}
    </div>
  );
}

export default function Integrations({ s, onSaved }) {
  const env = s._env || {};
  const [f, setF] = useState({
    delhiveryToken: '', delhiveryMode: env.delhiveryMode || 'live',
    delhiveryPickupName: s.delhiveryPickupName || '', pickupPincode: s.pickupPincode || '',
    razorpayKeyId: env.razorpayKeyId || '', razorpayKeySecret: '', razorpayWebhookSecret: '', hfToken: '',
  });
  const [msg, setMsg] = useState({});
  const [busy, setBusy] = useState('');
  const [rate, setRate] = useState({ pin: '110001', weight: s.defaultWeightGrams || 500, cod: false });
  const set = (k) => (v) => setF({ ...f, [k]: typeof v === 'string' ? v : v.target.value });

  const save = async (section, keys) => {
    setBusy(section); setMsg({ ...msg, [section]: null });
    try {
      const body = Object.fromEntries(keys.map((k) => [k, f[k]]));
      const st = await api('/api/admin/integrations', { method: 'PUT', body });
      onSaved(st, { delhiveryPickupName: f.delhiveryPickupName, pickupPincode: f.pickupPincode });
      setF((x) => ({ ...x, delhiveryToken: '', razorpayKeySecret: '', razorpayWebhookSecret: '', hfToken: '' }));
      setMsg((m) => ({ ...m, [section]: { ok: 'Saved ✓ — live on the site now' } }));
    } catch (e) { setMsg((m) => ({ ...m, [section]: { err: e.message } })); }
    setBusy('');
  };
  const test = async (section, body) => {
    setBusy(section + 't'); setMsg({ ...msg, [section]: { ok: 'Testing…' } });
    try {
      const r = await api('/api/admin/integrations/test', { method: 'POST', body });
      setMsg((m) => ({ ...m, [section]: r.ok ? { ok: r.message } : { err: r.message } }));
    } catch (e) { setMsg((m) => ({ ...m, [section]: { err: e.message } })); }
    setBusy('');
  };
  const M = ({ k }) => (msg[k] ? <div className={`msg ${msg[k].err ? 'err' : 'ok'}`} style={{ marginTop: 12, marginBottom: 0 }}>{msg[k].err || msg[k].ok}</div> : null);

  return (
    <>
      <div className="card">
        <h3>🚚 Delhivery {env.delhivery ? <span className="tag active">Connected · {env.delhiveryMode}</span> : <span className="tag draft">Not connected</span>}</h3>
        <div className="fg2">
          <Secret label="API token" value={f.delhiveryToken} onChange={set('delhiveryToken')} saved={env.delhiveryToken} placeholder="Paste token from Delhivery One → Settings → API Setup" help="Delhivery One panel → Settings → API Setup → copy the Live (or Staging) token." />
          <div className="f"><label>Mode</label>
            <select style={{ width: '100%' }} value={f.delhiveryMode} onChange={set('delhiveryMode')}><option value="live">Live (real shipments)</option><option value="staging">Staging (testing only)</option></select>
            <small>Use the matching token: a staging token only works in Staging mode.</small>
          </div>
          <div className="f"><label>Pickup location (warehouse) name</label><input className="in" value={f.delhiveryPickupName} onChange={set('delhiveryPickupName')} placeholder="Exactly as in Delhivery → Warehouses" /><small>Must match the warehouse name in Delhivery letter-for-letter, or shipments will fail.</small></div>
          <div className="f"><label>Pickup pincode</label><input className="in" inputMode="numeric" maxLength={6} value={f.pickupPincode} onChange={(e) => set('pickupPincode')(e.target.value.replace(/\D/g, ''))} /></div>
        </div>
        <div className="fl" style={{ marginTop: 16 }}>
          <button className="ab o" disabled={!!busy} onClick={() => save('dl', ['delhiveryToken', 'delhiveryMode', 'delhiveryPickupName', 'pickupPincode'])}>{busy === 'dl' ? 'Saving…' : 'Save Delhivery'}</button>
          <button className="ab" disabled={!!busy || !env.delhivery} onClick={() => test('dl', { service: 'delhivery', pin: f.pickupPincode || '110001' })}>Test connection</button>
          {env.delhiveryToken && <button className="ab sm r" disabled={!!busy} onClick={() => { if (confirm('Remove the saved Delhivery token?')) { setF({ ...f, delhiveryToken: '__clear__' }); api('/api/admin/integrations', { method: 'PUT', body: { delhiveryToken: '__clear__' } }).then((st) => onSaved(st, {})); } }}>Remove token</button>}
        </div>
        <M k="dl" />
        {env.delhivery && (
          <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid #f1ecf5' }}>
            <b style={{ color: '#4b1e6e' }}>Check Delhivery shipping charge</b>
            <div className="fl" style={{ marginTop: 10 }}>
              <input className="in" style={{ width: 130 }} placeholder="Customer pincode" value={rate.pin} onChange={(e) => setRate({ ...rate, pin: e.target.value.replace(/\D/g, '').slice(0, 6) })} />
              <input className="in" style={{ width: 110 }} type="number" value={rate.weight} onChange={(e) => setRate({ ...rate, weight: e.target.value })} /> grams
              <label className="chk"><input type="checkbox" checked={rate.cod} onChange={(e) => setRate({ ...rate, cod: e.target.checked })} />COD</label>
              <button className="ab sm" disabled={!!busy} onClick={() => test('rate', { service: 'rate', ...rate })}>Get rate</button>
            </div>
            <M k="rate" />
          </div>
        )}
      </div>

      <div className="card">
        <h3>💳 Razorpay {env.razorpay ? <span className="tag active">Connected · {env.razorpayMode}</span> : <span className="tag draft">Not connected</span>}</h3>
        <div className="fg2">
          <div className="f"><label>Key ID</label><input className="in" value={f.razorpayKeyId} onChange={set('razorpayKeyId')} placeholder="rzp_live_… or rzp_test_…" /><small>Razorpay Dashboard → Account &amp; Settings → API Keys.</small></div>
          <Secret label="Key Secret" value={f.razorpayKeySecret} onChange={set('razorpayKeySecret')} saved={env.razorpayKeySecret} placeholder="Paste key secret" />
          <Secret label="Webhook secret" value={f.razorpayWebhookSecret} onChange={set('razorpayWebhookSecret')} saved={env.razorpayWebhookSecret} placeholder="Any strong text you also enter in Razorpay" help={`Razorpay → Webhooks → Add: URL ${typeof window !== 'undefined' ? window.location.origin : ''}/api/razorpay/webhook · events payment.captured, payment.failed · same secret as here.`} />
        </div>
        <div className="fl" style={{ marginTop: 16 }}>
          <button className="ab o" disabled={!!busy} onClick={() => save('rp', ['razorpayKeyId', 'razorpayKeySecret', 'razorpayWebhookSecret'])}>{busy === 'rp' ? 'Saving…' : 'Save Razorpay'}</button>
          <button className="ab" disabled={!!busy || !env.razorpay} onClick={() => test('rp', { service: 'razorpay' })}>Test connection</button>
        </div>
        <M k="rp" />
      </div>

      <div className="card">
        <h3>🤗 Hugging Face (virtual try-on) {env.hfToken ? <span className="tag active">Token saved</span> : <span className="tag">Optional</span>}</h3>
        <p style={{ color: '#71697d', marginBottom: 12 }}>Try-on uses free AI models on Hugging Face. It works without a token, but a free Hugging Face account token gives a bigger free quota and fewer “busy” errors. Make one at huggingface.co → Settings → Access Tokens (type: Read).</p>
        <Secret label="Access token" value={f.hfToken || ''} onChange={set('hfToken')} saved={env.hfToken} placeholder="hf_…" />
        <div className="fl" style={{ marginTop: 14 }}><button className="ab o" disabled={!!busy} onClick={() => save('hf', ['hfToken'])}>{busy === 'hf' ? 'Saving…' : 'Save token'}</button></div>
        <M k="hf" />
      </div>

      <div className="card">
        <h3>Image storage</h3>
        <p style={{ color: '#71697d' }}>{env.uploadDir}</p>
      </div>
    </>
  );
}
