import { NextResponse } from 'next/server';
import { getProductBySlug } from '@/lib/products';

export async function GET(_req, { params }) {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const { description, shortDescription, originalImages, wpId, ...rest } = p;
  return NextResponse.json(rest);
}
