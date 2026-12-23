import { countDaysAhead, formatRelativeDay } from './format-date';
import { localize } from './localize';

export function formatDayOn(
  date: string,
  today: string,
  locale: string
): string {
  return (
    formatRelativeDay(countDaysAhead(date, today), locale) ??
    readWeekday('weekdaysOn', date)
  );
}

export function formatDayUntil(date: string): string {
  return readWeekday('weekdaysUntil', date);
}

function readWeekday(
  key: 'weekdaysOn' | 'weekdaysUntil',
  date: string
): string {
  const weekdaysFromSunday = localize(key).split('|');

  return weekdaysFromSunday[new Date(`${date}T00:00:00Z`).getUTCDay()];
}
