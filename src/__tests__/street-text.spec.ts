import { describe, expect, it } from 'vitest';
import { readStreetEntries, toNameCase } from '../utils/street-text';

describe('readStreetEntries', () => {
  it('should split a capitalized HEP list into streets and house numbers', () => {
    expect(
      readStreetEntries(
        'BJELOVARSKA 2-32 par, 3, NINSKA 2-6 par, 1-9 nep, 9/A, OZALJSKA 1-24 obje, TRG DRAGUTINA DOMJANIĆA 4, 5/1'
      )
    ).toEqual([
      { name: 'Bjelovarska', numbers: '2–32 parni, 3' },
      { name: 'Ninska', numbers: '2–6 parni, 1–9 neparni, 9/A' },
      { name: 'Ozaljska', numbers: '1–24, obje strane' },
      { name: 'Trg Dragutina Domjanića', numbers: '4, 5/1' }
    ]);
  });

  it('should read ranges that end at the end of the street', () => {
    expect(readStreetEntries('OREŠIĆI 9-do kraja obje')).toEqual([
      { name: 'Orešići', numbers: '9 do kraja, obje strane' }
    ]);
    expect(readStreetEntries('LEKTRŠĆICA 2-do kraja par, 5-11 nep')).toEqual([
      { name: 'Lektršćica', numbers: '2 do kraja parni, 5–11 neparni' }
    ]);
  });

  it('should read numbers glued to their shorthand and to letters', () => {
    expect(readStreetEntries('STROHALOV PRILAZ 2-6par')).toEqual([
      { name: 'Strohalov prilaz', numbers: '2–6 parni' }
    ]);
    expect(readStreetEntries('KOLEDOVČINA 2/A-8 par, 1/D')).toEqual([
      { name: 'Koledovčina', numbers: '2/A–8 parni, 1/D' }
    ]);
  });

  it('should read a street with its first number glued to the name', () => {
    expect(readStreetEntries('GOJKOVAC2,2/A, 6-8 par, 29/a')).toEqual([
      { name: 'Gojkovac', numbers: '2,2/A, 6–8 parni, 29/a' }
    ]);
    expect(readStreetEntries('ULICA KAMENAR br.3')).toEqual([
      { name: 'Ulica Kamenar', numbers: 'br.3' }
    ]);
  });

  it('should read a bullet list that uses the same dash for ranges', () => {
    expect(
      readStreetEntries(
        '- Petra Jurčića br. 24, 24A - Bože Vidasa br. 7 (neboder), 14 - Ivana Lenca br. 2 - 12 (parni brojevi)'
      )
    ).toEqual([
      { name: 'Petra Jurčića', numbers: 'br. 24, 24A' },
      { name: 'Bože Vidasa', numbers: 'br. 7 (neboder), 14' },
      { name: 'Ivana Lenca', numbers: 'br. 2–12 parni' }
    ]);
  });

  it('should keep the settlement HEP writes before its streets', () => {
    expect(
      readStreetEntries(
        'GOLUBIĆI: GOLUBIĆI 4-8 par, RAIĆI 2, PRKOS: KAMENJAK 10/A'
      )
    ).toEqual([
      { settlement: 'Golubići', name: 'Golubići', numbers: '4–8 parni' },
      { settlement: 'Golubići', name: 'Raići', numbers: '2' },
      { settlement: 'Prkos', name: 'Kamenjak', numbers: '10/A' }
    ]);
  });

  it('should not read a colon beside a house number as a settlement', () => {
    expect(readStreetEntries('Put Pašika 5: E,N,G')).toEqual([
      { name: 'Put Pašika', numbers: '5: E,N,G' }
    ]);
    expect(readStreetEntries('NASELJE VALDARKE OD BROJA:44 DO 48')).toEqual([
      { name: 'Naselje Valdarke od Broja:', numbers: '44 DO 48' }
    ]);
  });

  it('should read a street that is off as a whole', () => {
    expect(readStreetEntries('DAMIRA BABUKA sve, JELENIĆI BB')).toEqual([
      { name: 'Damira Babuka', numbers: 'sve' },
      { name: 'Jelenići', numbers: 'BB' }
    ]);
  });

  it('should split on semicolons', () => {
    expect(readStreetEntries('Gambonova 1 - 5; Bencetićeva 1')).toEqual([
      { name: 'Gambonova', numbers: '1–5' },
      { name: 'Bencetićeva', numbers: '1' }
    ]);
  });

  it('should keep a street named after the first number in the name', () => {
    expect(
      readStreetEntries('Od J.J.Strossmayera 6 do Pavleka Miškine 1')
    ).toEqual([
      { name: 'Od J.J.Strossmayera 6 do Pavleka Miškine 1', numbers: '' }
    ]);
  });

  it('should keep streets without numbers and Roman numerals', () => {
    expect(readStreetEntries('ZABUNOVEC, ZABUNOVEC II.')).toEqual([
      { name: 'Zabunovec', numbers: '' },
      { name: 'Zabunovec II.', numbers: '' }
    ]);
  });

  it('should write common words of a street name in lower case', () => {
    expect(
      readStreetEntries(
        'ULICA GRADA VUKOVARA 236-238 par, SLAVONSKA AVENIJA 26/1'
      )
    ).toEqual([
      { name: 'Ulica grada Vukovara', numbers: '236–238 parni' },
      { name: 'Slavonska avenija', numbers: '26/1' }
    ]);
  });

  it('should leave mixed case text as HEP wrote it', () => {
    expect(readStreetEntries('Dio Galižanske Ceste oko broja 72 D.')).toEqual([
      { name: 'Dio Galižanske Ceste oko broja', numbers: '72 D' }
    ]);
  });

  it('should return nothing for an empty street', () => {
    expect(readStreetEntries('')).toEqual([]);
  });
});

describe('toNameCase', () => {
  it('should write capitalized places as names', () => {
    expect(toNameCase('SESVETE')).toBe('Sesvete');
    expect(toNameCase('VETERNICA, KUZMINEC')).toBe('Veternica, Kuzminec');
    expect(toNameCase('IVANEC - DIO ULICA')).toBe('Ivanec - dio ulica');
    expect(toNameCase('Karlovac - Zvijezda')).toBe('Karlovac - Zvijezda');
  });
});
