import { Fragment, ReactNode } from 'react';
import { IOutage } from '../../models';
import {
  findUserMatch,
  formatTimeRange,
  hasOutageEnded,
  isUserEntry,
  localize,
  readStreetEntries,
  readTowns,
  toNameCase
} from '../../utils';

export interface OutageRowProps {
  outage: IOutage;
  userStreet: string;
}

export const OutageRow = ({ outage, userStreet }: OutageRowProps) => {
  const hasEnded = hasOutageEnded(outage);
  const userMatch = hasEnded ? undefined : findUserMatch(outage, userStreet);
  const streets = readStreetEntries(outage.street);
  const isPlaceInStreets = readTowns(outage.place).every(town =>
    streets.some(({ settlement }) => settlement === town)
  );
  const place = isPlaceInStreets ? '' : toNameCase(outage.place);
  const className = [
    'outage',
    userMatch && 'is-user-outage',
    hasEnded && 'has-ended'
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <li className={className}>
      <span className="outage-time">{formatTimeRange(outage.time)}</span>
      <div>
        <p>
          {markIf(userMatch === 'place', place)}
          {place && streets.length > 0 && ': '}
          {streets.map((street, index) => {
            const { settlement, name, numbers } = street;
            const isMarked =
              userMatch === 'street' && isUserEntry(street, userStreet);
            const isFirstInSettlement =
              settlement !== streets[index - 1]?.settlement;
            const isWholeSettlement =
              settlement === name &&
              settlement !== streets[index + 1]?.settlement;

            return (
              <Fragment key={index}>
                {index > 0 && ', '}
                {settlement &&
                  isFirstInSettlement &&
                  !isWholeSettlement &&
                  `${settlement}: `}
                {markIf(
                  isMarked,
                  <>
                    {name}
                    {numbers && <span className="numbers"> {numbers}</span>}
                  </>
                )}
              </Fragment>
            );
          })}
          {outage.kind !== 'planned' && (
            <>
              {'. '}
              <strong>
                {outage.kind === 'unplanned'
                  ? localize('reasonUnplanned')
                  : outage.reason}
              </strong>
            </>
          )}
        </p>
        {outage.note && <p className="outage-note">{outage.note}</p>}
      </div>
    </li>
  );
};

function markIf(isMarked: boolean, text: ReactNode): ReactNode {
  return isMarked ? <mark>{text}</mark> : text;
}
