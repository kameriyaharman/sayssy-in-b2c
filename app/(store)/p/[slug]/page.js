import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProductBySlug, getSiblings, getRelated } from '@/lib/products';
import { getSettings } from '@/lib/settings';
import ProductCard from '@/components/ProductCard';
import ProductBuy from '@/components/ProductBuy';
import TryOn from '@/components/TryOn';
import { inr, offPct } from '@/lib/format';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const p = await getProductBySlug(slug).catch(() => null);
  if (!p) return { title: 'Product' };
  const desc = String(p.shortDescription || p.description || '').replace(/<[^>]+>/g, '').slice(0, 160);
  return { title: p.name, description: desc, openGraph: { title: p.name, description: desc, images: p.images?.slice(0, 1) } };
}

export default async function ProductPage({ params }) {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) notFound();
  const [sibs, related, s] = await Promise.all([getSiblings(p), getRelated(p), getSettings()]);
  const off = offPct(p.price, p.mrp);
  const specs = [['Design no.', p.sku], ['Fabric', p.fabric], ['Colour', p.colour], ['Neckline', p.neckline], ['Sleeves', p.sleeves], ['Occasion', p.occasion]].filter((x) => x[1]);
  const cat = p.categories?.find((c) => c !== 'new-arrivals') || p.categories?.[0];
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name, sku: p.sku, image: p.images,
    offers: { '@type': 'Offer', priceCurrency: 'INR', price: p.price, availability: p.inStock === false ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock' },
  };
  return (
    <div className="wrap">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="crumbs"><Link href="/">Home</Link> / {cat ? <Link href={`/c/${cat}`}>{cat.replace(/-/g, ' ')}</Link> : 'Shop'} / {p.name}</div>
      <div className="pdp">
        <ProductBuy p={p} part="gallery" />
        <div className="pinfo">
          <h1>{p.name}</h1>
          {p.sku && <div className="skuline">Design no. {p.sku}</div>}
          <div className="pr">{inr(p.price)}{off > 0 && <s>{inr(p.mrp)}</s>}{off > 0 && <em>{off}% OFF</em>}</div>
          <div className="tax">Inclusive of all taxes · GST invoice provided</div>
          {sibs.length > 0 && (
            <div className="opt">
              <h5>More colours</h5>
              <div className="sibs">
                <Link href={`/p/${p.slug}`} className="on">{p.images?.[0] && <img src={p.images[0]} alt="" />}{p.colour}</Link>
                {sibs.map((x) => (<Link key={x._id} href={`/p/${x.slug}`}>{x.images?.[0] && <img src={x.images[0]} alt="" />}{x.colour || 'View'}</Link>))}
              </div>
            </div>
          )}
          <ProductBuy p={p} part="buy" whatsapp={s.whatsapp} />
          {s.tryOnEnabled && (s.tryOnAllProducts || p.tryOn) && <div style={{ marginTop: 12 }}><TryOn p={p} /></div>}
          <div className="perks">
            <div><b>COD available</b>Pay when it arrives</div>
            <div><b>7-day returns</b>Easy exchange</div>
            <div><b>Ships in 24–48 hrs</b>Across India</div>
            <div><b>GST invoice</b>With every order</div>
          </div>
          <div className="pacc">
            <details open>
              <summary>Product details<i /></summary>
              {specs.length > 0 && <div className="specs" style={{ marginTop: 0, borderTop: 0 }}>{specs.map(([k, v]) => (<div key={k}><span>{k}</span><b style={{ fontWeight: 600 }}>{v}</b></div>))}</div>}
              {p.description && <div className="desc" dangerouslySetInnerHTML={{ __html: p.description }} />}
            </details>
            <details>
              <summary>Shipping &amp; delivery<i /></summary>
              <div className="desc"><p>Dispatched within 24–48 hours from Ahmedabad. Delivery across India in 3–7 working days via Delhivery. Track your order anytime from the Track Order page.</p><p>Cash on Delivery available on most pincodes — check yours above.</p></div>
            </details>
            <details>
              <summary>Returns &amp; exchange<i /></summary>
              <div className="desc"><p>Unused pieces with tags can be returned or exchanged within 7 days of delivery. Message us on WhatsApp with your order number to start a return.</p></div>
            </details>
          </div>
        </div>
      </div>
      {related.length > 0 && (
        <section style={{ paddingBottom: 80 }}>
          <div className="sh"><div><small className="k">You may also like</small><h2>Similar designs</h2></div></div>
          <div className="rail">{related.map((r) => <ProductCard key={r._id} p={r} />)}</div>
        </section>
      )}
      <ProductBuy p={p} part="seen" />
    </div>
  );
}
