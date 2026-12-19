import type { Family, Gender, Kind, Product, ProductLite, Status, When } from './types';

export const GENDER: Record<Gender, string> = { H: 'Caballero', M: 'Dama', U: 'Unisex' };
export const KIND: Record<Kind, string> = { perfume: 'Perfume', body: 'Body mist / spray', set: 'Set de regalo' };
export const STATUS: Record<Status, string> = { disponible: 'Disponible', 'por-llegar': 'Por llegar', agotado: 'Agotado' };
export const STATUS_RANK: Record<Status, number> = { disponible: 0, 'por-llegar': 1, agotado: 2 };
export const FAMILY: Record<Family, string> = {
  dulce: 'Dulce', fresco: 'Fresco', frutal: 'Frutal', floral: 'Floral', amaderado: 'Amaderado', especiado: 'Especiado'
};
export const FAMILY_HINT: Record<Family, string> = {
  dulce: 'Vainilla, caramelo, chocolate',
  fresco: 'Cítricos, marino, limpio',
  frutal: 'Frutas jugosas y tropicales',
  floral: 'Rosas, jazmín, flores blancas',
  amaderado: 'Maderas, cuero, elegante',
  especiado: 'Canela, pimienta, estilo árabe'
};
export const FAMILIES = Object.keys(FAMILY) as Family[];
export const WHEN: Record<Exclude<When, ''>, string> = { dia: 'De día', noche: 'De noche', ambos: 'Día y noche' };
export const INTENSITY = ['', 'Suave', 'Equilibrado', 'Intenso'];

export const money = (n: number) => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
export const title = (p: Pick<Product, 'brand' | 'name' | 'size'>) => `${p.brand} ${p.name}${p.size ? ' ' + p.size : ''}`;

export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function slugify(s: string) {
  return norm(s).replace(/&/g, ' y ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'perfume';
}

export function waUrl(number: string, text: string) {
  const t = encodeURIComponent(text);
  const n = number.replace(/\D/g, '');
  return n ? `https://wa.me/${n}?text=${t}` : `https://wa.me/?text=${t}`;
}

export function lite(p: Product): ProductLite {
  const { id, slug, brand, name, size, img, div, bcv, status, gender, kind, arabe } = p;
  return { id, slug, brand, name, size, img, div, bcv, status, gender, kind, arabe };
}

export function sortForShop<T extends Pick<Product, 'status' | 'order'>>(list: T[]) {
  return list.slice().sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || a.order - b.order);
}
