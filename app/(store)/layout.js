import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { StoreProvider } from '@/components/StoreProvider';
import { getSettings } from '@/lib/settings';
import { getCategories } from '@/lib/products';
import { getDb, plain } from '@/lib/db';

export const dynamic = 'force-dynamic';

async function safe(fn, fallback) {
  try {
    return await fn();
  } catch (e) {
    console.error(e.message);
    return fallback;
  }
}

export default async function StoreLayout({ children }) {
  const settings = await getSettings();
  const categories = await safe(() => getCategories({ withCounts: true, menuOnly: true }), []);
  const pages = await safe(async () => plain(await (await getDb()).collection('pages').find({}, { projection: { slug: 1, title: 1 } }).toArray()), []);
  return (
    <StoreProvider>
      <Header settings={settings} categories={categories} />
      <main>{children}</main>
      <Footer settings={settings} categories={categories} pages={pages} />
    </StoreProvider>
  );
}
