import { crud } from '@/lib/crud';
const d = (v) => (v ? new Date(v) : null);
const h = crud('coupons', { normalise: (c) => ({
  code: String(c.code || '').trim().toUpperCase().replace(/\s+/g, ''),
  description: c.description || '',
  type: c.type === 'flat' ? 'flat' : 'percent',
  value: Number(c.value) || 0,
  minOrder: Number(c.minOrder) || 0,
  maxDiscount: Number(c.maxDiscount) || 0,
  usageLimit: Number(c.usageLimit) || 0,
  perPhoneLimit: Number(c.perPhoneLimit) || 0,
  usedCount: Number(c.usedCount) || 0,
  firstOrderOnly: !!c.firstOrderOnly,
  freeShipping: !!c.freeShipping,
  categories: (c.categories || []).filter(Boolean),
  startsAt: d(c.startsAt), expiresAt: d(c.expiresAt),
  active: c.active !== false,
}) });
export const PUT = h.update; export const DELETE = h.remove;
