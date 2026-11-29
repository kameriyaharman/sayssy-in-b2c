const S = (p) => ({ width: p.size || 22, height: p.size || 22, viewBox: '0 0 24 24', fill: 'none', stroke: p.color || 'currentColor', strokeWidth: p.w || 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' });

export const Search = (p) => (<svg {...S(p)}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>);
export const User = (p) => (<svg {...S(p)}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>);
export const Heart = (p) => (<svg {...S(p)}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>);
export const Bag = (p) => (<svg {...S(p)}><path d="M5 8h14l-1.2 12H6.2z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>);
export const Menu = (p) => (<svg {...S(p)}><path d="M3 7h18M3 12h18M3 17h12" /></svg>);
export const Home = (p) => (<svg {...S(p)}><path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z" /></svg>);
export const Grid = (p) => (<svg {...S(p)}><rect x="4" y="4" width="7" height="7" /><rect x="13" y="4" width="7" height="7" /><rect x="4" y="13" width="7" height="7" /><rect x="13" y="13" width="7" height="7" /></svg>);
export const Truck = (p) => (<svg {...S(p)}><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="1.8" /><circle cx="17" cy="18" r="1.8" /></svg>);
export const Arrow = ({ size = 16 }) => (<svg width={size} height={(size * 12) / 16} viewBox="0 0 16 12" fill="none" stroke="currentColor" strokeWidth="2"><path d="M0 6h14M10 1l5 5-5 5" /></svg>);
export const Chev = ({ size = 10 }) => (<svg width={size} height={size} viewBox="0 0 10 10"><path d="M1 3l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>);
export const Tick = () => (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f16322" strokeWidth="3"><path d="M5 12l5 5 9-10" /></svg>);
export const Close = (p) => (<svg {...S(p)}><path d="M6 6l12 12M18 6L6 18" /></svg>);
export const Play = () => (<svg width="30" height="30" viewBox="0 0 24 24" fill="#4b1e6e"><path d="M8 5v14l11-7z" /></svg>);
export const WhatsApp = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="#fff"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.2.5.1.6-.1l.9-1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.1.1.6-.1 1.2z" /></svg>
);
export const TrustIcon = ({ d, size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" stroke="#f16322" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: d }} />
);
export const TRUST = [
  ['Cash on Delivery', 'Pay in cash when your order arrives', '<rect x="5" y="11" width="30" height="19" rx="3"/><circle cx="20" cy="20.5" r="4.5"/>'],
  ['7-Day Easy Returns', 'Unused pieces returned or exchanged', '<path d="M8 18a12 12 0 1 1 3 9"/><path d="M8 11v7h7"/>'],
  ['GST Invoice', 'A proper bill with every order', '<path d="M11 5h14l6 6v24H11z"/><path d="M15 19h12M15 24h12M15 29h7"/>'],
  ['Made in Ahmedabad', 'Cut & stitched in our own unit', '<path d="M6 34h28M9 34V17l11-9 11 9v17"/><path d="M16 34v-9h8v9"/>'],
];
