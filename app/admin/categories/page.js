'use client';
import SimpleCrud from '@/components/admin/SimpleCrud';
export default function Categories() {
  return (
    <SimpleCrud
      title="Categories" subtitle="Shown in the menu, homepage and filters" endpoint="/api/admin/categories"
      blank={{ name: '', slug: '', image: '', order: 0, showInMenu: true, showOnHome: true }}
      fields={[
        { k: 'name', label: 'Name', required: true }, { k: 'slug', label: 'URL slug', help: 'Leave blank to create from name' },
        { k: 'order', label: 'Sort order', type: 'number', help: 'Lower numbers show first' }, { k: 'image', label: 'Image (homepage circle/arch)', type: 'image' },
        { k: 'showInMenu', label: 'Show in menu', type: 'checkbox', default: true }, { k: 'showOnHome', label: 'Show on homepage', type: 'checkbox', default: true },
        { k: 'description', label: 'Description', type: 'textarea', full: true, rows: 2 },
      ]}
      columns={[
        { k: 'image', label: '', render: (r) => r.image ? <img src={r.image} alt="" /> : null },
        { k: 'name', label: 'Name', render: (r) => <b>{r.name}</b> }, { k: 'slug', label: 'Slug', render: (r) => <a href={`/c/${r.slug}`} target="_blank" style={{ color: '#f16322' }}>/c/{r.slug}</a> },
        { k: 'order', label: 'Order' }, { k: 'showInMenu', label: 'Menu', render: (r) => (r.showInMenu !== false ? '✓' : '—') }, { k: 'showOnHome', label: 'Home', render: (r) => (r.showOnHome !== false ? '✓' : '—') },
      ]}
      empty="No categories yet — import from WordPress or add one."
    />
  );
}
