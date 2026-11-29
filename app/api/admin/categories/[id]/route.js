import { crud } from '@/lib/crud';
import { slugify } from '@/lib/format';
const h = crud('categories', { sort: { order: 1, name: 1 }, normalise: (c) => ({ name: String(c.name || '').trim(), slug: slugify(c.slug || c.name), image: c.image || '', description: c.description || '', order: Number(c.order) || 0, showInMenu: c.showInMenu !== false, showOnHome: c.showOnHome !== false }) });
export const PUT = h.update; export const DELETE = h.remove;
