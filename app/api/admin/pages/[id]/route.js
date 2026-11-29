import { crud } from '@/lib/crud';
import { slugify } from '@/lib/format';
const h = crud('pages', { sort: { title: 1 }, normalise: (p) => ({ title: String(p.title || '').trim(), slug: slugify(p.slug || p.title), html: p.html || '' }) });
export const PUT = h.update; export const DELETE = h.remove;
