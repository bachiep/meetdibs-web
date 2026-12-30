import { expect, test, type Page } from '@playwright/test';
import { ADMIN, heading, signIn } from './helpers';

/** Goes through the page with Tab and names what the menu covers. */
async function coveredByMenu(page: Page) {
  const covered: string[] = [];
  let count = 0;
  for (; count < 100; count++) {
    await page.keyboard.press('Tab');
    const name = await page.evaluate(() => {
      const element = document.activeElement;
      if (!element || element === document.body) return null;
      const menu = document.querySelector('nav[aria-label="Chính"]')!;
      const box = element.getBoundingClientRect();
      const bar = menu.getBoundingClientRect();
      const isCovered =
        !menu.contains(element) &&
        box.bottom > bar.top + 1 &&
        box.top < bar.bottom - 1 &&
        box.right > bar.left + 1 &&
        box.left < bar.right - 1;
      return isCovered ? (element.getAttribute('aria-label') ?? element.textContent) : '';
    });
    if (name === null) break;
    if (name) covered.push(name);
  }
  return { count, covered };
}

test('TC-2-83 the menu never covers what the keyboard is on', async ({ page }) => {
  await signIn(page, ADMIN.email);
  for (const path of ['/rooms', '/equipment', '/account']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await expect(page.getByRole('status', { name: 'Đang tải' })).toHaveCount(0);
    const { count, covered } = await coveredByMenu(page);
    expect(count).toBeGreaterThan(1);
    expect(covered, path).toEqual([]);
  }
});

test('TC-2-108 a page that just opened never takes the cursor back', async ({ page }) => {
  // The fastest possible user: in the first field as soon as it exists.
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      const email = document.querySelector<HTMLInputElement>('input[type=email]');
      if (!email) return;
      observer.disconnect();
      email.focus();
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  await page.goto('/users');
  await heading(page, 'Đăng nhập').waitFor();
  await page.waitForTimeout(300); // long enough for a late cursor move to happen
  await expect(page.getByLabel('Email')).toBeFocused();
});
