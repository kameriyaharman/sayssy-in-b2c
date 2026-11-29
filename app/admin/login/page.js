'use client';
import { useState } from 'react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) return setErr(d.error);
    window.location.href = '/admin';
  };
  return (
    <div className="login">
      <form onSubmit={go}>
        <img src="/logo.png" alt="Sayssy" style={{ height: 70, margin: '0 auto 18px' }} />
        <h2 style={{ textAlign: 'center', color: '#2c0f45', marginBottom: 20 }}>Admin login</h2>
        <div className="f" style={{ marginBottom: 12 }}><label>Email</label><input className="in" style={{ width: '100%', height: 46 }} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="f"><label>Password</label><input className="in" style={{ width: '100%', height: 46 }} type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        {err && <div className="msg err" style={{ marginTop: 12 }}>{err}</div>}
        <button className="ab o" style={{ width: '100%', height: 48, justifyContent: 'center', marginTop: 18 }} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}
