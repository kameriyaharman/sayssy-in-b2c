'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Track() {
  const [no, setNo] = useState('');
  const [phone, setPhone] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const go = async (e) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    const r = await fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderNo: no, phone }) });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return setErr(d.error);
    router.push(d.url);
  };
  return (
    <div className="wrap" style={{ maxWidth: 560, padding: '60px 16px 100px' }}>
      <h1 className="h2">Track your order</h1>
      <p className="sub">Enter your order number (e.g. SY10025) and the mobile number used while ordering.</p>
      <form className="box" style={{ marginTop: 26 }} onSubmit={go}>
        <div className="fld"><label>Order number</label><input required value={no} onChange={(e) => setNo(e.target.value.toUpperCase())} placeholder="SY10025" /></div>
        <div className="fld" style={{ marginTop: 14 }}><label>Mobile number</label><input required inputMode="numeric" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} /></div>
        {err && <div className="err-box">{err}</div>}
        <button className="btn bo full" style={{ marginTop: 18 }} disabled={busy}>{busy ? 'Searching…' : 'Track order'}</button>
      </form>
    </div>
  );
}
