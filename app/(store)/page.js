import Link from 'next/link';
import { getSettings } from '@/lib/settings';
import { getCategories, getFacets, PUBLIC_FIELDS } from '@/lib/products';
import { getDb, plain } from '@/lib/db';
import { inr, colourHex } from '@/lib/format';
import ProductCard from '@/components/ProductCard';
import { Arrow, Tick, TRUST, TrustIcon, WhatsApp, Play } from '@/components/Icons';

export const dynamic = 'force-dynamic';

async function find(filter, limit, sort = { createdAt: -1 }) {
  const db = await getDb();
  return plain(await db.collection('products').find({ status: 'active', ...filter }, { projection: PUBLIC_FIELDS }).sort(sort).limit(limit).toArray());
}

export default async function Home() {
  const s = await getSettings();
  let cats = [], trending = [], rows = [], spot = [], heroP = [], facets = { fabrics: [], colours: [] };
  try {
    cats = (await getCategories({ withCounts: true })).filter((c) => c.showOnHome !== false);
    trending = await find({ trending: true }, 10);
    if (trending.length < 4) trending = [...trending, ...(await find({ trending: { $ne: true } }, 10 - trending.length))];
    rows = await Promise.all((s.homeRows || []).map(async (r) => ({ ...r, items: await find({ categories: r.category }, 4) })));
    spot = await find({ categories: s.spotlightCategory || 'festive-season' }, 5);
    if (s.hero.productSlugs?.length) heroP = await find({ slug: { $in: s.hero.productSlugs } }, 3);
    if (heroP.length < 3) heroP = [...heroP, ...trending.filter((t) => !heroP.some((h) => h.slug === t.slug))].slice(0, 3);
    facets = await getFacets();
  } catch (e) {
    console.error('home', e.message);
  }
  const catImg = (c) => c.image || '';
  const minPrice = facets.price?.min || 499;
  const totalDesigns = cats.filter((c) => !/new|festive/.test(c.slug)).reduce((a, c) => a + (c.count || 0), 0);
  const [h1, h2, h3] = heroP;
  const best = trending[0];

  return (
    <>
      {/* HERO */}
      <section className="hero">
        <div className="bgarch a1" /><div className="bgarch a2" />
        <div className="in">
          <div className="ht">
            {s.hero.pill && <div className="pill"><i />{s.hero.pill}</div>}
            <h1>{s.hero.title1}<br /><span>{s.hero.titleAccent}</span> {s.hero.title2}</h1>
            <p>{s.hero.subtitle}</p>
            <div className="cta">
              <Link className="btn bo" href={s.hero.primaryCta?.href || '/shop'}>{s.hero.primaryCta?.label || 'Shop now'} <Arrow /></Link>
              {s.hero.secondaryCta?.label && <Link className="btn bl" href={s.hero.secondaryCta.href}>{s.hero.secondaryCta.label}</Link>}
            </div>
            <div className="chips"><span><Tick /> Cash on Delivery</span><span><Tick /> 7-day returns</span><span><Tick /> GST invoice</span></div>
          </div>
          <div className="hv">
            <div className="ring" />
            {h2 && <Link href={`/p/${h2.slug}`} className="arch c1" style={{ backgroundImage: `url(${h2.images?.[0]})` }} />}
            {h3 && <Link href={`/p/${h3.slug}`} className="arch c3" style={{ backgroundImage: `url(${h3.images?.[0]})` }}><span className="nt">{h3.name.split(' ').slice(-3).join(' ')} · {inr(h3.price)}</span></Link>}
            {h1 && <Link href={`/p/${h1.slug}`} className="arch c2" style={{ backgroundImage: `url(${h1.images?.[0]})` }} />}
            {s.hero.sealText && (
              <div className="seal">
                <svg viewBox="0 0 140 140" width="140" height="140"><defs><path id="cp" d="M70 70 m-52 0 a52 52 0 1 1 104 0 a52 52 0 1 1 -104 0" /></defs><text fontSize="10.5" fontWeight="700" letterSpacing="1.6" fill="#fff"><textPath href="#cp">FESTIVE SALE ✦ LIMITED TIME ✦ FESTIVE SALE ✦</textPath></text></svg>
                <div><small>UPTO</small><b>{s.hero.sealText}</b><small>OFF</small></div>
              </div>
            )}
            {best && (
              <Link href={`/p/${best.slug}`} className="ft">
                {best.images?.[0] && <img src={best.images[0]} alt="" />}
                <div><small>BESTSELLER</small><b>{best.name}</b><span>{inr(best.price)} {best.mrp > best.price && <s>{inr(best.mrp)}</s>}</span></div>
                <em>+</em>
              </Link>
            )}
            <div className="fc"><b>From {inr(minPrice)}</b><span>{totalDesigns || '400'}+ designs</span></div>
          </div>
        </div>
      </section>

      {facets.fabrics.length > 0 && (
        <div className="marq"><div className="tr">{[...facets.fabrics, ...facets.fabrics, ...facets.fabrics].slice(0, 24).map((f, i) => (<span key={i}>{f.name.toUpperCase()} <b>✦</b></span>))}</div></div>
      )}

      {/* CATEGORIES */}
      <section className="sec">
        <div className="wrap">
          <div className="sh"><div><small className="k">Browse by category</small><h2>Shop by Category</h2></div><Link className="more" href="/shop">View all designs <Arrow /></Link></div>
          <div className="cats">
            {cats.map((c) => (
              <Link key={c.slug} href={`/c/${c.slug}`} className="cat">
                <div className="ci" style={{ backgroundImage: catImg(c) ? `url(${catImg(c)})` : undefined }} />
                <h3>{c.name}</h3><span>{c.count} designs</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* TRENDING */}
      {trending.length > 0 && (
        <section className="sec soft">
          <div className="wrap">
            <div className="sh"><div><small className="k">Now trending</small><h2>Pieces everyone&apos;s buying</h2></div><Link className="more" href="/shop?sort=popular">View all <Arrow /></Link></div>
            <div className="rail">{trending.map((p, i) => <ProductCard key={p._id} p={p} badge={i < 2 ? 'trend' : null} />)}</div>
          </div>
        </section>
      )}

      {/* PROMOS */}
      {s.promos?.length > 0 && (
        <div className="soft"><div className="wrap promo">
          {s.promos.slice(0, 2).map((b, i) => (
            <Link key={i} href={b.href || '/shop'} className="pb" style={{ backgroundImage: `url(${b.image})` }}>
              <div><small>{b.kicker}</small><h3>{b.title}</h3><p>{b.text}</p><span className="btn bw">{b.cta || 'Shop now'} <Arrow /></span></div>
            </Link>
          ))}
        </div></div>
      )}

      {/* CATEGORY ROWS */}
      <section className="sec">
        <div className="wrap">
          {rows.filter((r) => r.items.length).map((r, i) => (
            <div key={r.category} style={i ? { marginTop: 80 } : null}>
              <div className="sh"><div><small className="k">{r.kicker}</small><h2>{r.title}</h2></div><Link className="more" href={`/c/${r.category}`}>View all <Arrow /></Link></div>
              <div className="grid">{r.items.map((p) => <ProductCard key={p._id} p={p} />)}</div>
            </div>
          ))}
        </div>
      </section>

      {/* SPOTLIGHT */}
      {spot.length > 0 && (
        <section className="spot">
          <div className="wrap in">
            <div>
              <small className="k">Spotlight · {cats.find((c) => c.slug === s.spotlightCategory)?.name || 'Festive Season'}</small>
              <h2>A small collection.<br /><span>A big impression.</span></h2>
              <Link href={`/p/${spot[0].slug}`} className="big" style={{ backgroundImage: `url(${spot[0].images?.[0]})` }}>
                <div className="bi"><b>{spot[0].name}</b><span>{inr(spot[0].price)}</span>{spot[0].mrp > spot[0].price && <s>{inr(spot[0].mrp)}</s>}</div>
              </Link>
            </div>
            <div className="sr">
              {spot.slice(1).map((p) => (
                <Link key={p._id} href={`/p/${p.slug}`} className="li">
                  {p.images?.[0] && <img src={p.images[0]} alt="" />}
                  <div><h4>{p.name}</h4><span>{inr(p.price)} {p.mrp > p.price && <s>{inr(p.mrp)}</s>}</span></div>
                  <b><Arrow /></b>
                </Link>
              ))}
              <Link className="btn bo" style={{ marginTop: 24 }} href={`/c/${s.spotlightCategory || 'festive-season'}`}>Shop all designs <Arrow /></Link>
            </div>
          </div>
        </section>
      )}

      {/* VIDEO */}
      {s.videoUrl && (
        <section className="sec"><div className="wrap film">
          <div className="fv"><video src={s.videoUrl} autoPlay muted loop playsInline /></div>
          <div className="fx"><small className="k">Sayssy in motion</small><h2 className="h2">See the fall,<br />the shimmer,<br />the fit.</h2><p>See how each fabric moves before you buy.</p><Link className="btn bo" href="/c/new-arrivals">Shop the edit <Arrow /></Link></div>
        </div></section>
      )}

      {/* BUDGET / FABRIC / COLOUR */}
      <section className="sec" style={{ paddingTop: s.videoUrl ? 0 : undefined }}>
        <div className="wrap three">
          <div><small className="k">Shop by budget</small>
            <div className="bud">
              <Link className="on" href="/shop?max=599"><span>Under</span><b>₹600</b></Link>
              <Link href="/shop?min=600&max=899"><span>From</span><b>₹600–899</b></Link>
              <Link href="/shop?min=900&max=1199"><span>From</span><b>₹900–1,199</b></Link>
              <Link href="/shop?min=1200"><span>Premium</span><b>₹1,200+</b></Link>
            </div>
          </div>
          <div><small className="k">Shop by fabric</small>
            <div className="fab">{facets.fabrics.slice(0, 10).map((f) => (<Link key={f.name} href={`/shop?fabric=${encodeURIComponent(f.name)}`}>{f.name}<em>{f.count}</em></Link>))}</div>
          </div>
          <div><small className="k">Shop by colour</small>
            <div className="col">{facets.colours.slice(0, 14).map((c) => (<Link key={c.name} href={`/shop?colour=${encodeURIComponent(c.name)}`}><i style={{ background: colourHex(c.name) }} />{c.name}</Link>))}</div>
          </div>
        </div>
      </section>

      <section className="trust">
        {TRUST.map(([t, d, svg]) => (<div key={t}><TrustIcon d={svg} /><div><b>{t}</b><span>{d}</span></div></div>))}
      </section>

      {/* STORY */}
      <section className="sec"><div className="wrap story">
        <div className="sti">
          <div className="a" style={{ backgroundImage: trending[2]?.images?.[0] ? `url(${trending[2].images[0]})` : undefined }} />
          <div className="b" style={{ backgroundImage: trending[3]?.images?.[0] ? `url(${trending[3].images[0]})` : undefined }} />
          <div className="badge"><b>100%</b>Made in<br />Ahmedabad</div>
        </div>
        <div>
          <small className="k">Our story</small>
          <h2 className="h2">From our own unit,<br /><span>straight to you.</span></h2>
          <p>Every Sayssy piece is cut and stitched in our own Ahmedabad unit — no middlemen. That&apos;s how you get boutique-level finishing at a factory-direct price.</p>
          <p>What started at ICC Market, Raipur, Ahmedabad now ships across India.</p>
          <Link className="btn bl" style={{ marginTop: 22 }} href="/pages/about-us">About Sayssy <Arrow /></Link>
        </div>
      </div></section>

      {/* FAQ */}
      {s.faq?.length > 0 && (
        <section className="sec soft"><div className="wrap faqw">
          <div>
            <small className="k">FAQ</small><h2 className="h2">Frequently asked questions</h2>
            <p className="sub">Quick answers — or chat with us on WhatsApp.</p>
            <a className="btn bwa" style={{ marginTop: 26 }} href={`https://wa.me/${s.whatsapp}`} target="_blank"><WhatsApp size={20} /> Chat on WhatsApp</a>
          </div>
          <div>{s.faq.map((f, i) => (<details key={i} className="q" open={i === 0}><summary>{f.q}<i /></summary><p>{f.a}</p></details>))}</div>
        </div></section>
      )}

      <div className="wrap" style={{ paddingTop: 96 }}>
        <div className="nl">
          <div><h3>Get new designs before anyone else</h3><p>New drops &amp; festive offers on WhatsApp.</p></div>
          <a className="btn" style={{ marginLeft: 'auto', background: 'var(--pu)', color: '#fff' }} href={`https://wa.me/${s.whatsapp}?text=${encodeURIComponent('Hi Sayssy! Please add me to your new-designs updates.')}`} target="_blank">Join on WhatsApp <Arrow /></a>
        </div>
      </div>
    </>
  );
}
