import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatDayOn, formatDayUntil } from '../utils/day-phrase';

type Messages = Record<string, { message: string }>;

const LOCALES_DIR = resolve(import.meta.dirname, '../../public/_locales');
const LOCALES = readdirSync(LOCALES_DIR);

const readMessages = (locale: string): Messages =>
  JSON.parse(readFileSync(`${LOCALES_DIR}/${locale}/messages.json`, 'utf8'));

const stubMessages = (locale: string) => {
  const messages = readMessages(locale);

  vi.stubGlobal('chrome', {
    i18n: { getMessage: (key: string) => messages[key].message }
  });
};

describe('day-phrase', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('should name today and tomorrow', () => {
    stubMessages('hr');

    expect(formatDayOn('2026-12-23', '2026-12-23', 'hr')).toBe('danas');
    expect(formatDayOn('2026-12-24', '2026-12-23', 'hr')).toBe('sutra');
  });

  it.each([
    ['hr', 'u subotu', 'subote'],
    ['en', 'on Saturday', 'Saturday'],
    ['de', 'am Samstag', 'Samstag'],
    ['sl', 'v soboto', 'sobote'],
    ['hu', 'szombaton', 'szombatig']
  ])('should inflect a later weekday in %s', (locale, dayOn, dayUntil) => {
    stubMessages(locale);

    expect(formatDayOn('2026-12-26', '2026-12-23', locale)).toBe(dayOn);
    expect(formatDayUntil('2026-12-26')).toBe(dayUntil);
  });

  it.each(LOCALES)('should have every message in %s', locale => {
    const messages = readMessages(locale);

    expect(Object.keys(messages).sort()).toEqual(
      Object.keys(readMessages('hr')).sort()
    );
    expect(messages.weekdaysOn.message.split('|')).toHaveLength(7);
    expect(messages.weekdaysUntil.message.split('|')).toHaveLength(7);
  });
});
