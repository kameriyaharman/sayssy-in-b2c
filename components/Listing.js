import Link from 'next/link';
import { listProducts, getFacets } from '@/lib/products';
import ProductCard from './ProductCard';
import { FilterToggle, SortSelect } from './ListingClient';
import { colourHex } from '@/lib/format';

function qs(base, params, patch) {
  const p = new URLSearchParams();
  const merged = { ...params, ...patch };
  for (const [k, v] of Object.entries(merged)) {
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) continue;
    [].concat(v).forEach((x) => p.append(k, x));
  }
  const s = p.toString();
  return s ? `${base}?${s}` : base;
}

function toggle(list, v) {
  const a = [].concat(list || []);
  return a.includes(v) ? a.filter((x) => x !== v) : [...a, v];
}

export default async function Listing({ base, title, subtitle, category, searchParams, crumbs }) {
  const sp = searchParams || {};
  const params = {
    q: sp.q || '',
    fabric: sp.fabric ? [].concat(sp.fabric) : [],
    colour: sp.colour ? [].concat(sp.colour) : [],
    size: sp.size ? [].concat(sp.size) : [],
    min: sp.min || '',
    max: sp.max || '',
    sort: sp.sort || '',
  };
  let data = { items: [], total: 0, page: 1, pages: 1 }, facets = { fabrics: [], colours: [], sizes: [] };
  try {
    [data, facets] = await Promise.all([
      listProducts({ ...params, fabric: params.fabric.length ? params.fabric : null, colour: params.colour.length ? params.colour : null, size: params.size.length ? params.size : null, category, page: sp.page, limit: 24 }),
      getFacets(category),
    ]);
  } catch (e) {
    console.error('listing', e.message);
  }
  const active = params.fabric.length + params.colour.length + params.size.length + (params.min || params.max ? 1 : 0);
  const budgets = [['', '599', 'Under ₹600'], ['600', '899', '₹600 – ₹899'], ['900', '1199', '₹900 – ₹1,199'], ['1200', '', '₹1,200 & above']];

  return (
    <div className="wrap">
      <div className="crumbs"><Link href="/">Home</Link> / {crumbs || title}</div>
      <div className="lhead">
        <div><h1>{title}</h1><p>{subtitle || `${data.total} designs`}</p></div>
        <div className="sortbar">
          <FilterToggle count={active} />
          <SortSelect value={params.sort} />
        </div>
      </div>
      <div className="listing">
        <aside className="filters" id="filters">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <b style={{ color: 'var(--pu)' }}>Filters {active ? `(${active})` : ''}</b>
            {active > 0 && <Link href={qs(base, { q: params.q, sort: params.sort }, {})} style={{ color: 'var(--or)', fontSize: 13, fontWeight: 700 }}>Clear all</Link>}
          </div>
          {facets.sizes.length > 0 && (<>
            <h4>Size</h4>
            <div className="fsz">{facets.sizes.map((s) => (<Link key={s} className={params.size.includes(s) ? 'on' : ''} href={qs(base, params, { size: toggle(params.size, s), page: '' })}>{s}</Link>))}</div>
          </>)}
          <h4>Price</h4>
          {budgets.map(([mn, mx, label]) => {
            const on = params.min === mn && params.max === mx;
            return (<Link key={label} href={qs(base, params, on ? { min: '', max: '' } : { min: mn, max: mx })}><label><input type="checkbox" readOnly checked={on} />{label}</label></Link>);
          })}
          {facets.fabrics.length > 0 && (<>
            <h4>Fabric</h4>
            {facets.fabrics.map((f) => (<Link key={f.name} href={qs(base, params, { fabric: toggle(params.fabric, f.name) })}><label><input type="checkbox" readOnly checked={params.fabric.includes(f.name)} />{f.name}<em>{f.count}</em></label></Link>))}
          </>)}
          {facets.colours.length > 0 && (<>
            <h4>Colour</h4>
            {facets.colours.map((c) => (<Link key={c.name} href={qs(base, params, { colour: toggle(params.colour, c.name) })}><label><input type="checkbox" readOnly checked={params.colour.includes(c.name)} /><i style={{ width: 16, height: 16, borderRadius: '50%', background: colourHex(c.name), display: 'inline-block', border: '1px solid #ddd' }} />{c.name}<em>{c.count}</em></label></Link>))}
          </>)}
        </aside>
        <div>
          {data.items.length ? (
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))' }}>{data.items.map((p) => <ProductCard key={p._id} p={p} />)}</div>
          ) : (
            <div className="empty"><h3>No designs found</h3><p>Try removing a filter or searching for something else.</p></div>
          )}
          {data.pages > 1 && (
            <div className="pager">
              {Array.from({ length: data.pages }, (_, i) => i + 1)
                .filter((n) => n === 1 || n === data.pages || Math.abs(n - data.page) <= 2)
                .map((n, i, arr) => (
                  <span key={n} style={{ display: 'contents' }}>
                    {i > 0 && arr[i - 1] !== n - 1 && <span style={{ alignSelf: 'center' }}>…</span>}
                    <Link className={n === data.page ? 'on' : ''} href={qs(base, params, { page: n === 1 ? '' : n })}>{n}</Link>
                  </span>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
