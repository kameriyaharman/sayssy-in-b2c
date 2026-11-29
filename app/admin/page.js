'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, inr, dt } from '@/components/admin/api';

export default function Dashboard() {
  const [s, setS] = useState(null);
  const [env, setEnv] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    api('/api/admin/stats').then(setS).catch((e) => setErr(e.message));
    api('/api/admin/settings').then((x) => setEnv(x._env)).catch(() => {});
  }, []);
  if (err) return <div className="msg err">{err}</div>;
  if (!s) return <p>Loading…</p>;
  const max = Math.max(1, ...s.daily.map((d) => d.t));
  return (
    <>
      <div className="ah"><div><h1>Dashboard</h1><p>Store overview</p></div><Link className="ab o" href="/admin/products/new">+ Add product</Link></div>
      {env && (!env.razorpay || !env.delhivery || !env.uploadDir.startsWith('/')) && (
        <div className="card" style={{ borderColor: '#f9c9ab', background: '#fff8f3' }}>
          <h3>Setup checklist</h3>
          <div style={{ display: 'grid', gap: 6 }}>
            <div>{env.razorpay ? '✅' : '⚠️'} Razorpay {env.razorpay ? `connected (${env.razorpayMode} mode)` : 'keys missing — set RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in Railway variables'}</div>
            <div>{env.razorpayWebhook ? '✅' : '⚠️'} Razorpay webhook secret {env.razorpayWebhook ? 'set' : 'missing (RAZORPAY_WEBHOOK_SECRET)'}</div>
            <div>{env.delhivery ? '✅' : '⚠️'} Delhivery {env.delhivery ? `connected (${env.delhiveryMode})` : 'token missing — set DELHIVERY_TOKEN'}</div>
            <div>{env.uploadDir.startsWith('/') ? '✅' : '⚠️'} Image storage: {env.uploadDir}</div>
          </div>
        </div>
      )}
      <div className="stats">
        <div className="stat"><span>Today</span><b>{inr(s.today.t)}</b><small>{s.today.n} orders</small></div>
        <div className="stat"><span>Last 30 days</span><b>{inr(s.month.t)}</b><small>{s.month.n} orders</small></div>
        <div className="stat"><span>To ship</span><b>{s.toShip}</b><small><Link href="/admin/orders?status=confirmed" style={{ color: '#f16322' }}>View orders →</Link></small></div>
        <div className="stat"><span>Live products</span><b>{s.products}</b><small>{s.out} out of stock</small></div>
      </div>
      <div className="fg2">
        <div className="card">
          <h3>Sales — last 30 days</h3>
          {s.daily.length ? <div className="bars">{s.daily.map((d) => <div key={d._id} style={{ height: `${(d.t / max) * 100}%` }} data-t={`${d._id}: ${inr(d.t)} (${d.n})`} />)}</div> : <p style={{ color: '#8a8398' }}>No sales yet.</p>}
        </div>
        <div className="card">
          <h3>Top sellers (30 days)</h3>
          {s.top.length ? <table className="t"><tbody>{s.top.map((x) => <tr key={x._id}><td>{x._id}</td><td>{x.q} pcs</td><td>{inr(x.t)}</td></tr>)}</tbody></table> : <p style={{ color: '#8a8398' }}>No sales yet.</p>}
        </div>
      </div>
      <div className="card tw">
        <h3>Recent orders</h3>
        <table className="t">
          <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Status</th><th>Date</th></tr></thead>
          <tbody>
            {s.recent.map((o) => (
              <tr key={o._id}><td><Link href={`/admin/orders/${o._id}`} style={{ fontWeight: 700, color: '#4b1e6e' }}>{o.orderNo}</Link></td><td>{o.customer?.name}</td><td>{inr(o.total)}</td><td><span className={`tag ${o.paymentMethod}`}>{o.paymentMethod === 'cod' ? 'COD' : 'Online'}</span></td><td><span className={`tag ${o.status}`}>{o.status}</span></td><td>{dt(o.createdAt)}</td></tr>
            ))}
            {!s.recent.length && <tr><td colSpan={6} style={{ color: '#8a8398' }}>No orders yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
