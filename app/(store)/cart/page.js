'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useStore } from '@/components/StoreProvider';
import { inr } from '@/lib/format';
import { Arrow } from '@/components/Icons';

export default function CartPage() {
  const { cart, ready, setQty, remove } = useStore();
  const [q, setQ] = useState(null);

  useEffect(() => {
    if (!ready || !cart.length) return setQ(null);
    fetch('/api/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: cart, paymentMethod: 'razorpay' }) })
      .then((r) => r.json())
      .then(setQ)
      .catch(() => setQ(null));
  }, [cart, ready]);

  if (!ready) return <div className="wrap" style={{ minHeight: 400 }} />;
  if (!cart.length)
    return (
      <div className="wrap empty" style={{ minHeight: 420 }}>
        <h3>Your bag is empty</h3>
        <p>Let&apos;s find something you&apos;ll love.</p>
        <Link className="btn bo" style={{ marginTop: 22 }} href="/shop">Start shopping <Arrow /></Link>
      </div>
    );
  return (
    <div className="wrap">
      <div className="lhead"><div><h1>Your Bag</h1><p>{cart.reduce((s, x) => s + x.qty, 0)} items</p></div></div>
      <div className="cartw">
        <div>
          {q?.problems?.length > 0 && <div className="err-box">{q.problems.join(' ')}</div>}
          {cart.map((x) => (
            <div key={x.productId + x.size} className="cline">
              <Link href={`/p/${x.slug}`}>{x.image && <img src={x.image} alt="" />}</Link>
              <div>
                <h4><Link href={`/p/${x.slug}`}>{x.name}</Link></h4>
                <div className="meta">{x.size ? `Size: ${x.size}` : ''}</div>
                <div className="pr" style={{ fontSize: 16 }}>{inr(x.price)}{x.mrp > x.price && <s>{inr(x.mrp)}</s>}</div>
                <button className="rm" onClick={() => remove(x.productId, x.size)}>Remove</button>
              </div>
              <div className="qty" style={{ height: 42 }}>
                <button onClick={() => setQty(x.productId, x.size, x.qty - 1)}>−</button><span>{x.qty}</span><button onClick={() => setQty(x.productId, x.size, x.qty + 1)}>+</button>
              </div>
            </div>
          ))}
        </div>
        <div className="summary">
          <h3>Order summary</h3>
          <div className="srow"><span>Subtotal</span><b>{inr(q?.subtotal ?? cart.reduce((s, x) => s + x.price * x.qty, 0))}</b></div>
          {q?.mrpTotal > q?.subtotal && <div className="srow g"><span>You save</span><b>{inr(q.mrpTotal - q.subtotal)}</b></div>}
          <div className="srow"><span>Shipping</span><b>{q ? (q.shipping ? inr(q.shipping) : 'FREE') : '—'}</b></div>
          <div className="srow t"><span>Total</span><span>{inr(q?.total ?? 0)}</span></div>
          <p style={{ fontSize: 12, color: 'var(--mu)', margin: '6px 0 18px' }}>Apply coupon codes at checkout.</p>
          <Link className="btn bo full" href="/checkout">Checkout <Arrow /></Link>
          <Link className="btn bl full" style={{ marginTop: 10 }} href="/shop">Continue shopping</Link>
        </div>
      </div>
    </div>
  );
}
