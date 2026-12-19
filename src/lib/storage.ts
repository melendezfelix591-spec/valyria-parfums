/**
 * Almacenamiento de la tienda.
 * - En Vercel: Vercel Blob (datos en data/store-v….json, fotos en products/).
 * - En la computadora (sin BLOB_READ_WRITE_TOKEN): carpeta .local-data y public/uploads, para probar el panel.
 */
import { del, get, list, put, type ListBlobResultBlob } from '@vercel/blob';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const useBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const LOCAL_DIR = path.join(process.cwd(), '.local-data');
const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads');

/*
 * Los datos se guardan como versiones nuevas (data/store-v<fecha>-<azar>.json) en vez de sobrescribir
 * un mismo archivo: el CDN de Vercel Blob puede servir la copia vieja de un archivo sobrescrito hasta
 * por un minuto, y eso hacía que un cambio pisara a otro. La lista de versiones viene de la API
 * (siempre al día) y cada versión tiene su propia URL, así que nunca se lee una copia vieja.
 */
const KEEP_VERSIONS = 5;
const stem = (name: string) => name.replace(/\.json$/, '');

async function blobVersions(name: string) {
  const prefix = `data/${stem(name)}-v`;
  const all: ListBlobResultBlob[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix, cursor, limit: 1000 });
    all.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  // la más nueva primero (la fecha también va en el nombre, por si dos tienen la misma hora)
  return all.sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime() || b.pathname.localeCompare(a.pathname));
}

async function readBlobText(urlOrPathname: string) {
  const res = await get(urlOrPathname, { access: 'public' });
  if (!res || res.statusCode !== 200) return null;
  return new Response(res.stream).text();
}

/** Versiones conocidas en la última lectura: al guardar se borran las más viejas sin volver a listar */
const knownVersions = new Map<string, ListBlobResultBlob[]>();

export async function readJSON<T>(name: string): Promise<{ data: T | null; source: string }> {
  if (useBlob()) {
    const versions = await blobVersions(name);
    knownVersions.set(name, versions);
    const text = versions.length
      ? await readBlobText(versions[0].url)
      : await readBlobText(`data/${name}`); // archivo de la primera versión de la tienda
    const source = versions.length
      ? `${versions.length} versiones; la más nueva ${versions[0].pathname} (${versions[0].uploadedAt.toISOString()})`
      : 'archivo inicial';
    return { data: text ? (JSON.parse(text) as T) : null, source };
  }
  try {
    return { data: JSON.parse(await fs.readFile(path.join(LOCAL_DIR, name), 'utf8')) as T, source: 'local' };
  } catch {
    return { data: null, source: 'local (vacío)' };
  }
}

export async function writeJSON(name: string, data: unknown) {
  const body = JSON.stringify(data);
  if (useBlob()) {
    const stamp = String(Date.now()).padStart(15, '0');
    const saved = await put(`data/${stem(name)}-v${stamp}.json`, body, {
      access: 'public',
      addRandomSuffix: true,
      contentType: 'application/json',
      cacheControlMaxAge: 31536000 // cada versión es un archivo nuevo que nunca cambia
    });
    const old = (knownVersions.get(name) || []).slice(KEEP_VERSIONS - 1).map(b => b.url);
    if (old.length) await del(old).catch(() => { /* limpieza opcional */ });
    // La lista de archivos de Blob puede tardar un momento en incluir la versión nueva.
    // Esperamos a verla antes de avisarle a la tienda, para que no vuelva a leer la anterior.
    let tries = 0;
    for (; tries < 12; tries++) {
      const versions = await blobVersions(name);
      if (versions.some(v => v.pathname === saved.pathname) && versions[0].pathname === saved.pathname) break;
      await new Promise(r => setTimeout(r, 400));
    }
    console.info(`[datos] guardado ${saved.pathname} · borradas ${old.length} versiones viejas · visible en la lista tras ${tries} esperas`);
    return;
  }
  await fs.mkdir(LOCAL_DIR, { recursive: true });
  await fs.writeFile(path.join(LOCAL_DIR, name), body);
}

/** Guarda una foto ya comprimida (webp) y devuelve su URL pública */
export async function saveImage(file: File, base: string): Promise<string> {
  const type = file.type || 'image/webp';
  const ext = type === 'image/png' ? 'png' : type === 'image/jpeg' ? 'jpg' : 'webp';
  if (useBlob()) {
    const res = await put(`products/${base}.${ext}`, file, {
      access: 'public',
      addRandomSuffix: true,
      contentType: type,
      cacheControlMaxAge: 31536000
    });
    return res.url;
  }
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const fileName = `${base}-${randomBytes(4).toString('hex')}.${ext}`;
  await fs.writeFile(path.join(UPLOAD_DIR, fileName), Buffer.from(await file.arrayBuffer()));
  return `/uploads/${fileName}`;
}

/** Borra una foto subida desde el panel (las fotos originales del catálogo no se tocan) */
export async function removeImage(url: string) {
  try {
    if (useBlob() && /\.blob\.vercel-storage\.com\//.test(url)) await del(url);
    else if (!useBlob() && url.startsWith('/uploads/')) await fs.unlink(path.join(UPLOAD_DIR, path.basename(url)));
  } catch {
    /* si ya no existe, no pasa nada */
  }
}
