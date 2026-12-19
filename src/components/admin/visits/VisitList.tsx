'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import type { ProductRef } from '@/lib/catalog';
import type { VisitEvent, VisitRow } from '@/lib/visits';
import { ago, clock, place, span } from '@/lib/when';

type Index = Record<string, ProductRef>;

const LIVE_MS = 3 * 60 * 1000;
const WA: Record<string, string> = {
  pedido: 'Abrió WhatsApp con un pedido',
  comprar: 'Abrió WhatsApp para comprar',
  apartar: 'Abrió WhatsApp para apartar',
  avisar: 'Pidió aviso de un agotado',
  test: 'Pidió por WhatsApp su perfume del test',
  contacto: 'Abrió WhatsApp para escribirte'
};

const nameOf = (idx: Index, id: string | null) => {
  if (!id) return '';
  const p = idx[id];
  return p ? `${p.brand} ${p.name}${p.size ? ' ' + p.size : ''}` : 'un perfume que ya no está';
};

/** Resumen corto de lo que hizo en la visita */
function summary(v: VisitRow, idx: Index) {
  const ev = v.events;
  const out: { text: string; tone?: 'good' | 'gold' }[] = [];
  const wa = ev.filter(e => e.t === 'whatsapp');
  const order = wa.find(e => e.i === 'pedido');
  if (order) out.push({ text: `Pedido por WhatsApp${order.n ? ` · REF $${order.n}` : ''}`, tone: 'good' });
  else if (wa.some(e => e.i === 'comprar' || e.i === 'test')) out.push({ text: 'Quiso comprar por WhatsApp', tone: 'good' });
  else if (wa.some(e => e.i === 'apartar')) out.push({ text: 'Quiso apartar', tone: 'good' });
  const carts = new Set(ev.filter(e => e.t === 'cart').map(e => e.p)).size;
  if (carts) out.push({ text: `${carts} al carrito`, tone: 'gold' });
  const seen = [...new Set(ev.filter(e => e.t === 'product').map(e => e.p))];
  if (seen.length === 1) out.push({ text: `Vio ${nameOf(idx, seen[0])}` });
  else if (seen.length > 1) out.push({ text: `Vio ${seen.length} perfumes` });
  if (ev.some(e => e.t === 'quiz')) out.push({ text: 'Hizo el test' });
  const searches = [...new Set(ev.filter(e => e.t === 'search').map(e => e.i))];
  if (searches.length) out.push({ text: `Buscó “${searches[searches.length - 1]}”${searches.length > 1 ? ` y ${searches.length - 1} más` : ''}` });
  if (wa.some(e => e.i === 'avisar')) out.push({ text: 'Pidió aviso de un agotado' });
  if (wa.some(e => e.i === 'contacto') && !order) out.push({ text: 'Te escribió por WhatsApp' });
  for (const s of new Set(ev.filter(e => e.t === 'social').map(e => e.i))) out.push({ text: `Fue a tu ${s === 'tiktok' ? 'TikTok' : 'Instagram'}` });
  if (!out.length) out.push({ text: 'Solo miró la tienda' });
  return out;
}

function Step({ e, idx }: { e: VisitEvent; idx: Index }) {
  const product = (id: string | null) => id && idx[id]
    ? <Link href={`/admin/editar/${encodeURIComponent(id)}`}>{nameOf(idx, id)}</Link>
    : <>{nameOf(idx, id)}</>;
  let body: React.ReactNode;
  switch (e.t) {
    case 'product': body = <>Vio {product(e.p)}</>; break;
    case 'cart': body = <>Agregó al carrito {product(e.p)}{e.n && e.n > 1 ? ` (${e.n})` : ''}</>; break;
    case 'quiz': body = <>Terminó el test y le salió {product(e.p)}</>; break;
    case 'search': body = <>Buscó “{e.i}” · {e.n === 0 ? <em className="vneed">no encontró nada</em> : `${e.n} resultado${e.n === 1 ? '' : 's'}`}</>; break;
    case 'social': body = <>Abrió tu {e.i === 'tiktok' ? 'TikTok' : 'Instagram'}</>; break;
    case 'whatsapp': {
      const ids = (e.p || '').split(',').filter(Boolean);
      body = <>{WA[e.i || ''] || 'Abrió WhatsApp'}{ids.length ? <>: {ids.map((id, i) => <span key={id + i}>{i ? ', ' : ''}{product(id)}</span>)}</> : null}{e.i === 'pedido' && e.n ? <> · <b>REF ${e.n}</b></> : null}</>;
      break;
    }
    default: body = e.t;
  }
  return <li><time suppressHydrationWarning>{clock(e.at)}</time><span>{body}</span></li>;
}

