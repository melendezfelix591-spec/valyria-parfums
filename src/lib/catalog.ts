import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache';
import seed from '@data/seed.json';
import { readJSON, writeJSON } from './storage';
import { FAMILIES, slugify, sortForShop } from './format';
import type { Product, Settings, StoreDoc } from './types';

const FILE = 'store.json';
const TAG = 'store';

const DEFAULT_SETTINGS: Settings = { whatsapp: '', instagram: '', tiktok: '', announce: [] };

/** Perfil de aroma para perfumes que llegaron sin él (se puede cambiar desde el panel) */
const DEFAULT_PROFILES: Record<string, Pick<Product, 'families' | 'when' | 'intensity' | 'notes'>> = {
  'mont-blanc-legend-mini-4-5ml': { families: ['fresco', 'amaderado'], when: 'ambos', intensity: 2, notes: 'Bergamota, lavanda, hoja de piña, musgo de roble, sándalo y haba tonka' }
};

function normalizeProduct(p: Partial<Product>, i: number): Product {
  if (!(p.families || []).length && p.id && DEFAULT_PROFILES[p.id]) p = { ...p, ...DEFAULT_PROFILES[p.id] };
  const now = new Date().toISOString();
  return {
    id: String(p.id || slugify(`${p.brand} ${p.name} ${p.size}`)),
    slug: String(p.slug || p.id || slugify(`${p.brand} ${p.name} ${p.size}`)),
    brand: String(p.brand || '').trim(),
    name: String(p.name || '').trim(),
    size: String(p.size || '').trim(),
    gender: p.gender === 'M' || p.gender === 'U' ? p.gender : 'H',
    arabe: Boolean(p.arabe),
    kind: p.kind === 'body' || p.kind === 'set' ? p.kind : 'perfume',
    div: Number(p.div) || 0,
    bcv: Number(p.bcv) || 0,
    status: p.status === 'por-llegar' || p.status === 'agotado' ? p.status : 'disponible',
    featured: Boolean(p.featured),
    img: String(p.img || '').replace(/^\/img\//, '/assets/img/'),
    notes: String(p.notes || ''),
    description: String(p.description || ''),
    families: (p.families || []).filter(f => FAMILIES.includes(f)),
    when: p.when === 'dia' || p.when === 'noche' || p.when === 'ambos' ? p.when : '',
    intensity: [1, 2, 3].includes(Number(p.intensity)) ? Number(p.intensity) : 0,
    order: Number.isFinite(p.order) ? Number(p.order) : i,
    createdAt: p.createdAt || now,
    updatedAt: p.updatedAt || now
  };
}

/** Perfiles de Instagram y TikTok de la tienda, hasta que se cambien desde el panel (Ajustes) */
const DEFAULT_INSTAGRAM = 'valyria.parfums';
const DEFAULT_TIKTOK = 'valyria.parfums';
function withSocialDefaults(s: Settings): Settings {
  if (!s.socialSet && !s.instagram) s.instagram = DEFAULT_INSTAGRAM;
  if (!s.socialSet && !s.tiktok) s.tiktok = DEFAULT_TIKTOK;
  return s;
}

function normalize(doc: Partial<StoreDoc>): StoreDoc {
  return {
    products: (doc.products || []).map(normalizeProduct),
    settings: withSocialDefaults({ ...DEFAULT_SETTINGS, ...(doc.settings || {}) }),
    updatedAt: doc.updatedAt || new Date().toISOString()
  };
}

/** Lectura directa (sin caché): la usa el panel y los guardados */
export async function loadStoreFresh(): Promise<{ doc: StoreDoc }> {
  const { data, source } = await readJSON<StoreDoc>(FILE);
  console.info(`[datos] leído: ${source} · datos del ${data?.updatedAt || 'catálogo inicial'}`);
  // Primera vez: todavía no se ha guardado nada, se usan los perfumes del catálogo inicial
  if (!data) return { doc: normalize(seed as unknown as StoreDoc) };
  return { doc: normalize(data) };
}

/** Lectura para la tienda: queda en caché hasta que el panel guarde un cambio */
// Se invalida al guardar desde el panel; además, por seguridad, se renueva sola cada 30 segundos
export const getStore = unstable_cache(async () => (await loadStoreFresh()).doc, ['valyria-store'], { tags: [TAG], revalidate: 30 });

export type ProductRef = { brand: string; name: string; size: string; img: string };

/** Nombres y fotos para la página de visitas. Se renueva cuando el panel guarda un cambio,
 *  así esa página (que se actualiza sola) no consulta el almacenamiento a cada rato */
export const getProductIndex = unstable_cache(async (): Promise<Record<string, ProductRef>> => {
  const { doc } = await loadStoreFresh();
  return Object.fromEntries(doc.products.map(p => [p.id, { brand: p.brand, name: p.name, size: p.size, img: p.img }]));
}, ['valyria-product-index'], { tags: [TAG], revalidate: 86400 });

export async function getShopProducts() {
  return sortForShop((await getStore()).products);
}

export async function getProductBySlug(slug: string) {
  return (await getStore()).products.find(p => p.slug === slug) || null;
}

/** Lee la versión más reciente, aplica el cambio y guarda */
export async function mutateStore(change: (doc: StoreDoc) => void) {
  const { doc } = await loadStoreFresh();
  change(doc);
  doc.updatedAt = new Date().toISOString();
  await writeJSON(FILE, doc);
  revalidateTag(TAG);
  revalidatePath('/', 'layout');
  console.info(`[datos] cambio guardado ${doc.updatedAt} y caché de la tienda invalidada`);
}

export function uniqueSlug(base: string, products: Product[], ignoreId?: string) {
  let slug = slugify(base);
  const taken = new Set(products.filter(p => p.id !== ignoreId).map(p => p.slug));
  for (let n = 2; taken.has(slug); n++) slug = `${slugify(base)}-${n}`;
  return slug;
}
