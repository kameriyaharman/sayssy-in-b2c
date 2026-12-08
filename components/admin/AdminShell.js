'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';

const NAV = [
  ['/admin', 'Dashboard', '📊'],
  ['/admin/orders', 'Orders', '🧾'],
  ['/admin/products', 'Products', '👗'],
  ['/admin/categories', 'Categories', '🗂️'],
  ['/admin/coupons', 'Coupons', '🏷️'],
  ['/admin/tryons', 'Try-on log', '✨'],
  ['sep', 'Store'],
  ['/admin/settings', 'Settings & Homepage', '⚙️'],
  ['/admin/pages', 'Pages', '📄'],
  ['/admin/import', 'Import from WordPress', '⬇️'],
];

export default function AdminShell({ children }) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  if (path === '/admin/login') return children;
  const logout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.push('/admin/login');
  };
  return (
    <>
      <div className="mtop"><b>Sayssy Admin</b><button style={{ color: '#fff', fontSize: 22 }} onClick={() => setOpen(!open)}>☰</button></div>
      <div className="adm">
        <aside className={open ? 'open' : ''} onClick={() => setOpen(false)}>
          <img src="/logo-white.png" alt="Sayssy" />
          {NAV.map(([href, label, ico]) =>
            href === 'sep' ? <div key={label} className="sep">{label}</div> : (
              <Link key={href} href={href} className={(href === '/admin' ? path === href : path.startsWith(href)) ? 'on' : ''}><span>{ico}</span>{label}</Link>
            )
          )}
          <div className="sep">Account</div>
          <a href="/" target="_blank">🌐 View store</a>
          <a onClick={logout} style={{ cursor: 'pointer' }}>🚪 Logout</a>
        </aside>
        <main>{children}</main>
      </div>
    </>
  );
}
