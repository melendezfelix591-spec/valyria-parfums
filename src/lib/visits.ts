/**
 * Visitas a la tienda: qué se guarda cuando alguien entra y las cuentas que ve el panel.
 * No se guarda la IP ni datos personales: solo ciudad/país aproximados, tipo de teléfono y de dónde vino.
 */
import { createHash } from 'node:crypto';
import { query } from './db';

export const TZ = 'America/Caracas';

export const EVENT_TYPES = ['start', 'ping', 'product', 'cart', 'whatsapp', 'quiz', 'search', 'social'] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export type TrackInput = {
  t: EventType;
  vid: string; // este teléfono/computadora (se guarda en el navegador)
  sid: string; // esta visita (cambia tras 30 min sin actividad)
  ref?: string; // sitio del que vino (solo el dominio)
  utm?: string; // ?utm_source= del enlace
  land?: string; // perfume con el que llegó (enlace /#p=…)
  p?: string; // perfume(s)
  i?: string; // detalle: tipo de mensaje de WhatsApp, texto buscado, red social…
  n?: number; // número: total del pedido, cantidad, resultados de la búsqueda
};

const ID = /^[a-z0-9]{8,32}$/i;
const clip = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Valida lo que manda el navegador; devuelve null si no sirve */
export function parseTrack(body: unknown): TrackInput | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const t = b.t as EventType;
  if (!EVENT_TYPES.includes(t) || !ID.test(String(b.vid)) || !ID.test(String(b.sid))) return null;
  const n = Number(b.n);
  return {
    t, vid: String(b.vid), sid: String(b.sid),
    ref: clip(b.ref, 120).toLowerCase(),
    utm: clip(b.utm, 40).toLowerCase(),
    land: clip(b.land, 90).replace(/[^a-z0-9-]/g, ''),
    p: clip(b.p, 400).replace(/[^a-z0-9,-]/g, ''),
    i: clip(b.i, 80).replace(/\s+/g, ' '),
    n: Number.isFinite(n) ? Math.max(-1, Math.min(1_000_000, Math.round(n))) : undefined
  };
}

const BOTS = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|vercel|curl|wget|python|axios|node-fetch/i;
export const isBot = (ua: string) => !ua || BOTS.test(ua);

/** Teléfono o computadora, a partir del navegador */
export function deviceOf(ua: string) {
  if (/iPhone|iPod/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua)) return 'iPad';
  if (/Android/.test(ua)) {
    const tablet = !/Mobile/.test(ua);
    const brand =
      /SM-|Samsung|Galaxy/i.test(ua) ? 'Samsung'
      : /Redmi|Xiaomi|POCO|\bMi \d/i.test(ua) ? 'Xiaomi'
      : /moto|Motorola|XT\d{4}/i.test(ua) ? 'Motorola'
      : /Infinix/i.test(ua) ? 'Infinix'
      : /TECNO/i.test(ua) ? 'Tecno'
      : /HUAWEI|Honor/i.test(ua) ? 'Huawei'
      : /Pixel/i.test(ua) ? 'Pixel'
      : '';
    return tablet ? `Tablet Android${brand ? ' ' + brand : ''}` : brand ? `${brand} (Android)` : 'Android';
  }
  if (/Windows/.test(ua)) return 'Computadora Windows';
  if (/Macintosh/.test(ua)) return 'Mac';
  if (/CrOS/.test(ua)) return 'Chromebook';
  if (/Linux/.test(ua)) return 'Computadora Linux';
  return 'Otro';
}

