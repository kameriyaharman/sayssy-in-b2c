import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="wrap empty" style={{ minHeight: 460 }}>
      <h3 style={{ fontSize: 40 }}>Page not found</h3>
      <p>The design or page you are looking for has moved.</p>
      <Link className="btn bo" style={{ marginTop: 22 }} href="/shop">Browse all designs</Link>
    </div>
  );
}
