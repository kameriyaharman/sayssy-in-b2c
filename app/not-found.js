import Link from 'next/link';
export default function NotFound() {
  return (
    <div style={{ minHeight: '70vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, textAlign: 'center', padding: 20 }}>
      <img src="/logo.png" alt="Sayssy" style={{ height: 80 }} />
      <h1 style={{ color: '#4b1e6e' }}>Page not found</h1>
      <Link className="btn bo" href="/">Go to homepage</Link>
    </div>
  );
}
