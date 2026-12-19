/**
 * Base de datos de visitas (Postgres).
 * - En Vercel: Neon (DATABASE_URL la pone la integración de Neon).
 * - En la computadora, con LOCAL_PG=1: PGlite (Postgres de prueba en .local-data/pg).
 * Sin ninguna de las dos, las visitas simplemente no se registran.
 */
import path from 'node:path';

type Row = Record<string, unknown>;
type Runner = (text: string, params?: unknown[]) => Promise<Row[]>;

export const dbEnabled = () => Boolean(process.env.DATABASE_URL) || process.env.LOCAL_PG === '1';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS visits (
    id text PRIMARY KEY,
    visitor text NOT NULL,
    started_at timestamptz NOT NULL DEFAULT now(),
    last_seen timestamptz NOT NULL DEFAULT now(),
    city text, country text,
    device text, browser text,
    source text NOT NULL DEFAULT 'Directo',
    landing text,
    is_return boolean NOT NULL DEFAULT false,
    ip_hash text,
    events integer NOT NULL DEFAULT 0
  )`,
  'CREATE INDEX IF NOT EXISTS visits_started_idx ON visits (started_at DESC)',
  'CREATE INDEX IF NOT EXISTS visits_last_seen_idx ON visits (last_seen DESC)',
  'CREATE INDEX IF NOT EXISTS visits_visitor_idx ON visits (visitor)',
  'CREATE INDEX IF NOT EXISTS visits_ip_idx ON visits (ip_hash, started_at)',
  `CREATE TABLE IF NOT EXISTS visit_events (
    id bigserial PRIMARY KEY,
    visit_id text NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    at timestamptz NOT NULL DEFAULT now(),
    type text NOT NULL,
    product text,
    info text,
    n integer
  )`,
  'CREATE INDEX IF NOT EXISTS visit_events_visit_idx ON visit_events (visit_id, at)',
  'CREATE INDEX IF NOT EXISTS visit_events_at_idx ON visit_events (at DESC, type)'
];

async function connect(): Promise<Runner> {
  let run: Runner;
  if (process.env.DATABASE_URL) {
    const { neon } = await import('@neondatabase/serverless');
    const sql = neon(process.env.DATABASE_URL);
    run = (text, params = []) => sql.query(text, params) as Promise<Row[]>;
  } else {
    // Solo para pruebas en la computadora; nunca se incluye en Vercel
    const mod = '@electric-sql/pglite';
    const { PGlite } = await import(/* webpackIgnore: true */ mod);
    const dir = path.join(process.cwd(), '.local-data', 'pg');
    (await import('node:fs')).mkdirSync(dir, { recursive: true });
    const db = new PGlite(dir);
    run = async (text, params = []) => (await db.query(text, params)).rows as Row[];
  }
  // Las tablas se crean solas la primera vez
  const [found] = await run(`SELECT to_regclass('public.visit_events') IS NOT NULL AS ok`);
  if (!found?.ok) for (const stmt of SCHEMA) await run(stmt);
  console.info(`[visitas] base de datos conectada${found?.ok ? '' : ' · tablas creadas'}`);
  return run;
}

let ready: Promise<Runner> | null = null;

/** Ejecuta una consulta con parámetros ($1, $2…) y devuelve las filas */
export async function query<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  if (!ready) ready = connect().catch(e => { ready = null; throw e; });
  const run = await ready;
  return (await run(text, params)) as T[];
}
