'use client';
import { useEffect, useState } from 'react';
import SimpleCrud from '@/components/admin/SimpleCrud';
import { api, inr } from '@/components/admin/api';
export default function Coupons() {
  const [cats, setCats] = useState([]);
  useEffect(() => { api('/api/admin/categories').then((c) => setCats(c.map((x) => ({ value: x.slug, label: x.name })))).catch(() => {}); }, []);
  return (
    <SimpleCrud
      title="Coupons" subtitle="Discount codes customers enter at checkout" endpoint="/api/admin/coupons" extraOptions={{ cats }}
      blank={{ code: '', type: 'percent', value: 10, minOrder: 0, maxDiscount: 0, usageLimit: 0, perPhoneLimit: 1, active: true, firstOrderOnly: false, freeShipping: false, categories: [] }}
      fields={[
        { k: 'code', label: 'Code', required: true, upper: true, placeholder: 'FESTIVE10' },
        { k: 'type', label: 'Discount type', type: 'select', options: [{ value: 'percent', label: 'Percentage (%)' }, { value: 'flat', label: 'Flat amount (₹)' }] },
        { k: 'value', label: 'Discount value', type: 'number', required: true, help: '10 = 10% or ₹10 depending on type' },
        { k: 'maxDiscount', label: 'Max discount ₹ (for %)', type: 'number', help: '0 = no cap' },
        { k: 'minOrder', label: 'Minimum order ₹', type: 'number', help: '0 = no minimum' },
        { k: 'usageLimit', label: 'Total uses allowed', type: 'number', help: '0 = unlimited' },
        { k: 'perPhoneLimit', label: 'Uses per customer (phone)', type: 'number', help: '0 = unlimited' },
        { k: 'startsAt', label: 'Starts on', type: 'date' }, { k: 'expiresAt', label: 'Expires on', type: 'date' },
        { k: 'description', label: 'Note (internal)' },
        { k: 'categories', label: 'Only for these categories (none = whole cart)', type: 'multi', options: 'cats', full: true },
        { k: 'active', label: 'Active', type: 'checkbox', default: true }, { k: 'firstOrderOnly', label: 'First order only', type: 'checkbox' }, { k: 'freeShipping', label: 'Also gives free shipping', type: 'checkbox' },
      ]}
      columns={[
        { k: 'code', label: 'Code', render: (r) => <b style={{ fontFamily: 'monospace', fontSize: 14 }}>{r.code}</b> },
        { k: 'value', label: 'Discount', render: (r) => (r.type === 'percent' ? `${r.value}%${r.maxDiscount ? ` (max ${inr(r.maxDiscount)})` : ''}` : inr(r.value)) },
        { k: 'minOrder', label: 'Min order', render: (r) => (r.minOrder ? inr(r.minOrder) : '—') },
        { k: 'usedCount', label: 'Used', render: (r) => `${r.usedCount || 0}${r.usageLimit ? ' / ' + r.usageLimit : ''}` },
        { k: 'expiresAt', label: 'Expires', render: (r) => (r.expiresAt ? new Date(r.expiresAt).toLocaleDateString('en-IN') : '—') },
        { k: 'active', label: 'Status', render: (r) => { const exp = r.expiresAt && new Date(r.expiresAt) < new Date(); return <span className={`tag ${r.active && !exp ? 'active' : 'draft'}`}>{exp ? 'Expired' : r.active ? 'Active' : 'Off'}</span>; } },
      ]}
      empty="No coupons yet."
    />
  );
}
