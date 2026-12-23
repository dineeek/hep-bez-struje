import { IOutageCache } from '../../models';
import { formatDayHeading, IOutageDay, localize } from '../../utils';
import { OutageRow } from './outage-row';

export interface OutageListProps {
  cache: IOutageCache;
  days: IOutageDay[];
  userStreet: string;
  stationLabel: string;
  locale: string;
}

export const OutageList = ({
  cache,
  days,
  userStreet,
  stationLabel,
  locale
}: OutageListProps) => (
  <section className="all-outages">
    <h2>{localize('labelAllOutages', stationLabel)}</h2>

    {cache.outages.length === 0 && (
      <p className="day-none">{localize('messageNoNotifications')}</p>
    )}

    {cache.outages.length > 0 &&
      days.map(day => {
        const heading = formatDayHeading(day.date, cache.today, locale);

        return (
          <section key={day.date} className="day">
            {day.outages.length === 0 && (
              <h3>
                {heading}: {localize('messageNoOutagesOnDay')}
              </h3>
            )}

            {day.outages.length > 0 && (
              <>
                <h3>{heading}</h3>
                <ul>
                  {day.outages.map(({ outage }, index) => (
                    <OutageRow
                      key={index}
                      outage={outage}
                      userStreet={userStreet}
                    />
                  ))}
                </ul>
              </>
            )}
          </section>
        );
      })}
  </section>
);
