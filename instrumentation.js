export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.AUTO_IMPORT === '1') {
    const { autoImport } = await import('./lib/auto-import');
    setTimeout(() => autoImport().catch((e) => console.error('[auto-import] failed', e)), 8000);
  }
}
