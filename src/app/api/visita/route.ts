/**
 * Recibe las visitas de la tienda (assets/js/app.js) y las guarda para el panel (/admin/visitas).
 * Nunca falla hacia el cliente: si algo sale mal, la tienda sigue igual.
 */
import { isAdmin } from '@/lib/auth';
import { dbEnabled } from '@/lib/db';
import { isBot, parseTrack, recordEvent } from '@/lib/visits';

export const dynamic = 'force-dynamic';

const done = (why?: string) => new Response(null, { status: 204, headers: why ? { 'x-visita': why } : {} });

export async function POST(req: Request) {
  if (!dbEnabled()) return done('sin-base-de-datos');
  if (isBot(req.headers.get('user-agent') || '')) return done('robot');
  // Las visitas de la dueña/dueño (con el panel abierto en ese navegador) no se cuentan
  if (await isAdmin()) return done('admin');
  try {
    const text = await req.text();
    if (text.length > 2000) return done('muy-grande');
    const e = parseTrack(JSON.parse(text));
    if (!e) return done('invalido');
    await recordEvent(e, req.headers);
    return done();
  } catch (err) {
    console.error('[visitas] no se pudo guardar', err instanceof Error ? err.message : err);
    return done('error');
  }
}
