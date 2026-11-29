'use client';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';

export function FilterToggle({ count }) {
  return (
    <button
      className="btn bl ftoggle"
      style={{ height: 44 }}
      onClick={() => {
        const el = document.getElementById('filters');
        el.classList.toggle('open');
        if (el.classList.contains('open') && !el.querySelector('.fclose')) {
          const b = document.createElement('button');
          b.className = 'btn bp full fclose';
          b.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;width:auto';
          b.textContent = 'Show results';
          b.onclick = () => el.classList.remove('open');
          el.appendChild(b);
        }
      }}
    >
      Filters{count ? ` (${count})` : ''}
    </button>
  );
}

export function SortSelect({ value }) {
  const router = useRouter();
  const sp = useSearchParams();
  const path = usePathname();
  return (
    <select
      className="sel"
      value={value || ''}
      onChange={(e) => {
        const p = new URLSearchParams(sp.toString());
        if (e.target.value) p.set('sort', e.target.value);
        else p.delete('sort');
        p.delete('page');
        router.push(`${path}?${p}`);
      }}
    >
      <option value="">Newest first</option>
      <option value="popular">Most popular</option>
      <option value="price-asc">Price: low to high</option>
      <option value="price-desc">Price: high to low</option>
    </select>
  );
}
