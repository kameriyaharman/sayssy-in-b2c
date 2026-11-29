import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { importCategories, importProductsPage, importPages, importLogo } from '@/lib/wp-import';

export const maxDuration = 300;

export async function POST(req) {
  const deny = await requireAdmin(); if (deny) return deny;
  const { step, page, refreshImages } = await req.json();
  try {
    if (step === 'categories') return NextResponse.json({ count: await importCategories() });
    if (step === 'pages') return NextResponse.json({ count: await importPages() });
    if (step === 'logo') return NextResponse.json({ url: await importLogo() });
    if (step === 'products') return NextResponse.json(await importProductsPage(page || 1, { perPage: 10, refreshImages }));
    return NextResponse.json({ error: 'Unknown step' }, { status: 400 });
  } catch (e) {
    console.error('import', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
