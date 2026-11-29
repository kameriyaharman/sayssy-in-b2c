import { notFound } from 'next/navigation';
import { getDb, plain } from '@/lib/db';
export const dynamic = 'force-dynamic';

async function getPage(slug) {
  const db = await getDb();
  return plain(await db.collection('pages').findOne({ slug }));
}
export async function generateMetadata({ params }) {
  const { slug } = await params;
  const p = await getPage(slug).catch(() => null);
  return { title: p?.title || 'Page' };
}
export default async function Page({ params }) {
  const { slug } = await params;
  const p = await getPage(slug);
  if (!p) notFound();
  return (
    <div className="wrap">
      <article className="page-html"><h1>{p.title}</h1><div dangerouslySetInnerHTML={{ __html: p.html }} /></article>
    </div>
  );
}
