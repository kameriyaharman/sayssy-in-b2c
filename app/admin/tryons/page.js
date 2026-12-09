'use client';
import { useEffect, useState, useCallback } from 'react';
import { api, dt } from '@/components/admin/api';

export default function TryOnLog() {
  const [d, setD] = useState(null);
  const [st, setSt] = useState(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [big, setBig] = useState(null);
  const load = useCallback(() => {
    api(`/api/admin/tryon?list=1&page=${page}&status=${status}`).then(setD).catch(() => {});
    api('/api/admin/tryon').then(setSt).catch(() => {});
  }, [page, status]);
  useEffect(() => { load(); }, [load]);
  const img = (id, w) => `/api/admin/tryon/file?id=${id}&w=${w}`;

  return (
    <>
      <div className="ah"><div><h1>Try-on log</h1><p>Who tried which design. Customer photos are deleted automatically after 24 hours.</p></div><button className="ab" onClick={load}>↻ Refresh</button></div>
      {st && (
        <div className="stats">
          <div className="stat"><span>Last 24 hours</span><b>{st.today}</b></div>
          <div className="stat"><span>Successful</span><b>{st.done}</b></div>
          <div className="stat"><span>Failed</span><b>{st.failed}</b></div>
          <div className="stat"><span>All time</span><b>{d?.total ?? '—'}</b></div>
        </div>
      )}
      <div className="tabs2">{[['', 'All'], ['done', 'Successful'], ['failed', 'Failed'], ['running', 'In progress']].map(([k, l]) => <button key={k} className={status === k ? 'on' : ''} onClick={() => { setStatus(k); setPage(1); }}>{l}</button>)}</div>
      <div className="card tw">
        <table className="t">
          <thead><tr><th>Time</th><th>Design</th><th>Customer photo</th><th>Result</th><th>Mobile</th><th>Status</th></tr></thead>
          <tbody>
            {d?.items.map((j) => (
              <tr key={j._id}>
                <td style={{ whiteSpace: 'nowrap' }}>{dt(j.createdAt)}</td>
                <td>{j.product ? <a href={`/p/${j.product.slug}`} target="_blank" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>{j.product.image && <img src={j.product.image} alt="" />}<span style={{ fontWeight: 600 }}>{j.product.name}</span></a> : '—'}</td>
                <td>{j.photos?.person ? <img src={img(j._id, 'person')} alt="" style={{ cursor: 'zoom-in' }} onClick={() => setBig(img(j._id, 'person'))} onError={(e) => { e.currentTarget.replaceWith(Object.assign(document.createElement('span'), { textContent: 'Deleted', style: 'color:#8a8398;font-size:12px' })); }} /> : <span style={{ color: '#8a8398', fontSize: 12 }}>{j.private ? 'Private (older consent)' : 'Deleted after 24h'}</span>}</td>
                <td>{j.photos?.result ? <img src={img(j._id, 'result')} alt="" style={{ cursor: 'zoom-in' }} onClick={() => setBig(img(j._id, 'result'))} onError={(e) => { e.currentTarget.replaceWith(Object.assign(document.createElement('span'), { textContent: 'Deleted', style: 'color:#8a8398;font-size:12px' })); }} /> : <span style={{ color: '#8a8398', fontSize: 12 }}>—</span>}</td>
                <td>{j.phone ? <a href={`https://wa.me/91${j.phone}`} target="_blank" style={{ color: '#1f9d55', fontWeight: 700 }}>{j.phone}</a> : <span style={{ color: '#8a8398' }}>—</span>}</td>
                <td><span className={`tag ${j.status === 'done' ? 'delivered' : j.status === 'failed' ? 'failed' : 'pending'}`}>{j.status}</span>{j.secs != null && <div style={{ fontSize: 11, color: '#8a8398', marginTop: 3 }}>{j.secs}s{j.model ? ` · ${j.model}` : ''}</div>}{j.error && <div style={{ fontSize: 11, color: '#b42318', marginTop: 3, maxWidth: 220, wordBreak: 'break-word' }}>{j.error}</div>}</td>
              </tr>
            ))}
            {d && !d.items.length && <tr><td colSpan={6} style={{ textAlign: 'center', color: '#8a8398', padding: 30 }}>No try-ons yet.</td></tr>}
          </tbody>
        </table>
        {d?.pages > 1 && <div className="fl" style={{ justifyContent: 'center', marginTop: 16 }}><button className="ab sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button><span>Page {page} of {d.pages}</span><button className="ab sm" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Next →</button></div>}
      </div>
      {big && <div onClick={() => setBig(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(20,8,32,.8)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, cursor: 'zoom-out' }}><img src={big} alt="" style={{ maxHeight: '92vh', maxWidth: '92vw', borderRadius: 14 }} /></div>}
    </>
  );
}
