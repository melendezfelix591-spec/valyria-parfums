/** Lee y guarda las ventas y el inventario del panel. Sin la sesión del panel responde 401. */
import { isAdmin } from '@/lib/auth';
import { dbEnabled } from '@/lib/db';
import { addAll, createDoc, importAll, isObject, readAll, updateDoc, validPath } from '@/lib/ventas';

export const dynamic = 'force-dynamic';

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const MAX = 3_000_000;
const hasItems = (d: Record<string, unknown>) => Array.isArray(d.items) && d.items.length > 0;

async function guard() {
  if (!(await isAdmin())) return json({ error: 'sesion' }, 401);
  if (!dbEnabled()) return json({ error: 'sin-base-de-datos' }, 503);
  return null;
}

function failed(err: unknown) {
  console.error('[ventas]', err instanceof Error ? err.message : err);
  return json({ error: 'error' }, 500);
}

export async function GET() {
  const no = await guard();
  if (no) return no;
  try {
    return json({ docs: await readAll() });
  } catch (err) {
    return failed(err);
  }
}

export async function POST(req: Request) {
  const no = await guard();
  if (no) return no;
  // Un formulario de otra página no puede enviar JSON, así que no puede guardar nada aquí
  if (!req.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'invalido' }, 415);
  try {
    const text = await req.text();
    if (text.length > MAX) return json({ error: 'muy-grande' }, 413);
    let body: unknown;
    try { body = JSON.parse(text); } catch { return json({ error: 'invalido' }, 400); }
    if (!isObject(body) || !isObject(body.data)) return json({ error: 'invalido' }, 400);
    const { op, path, data } = body;
    if (op === 'import' || op === 'add') {
      const docs = Object.entries(data);
      if (!docs.length || !docs.every(([p, d]) => validPath(p) && isObject(d))) return json({ error: 'invalido' }, 400);
      if (docs.some(([p, d]) => p.startsWith('sales/') && !hasItems(d as Record<string, unknown>))) return json({ error: 'invalido' }, 400);
      if (op === 'add') return json({ ventas: await addAll(data as Record<string, Record<string, unknown>>) });
      return (await importAll(data as Record<string, Record<string, unknown>>)) ? json({ ok: true }) : json({ error: 'ya-hay-datos' }, 409);
    }
    if (!validPath(path)) return json({ error: 'invalido' }, 400);
    if (path.startsWith('sales/') && (op === 'set' || 'items' in data) && !hasItems(data)) return json({ error: 'invalido' }, 400);
    if (op === 'set') return json({ doc: await createDoc(path, data) });
    if (op === 'update') {
      const doc = await updateDoc(path, data);
      return doc ? json({ doc }) : json({ error: 'no-existe' }, 404);
    }
    return json({ error: 'invalido' }, 400);
  } catch (err) {
    return failed(err);
  }
}
