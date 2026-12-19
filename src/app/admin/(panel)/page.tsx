import Link from 'next/link';
import { loadStoreFresh } from '@/lib/catalog';
import { sortForShop } from '@/lib/format';
import { Icon } from '@/components/Icon';
import ProductTable from '@/components/admin/ProductTable';

export const metadata = { title: 'Perfumes' };

const OK: Record<string, string> = {
  agregado: 'Perfume agregado. Ya aparece en la tienda.',
  editado: 'Cambios guardados. Ya se ven en la tienda.',
  borrado: 'Perfume eliminado de la tienda.'
};

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ok } = await searchParams;
  const { doc } = await loadStoreFresh();
  const products = sortForShop(doc.products);
  const by = (s: string) => products.filter(p => p.status === s).length;
  return (
    <>
      <div className="ahead">
        <div>
          <h1>Perfumes</h1>
          <p>Agrega, edita o cambia el estado de tus perfumes. Los cambios se ven en la tienda al instante.</p>
        </div>
        <Link className="btn btn--gold" href="/admin/nuevo"><Icon name="plus" /> Agregar perfume</Link>
      </div>
      {ok && OK[ok] && <p className="aok" role="status">{OK[ok]}</p>}
      <div className="astats">
        <div><strong>{products.length}</strong><span>En total</span></div>
        <div><strong>{by('disponible')}</strong><span>Disponibles</span></div>
        <div><strong>{by('por-llegar')}</strong><span>Por llegar</span></div>
        <div><strong>{by('agotado')}</strong><span>Agotados</span></div>
      </div>
      <ProductTable products={products} />
    </>
  );
}
