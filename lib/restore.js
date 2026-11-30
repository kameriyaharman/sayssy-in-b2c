import { getDb } from './db';

/** Put back the original (pre text-removal) photos for every product and category. Runs once. */
export async function restoreOriginals() {
  const db = await getDb();
  const jobs = db.collection('jobs');
  const lock = await jobs.findOneAndUpdate(
    { _id: 'restore-originals', status: { $ne: 'done' } },
    { $set: { status: 'running', startedAt: new Date() } },
    { upsert: true, returnDocument: 'after' }
  ).catch(() => null);
  const job = lock?.value ?? lock;
  if (!job || job.status !== 'running') return console.log('[restore] already done');
  let p = 0, c = 0;
  for await (const doc of db.collection('products').find({ 'originalImages.0': { $exists: true } }, { projection: { originalImages: 1 } })) {
    await db.collection('products').updateOne({ _id: doc._id }, { $set: { images: doc.originalImages, textClean: 'reverted' }, $unset: { originalImages: '' } });
    p++;
  }
  for await (const doc of db.collection('categories').find({ originalImage: { $exists: true, $ne: '' } }, { projection: { originalImage: 1 } })) {
    await db.collection('categories').updateOne({ _id: doc._id }, { $set: { image: doc.originalImage, textClean: 'reverted' }, $unset: { originalImage: '' } });
    c++;
  }
  await jobs.updateOne({ _id: 'restore-originals' }, { $set: { status: 'done', finishedAt: new Date(), products: p, categories: c } });
  console.log(`[restore] restored ${p} products and ${c} categories to original photos`);
}
