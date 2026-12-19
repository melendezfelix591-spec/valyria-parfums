'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import type { Family, Product } from '@/lib/types';
import { FAMILIES, FAMILY } from '@/lib/format';
import { deleteProduct, saveProduct } from '@/app/admin/actions';
import { Icon } from '@/components/Icon';

/** Achica la foto en el navegador (máx. 1200 px) para que suba rápido y pese poco */
async function compress(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); // fondos transparentes quedan blancos
    ctx.drawImage(bmp, 0, 0, w, h);
    const toBlob = (type: string, q: number) => new Promise<Blob | null>(r => canvas.toBlob(r, type, q));
    let blob = await toBlob('image/webp', 0.86);
    if (!blob || blob.type !== 'image/webp') blob = await toBlob('image/jpeg', 0.88); // Safari antiguo
    if (!blob) return file;
    return new File([blob], blob.type === 'image/webp' ? 'foto.webp' : 'foto.jpg', { type: blob.type });
  } catch {
    return file;
  }
}

type Props = { product?: Product; brands: string[] };

export default function ProductForm({ product, brands }: Props) {
  const p = product;
  const [f, setF] = useState({
    brand: p?.brand || '', name: p?.name || '', size: p?.size ?? '100 ml',
    gender: p?.gender || 'H', kind: p?.kind || 'perfume', arabe: p?.arabe || false,
    div: p ? String(p.div) : '', bcv: p ? String(p.bcv) : '',
    status: p?.status || 'disponible',
    notes: p?.notes || '',
    family: (p?.families[0] || '') as Family | '', families: (p?.families.slice(1) || []) as Family[],
    when: p?.when || '', intensity: String(p?.intensity || '')
  });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState(p?.img || '');
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const [deleting, setDeleting] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(s => ({ ...s, [k]: v }));

  useEffect(() => () => { if (preview.startsWith('blob:')) URL.revokeObjectURL(preview); }, [preview]);

  async function pick(raw?: File | null) {
    if (!raw) return;
    if (!raw.type.startsWith('image/')) { setError('Ese archivo no es una imagen.'); return; }
    setError('');
    const small = await compress(raw);
    setFile(small);
    setPreview(URL.createObjectURL(small));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!p && !file) { setError('Agrega una foto del perfume.'); return; }
    const fd = new FormData();
    if (p) fd.set('id', p.id);
    for (const [k, v] of Object.entries(f)) {
      if (k === 'families') (v as Family[]).forEach(x => fd.append('families', x));
      else if (typeof v === 'boolean') { if (v) fd.set(k, 'on'); }
      else fd.set(k, String(v));
    }
    if (file) fd.set('image', file);
    start(async () => {
      try {
        const res = await saveProduct(fd);
        if (res?.error) { setError(res.error); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      } catch {
        setError('No se pudo guardar. Revisa tu conexión e intenta de nuevo.');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }

  function remove() {
    if (!p || !confirm(`¿Eliminar "${p.brand} ${p.name}" de la tienda? Esto no se puede deshacer.`)) return;
    setDeleting(true);
    start(async () => {
      try {
        const res = await deleteProduct(p.id);
        if (res?.error) { setError(res.error); setDeleting(false); }
      } catch {
        setError('No se pudo eliminar. Intenta de nuevo.'); setDeleting(false);
      }
    });
  }

  const toggleFamily = (x: Family) => set('families', f.families.includes(x) ? f.families.filter(y => y !== x) : [...f.families, x].slice(0, 2));

  return (
    <form className="aform" onSubmit={submit}>
      {error && <p className="aerror" role="alert">{error}</p>}
      <div className="aform__grid">
        <div className="aform__col">
          <section className="acard">
            <h2>Foto</h2>
            <div
              className={`adrop${drag ? ' is-drag' : ''}${preview ? ' has-img' : ''}`}
              onClick={() => input.current?.click()}
              onDragOver={e => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={e => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
              role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') input.current?.click(); }}
              aria-label="Elegir foto del perfume"
            >
              {preview ? <img src={preview} alt="Vista previa" /> : (
                <span className="adrop__empty"><Icon name="image" size={36} /><strong>Toca para elegir una foto</strong><span>o arrástrala aquí · JPG, PNG o WEBP</span></span>
              )}
            </div>
            {preview && <button type="button" className="btn btn--ghost btn--sm btn--block" onClick={() => input.current?.click()}>Cambiar foto</button>}
            <input ref={input} type="file" accept="image/*" hidden onChange={e => pick(e.target.files?.[0])} />
            <p className="ahint">Mejor con fondo blanco o claro: en la tienda se ve sobre una placa clara. La foto se achica sola para cargar rápido.</p>
          </section>

          <section className="acard">
            <h2>Venta</h2>
            <div className="arow2">
              <label className="afield"><span>Precio en divisas ($)</span><input type="number" inputMode="decimal" min={0} step="0.01" required value={f.div} onChange={e => set('div', e.target.value)} placeholder="Ej: 40" /></label>
              <label className="afield"><span>Precio en Bs ($ REF)</span><input type="number" inputMode="decimal" min={0} step="0.01" required value={f.bcv} onChange={e => set('bcv', e.target.value)} placeholder="Ej: 50" /></label>
            </div>
            <div className="afield">
              <span>Estado</span>
              <div className="aseg">
                {(['disponible', 'por-llegar', 'agotado'] as const).map(s => (
                  <label key={s} className={f.status === s ? 'is-on' : ''}><input type="radio" name="status" checked={f.status === s} onChange={() => set('status', s)} />{s === 'disponible' ? 'Disponible' : s === 'por-llegar' ? 'Por llegar' : 'Agotado'}</label>
                ))}
              </div>
            </div>
          </section>
        </div>

        <div className="aform__col">
          <section className="acard">
            <h2>Datos del perfume</h2>
            <label className="afield"><span>Marca</span><input required list="brands" value={f.brand} onChange={e => set('brand', e.target.value)} placeholder="Ej: Lattafa" /></label>
            <datalist id="brands">{brands.map(b => <option key={b} value={b} />)}</datalist>
            <div className="arow2">
              <label className="afield"><span>Nombre</span><input required value={f.name} onChange={e => set('name', e.target.value)} placeholder="Ej: Khamrah" /></label>
              <label className="afield"><span>Tamaño</span><input value={f.size} onChange={e => set('size', e.target.value)} placeholder="Ej: 100 ml" /></label>
            </div>
            <div className="afield">
              <span>Para</span>
              <div className="aseg">
                {(['H', 'M', 'U'] as const).map(g => (
                  <label key={g} className={f.gender === g ? 'is-on' : ''}><input type="radio" name="gender" checked={f.gender === g} onChange={() => set('gender', g)} />{g === 'H' ? 'Caballero' : g === 'M' ? 'Dama' : 'Unisex'}</label>
                ))}
              </div>
            </div>
            <div className="arow2">
              <label className="afield"><span>Tipo</span>
                <select value={f.kind} onChange={e => set('kind', e.target.value as Product['kind'])}>
                  <option value="perfume">Perfume</option><option value="body">Body mist / spray</option><option value="set">Set de regalo</option>
                </select>
              </label>
              <label className="acheck acheck--field"><input type="checkbox" checked={f.arabe} onChange={e => set('arabe', e.target.checked)} /> <span>Perfume árabe</span></label>
            </div>
            <label className="afield"><span>Notas principales (salen en el test)</span><input value={f.notes} onChange={e => set('notes', e.target.value)} placeholder="Ej: Canela, dátiles, praliné y vainilla" /></label>
          </section>

          <section className="acard">
            <h2>Para el test &quot;Mi perfume ideal&quot;</h2>
            <p className="ahint">Si completas esto, el perfume puede salir como recomendación en el test.</p>
            <label className="afield"><span>Aroma principal</span>
              <select value={f.family} onChange={e => { const v = e.target.value as Family | ''; setF(s => ({ ...s, family: v, families: s.families.filter(x => x !== v) })); }}>
                <option value="">Sin definir</option>
                {FAMILIES.map(x => <option key={x} value={x}>{FAMILY[x]}</option>)}
              </select>
            </label>
            {f.family && (
              <div className="afield">
                <span>También tiene algo de… (hasta 2)</span>
                <div className="chips">
                  {FAMILIES.filter(x => x !== f.family).map(x => (
                    <button type="button" key={x} className={`chip${f.families.includes(x) ? ' is-active' : ''}`} onClick={() => toggleFamily(x)}>{FAMILY[x]}</button>
                  ))}
                </div>
              </div>
            )}
            <div className="arow2">
              <label className="afield"><span>Ideal para</span>
                <select value={f.when} onChange={e => set('when', e.target.value as Product['when'])}>
                  <option value="">Sin definir</option><option value="dia">De día</option><option value="noche">De noche</option><option value="ambos">Día y noche</option>
                </select>
              </label>
              <label className="afield"><span>Intensidad</span>
                <select value={f.intensity} onChange={e => set('intensity', e.target.value)}>
                  <option value="">Sin definir</option><option value="1">Suave</option><option value="2">Equilibrado</option><option value="3">Intenso</option>
                </select>
              </label>
            </div>
          </section>
        </div>
      </div>

      <div className="abar">
        {p && <button type="button" className="btn btn--danger btn--sm" onClick={remove} disabled={pending}><Icon name="trash" /> {deleting ? 'Eliminando…' : 'Eliminar'}</button>}
        <span className="abar__space" />
        <Link className="btn btn--ghost" href="/admin">Cancelar</Link>
        <button className="btn btn--gold" disabled={pending}>{pending && !deleting ? 'Guardando…' : p ? 'Guardar cambios' : 'Agregar perfume'}</button>
      </div>
    </form>
  );
}
