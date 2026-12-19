/** Columnas de visitas por hora (hoy), día, semana o mes. Toca o pasa el dedo/ratón por una columna para ver el número. */
import type { Unit } from '@/lib/visits';

type Point = { label: string; full: string; visits: number };
const HEAD: Record<Unit, string> = { hour: 'Hora', day: 'Día', week: 'Semana', month: 'Mes' };

function niceTop(max: number) {
  if (max <= 4) return 4;
  const raw = max / 2;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * pow).find(s => s >= raw) || raw;
  return step * 2;
}

const plural = (n: number) => `${n} ${n === 1 ? 'visita' : 'visitas'}`;

export default function VisitChart({ data, unit }: { data: Point[]; unit: Unit }) {
  const max = Math.max(0, ...data.map(d => d.visits));
  const top = niceTop(max);
  const ticks = [top, top / 2, 0];
  const maxIdx = data.findIndex(d => d.visits === max && max > 0);
  const last = data.length - 1;
  const every = data.length <= 10 ? 1 : data.length <= 16 ? 2 : unit === 'hour' ? 3 : unit === 'week' ? 4 : 5;

  return (
    <figure className="vchart">
      <div className="vchart__plot">
        <div className="vchart__grid" aria-hidden="true">
          {ticks.map(t => <span key={t}><em>{t}</em></span>)}
        </div>
        <div className="vchart__cols" role="list">
          {data.map((d, i) => {
            const showLabel = (i === maxIdx || (i === last && d.visits > 0)) && d.visits > 0;
            return (
              <div key={d.full} className={`vchart__slot${i === last ? ' is-now' : ''}`} tabIndex={0} role="listitem" aria-label={`${d.full}: ${plural(d.visits)}`}>
                {d.visits > 0 && (
                  <span className="vchart__bar" style={{ height: `${(d.visits / top) * 100}%` }}>
                    {showLabel && <b className="vchart__val">{d.visits}</b>}
                  </span>
                )}
                <span className="vchart__tip" aria-hidden="true"><strong>{plural(d.visits)}</strong>{d.full}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="vchart__x" aria-hidden="true">
        {data.map((d, i) => <span key={d.full}>{i % every === 0 || i === last ? d.label : ''}</span>)}
      </div>
      <details className="vchart__table">
        <summary>Ver como tabla</summary>
        <table>
          <thead><tr><th>{HEAD[unit]}</th><th>Visitas</th></tr></thead>
          <tbody>{data.map(d => <tr key={d.full}><td>{d.full}</td><td>{d.visits}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}
