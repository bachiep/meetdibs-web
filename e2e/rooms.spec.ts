import { expect, test } from '@playwright/test';
import { ADMIN, checkFit, heading, ORGANIZER, signIn } from './helpers';

test('TC-2-58 everyone finds the rooms from the menu and opens one', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.getByRole('link', { name: 'Đặt phòng', exact: true }).click();
  await expect(page).toHaveURL(/\/book(\?|$)/);
  await expect(heading(page, 'Đặt phòng')).toBeVisible();
  await page.getByRole('button', { name: 'Dòng thời gian' }).click();
  const room = page.getByRole('listitem').filter({ hasText: 'Hoa Cúc' });
  await expect(room).toContainText('Tầng 3, 10 chỗ');
  await expect(room).toContainText('Máy chiếu');
  await expect(page.getByRole('listitem').filter({ hasText: 'Phượng Vỹ' })).toContainText(
    'Đang bảo trì',
  );

  await room.getByRole('link', { name: 'Hoa Cúc' }).click();
  await expect(heading(page, 'Hoa Cúc')).toBeVisible();
  await expect(page).toHaveURL(/\/book\/[0-9a-f-]{36}\?/);
  await expect(page.getByText('10 chỗ', { exact: true })).toBeVisible();
  await expect(page.getByText('Tầng 3')).toBeVisible();
  await page.getByRole('link', { name: 'Tất cả phòng' }).click();
  await expect(page).toHaveURL(/\/book(\?|$)/);
});

test('TC-2-59 a room that does not exist says so', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  for (const id of ['00000000-0000-7000-8000-000000000000', 'khong-phai-ma']) {
    await page.goto(`/rooms/${id}`);
    await expect(heading(page, 'Không tìm thấy phòng')).toBeVisible();
  }
});

test('TC-2-60 a failed room list can be loaded again', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.route('**/api/v1/rooms/availability?*', (route) =>
    route.fulfill({ status: 500, body: 'oops' }),
  );
  await page.goto('/rooms');
  await expect(page.getByRole('alert')).toContainText('Hệ thống gặp lỗi');
  await page.unroute('**/api/v1/rooms/availability?*');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByRole('link', { name: 'Hoa Cúc' })).toBeVisible();
});

test('TC-2-61 the room pages fit the screen and are easy to tap', async ({ page }) => {
  await signIn(page, ADMIN.email);
  await page.goto('/rooms');
  await page.getByRole('link', { name: 'Hoa Cúc' }).waitFor();
  await checkFit(page);
  await page.getByRole('link', { name: 'Hoa Cúc' }).click();
  await heading(page, 'Hoa Cúc').waitFor();
  await expect(page.getByText('Đang hoạt động')).toBeVisible();
  await checkFit(page);
});
