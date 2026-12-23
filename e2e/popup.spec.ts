import { type Page, type Worker } from '@playwright/test';
import { addDays, getHepToday, toHepDateParam } from '../src/utils/hep-date.ts';
import { evaluateInTarget } from './cdp-target.ts';
import { expect, test } from './fixtures.ts';

const readMessage = (page: Page, key: string): Promise<string> =>
  page.evaluate(messageKey => chrome.i18n.getMessage(messageKey), key);

const savePreferences = (
  serviceWorker: Worker,
  futureSearch: boolean,
  userStreet = 'ozaljska'
) =>
  serviceWorker.evaluate(
    ([hep_future_search, hep_user_street]) =>
      chrome.storage.sync.set({
        hep_distribution_area: 'zagreb',
        hep_power_station: 'ZG',
        hep_user_street,
        hep_future_search
      }),
    [futureSearch, userStreet] as const
  );

const waitForBadge = (serviceWorker: Worker, text: string) =>
  expect
    .poll(() => serviceWorker.evaluate(() => chrome.action.getBadgeText({})))
    .toBe(text);

test('popup sends a user without a station to the settings', async ({
  context,
  openExtensionPage
}) => {
  const popup = await openExtensionPage('popup.html');
  const settingsText = await readMessage(popup, 'buttonOpenOptions');
  const refreshText = await readMessage(popup, 'buttonRefresh');

  await expect(
    popup.getByText(await readMessage(popup, 'messageNoOptionsSelectedPopup'))
  ).toBeVisible();
  await expect(popup.getByRole('button', { name: refreshText })).toHaveCount(0);

  const [optionsPage] = await Promise.all([
    context.waitForEvent('page'),
    popup
      .locator('.empty-state')
      .getByRole('button', { name: settingsText })
      .click()
  ]);

  expect(optionsPage.url()).toContain('chrome://extensions');
});

test('popup answers for the saved street and lists each day by start time', async ({
  serviceWorker,
  openExtensionPage
}) => {
  await savePreferences(serviceWorker, true);
  const popup = await openExtensionPage('popup.html');
  const days = popup.locator('.day');
  const tomorrow = days.nth(1);
  const userStreetOutage = tomorrow.locator('.outage.is-user-outage');

  await expect(popup.getByRole('heading', { level: 1 })).toContainText(
    await popup.evaluate(() =>
      chrome.i18n.getMessage('timeFromTo', ['09:00', '10:00'])
    )
  );
  await expect(popup.locator('.answer-street')).toHaveText(
    'Ozaljska 1–24, obje strane (Sesvete)'
  );
  await expect(popup.locator('.answer-detail')).toHaveText(
    await readMessage(popup, 'reasonPlanned')
  );
  await expect(days).toHaveCount(4);
  await expect(tomorrow.locator('.outage-time')).toHaveText([
    '08:00–13:00',
    '09:00–10:00',
    '09:00–13:00',
    '09:00–14:00'
  ]);
  await expect(userStreetOutage).toHaveCount(1);
  await expect(userStreetOutage).toContainText('Sesvete: Bjelovarska');
  await expect(userStreetOutage.locator('mark')).toHaveText(
    'Ozaljska 1–24, obje strane'
  );
  await expect(days.nth(0)).toContainText(
    await readMessage(popup, 'messageNoOutagesOnDay')
  );
  await expect(
    popup.getByRole('link', { name: await readMessage(popup, 'linkHepPage') })
  ).toHaveAttribute(
    'href',
    `http://localhost:4319/ods/bez-struje/19?dp=zagreb&el=ZG&datum=${toHepDateParam(getHepToday())}`
  );
});

test('popup marks an outage in a saved place', async ({
  serviceWorker,
  openExtensionPage
}) => {
  await savePreferences(serviceWorker, true, 'sesvete');
  const popup = await openExtensionPage('popup.html');
  const userOutage = popup.locator('.outage.is-user-outage');

  await expect(popup.locator('.answer-street')).toHaveText(
    'Sesvete: Bjelovarska, Bribirska, Karlovačka, Modruška, Ninska, Ozaljska, Trg Dragutina Domjanića'
  );
  await expect(userOutage).toHaveCount(1);
  await expect(userOutage.locator('mark')).toHaveText('Sesvete');
});

