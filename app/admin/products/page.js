'use client';
import Link from 'next/link';
import { useEffect, useState, useCallback } from 'react';
import { api, inr } from '@/components/admin/api';

export default function Products() {
  const [d, setD] = useState(null);
  const [cats, setCats] = useState([]);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [status, setStatus] = useState('');
  const [stock, setStock] = useState('');
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState([]);
  const [msg, setMsg] = useState(null);

  const load = useCallback(() => {
    const p = new URLSearchParams({ q, category: cat, status, stock, page });
    api(`/api/admin/products?${p}`).then(setD).catch((e) => setMsg({ err: e.message }));
  }, [q, cat, status, stock, page]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { api('/api/admin/categories').then(setCats).catch(() => {}); }, []);

  const quick = async (id, patch) => {
    await api(`/api/admin/products/${id}`, { method: 'PUT', body: { quick: patch } });
    load();
  };
  const bulk = async (action) => {
    if (!sel.length) return;
    let extra = {};
    if (action === 'delete' && !confirm(`Delete ${sel.length} products permanently?`)) return;
    if (action === 'addcat' || action === 'removecat') { const c = prompt('Category slug (e.g. festive-season):'); if (!c) return; extra.category = c; }
    if (action === 'discount') { const p = Number(prompt('Discount % off MRP (e.g. 25):')); if (!(p >= 0 && p < 100)) return; extra.percent = p; }
    await api('/api/admin/products', { method: 'POST', body: { bulk: action, ids: sel, ...extra } });
    setSel([]); setMsg({ ok: 'Updated' }); load();
  };
  const all = d?.items?.length && sel.length === d.items.length;

  return (
    <>
      <div className="ah"><div><h1>Products</h1><p>{d ? `${d.total} products` : 'Loading…'}</p></div><Link className="ab o" href="/admin/products/new">+ Add product</Link></div>
      {msg && <div className={`msg ${msg.err ? 'err' : 'ok'}`}>{msg.err || msg.ok}</div>}
      <div className="card">
        <div className="fl" style={{ marginBottom: 14 }}>
          <input className="in" style={{ flex: 1, minWidth: 200 }} placeholder="Search name, design no., fabric…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          <select value={cat} onChange={(e) => { setCat(e.target.value); setPage(1); }}><option value="">All categories</option>{cats.map((c) => <option key={c._id} value={c.slug}>{c.name}</option>)}</select>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">Any status</option><option value="active">Live</option><option value="draft">Hidden</option></select>
          <select value={stock} onChange={(e) => { setStock(e.target.value); setPage(1); }}><option value="">Any stock</option><option value="out">Out of stock</option></select>
        </div>
        {sel.length > 0 && (
          <div className="fl" style={{ marginBottom: 12, background: '#f4eef9', padding: 10, borderRadius: 12 }}>
            <b>{sel.length} selected</b>
            <button className="ab sm" onClick={() => bulk('activate')}>Show on site</button>
            <button className="ab sm" onClick={() => bulk('draft')}>Hide</button>
            <button className="ab sm" onClick={() => bulk('trending')}>Mark trending</button>
            <button className="ab sm" onClick={() => bulk('untrend')}>Remove trending</button>
            <button className="ab sm" onClick={() => bulk('outofstock')}>Out of stock</button>
            <button className="ab sm" onClick={() => bulk('instock')}>In stock</button>
            <button className="ab sm" onClick={() => bulk('addcat')}>Add to category</button>
            <button className="ab sm" onClick={() => bulk('removecat')}>Remove from category</button>
            <button className="ab sm" onClick={() => bulk('discount')}>Set discount %</button>
            <button className="ab sm r" onClick={() => bulk('delete')}>Delete</button>
          </div>
        )}
        <div className="tw">
          <table className="t">
            <thead><tr><th><input type="checkbox" checked={!!all} onChange={() => setSel(all ? [] : d.items.map((x) => x._id))} /></th><th></th><th>Product</th><th>Price</th><th>Sizes / stock</th><th>Trending</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {d?.items.map((p) => (
                <tr key={p._id}>
                  <td><input type="checkbox" checked={sel.includes(p._id)} onChange={() => setSel(sel.includes(p._id) ? sel.filter((x) => x !== p._id) : [...sel, p._id])} /></td>
                  <td>{p.images?.[0] && <img src={p.images[0]} alt="" />}</td>
                  <td><Link href={`/admin/products/${p._id}`} style={{ fontWeight: 700, color: '#2c0f45' }}>{p.name}</Link><div style={{ color: '#8a8398', fontSize: 12 }}>{p.sku} · {(p.categories || []).join(', ')}</div></td>
                  <td><b>{inr(p.price)}</b><div style={{ color: '#8a8398', fontSize: 12, textDecoration: 'line-through' }}>{p.mrp > p.price ? inr(p.mrp) : ''}</div></td>
                  <td style={{ fontSize: 12 }}>{p.inStock === false ? <span className="tag cancelled">Out of stock</span> : p.trackStock ? p.sizes.map((s) => `${s.size}:${s.stock}`).join(' ') : (p.sizes || []).map((s) => s.size).join(' ')}</td>
                  <td><input type="checkbox" checked={!!p.trending} onChange={() => quick(p._id, { trending: !p.trending })} /></td>
                  <td><button className={`tag ${p.status}`} onClick={() => quick(p._id, { status: p.status === 'active' ? 'draft' : 'active' })}>{p.status === 'active' ? 'Live' : 'Hidden'}</button></td>
                  <td><Link className="ab sm" href={`/admin/products/${p._id}`}>Edit</Link> <a className="ab sm" href={`/p/${p.slug}`} target="_blank">View</a></td>
                </tr>
              ))}
              {d && !d.items.length && <tr><td colSpan={8} style={{ color: '#8a8398', padding: 30, textAlign: 'center' }}>No products. <Link href="/admin/import" style={{ color: '#f16322' }}>Import from WordPress</Link> or add one.</td></tr>}
            </tbody>
          </table>
        </div>
        {d?.pages > 1 && (
          <div className="fl" style={{ justifyContent: 'center', marginTop: 16 }}>
            <button className="ab sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button>
            <span>Page {page} of {d.pages}</span>
            <button className="ab sm" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Next →</button>
          </div>
        )}
      </div>
    </>
  );
}
