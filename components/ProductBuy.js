'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import ProductCard from './ProductCard';
import { inr } from '@/lib/format';
import { useRouter } from 'next/navigation';
import { useStore } from './StoreProvider';
import { Heart, WhatsApp } from './Icons';
import { sortSizes } from '@/lib/format';

const sizeOk = (p, s) => p.inStock !== false && (!p.trackStock || s.stock > 0);

export default function ProductBuy({ p, part, whatsapp }) {
  if (part === 'gallery') return <Gallery p={p} />;
  if (part === 'seen') return <RecentlyViewed p={p} />;
  return <Buy p={p} whatsapp={whatsapp} />;
}

function Gallery({ p }) {
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [pos, setPos] = useState('50% 50%');
  const imgs = p.images?.length ? p.images : [''];
  return (
    <div className="gal">
      <div className="thumbs">
        {imgs.map((src, n) => (
          <button key={n} className={n === i ? 'on' : ''} onClick={() => setI(n)} aria-label={`Image ${n + 1}`}>
            {src && <img src={src} alt="" />}
          </button>
        ))}
      </div>
      <div
        className={`gmain ${zoom ? 'zoom' : ''}`}
        onMouseEnter={() => setZoom(true)}
        onMouseLeave={() => setZoom(false)}
        onTouchStart={(e) => (window.__gx = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - (window.__gx || 0);
          if (Math.abs(dx) > 40 && imgs.length > 1) setI((i + (dx < 0 ? 1 : -1) + imgs.length) % imgs.length);
        }}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setPos(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
        }}
      >
        {imgs[i] && <img src={imgs[i]} alt={p.name} style={zoom ? { transformOrigin: pos } : null} />}
        {imgs.length > 1 && (
          <>
            <button className="gnav l" aria-label="Previous image" onClick={() => setI((i - 1 + imgs.length) % imgs.length)}>‹</button>
            <button className="gnav r" aria-label="Next image" onClick={() => setI((i + 1) % imgs.length)}>›</button>
            <div className="gdots">{imgs.map((_, n) => <i key={n} className={n === i ? 'on' : ''} />)}</div>
          </>
        )}
      </div>
    </div>
  );
}

