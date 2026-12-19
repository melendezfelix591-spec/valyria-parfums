'use client';
import { useState, useTransition } from 'react';
import type { Settings } from '@/lib/types';
import { saveSettings } from '@/app/admin/actions';

export default function SettingsForm({ settings }: { settings: Settings }) {
  const [whatsapp, setWhatsapp] = useState(settings.whatsapp);
  const [instagram, setInstagram] = useState(settings.instagram ? '@' + settings.instagram : '');
  const [tiktok, setTiktok] = useState(settings.tiktok ? '@' + settings.tiktok : '');
  const [error, setError] = useState('');
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.set('whatsapp', whatsapp); fd.set('instagram', instagram); fd.set('tiktok', tiktok);
    setError('');
    start(async () => {
      try { const r = await saveSettings(fd); if (r?.error) setError(r.error); }
      catch { setError('No se pudo guardar. Revisa tu conexión e intenta de nuevo.'); }
    });
  }

  return (
    <form className="aform aform--narrow" onSubmit={submit}>
      {error && <p className="aerror" role="alert">{error}</p>}
      <section className="acard">
        <h2>WhatsApp de pedidos</h2>
        <label className="afield"><span>Número con código de país, sin + ni espacios. Aquí llegan los pedidos y consultas de la web.</span>
          <input inputMode="numeric" value={whatsapp} onChange={e => setWhatsapp(e.target.value)} placeholder="584244217186" />
        </label>
      </section>
      <section className="acard">
        <h2>Redes sociales</h2>
        <p className="ahint">Escribe tu usuario (por ejemplo @valyriaparfums) o pega el link de tu perfil. Los botones salen en la web: arriba en computadora, y en el menú y el pie de página en el teléfono. Si lo dejas vacío, no se muestra.</p>
        <label className="afield"><span>Instagram</span>
          <input value={instagram} onChange={e => setInstagram(e.target.value)} placeholder="@tuusuario" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
        </label>
        <label className="afield"><span>TikTok</span>
          <input value={tiktok} onChange={e => setTiktok(e.target.value)} placeholder="@tuusuario" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
        </label>
      </section>
      <div className="abar">
        <span className="abar__space" />
        <button className="btn btn--gold" disabled={pending}>{pending ? 'Guardando…' : 'Guardar ajustes'}</button>
      </div>
    </form>
  );
}
