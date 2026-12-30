import { expect, test, type Page } from '@playwright/test';
import { ADMIN, checkFit, heading, ORGANIZER, signIn } from './helpers';

const nameField = (page: Page) => page.getByLabel('Tên phòng');
const seatsField = (page: Page) => page.getByLabel('Sức chứa');

test('TC-2-62 an administrator adds a room and changes it', async ({ page }) => {
  // A new name each time: rooms cannot be deleted.
  const name = `Phòng thử ${Date.now()}`;
  await signIn(page, ADMIN.email);
  await page.goto('/rooms');
  await page.getByRole('link', { name: 'Thêm phòng' }).click();
  await nameField(page).fill(`  ${name} `);
  await seatsField(page).fill('5');
  await page.getByLabel('Vị trí').fill('Tầng 9');
  await page.getByRole('button', { name: 'Thêm phòng' }).click();
  await expect(heading(page, name)).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Đã lưu phòng.');
  await expect(page.getByText('Tầng 9')).toBeVisible();

  await page.getByRole('link', { name: 'Sửa phòng' }).click();
  const sent = page.waitForRequest((request) => request.method() === 'PATCH');
  await seatsField(page).fill('7');
  await page.getByLabel('Vị trí').clear();
  await page.getByRole('button', { name: 'Lưu' }).click();
  expect((await sent).postDataJSON()).toEqual({ capacity: 7, location: null });
  await expect(page.getByText('7 người')).toBeVisible();
  await expect(page.getByText('Chưa có')).toBeVisible();
});

test('TC-2-62 saving without a change is not an error', async ({ page }) => {
  await signIn(page, ADMIN.email);
  await page.goto('/rooms');
  await page.getByRole('link', { name: 'Hoa Mai' }).click();
  await page.getByRole('link', { name: 'Sửa phòng' }).click();
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(heading(page, 'Hoa Mai')).toBeVisible();
});

test('TC-2-63 mistakes are shown next to the field', async ({ page }) => {
  await signIn(page, ADMIN.email);
  await page.goto('/rooms/new');
  let saves = 0;
  page.on('request', (request) => (saves += request.method() === 'POST' ? 1 : 0));
  await seatsField(page).fill('0');
  await page.getByRole('button', { name: 'Thêm phòng' }).click();
  await expect(nameField(page)).toHaveAccessibleDescription('Nhập tên phòng.');
  await expect(nameField(page)).toBeFocused();
  await expect(seatsField(page)).toHaveAccessibleDescription('Nhập số từ 1 đến 1000.');
  expect(saves).toBe(0);
  await checkFit(page); // TC-2-65

  await nameField(page).fill('hoa mai');
  await seatsField(page).fill('8');
  await page.getByRole('button', { name: 'Thêm phòng' }).click();
  await expect(nameField(page)).toHaveAccessibleDescription('Tên này đã được dùng. Chọn tên khác.');
  await expect(nameField(page)).toBeFocused();
  await expect(seatsField(page)).toHaveValue('8');
  await checkFit(page);
});

test('TC-2-64 only administrators can add and change rooms', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/rooms');
  await page.getByRole('link', { name: 'Hoa Mai' }).waitFor();
  await expect(page.getByRole('link', { name: 'Thêm phòng' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Hoa Mai' }).click();
  await heading(page, 'Hoa Mai').waitFor();
  await expect(page.getByRole('link', { name: 'Sửa phòng' })).toHaveCount(0);
  const room = new URL(page.url()).pathname.replace('/book/', '/rooms/');
  for (const path of ['/rooms/new', `${room}/edit`]) {
    await page.goto(path);
    await expect(heading(page, 'Bạn không có quyền xem trang này')).toBeVisible();
  }
});
