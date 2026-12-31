import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import MarkdownIt from 'markdown-it';

import type { Work } from '../../src/routes/Literary/scenes/PoetryScene/types';

const firstScene = 'scene-0-intro';

const sectionNames = ['About', 'Culinary', 'Visual', 'Literary', 'Technology'];

async function expectOpeningScene(page: Page, title: string): Promise<void> {
  const scene = page.getByTestId('scene-page');
  await expect(scene).toHaveAttribute('data-settled-step', firstScene);
  await expect(page).toHaveTitle(title + ' | Alvin Teh');
  await expect(scene.getByText(title, { exact: true })).toBeInViewport();
}

async function expectDirectRoute(page: Page, path: string, title: string): Promise<void> {
  const response = await page.goto(path);
  expect(response?.ok(), 'Expected a successful response for ' + path).toBe(true);
  await expectOpeningScene(page, title);
}

async function expectTabToScrollPrompt(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Alvin Teh', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Scroll Down', exact: true })).toBeFocused();

  const scene = page.getByTestId('scene-page');
  await expect(scene).toHaveJSProperty('scrollTop', 0);
  await expect(scene).toHaveAttribute('data-settled-step', firstScene);
}

async function scrollToStep(page: Page, target: string, direction: 600 | -600 = 600): Promise<void> {
  const scene = page.getByTestId('scene-page');
  await expect(scene).toHaveAttribute('data-settled-step', /^scene-/);
  const size = await scene.boundingBox();

  if (!size) {
    throw new Error('The scene wrapper has no bounds');
  }
  
  await page.mouse.move(size.x + size.width / 2, size.y + size.height / 2);

  // One scroll gesture advances one settled timeline stop. Wait before sending the next one.
  for (let attempt = 0; attempt < 20; attempt++) {
    const previous = await scene.getAttribute('data-settled-step');

    if (previous === target) {
      return;
    }

    if (!previous) {
      throw new Error('The scene timeline has no settled step');
    }

    await page.mouse.wheel(0, direction);
    await expect(scene).not.toHaveAttribute('data-settled-step', previous, { timeout: 10_000 });
  }

  await expect(scene).toHaveAttribute('data-settled-step', target);
}

async function waitForClickableItem(items: Locator): Promise<Locator> {
  let index = -1;

  await expect.poll(async () => {
    index = await items.evaluateAll((elements) => elements.findIndex((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      const center = document.elementFromPoint(x + width / 2, y + height / 2);
      return center !== null && element.contains(center);
    }));

    return index;

  }, { message: 'Expected at least one visible, clickable content item' }).toBeGreaterThanOrEqual(0);

  return items.nth(index);
}

async function getBackgroundImageURL(photo: Locator): Promise<string> {
  const imageURL = await photo.evaluate((element) => {
    const background = getComputedStyle(element).backgroundImage;
    return /^url\(["']?(.*?)["']?\)$/.exec(background)?.[1] ?? '';
  });

  if (!imageURL) {
    throw new Error('The photo has no CSS background image URL');
  }

  return imageURL;
}

async function expectDecodedImage(page: Page, url: string): Promise<void> {
  const width = await page.evaluate(async (imageURL) => {
    const image = new Image();
    image.src = imageURL;
    await image.decode();
    return image.naturalWidth;
  }, url);

  expect(width, 'Decoded image width for ' + url).toBeGreaterThan(0);
}

test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL ?? '').origin;

  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).origin === origin) {
      await route.continue();
    } else {
      await route.abort();
    }
  });
});

test.describe('Home section', () => {
  test('Connect moves focus into the dialog and Escape returns it to Connect', async ({ page }) => {
    await page.goto('/');
    const connect = page.getByRole('button', { name: 'Connect', exact: true });
    await connect.press('Enter');

    const dialog = page.getByRole('dialog');
    const close = dialog.getByRole('button', { name: 'Close', exact: true });
    await expect(close).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(connect).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(close).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
    await expect(connect).toBeFocused();
  });

  test('Pressing Enter on "Discover More" reveals the navigation menu items', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Alvin Teh', exact: true }).focus();
    await page.keyboard.press('Tab');

    const discover = page.getByRole('button', { name: 'Discover More' });
    await expect(discover).toBeFocused();
    await page.keyboard.press('Enter');

    const menu = page.getByRole('navigation');
    await expect(menu).toHaveCSS('opacity', '1');

    for (const title of sectionNames) {
      await expect(menu.getByRole('link', { name: new RegExp('^' + title + '\\b') })).toBeInViewport();
    }
  });
});

test.describe('About section', () => {
  test('Opens directly', async ({ page }) => {
    await expectDirectRoute(page, '/about', 'About');
  });
});

test.describe('Culinary section', () => {
  test('Opens directly and tabs to Scroll Down', async ({ page }) => {
    await expectDirectRoute(page, '/culinary', 'Culinary');
    await expectTabToScrollPrompt(page);
  });

  test('Displays a randomly selected dish photo', async ({ page }) => {
    await page.goto('/culinary');
    await scrollToStep(page, 'scene-1-dish-0');

    const photo = await waitForClickableItem(page.getByTestId('finedining-dish'));
    await expect(photo).toBeInViewport();
    await expectDecodedImage(page, await getBackgroundImageURL(photo));
  });
});

