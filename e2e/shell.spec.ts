import { expect, test, type Page } from '@playwright/test';
import { ADMIN, checkFit, heading, ORGANIZER, signIn } from './helpers';

const menu = (page: Page) => page.getByRole('navigation', { name: 'Chính' }).getByRole('link');
const isPhone = (page: Page) => page.viewportSize()!.width <= 760;

test('TC-2-88 TC-2-146 AC-US17-01 an administrator reaches every page from the menu', async ({
  page,
}) => {
  await signIn(page, ADMIN.email);
  if (isPhone(page)) {
    await expect(menu(page)).toHaveText([
      'Hôm nay',
      'Đặt phòng',
      'Lịch của tôi',
      'Quản lý',
      'Tài khoản',
    ]);
    await menu(page).filter({ hasText: 'Quản lý' }).click();
    await expect(heading(page, 'Tổng quan')).toBeVisible();
    const places = page.getByRole('navigation', { name: 'Quản lý' }).getByRole('link');
    await expect(places).toHaveText(['Phòng', 'Thiết bị', 'Nội quy', 'Người dùng']);
    await checkFit(page);
    await places.filter({ hasText: 'Thiết bị' }).click();
    await expect(heading(page, 'Thiết bị')).toBeVisible();
    await expect(menu(page).filter({ hasText: 'Quản lý' })).toHaveAttribute('aria-current', 'true');
  } else {
    await expect(menu(page)).toHaveText([
      'Hôm nay',
      'Đặt phòng',
      'Lịch của tôi',
      'Tổng quan',
      'Phòng',
      'Thiết bị',
      'Nội quy',
      'Người dùng',
      'Tài khoản',
    ]);
    await menu(page).filter({ hasText: 'Đặt phòng' }).click();
    await expect(heading(page, 'Đặt phòng')).toBeVisible();
    // Only one place is the current one, although its address starts like the list of rooms.
    await expect(page.locator('nav[aria-label="Chính"] [aria-current="page"]')).toHaveText(
      'Đặt phòng',
    );
    await checkFit(page);
  }
});

test('TC-2-89 TC-2-146 AC-US19-03 an organizer sees no administrator entries', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await expect(menu(page)).toHaveText(['Hôm nay', 'Đặt phòng', 'Lịch của tôi', 'Tài khoản']);
  await page.goto('/manage');
  await expect(heading(page, 'Bạn không có quyền xem trang này')).toBeVisible();
});

test('TC-2-91 pages with nothing to show have a picture, words and a way on', async ({ page }) => {
  const blocked: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) blocked.push(message.text());
  });
  const picture = page.getByRole('main').locator('[data-picture]');

  await signIn(page, ORGANIZER.email);
  await page.goto('/khong-co');
  await expect(heading(page, 'Không tìm thấy trang')).toBeVisible();
  await expect(picture).toHaveAttribute('data-picture', 'lost');
  await expect(page.getByRole('link', { name: 'Về trang đầu' })).toBeVisible();
  await checkFit(page);

  await page.goto('/users');
  await expect(picture).toHaveAttribute('data-picture', 'closed');
  await expect(page.getByRole('link', { name: 'Về trang đầu' })).toBeVisible();

  await page.route('**/api/v1/rooms/availability?*', (route) => route.abort());
  await page.goto('/rooms');
  await expect(page.getByRole('alert')).toContainText('Không kết nối được');
  await expect(picture).toHaveAttribute('data-picture', 'offline');
  await page.unroute('**/api/v1/rooms/availability?*');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(picture).toHaveCount(0);

  const icon = await page.request.get('/favicon.svg');
  expect(icon.headers()['content-type']).toContain('image/svg+xml');
  const licenses = await page.request.get('/licenses.txt');
  const text = await licenses.text();
  expect(text).toContain('lucide-react');
  expect(text).toContain('SIL OPEN FONT LICENSE');
  expect(blocked).toEqual([]);
});

test('the sign-in page fits the screen', async ({ page }) => {
  await page.goto('/login');
  await expect(heading(page, 'Đăng nhập')).toBeVisible();
  await checkFit(page);
});
