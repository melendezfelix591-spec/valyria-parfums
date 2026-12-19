/** Sesión del panel: cookie firmada (HMAC) con vencimiento. La contraseña vive en ADMIN_PASSWORD. */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const SESSION_COOKIE = 'vb_admin';
const SESSION_DAYS = 14;

const secret = () => process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || '';
const sha = (s: string) => createHash('sha256').update(s).digest();

function signature(payload: string) {
  return createHmac('sha256', secret()).update(payload).digest('base64url');
}

export function checkPassword(input: string) {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw || !input) return false; // sin contraseña configurada, nadie entra
  return timingSafeEqual(sha(input), sha(pw));
}

export function createSessionToken() {
  const exp = String(Date.now() + SESSION_DAYS * 864e5);
  return { token: `${exp}.${signature(exp)}`, maxAge: SESSION_DAYS * 86400 };
}

function verify(token?: string) {
  if (!token || !secret()) return false;
  const [exp, sig] = token.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const good = signature(exp);
  return sig.length === good.length && timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}

export async function isAdmin() {
  return verify((await cookies()).get(SESSION_COOKIE)?.value);
}

export async function requireAdmin() {
  if (!(await isAdmin())) redirect('/admin/login');
}
