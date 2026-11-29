import { getDb } from '@/lib/db';
export const dynamic = 'force-dynamic';
export default async function sitemap() {
  const site = process.env.SITE_URL || 'https://sayssy.in';
  try {
    const db = await getDb();
    const [prods, cats] = await Promise.all([
      db.collection('products').find({ status: 'active' }, { projection: { slug: 1, updatedAt: 1 } }).toArray(),
      db.collection('categories').find({}, { projection: { slug: 1 } }).toArray(),
    ]);
    return [{ url: site, priority: 1 }, ...cats.map((c) => ({ url: `${site}/c/${c.slug}`, priority: 0.8 })), ...prods.map((p) => ({ url: `${site}/p/${p.slug}`, lastModified: p.updatedAt, priority: 0.6 }))];
  } catch {
    return [{ url: site }];
  }
}
