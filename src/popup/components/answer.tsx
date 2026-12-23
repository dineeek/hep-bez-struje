import { IOutage, IOutageCache } from '../../models';
import {
  capitalize,
  findUserMatch,
  formatDayOn,
  formatDayUntil,
  getCheckedStreets,
  getSearchDates,
  isOutageRunning,
  isUserEntry,
  localize,
  readStreetEntries,
  readTimeRange,
  readTowns,
  toNameCase
} from '../../utils';

export interface AnswerProps {
  cache: IOutageCache;
  userOutages: IOutage[];
  endedOutage: IOutage | undefined;
  userStreet: string;
  stationLabel: string;
  locale: string;
  onOpenOptions: () => void;
}

export const Answer = ({
  cache,
  userOutages,
  endedOutage,
  userStreet,
  stationLabel,
  locale,
  onOpenOptions
}: AnswerProps) => {
  const checkedStreets = getCheckedStreets(userStreet);
  const [nextOutage, ...laterOutages] = userOutages;

  if (nextOutage) {
    const isRunning = isOutageRunning(nextOutage);
    const clearStreets = checkedStreets.filter(
      street => !userOutages.some(outage => findUserMatch(outage, street))
    );
    const heading = isRunning
      ? localize('answerRunning')
      : localize(
          'answerOutage',
          formatDayOn(nextOutage.date, cache.today, locale)
        );

    return (
      <section className="answer">
        <h1>
          {capitalize(heading, locale)}{' '}
          {nextOutage.time && (
            <mark>{describeTime(nextOutage, isRunning)}</mark>
          )}
        </h1>
        <p className="answer-street">
          {describeStreets(nextOutage, userStreet)}
        </p>
        <p className="answer-detail">
          {[
            describeReason(nextOutage),
            nextOutage.note,
            clearStreets.length
              ? localize('otherStreetsClear', clearStreets.join(', '))
              : ''
          ]
            .filter(Boolean)
            .map(sentence => capitalize(sentence, locale))
            .join(' ')}
        </p>
        {laterOutages.length > 0 && (
          <ul className="answer-later">
            {laterOutages.map((outage, index) => (
              <li key={index}>
                {capitalize(
                  formatDayOn(outage.date, cache.today, locale),
                  locale
                )}{' '}
                {describeTime(outage, false)}:{' '}
                {describeStreets(outage, userStreet)}
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }

  if (checkedStreets.length === 0 && cache.outages.length > 0) {
    return (
      <section className="answer">
        <h1>{stationLabel}</h1>
        <p className="answer-street">{localize('messageAddStreet')}</p>
        <button type="button" className="text-button" onClick={onOpenOptions}>
          {localize('buttonOpenOptions')}
        </button>
      </section>
    );
  }

  const lastDate = getSearchDates(cache.futureSearch, cache.today).at(-1);
  const heading =
    cache.futureSearch && lastDate
      ? localize(
          endedOutage ? 'answerNoMore' : 'answerClear',
          formatDayUntil(lastDate)
        )
      : localize(endedOutage ? 'answerNoMoreToday' : 'answerClearToday');

  return (
    <section className="answer">
      <h1>{capitalize(heading, locale)}</h1>
      <p className="answer-street">
        {checkedStreets.join(', ') || stationLabel}
      </p>
      {endedOutage && (
        <p className="answer-detail">
          {localize('messageEnded', readTimeRange(endedOutage.time)?.end)}
        </p>
      )}
    </section>
  );
};

function describeTime(outage: IOutage, isRunning: boolean): string {
  const range = readTimeRange(outage.time);

  if (!range) {
    return outage.time;
  }

  return isRunning
    ? localize('timeUntil', range.end)
    : localize('timeFromTo', [range.start, range.end]);
}

function describeStreets(outage: IOutage, userStreet: string): string {
  const streets = readStreetEntries(outage.street);
  const userStreets = streets.filter(street => isUserEntry(street, userStreet));

  if (userStreets.length === 0) {
    return [
      toNameCase(outage.place),
      streets.map(({ name }) => name).join(', ')
    ]
      .filter(Boolean)
      .join(': ');
  }

  const towns = userStreets.map(
    ({ settlement }) => settlement ?? readTowns(outage.place).join(', ')
  );

  return userStreets
    .map(({ name, numbers }, index) => {
      const street = `${name} ${numbers}`.trim();
      const town = towns[index];
      const isTownNamed = !town || town === name || town === towns[index + 1];

      return isTownNamed ? street : `${street} (${town})`;
    })
    .join(', ');
}

function describeReason(outage: IOutage): string {
  if (outage.kind === 'other') {
    return outage.reason;
  }

  return localize(
    outage.kind === 'unplanned' ? 'reasonUnplanned' : 'reasonPlanned'
  );
}