function Buy({ p, whatsapp }) {
  const { addToCart, wish, toggleWish, addSeen } = useStore();
  const rowRef = useRef();
  const [sticky, setSticky] = useState(false);
  useEffect(() => {
    addSeen({ slug: p.slug, name: p.name, price: p.price, mrp: p.mrp, images: p.images?.slice(0, 2), _id: p._id, sizes: p.sizes });
  }, [p.slug]); // eslint-disable-line
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSticky(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const router = useRouter();
  const sizes = sortSizes(p.sizes || []);
  const firstOk = sizes.length === 1 && sizeOk(p, sizes[0]) ? sizes[0].size : '';
  const [size, setSize] = useState(firstOk);
  const [qty, setQty] = useState(1);
  const [err, setErr] = useState('');
  const [pin, setPin] = useState('');
  const [pinMsg, setPinMsg] = useState(null);
  const soldOut = p.inStock === false || (sizes.length > 0 && !sizes.some((s) => sizeOk(p, s)));
  const fav = wish.some((w) => w.slug === p.slug);

  const item = () => ({ productId: p._id, slug: p.slug, name: p.name, price: p.price, mrp: p.mrp, image: p.images?.[0] || '', size, qty });
  const add = (buyNow) => {
    if (sizes.length && !size) {
      setErr('Please select a size');
      return;
    }
    setErr('');
    addToCart(item());
    if (buyNow) router.push('/checkout');
  };
  const check = async () => {
    if (!/^\d{6}$/.test(pin)) return setPinMsg({ ok: false, t: 'Enter a valid 6-digit pincode' });
    setPinMsg({ ok: true, t: 'Checking…' });
    const r = await fetch(`/api/pincode?pin=${pin}`).then((r) => r.json()).catch(() => null);
    if (!r) return setPinMsg({ ok: false, t: 'Could not check right now' });
    if (r.unknown) return setPinMsg({ ok: true, t: 'We ship across India. Delivery in 4–7 days.' });
    setPinMsg(r.serviceable ? { ok: true, t: `Delivery available to ${r.city || pin}${r.cod ? ' · COD available' : ' · Prepaid only'}` } : { ok: false, t: 'Sorry, we do not deliver to this pincode yet.' });
  };

  return (
    <>
      {sizes.length > 0 && (
        <div className="opt">
          <h5>Select size {whatsapp && <a href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi, I need size help for ${p.name} (${p.sku})`)}`} target="_blank">Size help on WhatsApp</a>}</h5>
          <div className="sizes">
            {sizes.map((s) => (
              <button key={s.size} className={size === s.size ? 'on' : ''} disabled={!sizeOk(p, s)} onClick={() => { setSize(s.size); setErr(''); }}>{s.size}</button>
            ))}
          </div>
          {p.trackStock && size && (() => { const st = sizes.find((s) => s.size === size)?.stock; return st > 0 && st <= 3 ? <div className="note err">Only {st} left!</div> : null; })()}
        </div>
      )}
      <div className="opt">
        <h5>Quantity</h5>
        <div className="qty"><button onClick={() => setQty(Math.max(1, qty - 1))}>−</button><span>{qty}</span><button onClick={() => setQty(Math.min(10, qty + 1))}>+</button></div>
      </div>
      {err && <div className="err-box">{err}</div>}
      <div className="buyrow" ref={rowRef}>
        {soldOut ? (
          <button className="btn bp" disabled>Sold out</button>
        ) : (
          <>
            <button className="btn bl" onClick={() => add(false)}>Add to bag</button>
            <button className="btn bo" onClick={() => add(true)}>Buy now</button>
          </>
        )}
        <button className="btn bl" style={{ flex: '0 0 56px', minWidth: 56, padding: 0, color: fav ? 'var(--or)' : undefined }} aria-label="Wishlist" onClick={() => toggleWish({ slug: p.slug, name: p.name, price: p.price, mrp: p.mrp, images: p.images?.slice(0, 1), _id: p._id })}>
          <Heart size={20} w={2} />
        </button>
      </div>
      {whatsapp && (
        <a className="btn bwa full" style={{ marginTop: 12 }} target="_blank" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi Sayssy! I want to order ${p.name} (Design ${p.sku})${size ? ', size ' + size : ''}.`)}`}>
          <WhatsApp size={20} /> Order on WhatsApp
        </a>
      )}
      <div className="opt">
        <h5>Check delivery</h5>
        <div className="pin">
          <input inputMode="numeric" maxLength={6} placeholder="Enter pincode" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
          <button className="btn bp" onClick={check}>Check</button>
        </div>
        {pinMsg && <div className={`note ${pinMsg.ok ? 'ok' : 'err'}`}>{pinMsg.t}</div>}
      </div>
      {!soldOut && (
        <div className={`satc ${sticky ? 'on' : ''}`}>
          <div className="wrap">
            {p.images?.[0] && <img src={p.images[0]} alt="" />}
            <div className="t"><b>{p.name}</b><span>{inr(p.price)}</span></div>
            {sizes.length > 0 && (
              <select className="sel" value={size} onChange={(e) => { setSize(e.target.value); setErr(''); }} aria-label="Size">
                <option value="">Size</option>
                {sizes.map((s) => <option key={s.size} value={s.size} disabled={!sizeOk(p, s)}>{s.size}</option>)}
              </select>
            )}
            <button className="btn bo" onClick={() => { if (sizes.length && !size) { setErr('Please select a size'); rowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; } add(false); }}>Add to bag</button>
          </div>
        </div>
      )}
    </>
  );
}

function RecentlyViewed({ p }) {
  const { seen, ready } = useStore();
  if (!ready) return null;
  const list = seen.filter((x) => x.slug !== p.slug).slice(0, 8);
  if (!list.length) return null;
  return (
    <section style={{ paddingBottom: 80 }}>
      <div className="sh"><div><small className="k">Your history</small><h2>Recently viewed</h2></div></div>
      <div className="rail">{list.map((r) => <ProductCard key={r.slug} p={r} />)}</div>
    </section>
  );
}
