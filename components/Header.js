'use client';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useState } from 'react';
import { useStore } from './StoreProvider';
import { Search, User, Heart, Bag, Menu, Chev, Close, Home, Grid, Truck } from './Icons';

export default function Header({ settings, categories }) {
  const { count, wish } = useStore();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const router = useRouter();
  const path = usePathname();
  const go = (e) => {
    e.preventDefault();
    if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
  };
  const ann = settings.announcements?.length ? settings.announcements : [];
  const menuCats = categories.filter((c) => c.showInMenu !== false);
  return (
    <>
      {ann.length > 0 && (
        <div className="tick">
          <div className="tr">
            {[...ann, ...ann, ...ann, ...ann].map((a, i) => (
              <span key={i}>{a}</span>
            ))}
          </div>
        </div>
      )}
      <header className="hdr">
        <div className="in">
          <button className="burger" aria-label="Menu" onClick={() => setOpen(true)}>
            <Menu size={24} />
          </button>
          <Link href="/" className="lg" aria-label={settings.storeName}>
            <img src={settings.logoUrl || '/logo.png'} alt={settings.storeName} />
          </Link>
          <nav>
            <Link href="/" style={path === '/' ? { color: 'var(--pu)', borderColor: 'var(--or)' } : null}>Home</Link>
            <div className="dd">
              <span>Categories <Chev /></span>
              <div className="menu">
                {menuCats.map((c) => (
                  <Link key={c.slug} href={`/c/${c.slug}`}>
                    {c.name}
                    {c.count ? <em>{c.count}</em> : null}
                  </Link>
                ))}
                <Link href="/shop">All designs</Link>
              </div>
            </div>
            {menuCats.slice(0, 3).filter((c) => !/festive|new/.test(c.slug)).map((c) => (
              <Link key={c.slug} href={`/c/${c.slug}`}>{c.name}</Link>
            ))}
            <Link href="/c/new-arrivals">New Arrivals</Link>
            <Link href="/c/festive-season" className="hot">Festive Season</Link>
          </nav>
          <form className="sbox" onSubmit={go}>
            <Search size={18} color="#4b1e6e" w={2} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search design no., fabric, colour…" />
          </form>
          <div className="icons">
            <Link href="/track" className="acc" title="Track order"><User /></Link>
            <Link href="/wishlist" title="Wishlist"><Heart />{wish.length > 0 && <em>{wish.length}</em>}</Link>
            <Link href="/cart" title="Bag"><Bag /><em>{count}</em></Link>
          </div>
        </div>
        <form className="sbox msearch" style={{ display: 'none' }} onSubmit={go}>
          <Search size={16} color="#4b1e6e" w={2} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search design no., fabric, colour…" />
        </form>
      </header>

      <div className={`mnav ${open ? 'open' : ''}`} onClick={() => setOpen(false)}>
        <div onClick={(e) => e.stopPropagation()}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <img src={settings.logoUrl || '/logo.png'} alt="" style={{ height: 44 }} />
            <button onClick={() => setOpen(false)} aria-label="Close"><Close /></button>
          </div>
          <Link href="/" onClick={() => setOpen(false)}>Home</Link>
          {menuCats.map((c) => (
            <Link key={c.slug} href={`/c/${c.slug}`} onClick={() => setOpen(false)}>{c.name}</Link>
          ))}
          <Link href="/shop" onClick={() => setOpen(false)}>All designs</Link>
          <Link href="/track" onClick={() => setOpen(false)}>Track order</Link>
          <Link href="/wishlist" onClick={() => setOpen(false)}>Wishlist</Link>
          <Link href="/pages/contact-us" onClick={() => setOpen(false)}>Contact us</Link>
        </div>
      </div>

      <nav className="bnav">
        <Link href="/" className={path === '/' ? 'on' : ''}><Home size={22} />Home</Link>
        <Link href="/shop" className={path.startsWith('/shop') || path.startsWith('/c/') ? 'on' : ''}><Grid size={22} />Shop</Link>
        <Link href="/search" className={path.startsWith('/search') ? 'on' : ''}><Search size={22} />Search</Link>
        <Link href="/wishlist" className={path.startsWith('/wishlist') ? 'on' : ''}><Heart size={22} />Wishlist</Link>
        <Link href="/track" className={path.startsWith('/track') ? 'on' : ''}><Truck size={22} />Track</Link>
      </nav>
    </>
  );
}
