'use client';
import Link from 'next/link';
import { useStore } from './StoreProvider';
import { Heart } from './Icons';
import { inr, offPct } from '@/lib/format';

export default function ProductCard({ p, badge }) {
  const { wish, toggleWish, setQuick } = useStore();
  const off = offPct(p.price, p.mrp);
  const fav = wish.some((w) => w.slug === p.slug);
  const out = p.inStock === false || (p.trackStock && !(p.sizes || []).some((s) => s.stock > 0));
  const b = out ? <span className="bd x">SOLD OUT</span> : badge === 'trend' ? <span className="bd t">TRENDING</span> : badge === 'new' ? <span className="bd n">NEW</span> : off > 0 ? <span className="bd o">{off}% OFF</span> : null;
  return (
    <Link href={`/p/${p.slug}`} className="pc">
      <div className="im">
        {p.images?.[0] && <img className="a" src={p.images[0]} alt={p.name} loading="lazy" />}
        {p.images?.[1] && <img className="b" src={p.images[1]} alt="" loading="lazy" />}
        {b}
        <button
          className={`wl ${fav ? 'on' : ''}`}
          aria-label="Wishlist"
          onClick={(e) => {
            e.preventDefault();
            toggleWish({ slug: p.slug, name: p.name, price: p.price, mrp: p.mrp, images: p.images?.slice(0, 1), _id: p._id });
          }}
        >
          <Heart size={16} w={2} />
        </button>
        {!out && (
          <button
            className="qadd"
            onClick={(e) => {
              e.preventDefault();
              setQuick(p.slug);
            }}
          >
            <span className="d">Quick add</span>
            <span className="m">+</span>
          </button>
        )}
      </div>
      <h4>{p.name}</h4>
      <div className="pr">
        {inr(p.price)}
        {off > 0 && <s>{inr(p.mrp)}</s>}
        {off > 0 && <em>{off}% off</em>}
      </div>
      {p.sizes?.length > 0 && <div className="szs">{p.sizes.map((s) => s.size).join(' · ')}</div>}
    </Link>
  );
}