export default function VisitList({ visits, index, serverNow }: { visits: VisitRow[]; index: Index; serverNow: string }) {
  const [now, setNow] = useState(() => Date.parse(serverNow));
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(id);
  }, [serverNow]);

  // Las visitas que llegan mientras miras la página se resaltan un momento
  const seen = useRef<Set<string> | null>(null);
  const fresh = useMemo(() => new Set(seen.current ? visits.filter(v => !seen.current!.has(v.id)).map(v => v.id) : []), [visits]);
  useEffect(() => { seen.current = new Set(visits.map(v => v.id)); }, [visits]);

  if (!visits.length) {
    return (
      <div className="vempty">
        <Icon name="pulse" />
        <p><strong>Todavía no hay visitas.</strong> Apenas alguien entre a la tienda aparecerá aquí, con la hora, desde dónde entró y qué perfumes vio.</p>
      </div>
    );
  }

  return (
    <ol className="vlist">
      {visits.map(v => {
        const live = now - Date.parse(v.lastSeen) < LIVE_MS;
        const where = place(v.city, v.country);
        const phone = /iPhone|Android|iPad|Tablet/.test(v.device);
        const chips = summary(v, index);
        return (
          <li key={v.id} className={`vrow${live ? ' is-live' : ''}${fresh.has(v.id) ? ' is-new' : ''}`}>
            <details>
              <summary>
                <span className="vrow__ico" aria-hidden="true"><Icon name={phone ? 'phone' : 'desktop'} /></span>
                <span className="vrow__main">
                  <span className="vrow__where">
                    {where.flag && <span className="vrow__flag" aria-hidden="true">{where.flag}</span>}
                    {where.text}
                    {live && <span className="vbadge vbadge--live">En la tienda ahora</span>}
                  </span>
                  <span className="vrow__meta">
                    {v.device}{v.browser ? ` · ${v.browser}` : ''} · {v.source === 'Directo' ? 'link directo' : `vino de ${v.source}`}
                    {' · '}{v.times > 1 ? <b className="vrow__back">{v.times}ª visita</b> : 'primera vez'}
                  </span>
                  <span className="vrow__chips">
                    {chips.map(c => <span key={c.text} className={`vchip${c.tone ? ` vchip--${c.tone}` : ''}`}>{c.text}</span>)}
                  </span>
                </span>
                <span className="vrow__time">
                  <strong suppressHydrationWarning>{ago(v.startedAt, now)}</strong>
                  <small suppressHydrationWarning>estuvo {span(v.startedAt, v.lastSeen)}</small>
                </span>
              </summary>
              <ol className="vsteps">
                <li><time suppressHydrationWarning>{clock(v.startedAt)}</time><span>Entró a la tienda{v.source !== 'Directo' ? ` desde ${v.source}` : ''}{v.landing ? <> por el enlace de <Link href={`/admin/editar/${encodeURIComponent(v.landing)}`}>{nameOf(index, v.landing)}</Link></> : null}</span></li>
                {v.events.map((e, i) => <Step key={i} e={e} idx={index} />)}
                <li className="vsteps__end"><time suppressHydrationWarning>{clock(v.lastSeen)}</time><span>{live ? 'Sigue en la tienda' : 'Última actividad'}</span></li>
              </ol>
            </details>
          </li>
        );
      })}
    </ol>
  );
}
