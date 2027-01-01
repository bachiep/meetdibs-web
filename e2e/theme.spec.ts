import { expect, test, type Page } from '@playwright/test';
import { ADMIN, checkFit, fillSignIn, heading, ORGANIZER, signIn } from './helpers';

const menu = (page: Page) => page.getByRole('navigation', { name: 'Chính' });
const look = (page: Page) =>
  page.evaluate(() => {
    const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g)!.map(Number);
    return r! + g! + b! < 300 ? 'dark' : 'light';
  });

test('TC-2-98 light until dark is chosen, then dark on every visit', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await signIn(page, ORGANIZER.email, '/account');
  await expect(heading(page, 'Tài khoản')).toBeVisible();
  expect(await look(page)).toBe('light');

  const choice = page.getByRole('group', { name: 'Giao diện' });
  await choice.getByRole('button', { name: 'Tối' }).click();
  await expect(choice.getByRole('button', { name: 'Tối' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => look(page)).toBe('dark');

  // Dark before the app itself has loaded, so nothing flashes.
  const app = /\/(assets\/.*\.js|src\/main\.tsx)/;
  await page.route(app, (route) => route.abort());
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.unroute(app);

  await page.reload();
  expect(await look(page)).toBe('dark');
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(heading(page, 'Đăng nhập')).toBeVisible();
  await checkFit(page);
  await fillSignIn(page, ORGANIZER.email);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(heading(page, 'Hôm nay')).toBeVisible();
  expect(await look(page)).toBe('dark');
});

test('TC-2-98 the menu on a computer switches it too', async ({ page }) => {
  test.skip(page.viewportSize()!.width <= 760, 'on a phone it is on the account page');
  await signIn(page, ORGANIZER.email);
  await page.getByRole('button', { name: 'Bật nền tối' }).click();
  await expect.poll(() => look(page)).toBe('dark');
  await page.getByRole('button', { name: 'Bật nền sáng' }).click();
  await expect.poll(() => look(page)).toBe('light');
});

test('TC-2-100 with less motion, pages and states change at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await signIn(page, ORGANIZER.email, '/account');
  await page.getByRole('button', { name: 'Tối', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await menu(page).getByRole('link', { name: 'Đặt phòng', exact: true }).click();
  await expect(heading(page, 'Đặt phòng')).toBeVisible();
  const moving = await page.evaluate(
    () => document.getAnimations().filter((one) => one.playState === 'running').length,
  );
  expect(moving).toBe(0);
});

test('TC-2-109 less motion can be chosen, and is kept', async ({ page }) => {
  await signIn(page, ORGANIZER.email, '/account');
  const choice = page.getByRole('group', { name: 'Hiệu ứng' });
  await expect(choice.getByRole('button', { name: 'Đầy đủ' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await choice.getByRole('button', { name: 'Tắt bớt' }).click();
  await page.reload();
  const calm = choice.getByRole('button', { name: 'Tắt bớt' });
  await expect(calm).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Tối', exact: true }).click();
  const moving = await page.evaluate(
    () => document.getAnimations().filter((one) => one.playState === 'running').length,
  );
  expect(moving).toBe(0);

  await choice.getByRole('button', { name: 'Đầy đủ' }).click();
  await page.reload();
  await expect(page.locator('html')).not.toHaveAttribute('data-motion');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.getByText('Máy của bạn đang đặt giảm chuyển động')).toBeVisible();
  await expect(choice).toHaveCount(0);
});

test('TC-2-100 a browser without view transitions still changes pages', async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(Document.prototype, 'startViewTransition'));
  await signIn(page, ORGANIZER.email, '/account');
  await page.getByRole('button', { name: 'Tối', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await menu(page).getByRole('link', { name: 'Đặt phòng', exact: true }).click();
  await expect(heading(page, 'Đặt phòng')).toBeVisible();
});

test('TC-2-101 the keyboard reaches every menu entry, and each has a name', async ({ page }) => {
  await signIn(page, ADMIN.email);
  const places = [
    'Hôm nay',
    'Đặt phòng',
    'Lịch của tôi',
    'Tổng quan',
    'Phòng',
    'Thiết bị',
    'Nội quy',
    'Người dùng',
    'Tài khoản',
  ];
  for (const [width, expected] of [
    [1280, places],
    [1000, places],
    [360, ['Hôm nay', 'Đặt phòng', 'Lịch của tôi', 'Quản lý', 'Tài khoản']],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/book');
    await expect(heading(page, 'Đặt phòng')).toBeFocused();
    const reached: string[] = [];
    // Backwards from the title, until there is nothing before.
    for (let presses = 0; presses < 20; presses++) {
      await page.keyboard.press('Shift+Tab');
      const { isEnd, name } = await page.evaluate(() => {
        const element = document.activeElement;
        const isEntry = element?.closest('nav[aria-label="Chính"]') != null;
        return { isEnd: element === document.body, name: isEntry ? element.textContent : null };
      });
      if (isEnd) break;
      if (name !== null) reached.unshift(name);
    }
    expect(reached, `${width} px`).toEqual(expected);
    for (const name of expected) {
      await expect(menu(page).getByRole('link', { name, exact: true })).toHaveCount(1);
    }
    await expect(menu(page).locator('[aria-current="page"]')).toHaveText('Đặt phòng');
    await checkFit(page);
  }
});
