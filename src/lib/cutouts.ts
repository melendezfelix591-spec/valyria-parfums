import manifest from '@data/cutouts.json';

/**
 * Fotos de perfumes sin fondo (public/assets/img/cut/<id>.webp), para el test "Mi perfume ideal".
 * data/cutouts.json guarda de qué foto salió cada recorte: si en el panel se cambia la foto del perfume,
 * el recorte viejo deja de usarse.
 */
export function cutoutFor(p: { id: string; img: string }) {
  const src = (manifest as Record<string, string>)[p.id];
  return src && src === p.img ? `/assets/img/cut/${p.id}.webp` : '';
}
