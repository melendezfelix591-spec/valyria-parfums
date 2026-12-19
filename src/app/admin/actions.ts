'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE, checkPassword, createSessionToken, requireAdmin } from '@/lib/auth';
import { loadStoreFresh, mutateStore, uniqueSlug } from '@/lib/catalog';
import { removeImage, saveImage } from '@/lib/storage';
import { FAMILIES, slugify } from '@/lib/format';
import type { Family, Product, Status } from '@/lib/types';

export type ActionResult = { error?: string } | null;

const STATUSES: Status[] = ['disponible', 'por-llegar', 'agotado'];
const MAX_IMAGE = 4 * 1024 * 1024;

export async function login(_: ActionResult, fd: FormData): Promise<ActionResult> {
  if (!checkPassword(String(fd.get('password') || ''))) {
    await new Promise(r => setTimeout(r, 800)); // frena intentos repetidos
    return { error: 'Contraseña incorrecta.' };
  }
  const { token, maxAge } = createSessionToken();
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge
  });
  redirect('/admin');
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect('/admin/login');
}

const text = (fd: FormData, k: string, max = 200) => String(fd.get(k) || '').trim().slice(0, max);
const price = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
};

export async function saveProduct(fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const id = text(fd, 'id', 120);
  const brand = text(fd, 'brand', 60);
  const name = text(fd, 'name', 80);
  const size = text(fd, 'size', 30);
  const div = price(fd.get('div'));
  const bcv = price(fd.get('bcv'));
  if (!brand || !name) return { error: 'Escribe la marca y el nombre del perfume.' };
  if (Number.isNaN(div) || Number.isNaN(bcv)) return { error: 'Revisa los precios: deben ser números.' };

  const status = (STATUSES.includes(fd.get('status') as Status) ? fd.get('status') : 'disponible') as Status;
  const gender = (['H', 'M', 'U'].includes(String(fd.get('gender'))) ? fd.get('gender') : 'U') as Product['gender'];
  const kind = (['perfume', 'body', 'set'].includes(String(fd.get('kind'))) ? fd.get('kind') : 'perfume') as Product['kind'];
  const main = fd.get('family') as Family;
  const families = [main, ...(fd.getAll('families') as Family[])].filter((f, i, a) => FAMILIES.includes(f) && a.indexOf(f) === i).slice(0, 3);
  const when = (['dia', 'noche', 'ambos'].includes(String(fd.get('when'))) ? fd.get('when') : '') as Product['when'];
  const intensity = [1, 2, 3].includes(Number(fd.get('intensity'))) ? Number(fd.get('intensity')) : 0;

  const { doc } = await loadStoreFresh();
  const existing = id ? doc.products.find(p => p.id === id) : null;
  if (id && !existing) return { error: 'Este perfume ya no existe. Recarga la página.' };

  const file = fd.get('image');
  const hasFile = file instanceof File && file.size > 0;
  if (!existing && !hasFile) return { error: 'Agrega una foto del perfume.' };
  let img = '';
  if (hasFile) {
    if (!file.type.startsWith('image/')) return { error: 'El archivo debe ser una imagen.' };
    if (file.size > MAX_IMAGE) return { error: 'La foto es muy pesada (máximo 4 MB).' };
    img = await saveImage(file, slugify(`${brand} ${name}`));
  }

  const fields = {
    brand, name, size, div, bcv, status, gender, kind,
    arabe: fd.get('arabe') === 'on',
    notes: text(fd, 'notes', 300),
    families, when, intensity
  };
  const now = new Date().toISOString();
  let oldImg = '';

  await mutateStore(store => {
    const p = id ? store.products.find(x => x.id === id) : null;
    if (p) {
      if (img) { oldImg = p.img; p.img = img; }
      Object.assign(p, fields, { updatedAt: now });
    } else {
      const slug = uniqueSlug(`${brand} ${name} ${size}`, store.products);
      const order = Math.min(0, ...store.products.map(x => x.order)) - 1; // los nuevos salen primero
      store.products.push({ id: slug, slug, img, order, createdAt: now, updatedAt: now, featured: false, description: '', ...fields });
    }
  });
  if (oldImg) await removeImage(oldImg);
  redirect(`/admin?ok=${existing ? 'editado' : 'agregado'}`);
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  await requireAdmin();
  let img = '';
  await mutateStore(store => {
    const p = store.products.find(x => x.id === id);
    if (p) img = p.img;
    store.products = store.products.filter(x => x.id !== id);
  });
  if (img) await removeImage(img);
  redirect('/admin?ok=borrado');
}

/** Cambios rápidos desde la lista: estado, destacado o precios */
export async function quickUpdate(id: string, patch: { status?: Status; div?: number; bcv?: number }): Promise<ActionResult> {
  await requireAdmin();
  const clean: Partial<Product> = {};
  if (patch.status && STATUSES.includes(patch.status)) clean.status = patch.status;
  for (const k of ['div', 'bcv'] as const) {
    if (patch[k] !== undefined) {
      const n = price(String(patch[k]));
      if (Number.isNaN(n)) return { error: 'Precio inválido.' };
      clean[k] = n;
    }
  }
  let found = false;
  await mutateStore(store => {
    const p = store.products.find(x => x.id === id);
    if (p) { found = true; Object.assign(p, clean, { updatedAt: new Date().toISOString() }); }
  });
  return found ? null : { error: 'Este perfume ya no existe. Recarga la página.' };
}

/** Acepta @usuario, usuario o el link del perfil, y deja solo el nombre de usuario */
function socialHandle(value: string, site: 'instagram' | 'tiktok') {
  let v = value.trim();
  const m = v.match(new RegExp(`${site}\\.com/@?([A-Za-z0-9._]+)`, 'i'));
  if (m) v = m[1];
  return v.replace(/^@/, '').replace(/[^A-Za-z0-9._]/g, '').slice(0, 30);
}

export async function saveSettings(fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const whatsapp = String(fd.get('whatsapp') || '').replace(/\D/g, '').slice(0, 15);
  if (whatsapp && whatsapp.length < 10) return { error: 'El número de WhatsApp debe llevar código de país, por ejemplo 584241234567.' };
  const instagram = socialHandle(String(fd.get('instagram') || ''), 'instagram');
  const tiktok = socialHandle(String(fd.get('tiktok') || ''), 'tiktok');
  await mutateStore(store => { store.settings = { ...store.settings, whatsapp, instagram, tiktok, socialSet: true }; });
  redirect('/admin/ajustes?ok=1');
}
