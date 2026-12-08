import { getDb } from './db';

/**
 * API keys for Razorpay & Delhivery. Saved from Admin → Settings → Integrations
 * (stored in Mongo, never sent to the browser in full). Railway env vars are used as a fallback.
 */
const g = globalThis;
const TTL = 20_000;

export async function getSecrets() {
  if (g._secrets && Date.now() - g._secrets.at < TTL) return g._secrets.v;
  let doc = {};
  try {
    const db = await getDb();
    doc = (await db.collection('settings').findOne({ _id: 'secrets' })) || {};
  } catch {}
  const pick = (k, env) => (doc[k] ? String(doc[k]) : process.env[env] || '');
  const v = {
    razorpayKeyId: pick('razorpayKeyId', 'RAZORPAY_KEY_ID'),
    razorpayKeySecret: pick('razorpayKeySecret', 'RAZORPAY_KEY_SECRET'),
    razorpayWebhookSecret: pick('razorpayWebhookSecret', 'RAZORPAY_WEBHOOK_SECRET'),
    delhiveryToken: pick('delhiveryToken', 'DELHIVERY_TOKEN'),
    delhiveryMode: doc.delhiveryMode || process.env.DELHIVERY_MODE || 'live',
    hfToken: pick('hfToken', 'HF_TOKEN'),
  };
  g._secrets = { at: Date.now(), v };
  return v;
}

export async function saveSecrets(patch) {
  const allowed = ['razorpayKeyId', 'razorpayKeySecret', 'razorpayWebhookSecret', 'delhiveryToken', 'delhiveryMode', 'hfToken'];
  const set = {}, unset = {};
  for (const k of allowed) {
    if (!(k in patch)) continue;
    const val = String(patch[k] ?? '').trim();
    if (val === '__clear__') unset[k] = '';
    else if (val) set[k] = val;
  }
  const db = await getDb();
  const upd = {};
  if (Object.keys(set).length) upd.$set = { ...set, updatedAt: new Date() };
  if (Object.keys(unset).length) upd.$unset = unset;
  if (Object.keys(upd).length) await db.collection('settings').updateOne({ _id: 'secrets' }, upd, { upsert: true });
  g._secrets = null;
  return getSecrets();
}

const mask = (s) => (s ? `••••••${String(s).slice(-4)}` : '');

/** Safe summary for the admin screen. */
export async function secretsStatus() {
  const s = await getSecrets();
  return {
    razorpayKeyId: s.razorpayKeyId || '',
    razorpayKeySecret: mask(s.razorpayKeySecret),
    razorpayWebhookSecret: mask(s.razorpayWebhookSecret),
    delhiveryToken: mask(s.delhiveryToken),
    delhiveryMode: s.delhiveryMode,
    razorpay: !!(s.razorpayKeyId && s.razorpayKeySecret),
    razorpayMode: s.razorpayKeyId.startsWith('rzp_live') ? 'live' : 'test',
    razorpayWebhook: !!s.razorpayWebhookSecret,
    delhivery: !!s.delhiveryToken,
    hfToken: mask(s.hfToken),
  };
}
