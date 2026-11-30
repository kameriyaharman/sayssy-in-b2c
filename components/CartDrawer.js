'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useStore } from './StoreProvider';
import { Close, Arrow } from './Icons';
import { inr } from '@/lib/format';

export default function CartDrawer() {
  const { cart, drawer, setDrawer, setQty, remove, ready } = useStore();
  const [q, setQ] = useState(null);

  useEffect(() => {
    if (!ready || !drawer) return;
    if (!cart.length) return setQ(null);
    let live = true;
    fetch('/api/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: cart, paymentMethod: 'razorpay' }) })
      .then((r) => r.json())
      .then((d) => live && setQ(d))
      .catch(() => {});
    return () => { live = false; };
  }, [cart, drawer, ready]);

  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && setDrawer(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [setDrawer]);

  const subtotal = q?.subtotal ?? cart.reduce((s, x) => s + x.price * x.qty, 0);
  const free = q?.freeShippingAbove || 0;
  const left = Math.max(0, free - subtotal);
  const count = cart.reduce((s, x) => s + x.qty, 0);

  return (
    <div className={`drw ${drawer ? 'open' : ''}`} aria-hidden={!drawer}>
      <div className="drw-bg" onClick={() => setDrawer(false)} />
      <aside className="drw-panel" role="dialog" aria-label="Shopping bag">
        <div className="drw-hd">
          <h3>Your bag {count > 0 && <span>({count})</span>}</h3>
          <button onClick={() => setDrawer(false)} aria-label="Close"><Close /></button>
        </div>
        {free > 0 && cart.length > 0 && (
          <div className="fsb">
            <p>{left > 0 ? <>You&apos;re <b>{inr(left)}</b> away from <b>FREE shipping</b></> : <>🎉 You&apos;ve unlocked <b>FREE shipping</b></>}</p>
            <div className="bar"><div style={{ width: `${Math.min(100, (subtotal / free) * 100)}%` }} /></div>
          </div>
        )}
        {!cart.length ? (
          <div className="drw-empty">
            <div style={{ fontSize: 44 }}>🛍️</div>
            <h4>Your bag is empty</h4>
            <p>Explore our latest kurta sets and co-ords.</p>
            <Link className="btn bo" href="/shop" onClick={() => setDrawer(false)}>Start shopping <Arrow /></Link>
          </div>
        ) : (
          <>
            <div className="drw-items">
              {cart.map((x) => (
                <div key={x.productId + x.size} className="drw-line">
                  <Link href={`/p/${x.slug}`} onClick={() => setDrawer(false)}>{x.image && <img src={x.image} alt="" />}</Link>
                  <div>
                    <Link href={`/p/${x.slug}`} onClick={() => setDrawer(false)} className="nm">{x.name}</Link>
                    {x.size && <div className="meta">Size: {x.size}</div>}
                    <div className="pr" style={{ fontSize: 15, marginTop: 4 }}>{inr(x.price)}{x.mrp > x.price && <s>{inr(x.mrp)}</s>}</div>
                    <div className="drw-row">
                      <div className="qty sm"><button onClick={() => setQty(x.productId, x.size, x.qty - 1)} aria-label="Decrease">−</button><span>{x.qty}</span><button onClick={() => setQty(x.productId, x.size, x.qty + 1)} aria-label="Increase">+</button></div>
                      <button className="rm" onClick={() => remove(x.productId, x.size)}>Remove</button>
                    </div>
                  </div>
                </div>
              ))}
              {q?.problems?.length > 0 && <div className="err-box">{q.problems.join(' ')}</div>}
            </div>
            <div className="drw-ft">
              <div className="srow"><span>Subtotal</span><b>{inr(subtotal)}</b></div>
              {q?.mrpTotal > subtotal && <div className="srow g" style={{ paddingTop: 0 }}><span>You save</span><b>{inr(q.mrpTotal - subtotal)}</b></div>}
              <p className="tx">Shipping &amp; coupon codes calculated at checkout.</p>
              <Link className="btn bo full" href="/checkout" onClick={() => setDrawer(false)}>Checkout · {inr(subtotal)}</Link>
              <Link className="btn bl full" style={{ marginTop: 10 }} href="/cart" onClick={() => setDrawer(false)}>View bag</Link>
              <div className="drw-trust"><span>🔒 Secure checkout</span><span>💵 COD available</span><span>↩ 7-day returns</span></div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
