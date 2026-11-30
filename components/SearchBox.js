'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Search } from './Icons';
import { inr } from '@/lib/format';

/** Shopify-style predictive search: live product suggestions while typing. */
export default function SearchBox({ className }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const path = usePathname();
  const box = useRef();

  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) return setRes(null);
    const ctl = new AbortController();
    const id = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(t)}`, { signal: ctl.signal }).then((r) => r.json()).then(setRes).catch(() => {});
    }, 180);
    return () => { clearTimeout(id); ctl.abort(); };
  }, [q]);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    const out = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', out);
    return () => document.removeEventListener('mousedown', out);
  }, []);

  const go = (e) => {
    e.preventDefault();
    if (q.trim()) { setOpen(false); router.push(`/search?q=${encodeURIComponent(q.trim())}`); }
  };
  return (
    <form className={`${className} srch`} onSubmit={go} ref={box}>
      <Search size={18} color="#4b1e6e" w={2} />
      <input value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} placeholder="Search design no., fabric, colour…" aria-label="Search" />
      {open && res && q.trim().length >= 2 && (
        <div className="sdrop">
          {res.categories?.length > 0 && (
            <div className="sd-cats">{res.categories.map((c) => <Link key={c.slug} href={`/c/${c.slug}`}>{c.name}</Link>)}</div>
          )}
          {res.products?.length ? (
            <>
              <small className="k" style={{ padding: '4px 6px 8px' }}>Products</small>
              {res.products.map((p) => (
                <Link key={p._id} href={`/p/${p.slug}`} className="sd-item">
                  {p.images?.[0] && <img src={p.images[0]} alt="" />}
                  <div><b>{p.name}</b><span>{inr(p.price)}{p.mrp > p.price && <s>{inr(p.mrp)}</s>}</span></div>
                </Link>
              ))}
              <button type="submit" className="sd-all">See all {res.total} results for “{q.trim()}” →</button>
            </>
          ) : (
            <div className="sd-none">No designs found for “{q.trim()}”</div>
          )}
        </div>
      )}
    </form>
  );
}
