import crypto from 'node:crypto';
export function internalOk(token) {
  const t = process.env.INTERNAL_TOKEN;
  if (!t || !token) return false;
  const a = Buffer.from(String(token)), b = Buffer.from(t);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
