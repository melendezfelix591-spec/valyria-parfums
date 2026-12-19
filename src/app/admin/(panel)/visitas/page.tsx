import Link from 'next/link';
import { getProductIndex, type ProductRef } from '@/lib/catalog';
import { dbEnabled } from '@/lib/db';
import { PERIODS, getDashboard, longDate, type Dashboard, type PeriodKey } from '@/lib/visits';
import LiveRefresh from '@/components/admin/visits/LiveRefresh';
import VisitChart from '@/components/admin/visits/VisitChart';
import VisitList from '@/components/admin/visits/VisitList';

export const metadata = { title: 'Visitas' };

// Enlaces viejos (?dias=1, 7 o 30) siguen funcionando
const LEGACY: Record<string, PeriodKey> = { '1': 'hoy', '7': '7d', '30': '30d' };
const UNIT_WORD = { hour: 'hora', day: 'día', week: 'semana', month: 'mes' } as const;

const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

function Bars({ rows, total }: { rows: { name: string; n: number }[]; total: number }) {
  if (!rows.length) return <p className="ahint">Sin datos en este período.</p>;
  const max = Math.max(...rows.map(r => r.n));
  return (
    <ul className="vbars">
      {rows.map(r => (
        <li key={r.name}>
          <span className="vbars__name">{r.name === 'Directo' ? 'Link directo' : r.name}</span>
          <span className="vbars__num">{r.n} <small>{pct(r.n, total)}%</small></span>
          <span className="vbars__track" aria-hidden="true"><span style={{ width: `${(r.n / max) * 100}%` }} /></span>
        </li>
      ))}
    </ul>
  );
}

