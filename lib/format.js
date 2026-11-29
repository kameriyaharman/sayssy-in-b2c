export function inr(n) {
  const v = Math.round(Number(n) || 0);
  return '₹' + v.toLocaleString('en-IN');
}

export function offPct(price, mrp) {
  if (!mrp || mrp <= price) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

export function slugify(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 90);
}

export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', 'Free'];

export function sortSizes(list) {
  return [...list].sort((a, b) => {
    const ia = SIZES.indexOf(a.size ?? a), ib = SIZES.indexOf(b.size ?? b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
}

export const ORDER_STATUSES = ['pending', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'returned'];
export const STATUS_LABEL = {
  pending: 'Payment pending',
  confirmed: 'Confirmed',
  packed: 'Packed',
  shipped: 'Shipped',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  returned: 'Returned',
};

export const COLOUR_HEX = {
  pink: '#e98aa6', 'light pink': '#f3c3ce', 'rani pink': '#c81d66', 'rose pink': '#d9828f', 'dusty pink': '#c99aa0', 'baby pink': '#f6c9d4',
  green: '#3f7d4c', 'bottle green': '#1f5a3a', 'pista': '#b7cf8f', 'mint': '#a8dcc5', rama: '#1f8585', teal: '#1f7a7a',
  rust: '#a94a29', 'rust orange': '#c45a2a', orange: '#f08a24', mehndi: '#75842c', olive: '#6b7a2b',
  blue: '#2f50a0', 'navy blue': '#1f2a5c', navy: '#1f2a5c', 'sky blue': '#86c3e8', 'deep blue': '#1f5d7a', 'royal blue': '#2846a8', firozi: '#30b5b5',
  mustard: '#d4a021', 'mustard yellow': '#d4a021', yellow: '#efd04a', lemon: '#f2e46b', gold: '#c9a227',
  purple: '#6a3d9d', 'dark purple': '#4b2a5c', lavender: '#c7b2d9', wine: '#7a1f4f', maroon: '#6e1423', magenta: '#b3206e',
  red: '#c0262e', 'cherry red': '#b3202e', peach: '#f4b69a', coral: '#f07f6a',
  grey: '#9a9aa3', gray: '#9a9aa3', black: '#1d1d22', white: '#ffffff', 'off white': '#f4efe4', cream: '#ece0c3', beige: '#d8c9a8', brown: '#7a4a2b',
};

export function colourHex(name) {
  const k = String(name || '').toLowerCase().trim();
  return COLOUR_HEX[k] || COLOUR_HEX[k.split(' ').pop()] || '#cccccc';
}
