import { getDb } from './db';

export const DEFAULT_SETTINGS = {
  storeName: 'The House of Sayssy',
  tagline: 'Tradition Tailored to Perfection',
  logoUrl: '/logo.png',
  logoWhiteUrl: '/logo-white.png',
  phone: '+91 92751 70271',
  whatsapp: '918319332405',
  whatsappDisplay: '+91 83193 32405',
  email: 'info@sayssy.in',
  address: 'Shop No. B-112 & 113, 1st Floor, ICC (VIP) Market, Opp. Safal-1, Raipur, Ahmedabad 380002, Gujarat, India',
  gstin: '24AULPB2983J1ZH',
  supportHours: 'Mon–Sat · 10 AM – 7 PM',
  announcements: ['Cash on Delivery available', '7-day easy returns', 'Shipping across India', 'GST invoice with every order', 'New festive designs every week'],
  hero: {
    pill: 'Festive Sale is live · Upto 25% off',
    title1: 'Tradition,',
    titleAccent: 'Tailored',
    title2: 'to Perfection.',
    subtitle: 'Kurta sets, kurtis & co-ords — cut and stitched in our own Ahmedabad unit. Sizes M to XXL.',
    sealText: '25%',
    primaryCta: { label: 'Shop Festive', href: '/c/festive-season' },
    secondaryCta: { label: 'New Arrivals', href: '/c/new-arrivals' },
    productSlugs: [],
  },
  promos: [
    { image: '/banner-festive.jpg', kicker: 'BLOOM TOGETHER, SHINE FOREVER', title: 'The Festive Season Edit', text: 'Embroidered & shimmer sets for pujas, haldi and family functions.', cta: 'Shop Festive', href: '/c/festive-season' },
    { image: '/banner-new.jpg', kicker: 'CELEBRATE NEW BEGINNINGS', title: 'New Arrivals Every Week', text: 'Fresh designs in Roman, Vatican & Mul Chanderi.', cta: 'Shop New', href: '/c/new-arrivals' },
  ],
  homeRows: [
    { title: 'Co-ord Sets', kicker: 'SHOP CO-ORD SETS', category: 'co-ord-sets' },
    { title: 'Kurta Sets', kicker: 'SHOP KURTA SETS', category: 'kurta-sets' },
  ],
  spotlightCategory: 'festive-season',
  videoUrl: '',
  // checkout
  shippingFee: 0,
  freeShippingAbove: 0,
  codEnabled: true,
  codCharge: 0,
  codMaxOrder: 10000,
  onlineEnabled: true,
  // shipping package defaults (Delhivery)
  defaultWeightGrams: 500,
  packageL: 30,
  packageB: 25,
  packageH: 4,
  delhiveryPickupName: '',
  pickupPincode: '380002',
  // virtual try-on
  tryOnEnabled: false,
  tryOnAllProducts: true,
  tryOnPerCustomer: 5,
  tryOnDailyCap: 300,
  tryOnModels: 'idm,kolors',
  faq: [
    { q: 'Do you offer Cash on Delivery?', a: 'Yes. Cash on Delivery is available across India — pay in cash when your order arrives.' },
    { q: 'What is your return policy?', a: 'Unused pieces can be returned or exchanged within 7 days of delivery.' },
    { q: 'How do I track my order?', a: 'Use the Track Order page with your order number and phone number.' },
    { q: 'How do I choose my size?', a: 'Send the design number on WhatsApp and our team will help you pick the right size.' },
  ],
};

export async function getSettings() {
  try {
    const db = await getDb();
    const doc = await db.collection('settings').findOne({ _id: 'store' });
    const s = { ...DEFAULT_SETTINGS, ...(doc || {}) };
    s.hero = { ...DEFAULT_SETTINGS.hero, ...(doc?.hero || {}) };
    delete s._id;
    return s;
  } catch (e) {
    console.error('settings', e.message);
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(patch) {
  const db = await getDb();
  delete patch._id;
  await db.collection('settings').updateOne({ _id: 'store' }, { $set: patch }, { upsert: true });
  return getSettings();
}
