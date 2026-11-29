'use client';
import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { api, inr, dt } from '@/components/admin/api';

const STATUSES = [['confirmed', 'Confirmed'], ['packed', 'Packed'], ['shipped', 'Shipped'], ['out_for_delivery', 'Out for delivery'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled'], ['returned', 'Returned']];

export default function OrderDetail({ params }) {
  const { id } = use(params);
  const [o, setO] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [weight, setWeight] = useState('');
  const load = () => api(`/api/admin/orders/${id}`).then((x) => { setO(x); setNote(x.adminNote || ''); }).catch((e) => setMsg({ err: e.message }));
  useEffect(() => { load(); }, [id]); // eslint-disable-line

  const act = async (label, fn) => {
    setBusy(label); setMsg(null);
    try { const r = await fn(); setMsg({ ok: r || 'Done' }); await load(); } catch (e) { setMsg({ err: e.message }); }
    setBusy('');
  };
  const setStatus = (status) => {
    if (status === 'cancelled' && !confirm('Cancel this order? Stock will be added back' + (o.shipment?.awb ? ' and the Delhivery shipment cancelled.' : '.'))) return;
    act('status', () => api(`/api/admin/orders/${id}`, { method: 'PUT', body: { status } }).then(() => `Status changed to ${status}`));
  };
  if (!o) return msg ? <div className="msg err">{msg.err}</div> : <p>Loading…</p>;
  const a = o.address;
  const waText = encodeURIComponent(`Hi ${o.customer.name.split(' ')[0]}, your Sayssy order ${o.orderNo} ${o.shipment?.awb ? `has been shipped via Delhivery. AWB: ${o.shipment.awb}. Track: https://www.delhivery.com/track-v2/package/${o.shipment.awb}` : 'is confirmed. We will share tracking details soon.'}`);

  return (
    <>
      <div className="ah">
        <div><h1>Order {o.orderNo}</h1><p>{dt(o.createdAt)} · <span className={`tag ${o.status}`}>{o.status.replace(/_/g, ' ')}</span> <span className={`tag ${o.paymentMethod === 'cod' ? 'cod' : o.paymentStatus}`}>{o.paymentMethod === 'cod' ? 'COD' : 'Online · ' + o.paymentStatus}</span></p></div>
        <div className="fl"><Link className="ab" href="/admin/orders">← All orders</Link><a className="ab" href={`/order/${o.orderNo}?k=${o.accessKey}`} target="_blank">Customer view ↗</a><button className="ab" onClick={() => window.print()}>🖨 Print</button></div>
      </div>
      {msg && <div className={`msg ${msg.err ? 'err' : 'ok'}`}>{msg.err || msg.ok}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)', gap: 18 }} className="pgrid">
        <div>
          <div className="card">
            <h3>Items</h3>
            <table className="t"><tbody>
              {o.items.map((l) => (
                <tr key={l.productId + l.size}><td>{l.image && <img src={l.image} alt="" />}</td><td><a href={`/p/${l.slug}`} target="_blank" style={{ fontWeight: 700 }}>{l.name}</a><div style={{ fontSize: 12, color: '#8a8398' }}>{l.sku} {l.size && `· Size ${l.size}`}</div></td><td>{inr(l.price)} × {l.qty}</td><td><b>{inr(l.lineTotal)}</b></td></tr>
              ))}
            </tbody></table>
            <div style={{ maxWidth: 320, marginLeft: 'auto', marginTop: 12, display: 'grid', gap: 6 }}>
              <div className="fl" style={{ justifyContent: 'space-between' }}><span>Subtotal</span><b>{inr(o.subtotal)}</b></div>
              {o.discount > 0 && <div className="fl" style={{ justifyContent: 'space-between', color: '#1b7a43' }}><span>Coupon {o.couponCode}</span><b>− {inr(o.discount)}</b></div>}
              <div className="fl" style={{ justifyContent: 'space-between' }}><span>Shipping</span><b>{inr(o.shipping)}</b></div>
              {o.codCharge > 0 && <div className="fl" style={{ justifyContent: 'space-between' }}><span>COD fee</span><b>{inr(o.codCharge)}</b></div>}
              <div className="fl" style={{ justifyContent: 'space-between', fontSize: 18, color: '#2c0f45' }}><span>Total</span><b>{inr(o.total)}</b></div>
            </div>
          </div>
          <div className="card">
            <h3>Shipping — Delhivery</h3>
            {o.shipment?.awb ? (
              <>
                <p>AWB <b style={{ fontSize: 16 }}>{o.shipment.awb}</b> · {o.shipment.status}{o.shipment.location ? ` — ${o.shipment.location}` : ''}</p>
                <div className="fl" style={{ marginTop: 12 }}>
                  <a className="ab p" href={`/api/admin/orders/${id}/label`} target="_blank">🏷 Download label</a>
                  <button className="ab" disabled={!!busy} onClick={() => act('track', () => api(`/api/admin/orders/${id}/track`, { method: 'POST' }).then((r) => `Status: ${r.tracking.status}`))}>↻ Refresh tracking</button>
                  <a className="ab" target="_blank" href={`https://www.delhivery.com/track-v2/package/${o.shipment.awb}`}>Open on Delhivery ↗</a>
                </div>
                {o.shipment.scans?.length > 0 && <div className="tl" style={{ marginTop: 16 }}>{o.shipment.scans.slice(0, 10).map((s, i) => <div key={i}>{s.status} — {s.location}<small>{dt(s.at)} {s.detail}</small></div>)}</div>}
              </>
            ) : ['confirmed', 'packed'].includes(o.status) ? (
              <div className="fl">
                <input className="in" type="number" placeholder="Weight (g) — optional" value={weight} onChange={(e) => setWeight(e.target.value)} style={{ width: 200 }} />
                <button className="ab o" disabled={!!busy} onClick={() => act('ship', () => api(`/api/admin/orders/${id}/ship`, { method: 'POST', body: weight ? { weightGrams: Number(weight) } : {} }).then((r) => `Shipment created · AWB ${r.awb}`))}>{busy === 'ship' ? 'Creating…' : '🚚 Create Delhivery shipment'}</button>
              </div>
            ) : (
              <p style={{ color: '#8a8398' }}>{o.status === 'pending' ? 'Payment pending — shipment can be created after confirmation.' : 'No shipment.'}</p>
            )}
          </div>
          <div className="card">
            <h3>Timeline</h3>
            <div className="tl">{[...(o.timeline || [])].reverse().map((t, i) => <div key={i}>{t.note}<small>{dt(t.at)}</small></div>)}</div>
          </div>
        </div>
        <div>
          <div className="card">
            <h3>Update status</h3>
            <div className="fl">{STATUSES.map(([k, l]) => <button key={k} className={`ab sm ${o.status === k ? 'p' : ''} ${k === 'cancelled' ? 'r' : ''}`} disabled={!!busy || o.status === k} onClick={() => setStatus(k)}>{l}</button>)}</div>
            {o.paymentMethod === 'cod' && o.paymentStatus !== 'paid' && <button className="ab sm" style={{ marginTop: 10 }} onClick={() => act('pay', () => api(`/api/admin/orders/${id}`, { method: 'PUT', body: { paymentStatus: 'paid' } }))}>Mark COD as received</button>}
            {o.razorpay?.paymentId && o.paymentStatus === 'paid' && <button className="ab sm r" style={{ marginTop: 10 }} onClick={() => { const amt = prompt('Refund amount (₹)', o.total); if (amt) act('refund', () => api(`/api/admin/orders/${id}/refund`, { method: 'POST', body: { amount: Number(amt) } }).then((r) => `Refund started (${r.refund})`)); }}>Refund via Razorpay</button>}
          </div>
          <div className="card">
            <h3>Customer</h3>
            <p style={{ lineHeight: 1.7 }}><b>{o.customer.name}</b><br />📞 <a href={`tel:${o.customer.phone}`}>{o.customer.phone}</a>{o.customer.email && <><br />✉️ {o.customer.email}</>}</p>
            <a className="ab" style={{ marginTop: 10, background: '#1f9d55', color: '#fff', borderColor: '#1f9d55' }} target="_blank" href={`https://wa.me/91${o.customer.phone}?text=${waText}`}>WhatsApp customer</a>
          </div>
          <div className="card">
            <h3>Delivery address</h3>
            <p style={{ lineHeight: 1.7 }}>{a.line1}{a.line2 && <>, {a.line2}</>}<br />{a.landmark && <>{a.landmark}<br /></>}{a.city}, {a.state} – <b>{a.pincode}</b></p>
            {o.notes && <p style={{ marginTop: 10, background: '#fff8f3', padding: 10, borderRadius: 10 }}>Customer note: {o.notes}</p>}
          </div>
          <div className="card">
            <h3>Internal note</h3>
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="ab sm" style={{ marginTop: 8 }} onClick={() => act('note', () => api(`/api/admin/orders/${id}`, { method: 'PUT', body: { adminNote: note } }).then(() => 'Note saved'))}>Save note</button>
          </div>
          {o.razorpay?.paymentId && <div className="card"><h3>Payment</h3><p style={{ fontSize: 13 }}>Razorpay payment: {o.razorpay.paymentId}<br />Razorpay order: {o.razorpay.orderId}</p></div>}
        </div>
      </div>
      <style>{`@media(max-width:900px){.pgrid{grid-template-columns:1fr!important}} @media print{.adm aside,.ah .fl,.ab,.mtop{display:none!important}.adm{display:block}}`}</style>
    </>
  );
}
