'use client';
import Link from 'next/link';
import { useStore } from '@/components/StoreProvider';
import ProductCard from '@/components/ProductCard';

export default function Wishlist() {
  const { wish, ready } = useStore();
  if (!ready) return <div className="wrap" style={{ minHeight: 400 }} />;
  return (
    <div className="wrap" style={{ paddingBottom: 90 }}>
      <div className="lhead"><div><h1>Wishlist</h1><p>{wish.length} saved designs</p></div></div>
      {wish.length ? (
        <div className="grid">{wish.map((p) => <ProductCard key={p.slug} p={p} />)}</div>
      ) : (
        <div className="empty"><h3>No saved designs yet</h3><p>Tap the heart on any design to save it here.</p><Link className="btn bo" style={{ marginTop: 20 }} href="/shop">Browse designs</Link></div>
      )}
    </div>
  );
}