test.describe('Visual section', () => {
  test('Opens directly', async ({ page }) => {
    await expectDirectRoute(page, '/visual', 'Visual');
  });

  test('Opens the selected gallery photo and closes the viewer with Escape', async ({ page }) => {
    await page.goto('/visual');
    await scrollToStep(page, 'scene-2-intro');

    const tiles = page.getByTestId('gallery-image-wrapper');
    const tile = await waitForClickableItem(tiles);
    const caption = await tile.getAttribute('data-caption');
    const selectedURL = await getBackgroundImageURL(tile.getByTestId('gallery-image-element'));
    await expectDecodedImage(page, selectedURL);
    await tile.click();

    const viewer = page.getByRole('dialog');
    const photo = viewer.getByTestId('gallery-full-image');
    await expect(photo).toBeInViewport();
    expect(await getBackgroundImageURL(photo)).toBe(selectedURL);
    if (caption) {
      await expect(viewer.getByTestId('gallery-caption')).toHaveText(caption);
    }

    await expect(viewer.getByRole('button', { name: 'Close', exact: true })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
    await expect(await waitForClickableItem(tiles)).toBeInViewport();
  });
});

test.describe('Literary section', () => {
  test('Opens directly', async ({ page }) => {
    await expectDirectRoute(page, '/literary', 'Literary');
  });

  test('Loads the selected poem and dismisses the reader', async ({ page }) => {
    await page.goto('/literary');
    await scrollToStep(page, 'scene-2-intro');

    const works = page.getByTestId('poetry-works-slider');
    const workCards = works.getByTestId('poetry-work');
    const work = await waitForClickableItem(workCards);
    const workId = await work.getAttribute('data-id');
    const workData = JSON.parse(readFileSync(new URL(
      '../../src/routes/Literary/scenes/PoetryScene/data/work-data.json',
      import.meta.url,
    ), 'utf8')) as Work[];
    const source = workData.find(({ id }) => String(id) === workId)?.dataSrc;
    if (!source) {
      throw new Error('No Markdown source in work-data.json for work ID ' + (workId ?? '(missing)'));
    }

    const [response] = await Promise.all([
      page.waitForResponse((candidate) => (
        decodeURIComponent(new URL(candidate.url()).pathname) === '/data/works/docs/' + source
      )),
      work.click(),
    ]);
    expect(response.ok(), 'Markdown request for ' + source).toBe(true);
    expect(await response.headerValue('content-type')).not.toContain('text/html');

    const renderedMarkdown = new MarkdownIt().render(await response.text());
    const expectedText = await page.evaluate((html) => (
      new DOMParser().parseFromString(html, 'text/html').body.textContent.trim()
    ), renderedMarkdown);
    expect(expectedText, 'Expected nonempty text in ' + source).not.toBe('');

    const reader = page.getByTestId('poetry-reader');
    await expect(reader).toBeInViewport();
    await expect(reader).toHaveText(expectedText);

    // The slider dismisses the reader when its padding is clicked.
    await works.click({ position: { x: 10, y: 10 } });
    await expect(reader).toBeEmpty();
    await expect(await waitForClickableItem(workCards)).toBeInViewport();
  });
});

test.describe('Technology section', () => {
  test('Opens directly and tabs to Scroll Down', async ({ page }) => {
    await expectDirectRoute(page, '/technology', 'Technology');
    await expectTabToScrollPrompt(page);
  });

  test('Opens the Builder write-up, restores focus on close, and returns to the title scene', async ({ page }) => {
    await page.goto('/technology');
    await expectOpeningScene(page, 'Technology');
    await scrollToStep(page, 'scene-1-outro');

    const showWriteup = page.getByRole('button', { name: 'Read about My Approach to Tech' });
    await expect(showWriteup).toBeInViewport();
    await expect(showWriteup).toHaveCSS('opacity', '1');
    const writeup = page.getByTestId('builder-writeup');
    const writeupLink = writeup.getByRole('link', { name: 'covered by TechCrunch' });
    await expect(writeup).toHaveJSProperty('inert', true);
    await showWriteup.press('Space');

    const heading = writeup.getByRole('heading', { name: 'My Approach to Tech' });
    const back = writeup.getByRole('button', { name: 'Back', exact: true });
    await expect(writeup).toHaveJSProperty('inert', false);
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport();
    await page.keyboard.press('Tab');
    await expect(writeupLink).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(writeup).toHaveCSS('max-height', '0px');
    await expect(writeup).toHaveJSProperty('inert', true);
    await expect(showWriteup).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(heading).toBeFocused();
    await back.press('Enter');
    await expect(showWriteup).toBeFocused();

    await scrollToStep(page, firstScene, -600);
    await expectOpeningScene(page, 'Technology');
    await expectTabToScrollPrompt(page);
  });
});
