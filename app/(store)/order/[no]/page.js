import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getDb } from '@/lib/db';
import { publicOrder } from '@/lib/orders';
import { trackShipment, delhiveryConfigured } from '@/lib/delhivery';
import { inr, STATUS_LABEL } from '@/lib/format';
import { getSettings } from '@/lib/settings';
import { WhatsApp } from '@/components/Icons';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Your order', robots: { index: false } };
const FLOW = ['confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered'];

export default async function OrderPage({ params, searchParams }) {
  const { no } = await params;
  const sp = await searchParams;
  const db = await getDb();
  const raw = await db.collection('orders').findOne({ orderNo: no, accessKey: sp.k || '__' });
  if (!raw) notFound();
  const o = publicOrder(raw);
  const s = await getSettings();
  let track = null;
  if (o.shipment?.awb && (await delhiveryConfigured())) track = await trackShipment(o.shipment.awb).catch(() => null);
  const idx = FLOW.indexOf(o.status);
  const d = new Date(o.createdAt);
  return (
    <div className="wrap" style={{ maxWidth: 980, paddingBottom: 90 }}>
      {sp.new && o.status !== 'pending' && (
        <div className="box" style={{ marginTop: 30, textAlign: 'center', background: 'var(--pul)', borderColor: 'transparent' }}>
          <div style={{ fontSize: 46 }}>🎉</div>
          <h2 className="h2" style={{ fontSize: 34 }}>Thank you, {o.customer.name.split(' ')[0]}!</h2>
          <p className="sub">Your order <b>{o.orderNo}</b> is confirmed. We&apos;ll send updates on {o.customer.phone}.</p>
        </div>
      )}
      <div className="lhead"><div><h1>Order {o.orderNo}</h1><p>Placed on {d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })} · {o.paymentMethod === 'cod' ? 'Cash on Delivery' : o.paymentStatus === 'paid' ? 'Paid online' : 'Payment ' + o.paymentStatus}</p></div>
        <span className="btn bl" style={{ height: 40, cursor: 'default' }}>{STATUS_LABEL[o.status] || o.status}</span>
      </div>
      {o.status === 'pending' && <div className="err-box">Payment for this order is not complete. If money was deducted, it will be confirmed automatically within a few minutes — or contact us on WhatsApp.</div>}
      {idx >= 0 && (
        <div className="ostatus">{FLOW.map((st, i) => (<div key={st} className={i <= idx ? 'on' : ''}>{STATUS_LABEL[st]}</div>))}</div>
      )}
      {o.shipment?.awb && (
        <div className="box">
          <h3>Shipment</h3>
          <p style={{ fontSize: 14 }}>Delhivery AWB: <b>{o.shipment.awb}</b> · <a style={{ color: 'var(--or)' }} target="_blank" href={`https://www.delhivery.com/track-v2/package/${o.shipment.awb}`}>Track on Delhivery</a></p>
          {track && (<>
            <p style={{ margin: '12px 0', fontWeight: 700, color: 'var(--pu)' }}>{track.status}{track.location ? ` — ${track.location}` : ''}{track.expected ? ` · Expected ${new Date(track.expected).toLocaleDateString('en-IN')}` : ''}</p>
            <div className="scans">{track.scans.slice(0, 8).map((x, i) => (<div key={i}>{x.status} — {x.location}<small>{x.at ? new Date(x.at).toLocaleString('en-IN') : ''} {x.detail}</small></div>))}</div>
          </>)}
        </div>
      )}
      <div className="cartw" style={{ paddingBottom: 0 }}>
        <div className="box">
          <h3>Items</h3>
          {o.items.map((l) => (<div key={l.productId + l.size} className="mini">{l.image && <img src={l.image} alt="" />}<div><Link href={`/p/${l.slug}`}>{l.name}</Link><small>{l.size && `Size ${l.size} · `}Qty {l.qty}</small></div><b>{inr(l.lineTotal)}</b></div>))}
          <div className="srow" style={{ marginTop: 10 }}><span>Subtotal</span><b>{inr(o.subtotal)}</b></div>
          {o.discount > 0 && <div className="srow g"><span>Discount {o.couponCode && `(${o.couponCode})`}</span><b>− {inr(o.discount)}</b></div>}
          <div className="srow"><span>Shipping</span><b>{o.shipping ? inr(o.shipping) : 'FREE'}</b></div>
          {o.codCharge > 0 && <div className="srow"><span>COD fee</span><b>{inr(o.codCharge)}</b></div>}
          <div className="srow t"><span>Total</span><span>{inr(o.total)}</span></div>
        </div>
        <div className="box">
          <h3>Delivering to</h3>
          <p style={{ lineHeight: 1.7, fontSize: 15 }}><b>{o.customer.name}</b><br />{o.address.line1}{o.address.line2 && <>, {o.address.line2}</>}<br />{o.address.landmark && <>{o.address.landmark}<br /></>}{o.address.city}, {o.address.state} – {o.address.pincode}<br />📞 {o.customer.phone}</p>
          <a className="btn bwa full" style={{ marginTop: 18 }} target="_blank" href={`https://wa.me/${s.whatsapp}?text=${encodeURIComponent(`Hi Sayssy, I have a question about my order ${o.orderNo}`)}`}><WhatsApp size={18} /> Need help? WhatsApp us</a>
          <Link className="btn bl full" style={{ marginTop: 10 }} href="/shop">Continue shopping</Link>
        </div>
      </div>
    </div>
  );
}
