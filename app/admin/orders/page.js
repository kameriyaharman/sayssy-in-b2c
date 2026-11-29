'use client';
import Link from 'next/link';
import { useEffect, useState, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, inr, dt } from '@/components/admin/api';

const TABS = [['', 'All'], ['pending', 'Payment pending'], ['confirmed', 'New / to pack'], ['packed', 'Packed'], ['shipped', 'Shipped'], ['out_for_delivery', 'Out for delivery'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled'], ['returned', 'Returned']];

export default function OrdersPage() {
  return <Suspense fallback={<p>Loading…</p>}><Orders /></Suspense>;
}

function Orders() {
  const sp = useSearchParams();
  const [status, setStatus] = useState(sp.get('status') || '');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [d, setD] = useState(null);
  const [msg, setMsg] = useState(null);
  const [pick, setPick] = useState(false);

  const load = useCallback(() => {
    api(`/api/admin/orders?${new URLSearchParams({ status, q, page })}`).then(setD).catch((e) => setMsg({ err: e.message }));
  }, [status, q, page]);
  useEffect(() => { load(); }, [load]);

  const sync = async () => {
    setMsg({ ok: 'Refreshing Delhivery status…' });
    try { const r = await api('/api/admin/sync', { method: 'POST' }); setMsg({ ok: `Checked ${r.checked} shipments, ${r.updated} updated` }); load(); } catch (e) { setMsg({ err: e.message }); }
  };
  const pickup = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try { await api('/api/admin/pickup', { method: 'POST', body: { date: f.get('date'), time: f.get('time') + ':00', count: f.get('count') } }); setMsg({ ok: 'Pickup requested with Delhivery' }); setPick(false); } catch (e2) { setMsg({ err: e2.message }); }
  };

  return (
    <>
      <div className="ah">
        <div><h1>Orders</h1><p>{d ? `${d.total} orders` : 'Loading…'}</p></div>
        <div className="fl">
          <button className="ab" onClick={sync}>↻ Sync Delhivery status</button>
          <button className="ab" onClick={() => setPick(!pick)}>🚚 Request pickup</button>
          <a className="ab" href={`/api/admin/orders?format=csv&status=${status}`}>⬇ Export CSV</a>
        </div>
      </div>
      {msg && <div className={`msg ${msg.err ? 'err' : 'ok'}`}>{msg.err || msg.ok}</div>}
      {pick && (
        <form className="card fl" onSubmit={pickup}>
          <b>Delhivery pickup:</b>
          <input className="in" type="date" name="date" required defaultValue={new Date(Date.now() + 864e5).toISOString().slice(0, 10)} />
          <input className="in" type="time" name="time" required defaultValue="14:00" />
          <input className="in" type="number" name="count" min="1" required defaultValue={d?.counts?.packed || 1} style={{ width: 90 }} /> packages
          <button className="ab o">Request pickup</button>
        </form>
      )}
      <div className="tabs2">{TABS.map(([k, l]) => <button key={k} className={status === k ? 'on' : ''} onClick={() => { setStatus(k); setPage(1); }}>{l}{k && d?.counts?.[k] ? ` (${d.counts[k]})` : ''}</button>)}</div>
      <div className="card">
        <input className="in" style={{ width: '100%', marginBottom: 14 }} placeholder="Search order no., name, phone, AWB…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <div className="tw">
          <table className="t">
            <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th>AWB</th></tr></thead>
            <tbody>
              {d?.items.map((o) => (
                <tr key={o._id}>
                  <td><Link href={`/admin/orders/${o._id}`} style={{ fontWeight: 800, color: '#4b1e6e' }}>{o.orderNo}</Link></td>
                  <td style={{ whiteSpace: 'nowrap' }}>{dt(o.createdAt)}</td>
                  <td>{o.customer?.name}<div style={{ fontSize: 12, color: '#8a8398' }}>{o.customer?.phone} · {o.address?.city}</div></td>
                  <td style={{ fontSize: 12 }}>{o.items?.map((l) => `${l.name.slice(0, 28)} ${l.size} ×${l.qty}`).join(', ')}</td>
                  <td><b>{inr(o.total)}</b></td>
                  <td><span className={`tag ${o.paymentMethod === 'cod' ? 'cod' : o.paymentStatus}`}>{o.paymentMethod === 'cod' ? 'COD' : o.paymentStatus}</span></td>
                  <td><span className={`tag ${o.status}`}>{o.status.replace(/_/g, ' ')}</span></td>
                  <td style={{ fontSize: 12 }}>{o.shipment?.awb || '—'}</td>
                </tr>
              ))}
              {d && !d.items.length && <tr><td colSpan={8} style={{ textAlign: 'center', color: '#8a8398', padding: 30 }}>No orders here.</td></tr>}
            </tbody>
          </table>
        </div>
        {d?.pages > 1 && <div className="fl" style={{ justifyContent: 'center', marginTop: 16 }}><button className="ab sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button><span>Page {page} of {d.pages}</span><button className="ab sm" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Next →</button></div>}
      </div>
    </>
  );
}
