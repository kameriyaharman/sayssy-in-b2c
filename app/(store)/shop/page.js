import Listing from '@/components/Listing';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'All designs' };
export default async function Shop({ searchParams }) {
  const sp = await searchParams;
  return <Listing base="/shop" title="All Designs" searchParams={sp} />;
}
