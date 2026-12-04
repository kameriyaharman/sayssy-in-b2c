import { getDb, oid, plain } from './db';
import { getSettings } from './settings';
import { isAvailable } from './products';
import { getSecrets } from './secrets';

export class CheckoutError extends Error {}

/** Load cart lines from DB and price them. items: [{ productId, size, qty }] */
async function priceLines(items) {
  const db = await getDb();
  const ids = [...new Set(items.map((i) => i.productId))].map(oid).filter(Boolean);
  const products = await db.collection('products').find({ _id: { $in: ids }, status: 'active' }).toArray();
  const byId = Object.fromEntries(products.map((p) => [String(p._id), p]));
  const lines = [];
  const problems = [];
  for (const it of items) {
    const p = byId[it.productId];
    const qty = Math.max(1, Math.min(10, parseInt(it.qty, 10) || 1));
    if (!p) {
      problems.push('A product in your cart is no longer available.');
      continue;
    }
    if (p.sizes?.length && !p.sizes.some((s) => s.size === it.size)) {
      problems.push(`Please choose a size for ${p.name}.`);
      continue;
    }
    if (!isAvailable(p, it.size)) {
      problems.push(`${p.name}${it.size ? ' (' + it.size + ')' : ''} is out of stock.`);
      continue;
    }
    if (p.trackStock && it.size) {
      const st = p.sizes.find((s) => s.size === it.size);
      if (st && st.stock < qty) problems.push(`Only ${st.stock} left of ${p.name} (${it.size}).`);
    }
    lines.push({
      productId: String(p._id),
      name: p.name,
      slug: p.slug,
      sku: p.sku || '',
      image: p.images?.[0] || '',
      size: it.size || '',
      colour: p.colour || '',
      price: p.price,
      mrp: p.mrp || p.price,
      qty,
      lineTotal: p.price * qty,
      categories: p.categories || [],
      weightGrams: p.weightGrams || null,
    });
  }
  return { lines, problems };
}

export async function validateCoupon(code, { subtotal, phone, lines }) {
  if (!code) return { coupon: null, discount: 0 };
  const db = await getDb();
  const c = await db.collection('coupons').findOne({ code: String(code).trim().toUpperCase() });
  const now = new Date();
  if (!c || !c.active) throw new CheckoutError('This coupon code is not valid.');
  if (c.startsAt && new Date(c.startsAt) > now) throw new CheckoutError('This coupon is not active yet.');
  if (c.expiresAt && new Date(c.expiresAt) < now) throw new CheckoutError('This coupon has expired.');
  if (c.usageLimit && (c.usedCount || 0) >= c.usageLimit) throw new CheckoutError('This coupon has reached its usage limit.');
  let eligible = subtotal;
  if (c.categories?.length) {
    eligible = lines.filter((l) => l.categories.some((cat) => c.categories.includes(cat))).reduce((s, l) => s + l.lineTotal, 0);
    if (!eligible) throw new CheckoutError('This coupon does not apply to the items in your cart.');
  }
  if (c.minOrder && subtotal < c.minOrder) throw new CheckoutError(`Add items worth ₹${c.minOrder - subtotal} more to use this coupon (minimum order ₹${c.minOrder}).`);
  if (phone && (c.perPhoneLimit || c.firstOrderOnly)) {
    const used = await db.collection('orders').countDocuments({ 'customer.phone': phone, couponCode: c.code, status: { $nin: ['pending', 'cancelled'] } });
    if (c.perPhoneLimit && used >= c.perPhoneLimit) throw new CheckoutError('You have already used this coupon.');
    if (c.firstOrderOnly) {
      const prior = await db.collection('orders').countDocuments({ 'customer.phone': phone, status: { $nin: ['pending', 'cancelled'] } });
      if (prior > 0) throw new CheckoutError('This coupon is only for your first order.');
    }
  }
  let discount = c.type === 'percent' ? Math.round((eligible * c.value) / 100) : Math.min(c.value, eligible);
  if (c.type === 'percent' && c.maxDiscount) discount = Math.min(discount, c.maxDiscount);
  return { coupon: plain(c), discount: Math.max(0, discount) };
}

