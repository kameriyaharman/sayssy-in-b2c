import Link from 'next/link';
import { WhatsApp } from './Icons';

export default function Footer({ settings, categories, pages }) {
  const pageLink = (slugs, label) => {
    const p = pages.find((x) => slugs.includes(x.slug));
    return p ? <li><Link href={`/pages/${p.slug}`}>{label}</Link></li> : null;
  };
  return (
    <>
      <footer className="f">
        <div className="wrap">
          <div className="fg">
            <div>
              <img className="lg" src={settings.logoWhiteUrl || '/logo-white.png'} alt={settings.storeName} />
              <p>{settings.address}</p>
              <div className="pay"><span>UPI</span><span>CARDS</span><span>NET BANKING</span><span>COD</span></div>
            </div>
            <div>
              <h5>Shop</h5>
              <ul>
                {categories.map((c) => (
                  <li key={c.slug}><Link href={`/c/${c.slug}`}>{c.name}</Link></li>
                ))}
                <li><Link href="/shop">All designs</Link></li>
              </ul>
            </div>
            <div>
              <h5>Help</h5>
              <ul>
                <li><Link href="/track">Track your order</Link></li>
                {pageLink(['shipping-policy', 'shipping'], 'Shipping policy')}
                {pageLink(['returns-and-exchange', 'refund_returns', 'return-policy', 'returns', 'refund-policy'], 'Returns & exchange')}
                {pageLink(['faq', 'faqs', 'frequently-asked-questions'], 'FAQs')}
                {pageLink(['contact-us', 'contact'], 'Contact us')}
                {pageLink(['about-us', 'about'], 'About us')}
                {pageLink(['terms-and-conditions', 'terms', 'terms-conditions'], 'Terms')}
                {pageLink(['privacy-policy', 'privacy'], 'Privacy policy')}
              </ul>
            </div>
            <div>
              <h5>Talk to us</h5>
              <ul>
                <li><a href={`tel:${settings.phone?.replace(/\s/g, '')}`}>{settings.phone}</a></li>
                <li><a href={`https://wa.me/${settings.whatsapp}`} target="_blank">WhatsApp {settings.whatsappDisplay}</a></li>
                <li><a href={`mailto:${settings.email}`}>{settings.email}</a></li>
                <li>{settings.supportHours}</li>
              </ul>
            </div>
          </div>
          <div className="fb">
            <span>© {new Date().getFullYear()} {settings.storeName}{settings.gstin ? ` · GSTIN ${settings.gstin}` : ''}</span>
            <span>{settings.tagline}</span>
          </div>
        </div>
      </footer>
      <a className="fwa" href={`https://wa.me/${settings.whatsapp}`} target="_blank" aria-label="WhatsApp"><WhatsApp /></a>
    </>
  );
}
