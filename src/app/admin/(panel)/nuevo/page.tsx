import { loadStoreFresh } from '@/lib/catalog';
import ProductForm from '@/components/admin/ProductForm';

export const metadata = { title: 'Agregar perfume' };

export default async function NewProduct() {
  const { doc } = await loadStoreFresh();
  const brands = [...new Set(doc.products.map(p => p.brand))].sort((a, b) => a.localeCompare(b, 'es'));
  return (
    <>
      <div className="ahead"><div><h1>Agregar perfume</h1><p>Completa los datos y sube una foto. Aparece en la tienda apenas guardes.</p></div></div>
      <ProductForm brands={brands} />
    </>
  );
}
