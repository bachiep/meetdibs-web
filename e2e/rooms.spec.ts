import { expect, test } from '@playwright/test';
import { at, dayAfter, idOf, today } from './meetings';
import { ADMIN, checkFit, heading, menuLink, ORGANIZER, signIn } from './helpers';

test('TC-2-58 everyone finds the rooms from the menu and opens one', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await menuLink(page, 'Đặt phòng').click();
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

test('TC-2-141 AC-KT12-03 AC-KT12-05 a free interval opens the right room, date and time', async ({
  page,
}) => {
  await signIn(page, ADMIN.email);
  const id = await idOf(page, '/rooms?pageSize=100', 'Hoa Lan');
  const date = dayAfter(today(), 2);
  await page.route('**/rooms/schedule?*', async (route) => {
    const response = await route.fetch();
    const data = (await response.json()) as { rooms: { id: string; busy: unknown[] }[] };
    const room = data.rooms.find((r) => r.id === id)!;
    room.busy =
      new URL(route.request().url()).searchParams.get('date') === date
        ? [
            { startAt: at(date, '13:00'), endAt: at(date, '14:00'), meeting: null },
            { startAt: at(date, '14:30'), endAt: at(date, '15:00'), meeting: null },
          ]
        : [];
    await route.fulfill({ json: data });
  });
  await page.goto('/rooms/' + id);
  const agenda = page.getByRole('region', { name: 'Lịch phòng' });
  await agenda.getByRole('button').nth(2).click();
  await expect(agenda.getByRole('listitem').filter({ hasText: '13:00' })).toHaveText(
    /13:00\s*Đã đặt\s*tới 14:00/,
  );
  await expect(agenda.getByRole('link', { name: /14:00/ })).toHaveAttribute('href', /minutes=30/);
  await page.unroute('**/rooms/schedule?*');
  await agenda.getByRole('link', { name: /08:00/ }).click();
  await expect(page).toHaveURL(new RegExp('/book/' + id + '\\?'));
  await expect(page.getByLabel('Ngày', { exact: true })).toHaveValue(date);
  await expect(page.getByLabel('Bắt đầu', { exact: true })).toHaveValue('08:00');
});
test('TC-2-142 AC-US10-01 AC-US17-03 maintenance and failed schedule keep management usable', async ({
  page,
}) => {
  await signIn(page, ADMIN.email);
  const id = await idOf(page, '/rooms?pageSize=100', 'Phượng Vỹ');
  await page.goto('/rooms/' + id);
  const agenda = page.getByRole('region', { name: 'Lịch phòng' });
  await expect(agenda).toContainText('Đang bảo trì');
  await expect(agenda.getByRole('link')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Đặt phòng này' })).toHaveCount(0);
  await page.route('**/rooms/schedule?*', (r) => r.fulfill({ status: 500, body: 'oops' }));
  await page.goto('/rooms/' + (await idOf(page, '/rooms?pageSize=100', 'Hoa Lan')));
  await expect(agenda.getByRole('alert')).toBeVisible();
  await expect(heading(page, 'Hoa Lan')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Đổi trạng thái' })).toBeEnabled();
  await page.unroute('**/rooms/schedule?*');
  await agenda.getByRole('button', { name: 'Thử lại' }).click();
  await expect(agenda.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Đặt phòng này' })).toBeVisible();
});
test('TC-2-143 AC-US10-01 only administrators see room management', async ({ page, browser }) => {
  await signIn(page, ADMIN.email);
  const id = await idOf(page, '/rooms?pageSize=100', 'Hoa Lan');
  await page.goto('/rooms/' + id);
  await expect(page.getByRole('heading', { name: 'Quản lý phòng' })).toBeVisible();
  const guest = await browser.newPage();
  await signIn(guest, ORGANIZER.email);
  await guest.goto('/rooms/' + id);
  await expect(guest).toHaveURL(new RegExp('/book/' + id));
  await expect(guest.getByRole('heading', { name: 'Quản lý phòng' })).toHaveCount(0);
  await guest.close();
});
