/** Fechas y horas en hora de Venezuela, para el panel (sirve en servidor y navegador) */
export const TZ = 'America/Caracas';

const time = new Intl.DateTimeFormat('es-VE', { hour: 'numeric', minute: '2-digit', timeZone: TZ });
const day = new Intl.DateTimeFormat('es-VE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: TZ });
const key = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: TZ });

export const clock = (iso: string) => time.format(new Date(iso));

/** "ahora mismo", "hace 4 min", "hace 2 h" */
export function ago(iso: string, now: number) {
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (s < 45) return 'ahora mismo';
  if (s < 3600) return `hace ${Math.max(1, Math.round(s / 60))} min`;
  if (s < 6 * 3600) return `hace ${Math.floor(s / 3600)} h`;
  return when(iso, now);
}

/** "hoy, 3:40 p. m.", "ayer, 9:05 a. m." o "lun, 3 nov, 3:40 p. m." */
export function when(iso: string, now: number) {
  const d = new Date(iso);
  const k = key.format(d);
  if (k === key.format(new Date(now))) return `hoy, ${time.format(d)}`;
  if (k === key.format(new Date(now - 864e5))) return `ayer, ${time.format(d)}`;
  return `${day.format(d)}, ${time.format(d)}`;
}

/** "4 min", "1 h 10 min" */
export function span(fromIso: string, toIso: string) {
  const m = Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 60000);
  if (m < 1) return 'menos de 1 min';
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

const regions = (() => { try { return new Intl.DisplayNames(['es'], { type: 'region' }); } catch { return null; } })();

export function place(city: string | null, country: string | null) {
  const c = country && /^[A-Z]{2}$/.test(country) ? (regions?.of(country) || country) : '';
  const flag = country && /^[A-Z]{2}$/.test(country)
    ? String.fromCodePoint(...[...country].map(ch => 0x1f1a5 + ch.charCodeAt(0)))
    : '';
  const text = [city, c].filter(Boolean).join(', ');
  return { text: text || 'Ubicación desconocida', flag };
}
