import { notFound } from 'next/navigation';
import { loadStoreFresh } from '@/lib/catalog';
import ProductForm from '@/components/admin/ProductForm';

export const metadata = { title: 'Editar perfume' };

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id);
  const { doc } = await loadStoreFresh();
  const product = doc.products.find(p => p.id === id);
  if (!product) notFound();
  const brands = [...new Set(doc.products.map(p => p.brand))].sort((a, b) => a.localeCompare(b, 'es'));
  return (
    <>
      <div className="ahead">
        <div><h1>{product.brand} {product.name}</h1><p>Edita lo que necesites y guarda. Los cambios se ven en la tienda al instante.</p></div>
        <a className="btn btn--ghost btn--sm" href={`/#p=${encodeURIComponent(product.id)}`} target="_blank" rel="noopener">Ver en la tienda</a>
      </div>
      <ProductForm product={product} brands={brands} />
    </>
  );
}