export function browserOf(ua: string) {
  if (/Instagram/i.test(ua)) return 'app de Instagram';
  if (/musical_ly|TikTok|BytedanceWebview|trill_/i.test(ua)) return 'app de TikTok';
  if (/FBAN|FBAV|FB_IAB/.test(ua)) return 'app de Facebook';
  if (/SamsungBrowser/.test(ua)) return 'Samsung Internet';
  if (/OPR\/|Opera/.test(ua)) return 'Opera';
  if (/Edg(e|A|iOS)?\//.test(ua)) return 'Edge';
  if (/FxiOS|Firefox/.test(ua)) return 'Firefox';
  if (/CriOS|Chrome/.test(ua)) return 'Chrome';
  if (/Safari/.test(ua)) return 'Safari';
  return 'Navegador';
}

/** De dónde vino: enlace con ?utm_source, app desde la que se abrió o sitio anterior */
export function sourceOf(ref: string, utm: string, ua: string, host: string) {
  const u = utm.toLowerCase();
  if (u) {
    if (/^(ig|insta)/.test(u)) return 'Instagram';
    if (/^(tt|tik)/.test(u)) return 'TikTok';
    if (/^(wa|whats)/.test(u)) return 'WhatsApp';
    if (/^(fb|face)/.test(u)) return 'Facebook';
    if (/google/.test(u)) return 'Google';
  }
  if (/Instagram/i.test(ua)) return 'Instagram';
  if (/musical_ly|TikTok|BytedanceWebview|trill_/i.test(ua)) return 'TikTok';
  if (/FBAN|FBAV|FB_IAB/.test(ua)) return 'Facebook';
  const r = ref.replace(/^www\./, '');
  if (r && r !== host.replace(/^www\./, '')) {
    if (/instagram/.test(r)) return 'Instagram';
    if (/tiktok/.test(r)) return 'TikTok';
    if (/whatsapp|wa\.me/.test(r)) return 'WhatsApp';
    if (/facebook|fb\.com|fb\.me/.test(r)) return 'Facebook';
    if (/(^|\.)google\./.test(r)) return 'Google';
    if (/bing\.|yahoo\.|duckduckgo|ecosia/.test(r)) return 'Otro buscador';
    if (/(^|\.)(t\.co|twitter\.com|x\.com)$/.test(r)) return 'X (Twitter)';
    if (/youtube|youtu\.be/.test(r)) return 'YouTube';
    if (!/vercel\.app$|localhost/.test(r)) return r.slice(0, 40);
  }
  if (u) return u.slice(0, 30);
  return 'Directo';
}

function ipHash(headers: Headers) {
  const ip = (headers.get('x-forwarded-for') || '').split(',')[0].trim() || headers.get('x-real-ip') || '';
  if (!ip) return null;
  return createHash('sha256').update(`${ip}|${process.env.SESSION_SECRET || 'valyria'}`).digest('hex').slice(0, 20);
}

function cityOf(headers: Headers) {
  try { return decodeURIComponent(headers.get('x-vercel-ip-city') || '') || null; } catch { return null; }
}

/** Registra una visita (o algo que hizo durante la visita) en una sola consulta */
export async function recordEvent(e: TrackInput, headers: Headers) {
  const ua = headers.get('user-agent') || '';
  const host = (headers.get('host') || '').split(':')[0];
  const silent = e.t === 'start' || e.t === 'ping'; // no son acciones: solo marcan que sigue en la página
  await query(
    `WITH v AS (
       INSERT INTO visits (id, visitor, city, country, device, browser, source, landing, is_return, ip_hash, events)
       SELECT $1::text, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text, NULLIF($8::text, ''),
              EXISTS (SELECT 1 FROM visits WHERE visitor = $2::text AND id <> $1::text),
              $9::text, CASE WHEN $10::boolean THEN 0 ELSE 1 END
       WHERE EXISTS (SELECT 1 FROM visits WHERE id = $1::text)
          OR (SELECT count(*) FROM visits WHERE ip_hash = $9::text AND started_at > now() - interval '1 hour') < 60
       ON CONFLICT (id) DO UPDATE
         SET last_seen = now(), events = visits.events + CASE WHEN $10::boolean THEN 0 ELSE 1 END
         WHERE visits.visitor = $2::text
       RETURNING id, events
     )
     INSERT INTO visit_events (visit_id, type, product, info, n)
     SELECT id, $11::text, NULLIF($12::text, ''), NULLIF($13::text, ''), $14::integer FROM v
     WHERE NOT $10::boolean AND events <= 400`,
    [
      e.sid, e.vid, cityOf(headers), headers.get('x-vercel-ip-country') || null,
      deviceOf(ua), browserOf(ua), sourceOf(e.ref || '', e.utm || '', ua, host), e.land || '',
      ipHash(headers), silent, e.t, e.p || '', e.i || '', e.n ?? null
    ]
  );
  // Las visitas no se borran: el panel puede mostrarlas "desde siempre"
}

/* ---------- Lo que ve el panel ---------- */

export type VisitEvent = { t: EventType; p: string | null; i: string | null; n: number | null; at: string };
export type VisitRow = {
  id: string; startedAt: string; lastSeen: string;
  city: string | null; country: string | null; device: string; browser: string; source: string;
  landing: string | null; isReturn: boolean; times: number; events: VisitEvent[];
};
/** Períodos del panel: los de días cuentan desde la medianoche; los de meses, desde el mismo día de hace N meses */
export const PERIODS = [
  { key: 'hoy', label: 'Hoy', days: 1 },
  { key: '7d', label: '7 días', days: 7 },
  { key: '30d', label: '30 días', days: 30 },
  { key: '3m', label: '3 meses', months: 3 },
  { key: '6m', label: '6 meses', months: 6 },
  { key: '12m', label: '12 meses', months: 12 },
  { key: 'todo', label: 'Desde siempre' }
] as const satisfies readonly { key: string; label: string; days?: number; months?: number }[];
export type Period = (typeof PERIODS)[number];
export type PeriodKey = Period['key'];

/** Cada columna del gráfico: una hora (hoy), un día (hasta 31 días), una semana (hasta ~6 meses) o un mes */
export type Unit = 'hour' | 'day' | 'week' | 'month';

export type Dashboard = {
  now: string;
  period: PeriodKey;
  unit: Unit;
  start: string; // primer día del período (YYYY-MM-DD, hora de Venezuela)
  first: string | null; // día de la primera visita registrada
  stats: { live: number; visits: number; people: number; orders: number; carts: number };
  series: { label: string; full: string; visits: number }[];
  sources: { name: string; n: number }[];
  devices: { name: string; n: number }[];
  products: { id: string; views: number; carts: number }[];
  searches: { q: string; n: number; results: number | null }[];
  recent: VisitRow[];
};

const iso = (v: unknown) => new Date(v as string).toISOString();
// Medianoche (hora de Venezuela) del primer día del período, que llega como $1 (YYYY-MM-DD)
const SINCE = `(($1::date)::timestamp AT TIME ZONE '${TZ}')`;
const TODAY = `date_trunc('day', now() AT TIME ZONE '${TZ}')`;
export const LIVE_MINUTES = 3;

export async function getLiveCount() {
  const [r] = await query<{ n: number }>(`SELECT count(*)::int AS n FROM visits WHERE last_seen > now() - interval '${LIVE_MINUTES} minutes'`);
  return r?.n || 0;
}

const dayMs = 864e5;
const utcDay = (k: string) => new Date(`${k}T12:00:00Z`);
const daysBetween = (a: string, b: string) => Math.round((utcDay(b).getTime() - utcDay(a).getTime()) / dayMs);

const fmtDay = new Intl.DateTimeFormat('es-VE', { weekday: 'short', day: 'numeric', timeZone: 'UTC' });
const fmtFull = new Intl.DateTimeFormat('es-VE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const fmtDayMonth = new Intl.DateTimeFormat('es-VE', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const fmtMonth = new Intl.DateTimeFormat('es-VE', { month: 'long', timeZone: 'UTC' });
const fmtMonthShort = new Intl.DateTimeFormat('es-VE', { month: 'short', timeZone: 'UTC' });
const clean = (s: string) => s.replace(/\./g, '');
const shortMonth = (d: Date) => clean(fmtMonthShort.format(d)).slice(0, 3);

/** "3 de noviembre de 2026" */
export function longDate(k: string) {
  const d = utcDay(k);
  return `${d.getUTCDate()} de ${fmtMonth.format(d)} de ${d.getUTCFullYear()}`;
}

/** Nombre de cada columna (debajo) y su texto completo (al tocarla) */
function labelOf(unit: Unit, k: string, e: string, today: string, i: number, last: boolean) {
  if (unit === 'hour') {
    const h = Number(k.slice(11, 13));
    const label = `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
    return { label, full: `${label} a ${((h + 1) % 12) || 12}${h + 1 < 12 || h + 1 === 24 ? 'am' : 'pm'}` };
  }
  const d = utcDay(k.slice(0, 10));
  if (unit === 'day') return { label: clean(fmtDay.format(d)), full: fmtFull.format(d) };
  const end = utcDay(e);
  if (unit === 'week') {
    const label = `${d.getUTCDate()} ${shortMonth(d)}`;
    const sameMonth = d.getUTCMonth() === end.getUTCMonth();
    const full = k.slice(0, 10) === e ? `El ${d.getUTCDate()} de ${fmtMonth.format(d)}`
      : sameMonth ? `Del ${d.getUTCDate()} al ${end.getUTCDate()} de ${fmtMonth.format(d)}`
      : `Del ${d.getUTCDate()} de ${fmtMonth.format(d)} al ${end.getUTCDate()} de ${fmtMonth.format(end)}`;
    return { label, full: e === today ? `${full} (hasta hoy)` : full };
  }
  // mes: el año se pone en la primera columna, en la última y en cada enero
  const year = String(d.getUTCFullYear());
  const label = `${shortMonth(d)}${i === 0 || last || d.getUTCMonth() === 0 ? ` '${year.slice(2)}` : ''}`;
  const name = fmtMonth.format(d);
  let full = `${name[0].toUpperCase()}${name.slice(1)} de ${year}`;
  if (d.getUTCDate() > 1) full += `, desde el ${d.getUTCDate()}`;
  if (e === today) full += ' (hasta hoy)';
  return { label, full };
}

export async function getDashboard(key: PeriodKey, limit: number): Promise<Dashboard> {
  const period: Period = PERIODS.find(p => p.key === key) || PERIODS[1];
  const startSql = 'days' in period ? `${TODAY} - make_interval(days => ${period.days - 1})`
    : 'months' in period ? `${TODAY} - make_interval(months => ${period.months}) + interval '1 day'`
    : `COALESCE(date_trunc('day', (SELECT min(started_at) FROM visits) AT TIME ZONE '${TZ}'), ${TODAY})`;
  const [range] = await query<{ start: string; today: string; first: string | null }>(
    `SELECT to_char(${startSql}, 'YYYY-MM-DD') AS start, to_char(${TODAY}, 'YYYY-MM-DD') AS today,
            (SELECT to_char(min(started_at) AT TIME ZONE '${TZ}', 'YYYY-MM-DD') FROM visits) AS first`
  );
  const { start, today } = range;
  const span = daysBetween(start, today) + 1;
  const unit: Unit = period.key === 'hoy' ? 'hour' : span <= 31 ? 'day' : span <= 200 ? 'week' : 'month';
  const step = `interval '1 ${unit}'`;

  const [stats, series, sources, devices, products, searches, recent] = await Promise.all([
    query<Dashboard['stats']>(
      `SELECT
         (SELECT count(*)::int FROM visits WHERE last_seen > now() - interval '${LIVE_MINUTES} minutes') AS live,
         (SELECT count(*)::int FROM visits WHERE started_at >= ${SINCE}) AS visits,
         (SELECT count(DISTINCT visitor)::int FROM visits WHERE started_at >= ${SINCE}) AS people,
         (SELECT count(DISTINCT visit_id)::int FROM visit_events
            WHERE at >= ${SINCE} AND type = 'whatsapp' AND info IN ('pedido', 'comprar', 'apartar', 'test')) AS orders,
         (SELECT count(DISTINCT visit_id)::int FROM visit_events WHERE at >= ${SINCE} AND type = 'cart') AS carts`,
      [start]
    ),
    // Una fila por columna; la primera empieza el día que empieza el período y la última llega hasta hoy
    query<{ k: string; e: string; visits: number }>(
      `WITH s AS (SELECT ($1::date)::timestamp AS since, now() AT TIME ZONE '${TZ}' AS nowl)
       SELECT to_char(GREATEST(b, s.since), 'YYYY-MM-DD HH24') AS k,
              to_char(LEAST(b + ${step}, date_trunc('day', s.nowl) + interval '1 day') - interval '1 day', 'YYYY-MM-DD') AS e,
              count(v.id)::int AS visits
       FROM s
       CROSS JOIN LATERAL generate_series(date_trunc('${unit}', s.since), date_trunc('${unit}', s.nowl), ${step}) AS b
       LEFT JOIN visits v ON v.started_at >= (GREATEST(b, s.since) AT TIME ZONE '${TZ}') AND v.started_at < ((b + ${step}) AT TIME ZONE '${TZ}')
       GROUP BY b, s.since, s.nowl ORDER BY b`,
      [start]
    ),
    query<{ name: string; n: number }>(
      `SELECT source AS name, count(*)::int AS n FROM visits WHERE started_at >= ${SINCE} GROUP BY source ORDER BY n DESC, name LIMIT 8`, [start]),
    query<{ name: string; n: number }>(
      `SELECT CASE WHEN device = 'iPhone' THEN 'iPhone'
                   WHEN device LIKE '%Android%' AND device NOT LIKE 'Tablet%' THEN 'Android'
                   WHEN device LIKE 'Tablet%' OR device = 'iPad' THEN 'Tablet'
                   ELSE 'Computadora' END AS name, count(*)::int AS n
       FROM visits WHERE started_at >= ${SINCE} GROUP BY 1 ORDER BY n DESC`, [start]),
    query<{ id: string; views: number; carts: number }>(
      `SELECT product AS id,
              count(DISTINCT visit_id) FILTER (WHERE type = 'product')::int AS views,
              count(DISTINCT visit_id) FILTER (WHERE type = 'cart')::int AS carts
       FROM visit_events WHERE at >= ${SINCE} AND type IN ('product', 'cart') AND product IS NOT NULL
       GROUP BY product ORDER BY views DESC, carts DESC LIMIT 8`, [start]),
    query<{ q: string; n: number; results: number | null }>(
      `SELECT lower(info) AS q, count(DISTINCT visit_id)::int AS n, min(n)::int AS results
       FROM visit_events WHERE at >= ${SINCE} AND type = 'search' AND info IS NOT NULL
       GROUP BY lower(info) ORDER BY n DESC, max(at) DESC LIMIT 12`, [start]),
    query<Record<string, unknown>>(
      `SELECT v.id, v.started_at, v.last_seen, v.city, v.country, v.device, v.browser, v.source, v.landing, v.is_return,
              (SELECT count(*)::int FROM visits w WHERE w.visitor = v.visitor AND w.started_at <= v.started_at) AS times,
              COALESCE((SELECT json_agg(json_build_object('t', e.type, 'p', e.product, 'i', e.info, 'n', e.n, 'at', e.at) ORDER BY e.at)
                        FROM (SELECT * FROM visit_events WHERE visit_id = v.id ORDER BY at LIMIT 80) e), '[]'::json) AS events
       FROM visits v ORDER BY v.started_at DESC LIMIT $1::int`, [limit])
  ]);

  return {
    now: new Date().toISOString(),
    period: period.key,
    unit,
    start,
    first: range.first || null,
    stats: stats[0] || { live: 0, visits: 0, people: 0, orders: 0, carts: 0 },
    series: series.map((r, i) => ({ ...labelOf(unit, r.k, r.e, today, i, i === series.length - 1), visits: r.visits })),
    sources,
    devices,
    products,
    searches,
    recent: recent.map(r => ({
      id: String(r.id),
      startedAt: iso(r.started_at),
      lastSeen: iso(r.last_seen),
      city: (r.city as string) || null,
      country: (r.country as string) || null,
      device: String(r.device || 'Otro'),
      browser: String(r.browser || ''),
      source: String(r.source || 'Directo'),
      landing: (r.landing as string) || null,
      isReturn: Boolean(r.is_return),
      times: Number(r.times) || 1,
      events: ((typeof r.events === 'string' ? JSON.parse(r.events) : r.events) as VisitEvent[]).map(e => ({ ...e, at: iso(e.at) }))
    }))
  };
}
