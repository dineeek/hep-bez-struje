import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { IOutage } from '../../models';
import { ErrorBoundary } from '../../shared/ErrorBoundary';
import { setUpDocument } from '../../shared/set-up-document';
import {
  buildOutagesUrl,
  formatClockTime,
  getHepToday,
  getMessageLocale,
  getSearchDates,
  getStationLabel,
  groupOutagesByDay,
  hasOutageEnded,
  localize,
  readTimeRange
} from '../../utils';
import { Answer, OutageList } from '../components';
import './popup.css';
import { useOutages } from './use-outages';

const openOptions = (): void => {
  chrome.runtime.openOptionsPage();
};

const readEnd = (outage: IOutage): string =>
  readTimeRange(outage.time)?.end ?? '';

const Popup = () => {
  const { preferences, cache, isRefreshing, hasFailed, refresh } = useOutages();
  const locale = getMessageLocale();

  if (preferences && !preferences.powerStation) {
    return (
      <main className="popup">
        <section className="answer empty-state">
          <p>{localize('messageNoOptionsSelectedPopup')}</p>
          <button type="button" className="text-button" onClick={openOptions}>
            {localize('buttonOpenOptions')}
          </button>
        </section>
      </main>
    );
  }

  const stationLabel = preferences
    ? getStationLabel(preferences.distributionArea, preferences.powerStation)
    : '';
  const days =
    preferences && cache
      ? groupOutagesByDay(
          cache.outages,
          getSearchDates(cache.futureSearch, cache.today),
          preferences.street
        )
      : [];
  const allUserOutages = days
    .flatMap(day => day.outages)
    .filter(({ userMatch }) => userMatch)
    .map(({ outage }) => outage);
  const userOutages = allUserOutages.filter(outage => !hasOutageEnded(outage));
  const endedOutage = allUserOutages
    .filter(outage => hasOutageEnded(outage))
    .sort((one, other) => readEnd(one).localeCompare(readEnd(other)))
    .at(-1);

  return (
    <main className="popup">
      {!cache && !hasFailed && (
        <p className="answer loading" role="status">
          {localize('messageLoading')}
        </p>
      )}

      {!cache && hasFailed && (
        <section className="answer empty-state" role="alert">
          <p>{localize('messageFetchNotificationsError')}</p>
          {preferences && (
            <button type="button" className="text-button" onClick={refresh}>
              {localize('buttonRefresh')}
            </button>
          )}
        </section>
      )}

      {preferences && cache && (
        <>
          <Answer
            cache={cache}
            userOutages={userOutages}
            endedOutage={endedOutage}
            userStreet={preferences.street}
            stationLabel={stationLabel}
            locale={locale}
            onOpenOptions={openOptions}
          />
          {hasFailed && (
            <p className="notice" role="status">
              {localize(
                'messageRefreshFailed',
                formatClockTime(cache.fetchedAt, locale)
              )}
            </p>
          )}
          <OutageList
            cache={cache}
            days={days}
            userStreet={preferences.street}
            stationLabel={stationLabel}
            locale={locale}
          />
        </>
      )}

      {preferences && (
        <footer className="popup-footer">
          {cache && (
            <span data-testid="updated">
              {localize(
                'labelUpdated',
                formatClockTime(cache.fetchedAt, locale)
              )}
            </span>
          )}
          <a
            href={buildOutagesUrl(
              preferences.distributionArea,
              preferences.powerStation,
              cache?.today ?? getHepToday()
            )}
            target="_blank"
            rel="noreferrer"
            aria-label={localize('linkHepPage')}
            title={localize('linkHepPage')}
          >
            hep.hr
          </a>
          <button
            type="button"
            className="link-button"
            onClick={refresh}
            disabled={isRefreshing}
          >
            {localize('buttonRefresh')}
          </button>
          <button type="button" className="link-button" onClick={openOptions}>
            {localize('buttonOpenOptions')}
          </button>
        </footer>
      )}
    </main>
  );
};

setUpDocument();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <Popup />
    </ErrorBoundary>
  </StrictMode>
);
