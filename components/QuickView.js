'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useStore } from './StoreProvider';
import { Close } from './Icons';
import { inr, offPct, sortSizes } from '@/lib/format';

const sizeOk = (p, s) => p.inStock !== false && (!p.trackStock || s.stock > 0);

export default function QuickView({ slug }) {
  const { setQuick, addToCart } = useStore();
  const [p, setP] = useState(null);
  const [img, setImg] = useState(0);
  const [size, setSize] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    fetch(`/api/product/${encodeURIComponent(slug)}`).then((r) => r.json()).then((d) => {
      setP(d);
      const s = sortSizes(d.sizes || []);
      if (s.length === 1 && sizeOk(d, s[0])) setSize(s[0].size);
    }).catch(() => setErr('Could not load this product'));
    const esc = (e) => e.key === 'Escape' && setQuick(null);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [slug, setQuick]);

  const sizes = p ? sortSizes(p.sizes || []) : [];
  const add = () => {
    if (sizes.length && !size) return setErr('Please select a size');
    addToCart({ productId: p._id, slug: p.slug, name: p.name, price: p.price, mrp: p.mrp, image: p.images?.[0] || '', size, qty: 1 });
  };
  const off = p ? offPct(p.price, p.mrp) : 0;
  const soldOut = p && (p.inStock === false || (sizes.length > 0 && !sizes.some((s) => sizeOk(p, s))));

  return (
    <div className="qv" onClick={() => setQuick(null)}>
      <div className="qv-box" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Quick view">
        <button className="qv-x" onClick={() => setQuick(null)} aria-label="Close"><Close /></button>
        {!p ? (
          <div style={{ padding: 60, textAlign: 'center', color: 'var(--mu)' }}>{err || 'Loading…'}</div>
        ) : (
          <div className="qv-grid">
            <div>
              <div className="qv-main">{p.images?.[img] && <img src={p.images[img]} alt={p.name} />}</div>
              {p.images?.length > 1 && <div className="qv-th">{p.images.slice(0, 6).map((s, i) => <button key={i} className={i === img ? 'on' : ''} onClick={() => setImg(i)}><img src={s} alt="" /></button>)}</div>}
            </div>
            <div className="pinfo">
              <h1 style={{ fontSize: 24 }}>{p.name}</h1>
              {p.sku && <div className="skuline">Design no. {p.sku}</div>}
              <div className="pr" style={{ fontSize: 24 }}>{inr(p.price)}{off > 0 && <s>{inr(p.mrp)}</s>}{off > 0 && <em>{off}% OFF</em>}</div>
              {sizes.length > 0 && (
                <div className="opt">
                  <h5>Size</h5>
                  <div className="sizes">{sizes.map((s) => <button key={s.size} className={size === s.size ? 'on' : ''} disabled={!sizeOk(p, s)} onClick={() => { setSize(s.size); setErr(''); }}>{s.size}</button>)}</div>
                </div>
              )}
              {err && <div className="err-box">{err}</div>}
              <button className="btn bo full" style={{ marginTop: 22, height: 54 }} disabled={soldOut} onClick={add}>{soldOut ? 'Sold out' : 'Add to bag'}</button>
              <Link className="qv-more" href={`/p/${p.slug}`} onClick={() => setQuick(null)}>View full details →</Link>
              {(p.fabric || p.colour) && <div className="specs" style={{ marginTop: 18 }}>{p.fabric && <div><span>Fabric</span><b style={{ fontWeight: 600 }}>{p.fabric}</b></div>}{p.colour && <div><span>Colour</span><b style={{ fontWeight: 600 }}>{p.colour}</b></div>}</div>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
