/**
 * Datos de ventas e inventario del panel (/admin/ventas).
 * Viven en la misma base Postgres de las visitas, en una tabla aparte de documentos JSON:
 *   catalog/main (productos), settings/main (tasa BCV) y sales/<id> (cada venta con sus pagos).
 * Tienen costos y deudas de clientes: solo se leen y se guardan con la sesión del panel abierta.
 */
import { query } from './db';

type Json = Record<string, unknown>;
export type Doc = { path: string; data: Json; v: number };

const PATH = /^(catalog\/main|settings\/main|sales\/[a-z0-9]{4,40})$/;
export const validPath = (p: unknown): p is string => typeof p === 'string' && PATH.test(p);
export const isObject = (x: unknown): x is Json => typeof x === 'object' && x !== null && !Array.isArray(x);

let table: Promise<unknown> | null = null;
async function sql<T = Doc>(text: string, params: unknown[] = []) {
  table ??= query(`CREATE TABLE IF NOT EXISTS ventas_docs (
    path text PRIMARY KEY,
    data jsonb NOT NULL,
    v integer NOT NULL DEFAULT 1,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`).catch(e => { table = null; throw e; });
  await table;
  return query<T>(text, params);
}

export const readAll = () => sql('SELECT path, data, v FROM ventas_docs');

/** Une los cambios con lo guardado: los objetos se combinan y lo demás se reemplaza */
export function merge(base: Json, patch: Json): Json {
  const out: Json = { ...base };
  for (const [k, val] of Object.entries(patch)) {
    if (k === '__proto__') continue;
    out[k] = isObject(val) ? merge(isObject(out[k]) ? out[k] : {}, val) : val;
  }
  return out;
}

/** Crea un documento. A cada venta nueva le pone el número que sigue; repetir el envío no la duplica */
export async function createDoc(path: string, data: Json): Promise<Doc> {
  const number = path.startsWith('sales/')
    ? `|| jsonb_build_object('n0', (SELECT COALESCE(MAX((data->>'n0')::int), 0) + 1 FROM ventas_docs WHERE path LIKE 'sales/%'))`
    : '';
  await sql(
    `INSERT INTO ventas_docs (path, data) SELECT $1::text, $2::text::jsonb ${number} ON CONFLICT (path) DO NOTHING`,
    [path, JSON.stringify(data)]
  );
  return (await sql('SELECT path, data, v FROM ventas_docs WHERE path = $1', [path]))[0];
}

/** Guarda un cambio parcial. Si otro teléfono guardó en medio, lo vuelve a leer y reintenta */
export async function updateDoc(path: string, patch: Json): Promise<Doc | null> {
  for (let i = 0; i < 6; i++) {
    const [now] = await sql('SELECT path, data, v FROM ventas_docs WHERE path = $1', [path]);
    if (!now) return null;
    const [saved] = await sql(
      `UPDATE ventas_docs SET data = $2::text::jsonb, v = v + 1, updated_at = now()
       WHERE path = $1 AND v = $3 RETURNING path, data, v`,
      [path, JSON.stringify(merge(now.data, patch)), now.v]
    );
    if (saved) return saved;
  }
  throw new Error('demasiados cambios a la vez');
}

/** Agrega datos de un archivo a lo ya guardado. Repetirlo no duplica nada. Devuelve cuántas ventas eran nuevas */
export async function addAll(docs: Record<string, Json>): Promise<number> {
  for (const path of ['settings/main', 'catalog/main']) {
    if (docs[path] && !(await updateDoc(path, docs[path]))) await createDoc(path, docs[path]);
  }
  const old = new Set((await sql<{ path: string }>(`SELECT path FROM ventas_docs WHERE path LIKE 'sales/%'`)).map(r => r.path));
  // En orden de fecha, para que la numeración siga el orden en que se vendió
  const sales = Object.entries(docs)
    .filter(([p]) => p.startsWith('sales/') && !old.has(p))
    .sort((a, b) => String(a[1].date).localeCompare(String(b[1].date)));
  for (const [path, data] of sales) await createDoc(path, data);
  return sales.length;
}

/** Carga inicial desde un archivo. Solo funciona con todo vacío, para no pisar ventas ya guardadas */
export async function importAll(docs: Record<string, Json>): Promise<boolean> {
  const rows = await sql(
    `INSERT INTO ventas_docs (path, data)
     SELECT key, value FROM jsonb_each($1::text::jsonb)
     WHERE NOT EXISTS (SELECT 1 FROM ventas_docs)
     RETURNING path, data, v`,
    [JSON.stringify(docs)]
  );
  return rows.length > 0;
}
