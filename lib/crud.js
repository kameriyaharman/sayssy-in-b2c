import { NextResponse } from 'next/server';
import { getDb, oid, plain } from './db';
import { requireAdmin } from './auth';

/** Build GET/POST + PUT/DELETE handlers for a simple collection. */
export function crud(collection, { normalise = (x) => x, sort = { _id: -1 } } = {}) {
  return {
    list: async () => {
      const deny = await requireAdmin(); if (deny) return deny;
      const db = await getDb();
      return NextResponse.json(plain(await db.collection(collection).find({}).sort(sort).limit(1000).toArray()));
    },
    create: async (req) => {
      const deny = await requireAdmin(); if (deny) return deny;
      try {
        const doc = normalise(await req.json());
        delete doc._id;
        doc.createdAt = new Date();
        const db = await getDb();
        const r = await db.collection(collection).insertOne(doc);
        return NextResponse.json({ ...plain(doc), _id: String(r.insertedId) });
      } catch (e) {
        return NextResponse.json({ error: e.code === 11000 ? 'This code/slug already exists' : e.message }, { status: 400 });
      }
    },
    update: async (req, { params }) => {
      const deny = await requireAdmin(); if (deny) return deny;
      try {
        const { id } = await params;
        const doc = normalise(await req.json());
        delete doc._id; delete doc.createdAt;
        doc.updatedAt = new Date();
        const db = await getDb();
        await db.collection(collection).updateOne({ _id: oid(id) }, { $set: doc });
        return NextResponse.json({ ok: true });
      } catch (e) {
        return NextResponse.json({ error: e.code === 11000 ? 'This code/slug already exists' : e.message }, { status: 400 });
      }
    },
    remove: async (_req, { params }) => {
      const deny = await requireAdmin(); if (deny) return deny;
      const { id } = await params;
      const db = await getDb();
      await db.collection(collection).deleteOne({ _id: oid(id) });
      return NextResponse.json({ ok: true });
    },
  };
}
