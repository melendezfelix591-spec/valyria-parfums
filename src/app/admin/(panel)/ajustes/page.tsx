import { loadStoreFresh } from '@/lib/catalog';
import SettingsForm from '@/components/admin/SettingsForm';

export const metadata = { title: 'Ajustes' };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ok } = await searchParams;
  const { doc } = await loadStoreFresh();
  return (
    <>
      <div className="ahead"><div><h1>Ajustes de la tienda</h1><p>El WhatsApp donde llegan los pedidos y tus redes sociales.</p></div></div>
      {ok && <p className="aok" role="status">Ajustes guardados.</p>}
      <SettingsForm key={JSON.stringify(doc.settings)} settings={doc.settings} />
    </>
  );
}
