'use client';
import { useState } from 'react';
import { api } from '@/components/admin/api';

export default function ImportPage() {
  const [log, setLog] = useState([]);
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState(null);
  const [refresh, setRefresh] = useState(false);
  const add = (t) => setLog((l) => [...l, `${new Date().toLocaleTimeString()} — ${t}`]);

  const run = async () => {
    setBusy(true); setLog([]);
    try {
      add('Importing logo…');
      await api('/api/admin/import', { method: 'POST', body: { step: 'logo' } }).catch(() => add('Logo skipped'));
      add('Importing categories…');
      const c = await api('/api/admin/import', { method: 'POST', body: { step: 'categories' } });
      add(`✓ ${c.count} categories`);
      add('Importing pages (about, policies)…');
      const pg = await api('/api/admin/import', { method: 'POST', body: { step: 'pages' } });
      add(`✓ ${pg.count} pages`);
      let page = 1, pages = 1, done = 0, total = 0;
      do {
        let r, tries = 0;
        while (true) {
          try { r = await api('/api/admin/import', { method: 'POST', body: { step: 'products', page, refreshImages: refresh } }); break; }
          catch (e) { if (++tries >= 3) throw e; add(`Retrying page ${page}… (${e.message})`); await new Promise((x) => setTimeout(x, 3000)); }
        }
        pages = r.pages; total = r.total; done += r.imported;
        setProg({ done, total });
        add(`✓ Page ${page}/${pages} — ${done}/${total} products`);
        page++;
      } while (page <= pages);
      add('🎉 Import complete! Your products are live.');
    } catch (e) {
      add('❌ ' + e.message + ' — you can press Start again; already imported products are skipped quickly.');
    }
    setBusy(false);
  };

  return (
    <>
      <div className="ah"><div><h1>Import from WordPress</h1><p>Copies products, photos, prices, sizes, categories and pages from sayssy.in</p></div></div>
      <div className="card">
        <p style={{ lineHeight: 1.7, marginBottom: 14 }}>
          This pulls everything from your current WordPress/WooCommerce site. Photos are downloaded and stored here, so the site keeps working after WordPress is switched off.
          Running it again updates prices, names and categories of existing products without creating duplicates. It takes a few minutes for 400+ products — keep this tab open.
        </p>
        <label className="chk" style={{ marginBottom: 14 }}><input type="checkbox" checked={refresh} onChange={(e) => setRefresh(e.target.checked)} />Re-download all photos (slower — only if photos changed on WordPress)</label>
        <button className="ab o" disabled={busy} onClick={run}>{busy ? 'Importing…' : '⬇ Start import'}</button>
        {prog && <div style={{ marginTop: 16 }}><div className="prog"><div style={{ width: `${(prog.done / Math.max(1, prog.total)) * 100}%` }} /></div><small>{prog.done} / {prog.total}</small></div>}
        {log.length > 0 && <pre style={{ marginTop: 16, background: '#f6f3f9', padding: 14, borderRadius: 12, maxHeight: 360, overflow: 'auto', fontSize: 12.5, whiteSpace: 'pre-wrap' }}>{log.join('\n')}</pre>}
      </div>
    </>
  );
}
