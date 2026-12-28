import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { dbEnabled } from '@/lib/db';
import { getLiveCount } from '@/lib/visits';
import { Icon } from '@/components/Icon';
import { logout } from '../actions';

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  // Cuántas personas están viendo la tienda ahora mismo (se muestra en "Visitas")
  const live = dbEnabled() ? await getLiveCount().catch(() => 0) : 0;
  return (
    <>
      <header className="atop">
        <div className="atop__inner">
          <Link className="atop__brand" href="/admin"><img src="/assets/img/logo.png" alt="" width={36} height={36} /><span>Panel <b>Valyria</b></span></Link>
          <nav className="atop__nav">
            <Link href="/admin"><Icon name="grid" /><span>Perfumes</span></Link>
            <Link href="/admin/nuevo"><Icon name="plus" /><span>Agregar</span></Link>
            {/* Página aparte (no usa este diseño), por eso es un enlace normal */}
            <a href="/admin/ventas"><Icon name="bag" /><span>Ventas</span></a>
            <Link href="/admin/visitas" className="atop__visits" aria-label={live ? `Visitas: ${live} en la tienda ahora` : 'Visitas'}><Icon name="pulse" /><span>Visitas</span>{live > 0 && <b className="atop__live">{live}</b>}</Link>
            <Link href="/admin/ajustes"><Icon name="settings" /><span>Ajustes</span></Link>
            <a href="/" target="_blank" rel="noopener"><Icon name="store" /><span>Ver tienda</span></a>
            <form action={logout}><button><Icon name="logout" /><span>Salir</span></button></form>
          </nav>
        </div>
      </header>
      <main className="apage">{children}</main>
    </>
  );
}
