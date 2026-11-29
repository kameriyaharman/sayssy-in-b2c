'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useStore } from '@/components/StoreProvider';
import { inr } from '@/lib/format';

const STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];
const SAVED = 'sayssy_addr_v1';

function loadScript(src) {
  return new Promise((res) => {
    if (document.querySelector(`script[src="${src}"]`)) return res(true);
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => res(true);
    s.onerror = () => res(false);
    document.body.appendChild(s);
  });
}

export default function Checkout() {
  const { cart, ready, clearCart } = useStore();
  const router = useRouter();
  const [f, setF] = useState({ name: '', phone: '', email: '', line1: '', line2: '', landmark: '', city: '', state: '', pincode: '', notes: '' });
  const [method, setMethod] = useState('razorpay');
  const [coupon, setCoupon] = useState('');
  const [applied, setApplied] = useState('');
  const [q, setQ] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [pinInfo, setPinInfo] = useState(null);
  const placed = useRef(false);

  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(SAVED) || 'null');
      if (s) setF((x) => ({ ...x, ...s, notes: '' }));
    } catch {}
  }, []);

  const refresh = async (code = applied, m = method) => {
    const r = await fetch('/api/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: cart, couponCode: code, paymentMethod: m, phone: f.phone }) });
    const d = await r.json();
    if (!r.ok) return setErr(d.error || 'Error');
    setQ(d);
    if (!d.onlineEnabled && m === 'razorpay') setMethod('cod');
    return d;
  };
  useEffect(() => {
    if (ready && cart.length) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, cart, method]);

  useEffect(() => {
    if (ready && !cart.length && !placed.current) router.replace('/cart');
  }, [ready, cart, router]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const onPin = async (v) => {
    const pin = v.replace(/\D/g, '').slice(0, 6);
    setF((x) => ({ ...x, pincode: pin }));
    setPinInfo(null);
    if (pin.length === 6) {
      const r = await fetch(`/api/pincode?pin=${pin}`).then((r) => r.json()).catch(() => null);
      if (!r) return;
      setPinInfo(r);
      setF((x) => ({ ...x, city: x.city || r.city || '', state: STATES.find((s) => s.toLowerCase() === String(r.state || '').toLowerCase()) || x.state }));
    }
  };

  const applyCoupon = async () => {
    setErr('');
    const code = coupon.trim().toUpperCase();
    const d = await refresh(code);
    if (d?.couponError) {
      setErr(d.couponError);
      setApplied('');
      refresh('');
    } else if (d) setApplied(code);
  };

  const place = async (e) => {
    e.preventDefault();
    setErr('');
    if (pinInfo && !pinInfo.unknown && !pinInfo.serviceable) return setErr('Sorry, we do not deliver to this pincode yet.');
    if (method === 'cod' && pinInfo && !pinInfo.unknown && !pinInfo.cod) return setErr('Cash on Delivery is not available at this pincode. Please pay online.');
    setBusy(true);
    try {
      localStorage.setItem(SAVED, JSON.stringify({ ...f, notes: '' }));
      const r = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: cart, couponCode: applied, paymentMethod: method, notes: f.notes, customer: { name: f.name, phone: f.phone, email: f.email }, address: { line1: f.line1, line2: f.line2, landmark: f.landmark, city: f.city, state: f.state, pincode: f.pincode } }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Could not place order');
      const done = () => {
        placed.current = true;
        clearCart();
        router.push(`/order/${d.orderNo}?k=${d.accessKey}&new=1`);
      };
      if (d.done) return done();
      const ok = await loadScript('https://checkout.razorpay.com/v1/checkout.js');
      if (!ok) throw new Error('Could not load payment window. Check your internet and try again.');
      const rz = new window.Razorpay({
        key: d.razorpay.key,
        amount: d.razorpay.amount,
        currency: 'INR',
        order_id: d.razorpay.orderId,
        name: 'The House of Sayssy',
        description: `Order ${d.orderNo}`,
        prefill: { name: f.name, contact: f.phone, email: f.email },
        theme: { color: '#4b1e6e' },
        handler: async (resp) => {
          const v = await fetch('/api/razorpay/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...resp, orderNo: d.orderNo, accessKey: d.accessKey }) });
          if (v.ok) done();
          else {
            setErr('Payment received but verification failed. Please contact us with your order number ' + d.orderNo);
            setBusy(false);
          }
        },
        modal: { ondismiss: () => { setBusy(false); setErr('Payment was cancelled. You can try again or choose Cash on Delivery.'); } },
      });
      rz.on('payment.failed', (resp) => setErr(resp?.error?.description || 'Payment failed. Please try again.'));
      rz.open();
    } catch (e2) {
      setErr(e2.message);
      setBusy(false);
    }
  };

  if (!ready || !cart.length) return <div className="wrap" style={{ minHeight: 400 }} />;
  return (
    <div className="wrap">
      <div className="crumbs"><Link href="/cart">Bag</Link> / Checkout</div>
      <div className="lhead"><div><h1>Checkout</h1><p>Secure checkout · COD &amp; online payment</p></div></div>
      <form className="cartw" onSubmit={place}>
        <div>
          <div className="box">
            <h3><i>1</i>Contact</h3>
            <div className="form">
              <div className="fld"><label>Full name *</label><input required value={f.name} onChange={set('name')} autoComplete="name" /></div>
              <div className="fld"><label>Mobile number *</label><input required inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} autoComplete="tel-national" placeholder="10-digit mobile" /></div>
              <div className="fld full"><label>Email (for order updates)</label><input type="email" value={f.email} onChange={set('email')} autoComplete="email" /></div>
            </div>
          </div>
          <div className="box">
            <h3><i>2</i>Delivery address</h3>
            <div className="form">
              <div className="fld"><label>Pincode *</label><input required inputMode="numeric" value={f.pincode} onChange={(e) => onPin(e.target.value)} autoComplete="postal-code" />
                {pinInfo && <div className={`note ${pinInfo.serviceable ? 'ok' : 'err'}`}>{pinInfo.unknown ? '' : pinInfo.serviceable ? `Delivery available${pinInfo.cod ? ' · COD available' : ' · Prepaid only'}` : 'Not serviceable'}</div>}
              </div>
              <div className="fld"><label>City *</label><input required value={f.city} onChange={set('city')} autoComplete="address-level2" /></div>
              <div className="fld full"><label>House no., building, street *</label><input required value={f.line1} onChange={set('line1')} autoComplete="address-line1" /></div>
              <div className="fld full"><label>Area, colony</label><input value={f.line2} onChange={set('line2')} autoComplete="address-line2" /></div>
              <div className="fld"><label>Landmark</label><input value={f.landmark} onChange={set('landmark')} /></div>
              <div className="fld"><label>State *</label>
                <select required value={f.state} onChange={set('state')}><option value="">Select state</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select>
              </div>
              <div className="fld full"><label>Order notes (optional)</label><textarea rows={2} value={f.notes} onChange={set('notes')} /></div>
            </div>
          </div>
          <div className="box">
            <h3><i>3</i>Payment</h3>
            <div className="pm">
              {q?.onlineEnabled !== false && (
                <label className={method === 'razorpay' ? 'on' : ''}><input type="radio" name="pm" checked={method === 'razorpay'} onChange={() => setMethod('razorpay')} /><div><b>Pay online</b><span>UPI, cards, net banking, wallets — via Razorpay</span></div></label>
              )}
              {q?.codAllowed && (
                <label className={method === 'cod' ? 'on' : ''}><input type="radio" name="pm" checked={method === 'cod'} onChange={() => setMethod('cod')} /><div><b>Cash on Delivery</b><span>Pay in cash when your order arrives{q?.codCharge ? ` · ${inr(q.codCharge)} COD fee` : ''}</span></div></label>
              )}
            </div>
          </div>
        </div>
        <div className="summary">
          <h3>Your order</h3>
          {(q?.lines || []).map((l) => (
            <div key={l.productId + l.size} className="mini">{l.image && <img src={l.image} alt="" />}<div>{l.name}<small>{l.size && `Size ${l.size} · `}Qty {l.qty}</small></div><b>{inr(l.lineTotal)}</b></div>
          ))}
          <div className="coupon">
            <input placeholder="Coupon code" value={coupon} onChange={(e) => setCoupon(e.target.value)} />
            {applied ? <button type="button" className="btn bl" style={{ height: 46 }} onClick={() => { setApplied(''); setCoupon(''); refresh(''); }}>Remove</button> : <button type="button" className="btn bp" style={{ height: 46 }} onClick={applyCoupon}>Apply</button>}
          </div>
          {applied && q?.discount > 0 && <div className="ok-box" style={{ marginTop: 0 }}>Coupon {applied} applied — you save {inr(q.discount)}</div>}
          <div className="srow"><span>Subtotal</span><b>{inr(q?.subtotal || 0)}</b></div>
          {q?.discount > 0 && <div className="srow g"><span>Coupon discount</span><b>− {inr(q.discount)}</b></div>}
          <div className="srow"><span>Shipping</span><b>{q?.shipping ? inr(q.shipping) : 'FREE'}</b></div>
          {q?.codCharge > 0 && <div className="srow"><span>COD fee</span><b>{inr(q.codCharge)}</b></div>}
          <div className="srow t"><span>Total</span><span>{inr(q?.total || 0)}</span></div>
          {q?.savings > 0 && <div className="srow g" style={{ fontSize: 13 }}><span>Total savings</span><b>{inr(q.savings)}</b></div>}
          {err && <div className="err-box">{err}</div>}
          {q?.problems?.length > 0 && <div className="err-box">{q.problems.join(' ')}</div>}
          <button className="btn bo full" style={{ marginTop: 18, height: 56 }} disabled={busy || !q || q.problems?.length > 0}>
            {busy ? 'Please wait…' : method === 'cod' ? `Place order · ${inr(q?.total || 0)}` : `Pay ${inr(q?.total || 0)}`}
          </button>
          <p style={{ fontSize: 12, color: 'var(--mu)', marginTop: 12, textAlign: 'center' }}>By placing the order you agree to our terms &amp; return policy.</p>
        </div>
      </form>
    </div>
  );
}
