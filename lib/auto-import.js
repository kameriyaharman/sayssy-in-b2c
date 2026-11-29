import { getDb } from './db';
import { importCategories, importProductsPage, importPages, importLogo } from './wp-import';

/** One-time bootstrap: if the store has never been imported, pull everything from WordPress. */
export async function autoImport() {
  const db = await getDb();
  const jobs = db.collection('jobs');
  const lock = await jobs.findOneAndUpdate(
    { _id: 'wp-import', $or: [{ status: { $nin: ['running', 'done'] } }, { status: 'running', heartbeat: { $lt: new Date(Date.now() - 3 * 60e3) } }, { status: 'running', heartbeat: { $exists: false } }] },
    { $set: { status: 'running', startedAt: new Date(), heartbeat: new Date() } },
    { upsert: true, returnDocument: 'after' }
  ).catch(() => null);
  const job = lock?.value ?? lock;
  if (!job || job.status !== 'running') {
    console.log('[auto-import] skipped (already done or running)');
    return;
  }
  try {
    console.log('[auto-import] starting');
    await importLogo();
    const cats = await importCategories();
    const pages = await importPages();
    console.log(`[auto-import] ${cats} categories, ${pages} pages`);
    let page = Number(job.nextPage) || 1, total = 0, totalPages = 1;
    do {
      let r;
      for (let t = 0; t < 3; t++) {
        try { r = await importProductsPage(page, { perPage: 20 }); break; } catch (e) { console.error('[auto-import] retry', page, e.message); await new Promise((x) => setTimeout(x, 5000)); }
      }
      if (!r) throw new Error(`page ${page} failed`);
      totalPages = r.pages; total = r.total;
      await jobs.updateOne({ _id: 'wp-import' }, { $set: { heartbeat: new Date(), nextPage: page + 1, progress: `${Math.min(page * 20, total)}/${total}` } });
      console.log(`[auto-import] page ${page}/${totalPages}`);
      page++;
    } while (page <= totalPages);
    await jobs.updateOne({ _id: 'wp-import' }, { $set: { status: 'done', finishedAt: new Date(), total } });
    console.log(`[auto-import] done — ${total} products`);
  } catch (e) {
    await jobs.updateOne({ _id: 'wp-import' }, { $set: { status: 'failed', error: e.message } });
    throw e;
  }
}
