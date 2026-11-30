'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import CartDrawer from './CartDrawer';
import QuickView from './QuickView';

const Ctx = createContext(null);
const CART = 'sayssy_cart_v1';
const WISH = 'sayssy_wish_v1';
const SEEN = 'sayssy_seen_v1';

function load(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '[]');
  } catch {
    return [];
  }
}

export function StoreProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [wish, setWish] = useState([]);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState(null);
  const [drawer, setDrawer] = useState(false);
  const [quick, setQuick] = useState(null);
  const [seen, setSeen] = useState([]);

  useEffect(() => {
    setCart(load(CART));
    setWish(load(WISH));
    setSeen(load(SEEN));
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) try { localStorage.setItem(CART, JSON.stringify(cart)); } catch {}
  }, [cart, ready]);
  useEffect(() => {
    if (ready) try { localStorage.setItem(WISH, JSON.stringify(wish)); } catch {}
  }, [wish, ready]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const addToCart = useCallback((item) => {
    setCart((c) => {
      const i = c.findIndex((x) => x.productId === item.productId && x.size === item.size);
      if (i >= 0) {
        const n = [...c];
        n[i] = { ...n[i], qty: Math.min(10, n[i].qty + (item.qty || 1)) };
        return n;
      }
      return [...c, { ...item, qty: item.qty || 1 }];
    });
    setQuick(null);
    setDrawer(true);
  }, []);
  const setQty = useCallback((productId, size, qty) => setCart((c) => c.map((x) => (x.productId === productId && x.size === size ? { ...x, qty: Math.max(1, Math.min(10, qty)) } : x))), []);
  const remove = useCallback((productId, size) => setCart((c) => c.filter((x) => !(x.productId === productId && x.size === size))), []);
  const clearCart = useCallback(() => setCart([]), []);
  const toggleWish = useCallback((p) => {
    setWish((w) => {
      const has = w.some((x) => x.slug === p.slug);
      setToast({ text: has ? 'Removed from wishlist' : 'Saved to wishlist', link: '/wishlist', linkText: 'View' });
      return has ? w.filter((x) => x.slug !== p.slug) : [...w, p];
    });
  }, []);

  const addSeen = useCallback((p) => {
    setSeen((list) => {
      const n = [p, ...list.filter((x) => x.slug !== p.slug)].slice(0, 12);
      try { localStorage.setItem(SEEN, JSON.stringify(n)); } catch {}
      return n;
    });
  }, []);
  useEffect(() => {
    document.body.style.overflow = drawer || quick ? 'hidden' : '';
  }, [drawer, quick]);

  const count = cart.reduce((s, x) => s + x.qty, 0);
  return (
    <Ctx.Provider value={{ cart, wish, ready, count, addToCart, setQty, remove, clearCart, toggleWish, setToast, drawer, setDrawer, quick, setQuick, seen, addSeen }}>
      {children}
      <CartDrawer />
      {quick && <QuickView slug={quick} />}
      {toast && (
        <div className="toast">
          <span>{toast.text}</span>
          {toast.link && <Link href={toast.link}>{toast.linkText}</Link>}
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useStore() {
  return useContext(Ctx);
}
