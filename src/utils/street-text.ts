import { isUserStreet } from './street-match';

export interface IStreetEntry {
  settlement?: string;
  name: string;
  numbers: string;
}

const BULLET = /(?:^|\s+)-\s+(?=\p{Lu})/u;
const ENTRY_SEPARATOR = /[,;]\s*(?=\p{L}{2,}|\p{L}\.)/u;
const SETTLEMENT = /^([^\d:]+):\s*(?=\p{L})/u;
const NAME_AND_NUMBERS =
  /^(\D+?)(?:\s*(?=(?:k?br\.\s*)?\d)|\s+(?=(?:sve|bb|BB)$))(.+)$/u;
const CAPITALIZED_WORD = /\p{Lu}\p{L}{2,}/u;
const ROMAN_NUMERAL = /^[IVX]+\.?$/;
const COMMON_WORDS = new Set(
  (
    'ulica cesta put prilaz trg avenija odvojak stube šetalište obala ' +
    'naselje naselja dio dijelovi centar centra grada i u na od do kod kralja bana ' +
    'kneza biskupa nadbiskupa kardinala pape svetog svetoga dr fra braće ' +
    'hrvatskih'
  ).split(' ')
);

export function readStreetEntries(street: string): IStreetEntry[] {
  const lines = street.startsWith('-') ? street.split(BULLET) : [street];
  let settlement: string | undefined;

  return lines
    .flatMap(line => line.split(ENTRY_SEPARATOR))
    .map(entry => entry.trim())
    .filter(Boolean)
    .map(entry => {
      const [prefix, name] = SETTLEMENT.exec(entry) ?? ['', ''];

      if (name) {
        settlement = toNameCase(name);
      }

      return { settlement, ...toStreetEntry(entry.slice(prefix.length)) };
    });
}

export function isUserEntry(entry: IStreetEntry, userStreet: string): boolean {
  return isUserStreet(
    [entry.settlement, entry.name, entry.numbers].join(' '),
    userStreet
  );
}

export function readTowns(place: string): string[] {
  return toNameCase(place).split(' - ')[0].split(/,\s*/).filter(Boolean);
}

function toStreetEntry(entry: string): IStreetEntry {
  const [, name, numbers] = NAME_AND_NUMBERS.exec(entry) ?? [];

  if (!numbers || CAPITALIZED_WORD.test(numbers)) {
    return { name: toNameCase(entry), numbers: '' };
  }

  return { name: toNameCase(name), numbers: spellOutNumbers(numbers) };
}

export function toNameCase(text: string): string {
  if (text !== text.toUpperCase()) {
    return text;
  }

  const words = text.split(' ');

  return words
    .map((word, index) => {
      const isLast = index === words.length - 1;

      if (ROMAN_NUMERAL.test(word) && index > 0 && (word !== 'I' || isLast)) {
        return word;
      }

      const lowerCaseWord = word.toLowerCase();
      const isCommonWord = COMMON_WORDS.has(lowerCaseWord.replace(/\W$/, ''));

      return isCommonWord && index > 0
        ? lowerCaseWord
        : capitalizeParts(lowerCaseWord);
    })
    .join(' ');
}

function capitalizeParts(word: string): string {
  return word.replace(/(?<!\p{L})\p{L}/gu, letter => letter.toUpperCase());
}

function spellOutNumbers(numbers: string): string {
  return numbers
    .replace(/\.$/, '')
    .replace(/\((parni|neparni|svi) brojevi\)/g, '$1')
    .replace(/\s*-\s*(?=do kraja)/g, ' ')
    .replace(/(?<=\d[^\s,]*)\s*[-–]\s*(?=\d)/g, '–')
    .replace(/\s*(?<!\p{L})par(?!\p{L})/gu, ' parni')
    .replace(/\s*(?<!\p{L})nep(?!\p{L})/gu, ' neparni')
    .replace(/\s*(?<!\p{L})obje(?!\p{L}|\s+strane)/gu, ', obje strane');
}