export default async function VisitsPage({ searchParams }: { searchParams: Promise<{ periodo?: string; dias?: string; mas?: string }> }) {
  const sp = await searchParams;
  const period = PERIODS.find(p => p.key === sp.periodo) || PERIODS.find(p => p.key === LEGACY[sp.dias || '']) || PERIODS[1];
  const limit = sp.mas ? 150 : 40;
  const qs = (k: PeriodKey, more = Boolean(sp.mas)) => `/admin/visitas?periodo=${k}${more ? '&mas=1' : ''}`;

  let data: Dashboard | null = null;
  let index: Record<string, ProductRef> = {};
  let failed = false;
  if (dbEnabled()) {
    try {
      [data, index] = await Promise.all([getDashboard(period.key, limit), getProductIndex()]);
    } catch (err) {
      failed = true;
      console.error('[visitas] no se pudo leer el panel', err instanceof Error ? err.message : err);
    }
  }

  return (
    <>
      <div className="ahead">
        <div>
          <h1>Visitas</h1>
          <p>Quién entra a la tienda, de dónde viene y qué perfumes mira.</p>
        </div>
        <div className="vhead__side">
          {data && <LiveRefresh />}
          <nav className="chips vperiods" aria-label="Período">
            {PERIODS.map(p => (
              <Link key={p.key} href={qs(p.key)} className={`chip${p.key === period.key ? ' is-active' : ''}`} aria-current={p.key === period.key ? 'page' : undefined} scroll={false}>{p.label}</Link>
            ))}
          </nav>
        </div>
      </div>

      {!data ? (
        <div className="acard">
          <h2>{failed ? 'No se pudieron cargar las visitas' : 'Falta conectar la base de datos'}</h2>
          <p className="ahint">{failed
            ? 'Intenta de nuevo en un momento. Si sigue pasando, la base de datos de visitas (Neon) puede estar en pausa.'
            : 'Las visitas se guardan en la base de datos Neon del proyecto en Vercel.'}</p>
        </div>
      ) : (
        <>
          <div className="astats vstats">
            <div className={data.stats.live ? 'is-live' : ''}>
              <strong>{data.stats.live}</strong>
              <span>{data.stats.live === 1 ? 'Persona en la tienda ahora' : 'Personas en la tienda ahora'}</span>
            </div>
            <div><strong>{data.stats.visits}</strong><span>Visitas · {period.key === 'hoy' ? 'hoy' : period.key === 'todo' ? 'desde siempre' : `últimos ${period.label}`}</span></div>
            <div><strong>{data.stats.people}</strong><span>Personas distintas</span></div>
            <div><strong>{data.stats.orders}</strong><span>Quisieron comprar por WhatsApp</span></div>
          </div>

          <section className="acard vcard">
            <div className="vcard__head">
              <h2>{data.unit === 'hour' ? 'Visitas de hoy por hora'
                : `Visitas por ${UNIT_WORD[data.unit]}\u00a0· ${period.key === 'todo' ? `desde el ${longDate(data.start)}` : `últimos ${period.label}`}`}</h2>
              <p className="ahint">Toca una columna para ver el número.</p>
            </div>
            {period.key === 'todo' && data.first ? (
              <p className="ahint vfrom">Desde el primer día en que se empezaron a contar las visitas.</p>
            ) : data.first && data.first > data.start ? (
              <p className="ahint vfrom">Las visitas se empezaron a contar el {longDate(data.first)}: antes de ese día no hay datos.</p>
            ) : null}
            <VisitChart data={data.series} unit={data.unit} />
          </section>

          <div className="vgrid">
            <section className="acard">
              <h2>De dónde vienen</h2>
              <Bars rows={data.sources} total={data.stats.visits} />
              <p className="ahint">“Link directo” es cuando escriben la dirección o tocan el link desde WhatsApp u otra app que no dice de dónde viene. Para saber qué publicación trae más gente, agrega <b>?utm_source=instagram</b> o <b>?utm_source=tiktok</b> al link que compartes.</p>
            </section>
            <section className="acard">
              <h2>Desde qué equipo</h2>
              <Bars rows={data.devices} total={data.stats.visits} />
            </section>
          </div>

          <div className="vgrid">
            <section className="acard">
              <h2>Perfumes más vistos</h2>
              {data.products.length ? (
                <ol className="vtop">
                  {data.products.map((p, i) => {
                    const ref = index[p.id];
                    return (
                      <li key={p.id}>
                        <span className="vtop__n">{i + 1}</span>
                        <Link href={`/admin/editar/${encodeURIComponent(p.id)}`} className="vtop__img">{ref ? <img src={ref.img} alt="" loading="lazy" /> : null}</Link>
                        <span className="vtop__name">
                          <small>{ref?.brand || ''}</small>
                          <Link href={`/admin/editar/${encodeURIComponent(p.id)}`}>{ref ? `${ref.name}${ref.size ? ' ' + ref.size : ''}` : 'Perfume eliminado'}</Link>
                        </span>
                        <span className="vtop__num">
                          <b>{p.views}</b> {p.views === 1 ? 'lo vio' : 'lo vieron'}
                          {p.carts > 0 && <small>{p.carts} al carrito</small>}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              ) : <p className="ahint">Todavía nadie ha abierto un perfume en este período.</p>}
            </section>
            <section className="acard">
              <h2>Lo que buscaron</h2>
              {data.searches.length ? (
                <ul className="vsearch">
                  {data.searches.map(s => (
                    <li key={s.q}>
                      <span>“{s.q}”</span>
                      {s.results === 0 && <span className="vbadge vbadge--need">No lo tienes</span>}
                      <small>{s.n} {s.n === 1 ? 'vez' : 'veces'}</small>
                    </li>
                  ))}
                </ul>
              ) : <p className="ahint">Nadie ha usado el buscador en este período.</p>}
              <p className="ahint">Lo marcado con “No lo tienes” lo buscaron y no salió nada: puede ser buena idea traerlo.</p>
            </section>
          </div>

          <section className="vrecent">
            <div className="vcard__head">
              <h2>Últimas visitas</h2>
              <p className="ahint">Toca una visita para ver todo lo que hizo, paso a paso.</p>
            </div>
            <VisitList visits={data.recent} index={index} serverNow={data.now} />
            {!sp.mas && data.recent.length >= limit && (
              <Link className="btn btn--ghost btn--sm vmore" href={qs(period.key, true)} scroll={false}>Ver más visitas</Link>
            )}
          </section>

          <p className="ahint vnote">Tus propias visitas no se cuentan desde un teléfono o computadora donde hayas entrado al panel. No se guarda la IP ni datos personales; la ciudad es aproximada. Las visitas quedan guardadas para siempre.</p>
        </>
      )}
    </>
  );
}
