/** Ventas e inventario: página propia dentro del panel, con la misma contraseña */
import { requireAdmin } from '@/lib/auth';
import { PAGINA } from './pagina';

export const dynamic = 'force-dynamic';

export async function GET() {
  await requireAdmin();
  return new Response(PAGINA, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
