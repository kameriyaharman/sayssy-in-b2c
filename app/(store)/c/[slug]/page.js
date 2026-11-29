import { notFound } from 'next/navigation';
import Listing from '@/components/Listing';
import { getDb, plain } from '@/lib/db';
export const dynamic = 'force-dynamic';

async function getCat(slug) {
  const db = await getDb();
  return plain(await db.collection('categories').findOne({ slug }));
}
export async function generateMetadata({ params }) {
  const { slug } = await params;
  const c = await getCat(slug).catch(() => null);
  return { title: c?.name || 'Collection' };
}
export default async function CategoryPage({ params, searchParams }) {
  const { slug } = await params;
  const sp = await searchParams;
  const c = await getCat(slug);
  if (!c) notFound();
  return <Listing base={`/c/${slug}`} title={c.name} category={slug} searchParams={sp} />;
}