test('popup answers with the note when HEP names no street', async ({
  serviceWorker,
  hepServer,
  openExtensionPage
}) => {
  hepServer.serve({ 1: 'pula-121' });
  await savePreferences(serviceWorker, true, 'Marčana');
  const popup = await openExtensionPage('popup.html');

  await expect(popup.locator('.answer-street')).toHaveText('Marčana');
  await expect(popup.locator('.answer-detail')).toHaveText(
    `${await readMessage(popup, 'reasonUnplanned')} Dio naselja Marčana oko broja 565 i 574.`
  );
  await expect(popup.locator('.outage.is-user-outage')).toContainText(
    `Marčana. ${await readMessage(popup, 'reasonUnplanned')}`
  );
});

test('popup names a settlement once when HEP repeats it', async ({
  serviceWorker,
  hepServer,
  openExtensionPage
}) => {
  hepServer.serve({ 1: 'ivanec-108' });
  await savePreferences(serviceWorker, true, 'Križanče');
  const popup = await openExtensionPage('popup.html');
  const userOutage = popup.locator('.outage.is-user-outage');

  await expect(popup.locator('.answer-street')).toHaveText('Križanče 89');
  await expect(userOutage.locator('mark')).toHaveText('Križanče 89');
  await expect(userOutage).toContainText(
    /^09:30–12:30Gornja Voća 46–48 parni,/
  );
});

test('popup says when no saved street has an outage', async ({
  serviceWorker,
  openExtensionPage
}) => {
  await savePreferences(serviceWorker, true, 'Ilica, Iž');
  const popup = await openExtensionPage('popup.html');

  await expect(popup.locator('.answer-street')).toHaveText('Ilica');
  await expect(popup.locator('.answer mark')).toHaveCount(0);
  await expect(popup.locator('.outage')).toHaveCount(4);
});

for (const futureSearch of [false, true]) {
  test(`popup says when the last outage of today should have ended, future search ${futureSearch}`, async ({
    serviceWorker,
    hepServer,
    openExtensionPage
  }) => {
    hepServer.serve({ 0: 'zagreb-ZG' });
    await savePreferences(serviceWorker, futureSearch, 'orešići, ozaljska');
    const popup = await openExtensionPage('popup.html');
    const today = getHepToday();
    const lastWeekday = new Date(addDays(today, 3)).getUTCDay();
    const heading = await popup.evaluate(
      ([hasFutureSearch, weekday]) =>
        hasFutureSearch
          ? chrome.i18n.getMessage(
              'answerNoMore',
              chrome.i18n.getMessage('weekdaysUntil').split('|')[weekday]
            )
          : chrome.i18n.getMessage('answerNoMoreToday'),
      [futureSearch, lastWeekday] as const
    );
    await popup.clock.install({ time: new Date(`${today}T22:30:00+01:00`) });
    await popup.reload();

    await expect(popup.getByRole('heading', { level: 1 })).toHaveText(heading, {
      ignoreCase: true
    });
    await expect(popup.locator('.answer-detail')).toHaveText(
      await popup.evaluate(() =>
        chrome.i18n.getMessage('messageEnded', '13:00')
      )
    );
    await expect(popup.locator('.outage.has-ended')).toHaveCount(4);
    await expect(popup.locator('.outage mark')).toHaveCount(0);
  });
}

test('popup asks for a street when none is saved', async ({
  serviceWorker,
  openExtensionPage
}) => {
  await savePreferences(serviceWorker, true, '');
  const popup = await openExtensionPage('popup.html');

  await expect(popup.getByRole('heading', { level: 1 })).toHaveText(
    'Elektra Zagreb'
  );
  await expect(
    popup.getByText(await readMessage(popup, 'messageAddStreet'))
  ).toBeVisible();
  await expect(popup.locator('.outage')).toHaveCount(4);
});

