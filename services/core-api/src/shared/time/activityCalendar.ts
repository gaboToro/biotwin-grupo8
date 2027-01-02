// Fechas como texto YYYY-MM-DD: se ordenan bien y no dependen de la zona del servidor
const DAY_MS = 24 * 60 * 60 * 1000;

const ecuadorDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Guayaquil',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const toUtc = (date: string) => new Date(`${date}T00:00:00Z`);
const toDate = (value: Date) => value.toISOString().slice(0, 10);

export function todayInEcuador(now: Date): string {
  const parts = Object.fromEntries(
    ecuadorDate.formatToParts(now).map(({ type, value }) => [type, value])
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

// Rechaza fechas que no existen, como 2026-02-30
export function isCalendarDate(value: string): boolean {
  const date = toUtc(value);
  return !Number.isNaN(date.getTime()) && toDate(date) === value;
}

export function addDays(date: string, days: number): string {
  return toDate(new Date(toUtc(date).getTime() + days * DAY_MS));
}

export type WeekDates = [string, string, string, string, string, string, string];

// De lunes a domingo
export function weekDatesOf(date: string): WeekDates {
  const daysSinceMonday = (toUtc(date).getUTCDay() + 6) % 7;
  const day = (offset: number) => addDays(date, offset - daysSinceMonday);
  return [day(0), day(1), day(2), day(3), day(4), day(5), day(6)];
}
