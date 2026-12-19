/**
 * Datos de la tienda para la web (index.html + assets/js/app.js).
 * Reemplaza a los antiguos products.js y profiles.js: ahora todo sale del panel.
 */
import { getStore } from '@/lib/catalog';
import { cutoutFor } from '@/lib/cutouts';

export const dynamic = 'force-dynamic';

const json = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');

export async function GET() {
  const { products, settings, updatedAt } = await getStore();
  const list = products.map(p => ({
    id: p.id, brand: p.brand, name: p.name, full: `${p.brand} ${p.name}${p.size ? ' ' + p.size : ''}`,
    size: p.size, kind: p.kind, gender: p.gender, arabe: p.arabe,
    div: p.div, bcv: p.bcv, status: p.status, order: p.order, img: p.img, cut: cutoutFor(p)
  }));
  // Perfil para el test "Mi perfume ideal" (solo los que tienen aroma cargado)
  const profiles = Object.fromEntries(products.filter(p => p.families.length).map(p => [p.id, {
    f: p.families, o: p.when || 'ambos', i: p.intensity || 2, n: p.notes
  }]));
  const body = [
    `window.PRODUCTS = ${json(list)};`,
    `window.PROFILES = ${json(profiles)};`,
    `window.STORE_SETTINGS = ${json({ whatsapp: settings.whatsapp, instagram: settings.instagram, tiktok: settings.tiktok })};`,
    `window.CATALOG_UPDATED = ${json(updatedAt)};`
  ].join('\n');
  return new Response(body, {
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      // siempre lo último del panel
      'Cache-Control': 'no-store, max-age=0'
    }
  });
}
