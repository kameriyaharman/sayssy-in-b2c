import { MongoClient, ObjectId } from 'mongodb';

const g = globalThis;

export async function getDb() {
  if (!g._sayssyDb) {
    const url = process.env.MONGO_URL || process.env.MONGODB_URI || 'mongodb://localhost:27017';
    g._sayssyDb = (async () => {
      const client = new MongoClient(url, { maxPoolSize: 10 });
      await client.connect();
      const db = client.db(process.env.MONGO_DB || 'sayssy');
      await ensureIndexes(db).catch((e) => console.error('index error', e.message));
      return db;
    })().catch((e) => {
      g._sayssyDb = null;
      throw e;
    });
  }
  return g._sayssyDb;
}

async function ensureIndexes(db) {
  await Promise.all([
    db.collection('products').createIndex({ slug: 1 }, { unique: true }),
    db.collection('products').createIndex({ status: 1, categories: 1, createdAt: -1 }),
    db.collection('products').createIndex({ wpId: 1 }, { sparse: true }),
    db.collection('products').createIndex({ group: 1 }),
    db.collection('products').createIndex({ name: 'text', sku: 'text', fabric: 'text', colour: 'text', tags: 'text' }),
    db.collection('categories').createIndex({ slug: 1 }, { unique: true }),
    db.collection('coupons').createIndex({ code: 1 }, { unique: true }),
    db.collection('orders').createIndex({ orderNo: 1 }, { unique: true }),
    db.collection('orders').createIndex({ createdAt: -1 }),
    db.collection('orders').createIndex({ 'customer.phone': 1 }),
    db.collection('pages').createIndex({ slug: 1 }, { unique: true }),
  ]);
}

export function oid(id) {
  try {
    return new ObjectId(String(id));
  } catch {
    return null;
  }
}

/** Convert Mongo docs to plain JSON-safe objects for client components. */
export function plain(doc) {
  return JSON.parse(JSON.stringify(doc ?? null));
}
