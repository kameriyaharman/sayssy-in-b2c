'use client';
import SimpleCrud from '@/components/admin/SimpleCrud';
export default function Pages() {
  return (
    <SimpleCrud
      title="Pages" subtitle="About us, policies, contact — linked in the footer" endpoint="/api/admin/pages"
      blank={{ title: '', slug: '', html: '' }}
      fields={[{ k: 'title', label: 'Title', required: true }, { k: 'slug', label: 'URL slug', help: 'e.g. about-us, privacy-policy, shipping-policy, returns-and-exchange, contact-us' }, { k: 'html', label: 'Content (HTML)', type: 'textarea', rows: 14, full: true }]}
      columns={[{ k: 'title', label: 'Title', render: (r) => <b>{r.title}</b> }, { k: 'slug', label: 'Link', render: (r) => <a href={`/pages/${r.slug}`} target="_blank" style={{ color: '#f16322' }}>/pages/{r.slug}</a> }]}
      empty="No pages yet — import from WordPress."
    />
  );
}
