export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.AUTO_IMPORT === '1') {
    const { autoImport } = await import('./lib/auto-import');
    setTimeout(() => autoImport().catch((e) => console.error('[auto-import] failed', e)), 8000);
  }
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.RESTORE_ORIGINALS === '1') {
    const { restoreOriginals } = await import('./lib/restore');
    setTimeout(() => restoreOriginals().catch((e) => console.error('[restore] failed', e)), 5000);
  }
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.TRYON_SELFTEST === '1') {
    const { selfTest } = await import('./lib/tryon');
    setTimeout(() => selfTest().catch((e) => console.error('[tryon-selftest] crashed', e)), 15000);
  }
}
