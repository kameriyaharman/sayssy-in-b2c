import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { createAdminToken, ADMIN_COOKIE } from '@/lib/auth';

const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

export async function POST(req) {
  const { email, password } = await req.json();
  const E = process.env.ADMIN_EMAIL, P = process.env.ADMIN_PASSWORD;
  if (!E || !P) return NextResponse.json({ error: 'Admin login is not configured (set ADMIN_EMAIL and ADMIN_PASSWORD).' }, { status: 500 });
  if (!eq(String(email || '').toLowerCase().trim(), E.toLowerCase().trim()) || !eq(password || '', P)) {
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.json({ error: 'Wrong email or password' }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, await createAdminToken(E), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 7 });
  return res;
}
