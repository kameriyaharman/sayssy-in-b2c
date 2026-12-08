'use client';
import { useEffect, useState } from 'react';
import { api } from './api';

export default function TryOnSettings({ s, set }) {
  const [st, setSt] = useState(null);
  useEffect(() => { api('/api/admin/tryon').then(setSt).catch(() => {}); }, []);
  return (
    <>
      <div className="card">
        <h3>✨ Virtual try-on {s.tryOnEnabled ? <span className="tag active">On</span> : <span className="tag draft">Off</span>}</h3>
        <p style={{ color: '#71697d', marginBottom: 14, lineHeight: 1.6 }}>
          Customers upload their photo on a product page and see themselves in that design. It uses free Hugging Face AI models,
          so it can be slow (30–90 sec) or busy at times. Customer photos are deleted automatically after 24 hours.
        </p>
        <div style={{ display: 'grid', gap: 12 }}>
          <label className="chk"><input type="checkbox" checked={!!s.tryOnEnabled} onChange={(e) => set('tryOnEnabled', e.target.checked)} />Show “Try it on” button on the website</label>
          <div className="f"><label>Which designs</label>
            <select style={{ width: '100%', maxWidth: 420 }} value={s.tryOnAllProducts === false ? 'selected' : 'all'} onChange={(e) => set('tryOnAllProducts', e.target.value === 'all')}>
              <option value="all">All designs</option>
              <option value="selected">Only designs I tick in the product editor</option>
            </select>
          </div>
          <div className="fg3">
            <div className="f"><label>Try-ons per customer per day</label><input className="in" type="number" min="1" value={s.tryOnPerCustomer ?? 5} onChange={(e) => set('tryOnPerCustomer', e.target.value)} /></div>
            <div className="f"><label>Total try-ons per day (whole site)</label><input className="in" type="number" min="1" value={s.tryOnDailyCap ?? 300} onChange={(e) => set('tryOnDailyCap', e.target.value)} /></div>
            <div className="f"><label>AI model order</label>
              <select style={{ width: '100%' }} value={s.tryOnModels || 'idm,kolors'} onChange={(e) => set('tryOnModels', e.target.value)}>
                <option value="idm,kolors">IDM-VTON first, then Kolors (recommended)</option>
                <option value="kolors,idm">Kolors first, then IDM-VTON</option>
                <option value="kolors">Kolors only</option>
                <option value="idm">IDM-VTON only</option>
              </select>
            </div>
          </div>
          <small style={{ color: '#8a8398' }}>Tip: add a free Hugging Face token in Settings → Integrations for fewer “busy” errors.</small>
        </div>
      </div>
      {st && (
        <div className="card">
          <h3>Last 24 hours</h3>
          <div className="stats" style={{ marginBottom: 0 }}>
            <div className="stat"><span>Try-ons</span><b>{st.today}</b></div>
            <div className="stat"><span>Successful</span><b>{st.done}</b></div>
            <div className="stat"><span>Failed</span><b>{st.failed}</b></div>
            <div className="stat"><span>By model (all time)</span><b style={{ fontSize: 15 }}>{st.byModel.map((m) => `${m._id}: ${m.n}`).join(' · ') || '—'}</b></div>
          </div>
          {st.recentErrors?.length > 0 && <div style={{ marginTop: 12, fontSize: 12.5, color: '#8a8398' }}><b>Recent errors:</b>{st.recentErrors.map((e) => <div key={e._id}>{new Date(e.createdAt).toLocaleString('en-IN')} — {e.error}</div>)}</div>}
        </div>
      )}
    </>
  );
}