export async function quote({ items, couponCode, paymentMethod, phone }) {
  if (!Array.isArray(items) || !items.length) throw new CheckoutError('Your cart is empty.');
  const settings = await getSettings();
  const { lines, problems } = await priceLines(items);
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const mrpTotal = lines.reduce((s, l) => s + l.mrp * l.qty, 0);
  let couponError = null;
  let coupon = null;
  let discount = 0;
  try {
    ({ coupon, discount } = await validateCoupon(couponCode, { subtotal, phone, lines }));
  } catch (e) {
    if (e instanceof CheckoutError) couponError = e.message;
    else throw e;
  }
  const afterDiscount = subtotal - discount;
  let shipping = Number(settings.shippingFee) || 0;
  if (settings.freeShippingAbove && afterDiscount >= settings.freeShippingAbove) shipping = 0;
  if (coupon?.freeShipping) shipping = 0;
  const codAllowed = settings.codEnabled && (!settings.codMaxOrder || afterDiscount <= settings.codMaxOrder);
  const codCharge = paymentMethod === 'cod' && codAllowed ? Number(settings.codCharge) || 0 : 0;
  const total = Math.max(0, afterDiscount + shipping + codCharge);
  return {
    lines,
    problems,
    subtotal,
    mrpTotal,
    savings: mrpTotal - subtotal + discount,
    couponCode: coupon?.code || null,
    couponError,
    discount,
    shipping,
    codCharge,
    codAllowed,
    onlineEnabled: settings.onlineEnabled !== false && !!(await getSecrets()).razorpayKeyId,
    freeShippingAbove: Number(settings.freeShippingAbove) || 0,
    shippingFee: Number(settings.shippingFee) || 0,
    total,
  };
}

export async function nextOrderNo() {
  const db = await getDb();
  const r = await db.collection('counters').findOneAndUpdate({ _id: 'order' }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' });
  const seq = (r?.seq ?? r?.value?.seq ?? 1) + 10000;
  return `SY${seq}`;
}

/** Mark order confirmed: reduce stock, count coupon use. Idempotent. */
export async function confirmOrder(orderId, extra = {}, note = 'Order confirmed') {
  const db = await getDb();
  const o = await db.collection('orders').findOneAndUpdate(
    { _id: oid(orderId), stockApplied: { $ne: true } },
    { $set: { status: 'confirmed', stockApplied: true, ...extra }, $push: { timeline: { at: new Date(), status: 'confirmed', note } } },
    { returnDocument: 'after' }
  );
  const order = o?.value ?? o;
  if (!order || !order._id) return null;
  for (const l of order.items) {
    await db.collection('products').updateOne(
      { _id: oid(l.productId), trackStock: true, 'sizes.size': l.size },
      { $inc: { 'sizes.$.stock': -l.qty } }
    );
    await db.collection('products').updateOne({ _id: oid(l.productId) }, { $inc: { sold: l.qty } });
  }
  if (order.couponCode) await db.collection('coupons').updateOne({ code: order.couponCode }, { $inc: { usedCount: 1 } });
  return order;
}

export async function restock(order) {
  const db = await getDb();
  if (!order.stockApplied) return;
  for (const l of order.items) {
    await db.collection('products').updateOne({ _id: oid(l.productId), trackStock: true, 'sizes.size': l.size }, { $inc: { 'sizes.$.stock': l.qty } });
    await db.collection('products').updateOne({ _id: oid(l.productId) }, { $inc: { sold: -l.qty } });
  }
  if (order.couponCode) await db.collection('coupons').updateOne({ code: order.couponCode }, { $inc: { usedCount: -1 } });
  await db.collection('orders').updateOne({ _id: order._id }, { $set: { stockApplied: false } });
}

export function publicOrder(o) {
  if (!o) return null;
  const { razorpay, accessKey, stockApplied, ...rest } = o;
  return plain({ ...rest, paymentId: razorpay?.paymentId || null });
}
