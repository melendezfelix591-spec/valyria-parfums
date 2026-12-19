'use client';
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import type { Product, Status } from '@/lib/types';
import { GENDER, STATUS, norm } from '@/lib/format';
import { quickUpdate } from '@/app/admin/actions';
import { Icon } from '@/components/Icon';

const FILTERS: { v: Status | ''; l: string }[] = [
  { v: '', l: 'Todos' }, { v: 'disponible', l: 'Disponibles' }, { v: 'por-llegar', l: 'Por llegar' },
  { v: 'agotado', l: 'Agotados' }
];

export default function ProductTable({ products }: { products: Product[] }) {
  const [rows, setRows] = useState(products);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['v']>('');
  const [pending, setPending] = useState(0);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const msgTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const list = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    return rows.filter(p => {
      if (filter && p.status !== filter) return false;
      const hay = norm(`${p.brand} ${p.name} ${p.size}`);
      return words.every(w => hay.includes(w));
    });
  }, [rows, q, filter]);

  // Los cambios se envían uno por uno (en fila) para que ninguno pise a otro
  const queue = useRef<Promise<void>>(Promise.resolve());
  function update(p: Product, patch: Partial<Pick<Product, 'status' | 'div' | 'bcv'>>) {
    const prev = Object.fromEntries(Object.keys(patch).map(k => [k, p[k as keyof Product]]));
    setRows(r => r.map(x => (x.id === p.id ? { ...x, ...patch } : x)));
    setPending(n => n + 1);
    queue.current = queue.current.then(async () => {
      let error = '';
      try {
        const res = await quickUpdate(p.id, patch);
        if (res?.error) error = res.error;
      } catch {
        error = 'No se pudo guardar. Revisa tu conexión e intenta de nuevo.';
      }
      if (error) setRows(r => r.map(x => (x.id === p.id ? { ...x, ...prev } : x)));
      setPending(n => n - 1);
      setMsg(error ? { t: error, bad: true } : { t: `${p.brand} ${p.name}: guardado` });
      clearTimeout(msgTimer.current);
      msgTimer.current = setTimeout(() => setMsg(null), 2800);
    });
  }

  function priceInput(p: Product, k: 'div' | 'bcv') {
    return (
      <input
        className="aprice" type="number" inputMode="decimal" min={0} step="0.01" defaultValue={p[k]} key={`${p.id}-${k}-${p[k]}`}
        aria-label={k === 'div' ? 'Precio en divisas' : 'Precio en Bs'}
        onBlur={e => { const n = Number(e.target.value); if (e.target.value !== '' && n !== p[k]) update(p, { [k]: n }); }}
        onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
      />
    );
  }

  return (
    <section className="atable">
      <div className="atable__bar">
        <label className="search">
          <Icon name="search" />
          <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar por nombre o marca…" aria-label="Buscar perfume" />
        </label>
        <div className="chips">
          {FILTERS.map(f => <button key={f.v} className={`chip${filter === f.v ? ' is-active' : ''}`} onClick={() => setFilter(f.v)}>{f.l}</button>)}
        </div>
      </div>
      <p className="atable__hint">Cambia el estado o los precios directo en la lista: se guardan solos y se ven en la web al recargarla.</p>
      <div className="arows">
        <div className="arow arow--head" aria-hidden="true">
          <span /><span>Perfume</span><span>Divisas</span><span>Bs</span><span>Estado</span><span />
        </div>
        {list.map(p => (
          <div key={p.id} className="arow">
            <Link href={`/admin/editar/${encodeURIComponent(p.id)}`} className="arow__img"><img src={p.img} alt="" loading="lazy" /></Link>
            <div className="arow__name">
              <span className="arow__brand">{p.brand}</span>
              <Link href={`/admin/editar/${encodeURIComponent(p.id)}`}>{p.name}</Link>
              <small>{[p.size, GENDER[p.gender], p.arabe ? 'Árabe' : null].filter(Boolean).join(' · ')}</small>
            </div>
            <label className="arow__price"><span>Divisas $</span>{priceInput(p, 'div')}</label>
            <label className="arow__price"><span>Bs $</span>{priceInput(p, 'bcv')}</label>
            <select className={`astatus astatus--${p.status}`} value={p.status} onChange={e => update(p, { status: e.target.value as Status })} aria-label="Estado">
              {(Object.keys(STATUS) as Status[]).map(s => <option key={s} value={s}>{STATUS[s]}</option>)}
            </select>
            <div className="arow__actions">
              <Link className="icon-btn" href={`/admin/editar/${encodeURIComponent(p.id)}`} aria-label="Editar" title="Editar"><Icon name="edit" /></Link>
              <a className="icon-btn" href={`/#p=${encodeURIComponent(p.id)}`} target="_blank" rel="noopener" aria-label="Ver en la tienda" title="Ver en la tienda"><Icon name="eye" /></a>
            </div>
          </div>
        ))}
        {!list.length && <p className="atable__empty">No hay perfumes con ese filtro.</p>}
      </div>
      {pending > 0 && !msg && <div className="toast" role="status">Guardando…</div>}
      {msg && <div className={`toast${msg.bad ? ' toast--bad' : ''}`} role="status">{msg.t}</div>}
    </section>
  );
}
