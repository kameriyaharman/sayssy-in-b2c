import Listing from '@/components/Listing';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Search' };
export default async function SearchPage({ searchParams }) {
  const sp = await searchParams;
  return <Listing base="/search" title={sp.q ? `Results for “${sp.q}”` : 'Search'} crumbs="Search" searchParams={sp} />;
}
