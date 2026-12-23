import { type Page } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from './fixtures.ts';

const SCREENSHOT_DIR = resolve(import.meta.dirname, '../assets/screenshots');
const STORE_DIR = resolve(import.meta.dirname, '../assets/store');
const POPUP_SIZE = { width: 400, height: 600 };
const SETTINGS_SIZE = { width: 440, height: 456 };
const OUTAGES = { 1: 'zagreb-ZG' } as const;
const FONT_DIR = resolve(import.meta.dirname, '../src/styles/fonts');
const STORE_SIZE = { width: 1280, height: 800 };

const saveSettings = async (settings: Page, futureSearch: boolean) => {
  await settings.locator('#distributionArea').selectOption('zagreb');
  await settings.locator('#powerStation').selectOption('ZG');
  await settings.locator('#userStreet').fill('Ozaljska\nIlica\nSavska');
  await settings.locator('#futureSearch').setChecked(futureSearch);

  if (!(await settings.locator('#notify').isChecked())) {
    await settings.locator('#notify').click();
    await expect(settings.locator('#notify')).toBeChecked();
  }

  await settings.locator('.save-button').click();
  await expect(settings.getByRole('status')).not.toBeEmpty();
  await settings.mouse.move(0, 0);
};

test.describe('README', () => {
  test.use({ deviceScaleFactor: 2 });

  test('README screenshots', async ({ hepServer, openExtensionPage }) => {
    hepServer.serve({});

    const firstSettings = await openExtensionPage('options.html');
    await saveSettings(firstSettings, false);
    await firstSettings.close();

    const emptyPopup = await openExtensionPage('popup.html', {
      width: POPUP_SIZE.width,
      height: 260
    });
    await expect(emptyPopup.locator('.day-none')).toBeVisible();
    await emptyPopup.screenshot({
      path: `${SCREENSHOT_DIR}/4-no-outages.png`
    });
    await emptyPopup.close();

    hepServer.serve(OUTAGES);

    const settings = await openExtensionPage('options.html', SETTINGS_SIZE);
    await saveSettings(settings, true);
    await settings.screenshot({ path: `${SCREENSHOT_DIR}/1-settings.png` });
    await settings.close();

    const popup = await openExtensionPage('popup.html', POPUP_SIZE);
    await expect(popup.locator('.day')).toHaveCount(4);
    await popup.screenshot({ path: `${SCREENSHOT_DIR}/2-list.png` });
    await popup.emulateMedia({ colorScheme: 'dark' });
    await popup.screenshot({ path: `${SCREENSHOT_DIR}/3-list-dark.png` });
  });
});

test.describe('Chrome Web Store', () => {
  test.use({ deviceScaleFactor: 2 });

  test('Chrome Web Store screenshots', async ({
    context,
    hepServer,
    openExtensionPage
  }) => {
    const fontFaces = ['latin-ext', 'latin']
      .map(subset => {
        const font = readFileSync(`${FONT_DIR}/libre-franklin-${subset}.woff2`);
        const range = subset === 'latin' ? 'U+0000-00FF' : 'U+0100-02BA';

        return `@font-face { font-family: 'Libre Franklin'; font-weight: 400 800; src: url(data:font/woff2;base64,${font.toString('base64')}); unicode-range: ${range}; }`;
      })
      .join('');

    const composeStoreImage = async (
      name: string,
      headline: string,
      panel: Buffer
    ) => {
      const canvas = await context.newPage();

      await canvas.setViewportSize(STORE_SIZE);
      await canvas.setContent(`
        <style>
          ${fontFaces}
          body { margin: 0; height: 100vh; display: grid; grid-template-columns: 1fr 480px; gap: 60px; align-items: center; padding: 0 80px; box-sizing: border-box; background: #ffe04a; color: #1d1d1b; }
          h1 { margin: 0; font: 800 76px/1.08 'Libre Franklin'; letter-spacing: -0.025em; text-wrap: balance; }
          img { width: 480px; }
        </style>
        <h1>${headline}</h1>
        <img src="data:image/png;base64,${panel.toString('base64')}" />
      `);
      await canvas.evaluate(() => document.fonts.ready);
      await canvas.screenshot({
        path: `${STORE_DIR}/${name}.jpg`,
        type: 'jpeg',
        quality: 92,
        scale: 'css'
      });
      await canvas.close();
    };

    mkdirSync(STORE_DIR, { recursive: true });
    hepServer.serve(OUTAGES);

    const settings = await openExtensionPage('options.html', SETTINGS_SIZE);
    await settings.emulateMedia({ colorScheme: 'light' });
    await saveSettings(settings, true);
    const settingsPanel = await settings.screenshot();

    const popup = await openExtensionPage('popup.html', POPUP_SIZE);
    await popup.emulateMedia({ colorScheme: 'light' });
    await expect(popup.locator('.day')).toHaveCount(4);
    const popupPanel = await popup.screenshot();

    await composeStoreImage(
      '1-outages',
      'Hoće li vam sutra nestati struje?',
      popupPanel
    );
    await composeStoreImage(
      '2-settings',
      'Upišite svoje ulice i dobit ćete obavijest.',
      settingsPanel
    );
  });
});