test('popup opens from the cache without asking HEP again', async ({
  serviceWorker,
  hepServer,
  openExtensionPage
}) => {
  await savePreferences(serviceWorker, true);
  await waitForBadge(serviceWorker, '1');
  const requestCount = hepServer.requests.length;
  const popup = await openExtensionPage('popup.html');

  await expect(popup.locator('.outage')).toHaveCount(4);
  await expect(popup.getByTestId('updated')).toBeVisible();
  expect(hepServer.requests).toHaveLength(requestCount);
});

test('popup keeps the list when a refresh fails', async ({
  serviceWorker,
  hepServer,
  openExtensionPage
}) => {
  await savePreferences(serviceWorker, true);
  await waitForBadge(serviceWorker, '1');
  const popup = await openExtensionPage('popup.html');
  await expect(popup.locator('.outage')).toHaveCount(4);
  hepServer.failWith(404);
  await popup
    .getByRole('button', { name: await readMessage(popup, 'buttonRefresh') })
    .click();

  await expect(popup.locator('.notice')).toBeVisible();
  await expect(popup.locator('.outage')).toHaveCount(4);
});

test('popup offers a retry when HEP cannot be read', async ({
  serviceWorker,
  hepServer,
  openExtensionPage
}) => {
  hepServer.failWith(404);
  await savePreferences(serviceWorker, true);
  const popup = await openExtensionPage('popup.html');
  const retry = popup
    .locator('.empty-state')
    .getByRole('button', { name: await readMessage(popup, 'buttonRefresh') });

  await expect(
    popup.getByText(await readMessage(popup, 'messageFetchNotificationsError'))
  ).toBeVisible();
  hepServer.failWith(undefined);
  await retry.click();

  await expect(popup.locator('.outage')).toHaveCount(4);
});

test('popup says when HEP lists no outages', async ({
  serviceWorker,
  openExtensionPage
}) => {
  await savePreferences(serviceWorker, false);
  const popup = await openExtensionPage('popup.html');

  await expect(
    popup.getByText(await readMessage(popup, 'messageNoNotifications'))
  ).toBeVisible();
  await expect(popup.locator('.day')).toHaveCount(0);
});

test('toolbar popup opens on the answer and keeps the footer in view', async ({
  context,
  serviceWorker,
  hepServer
}) => {
  hepServer.serve({ 1: 'zagreb-ZG', 2: 'karlovac-KA' });
  await savePreferences(serviceWorker, true);
  const page = await context.newPage();
  await page.goto('about:blank');
  await serviceWorker.evaluate(() => chrome.action.openPopup());
  const session = await context.newCDPSession(page);
  const readInPopup = (expression: string) =>
    evaluateInTarget<string>(session, '/popup.html', expression);
  const readLayout = async () =>
    JSON.parse(
      (await readInPopup(`JSON.stringify({
        contentWidth: document.documentElement.clientWidth,
        viewportHeight: innerHeight,
        scrollY,
        answer: document.querySelector('.answer h1').getBoundingClientRect(),
        footer: document.querySelector('.popup-footer').getBoundingClientRect()
      })`)) ?? '{}'
    );

  await expect
    .poll(() => readInPopup(`String(document.querySelectorAll('.day').length)`))
    .toBe('4');
  const opened = await readLayout();

  expect(opened.contentWidth).toBeGreaterThanOrEqual(400);
  expect(opened.footer.width).toBe(opened.contentWidth);
  expect(opened.answer.top).toBe(20);
  expect(opened.footer.bottom).toBe(opened.viewportHeight);

  await readInPopup('window.scrollTo(0, 60)');
  const scrolled = await readLayout();

  expect(scrolled.scrollY).toBe(60);
  expect(scrolled.footer.bottom).toBe(scrolled.viewportHeight);
});
