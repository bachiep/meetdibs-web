import { expect, test, type Page } from '@playwright/test';
import { ADMIN, adminEntries, checkFit, heading, ORGANIZER, signIn } from './helpers';

const row = (page: Page, text: string) => page.getByRole('listitem').filter({ hasText: text });

async function openNewDevice(page: Page) {
  await signIn(page, ADMIN.email);
  await page.goto('/equipment');
  await page.getByRole('button', { name: 'Thêm thiết bị' }).click();
  const dialog = page.getByRole('dialog', { name: 'Thêm thiết bị' });
  await dialog.getByLabel('Loại thiết bị').waitFor();
  return dialog;
}

test('TC-2-66 an administrator adds a device to a room and changes it', async ({ page }) => {
  // Devices cannot be deleted. The newest code sorts first, so it is always on the first page.
  const code = `A-${9e12 - Date.now()}`;
  const dialog = await openNewDevice(page);
  await dialog.getByLabel('Loại thiết bị').selectOption('Bảng trắng');
  await dialog.getByLabel('Mã tài sản').fill(` ${code} `);
  await dialog.getByLabel('Tên thiết bị').fill('Bảng thử');
  await dialog.getByLabel('Nơi đặt').selectOption('Hoa Cúc');
  await dialog.getByRole('button', { name: 'Thêm thiết bị' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('status')).toHaveText('Đã lưu thiết bị Bảng thử.');
  await expect(row(page, code)).toContainText('Bảng trắng, gắn ở Hoa Cúc');

  await row(page, code).getByRole('button', { name: 'Sửa Bảng thử' }).click();
  const edit = page.getByRole('dialog', { name: 'Sửa thiết bị' });
  await edit.getByLabel('Tên thiết bị').fill('Bảng mới');
  const sent = page.waitForRequest((request) => request.method() === 'PATCH');
  await edit.getByRole('button', { name: 'Lưu' }).click();
  expect((await sent).postDataJSON()).toEqual({ name: 'Bảng mới' });
  await expect(row(page, code)).toContainText('Bảng mới');

  await page.goto('/rooms');
  await expect(row(page, 'Hoa Cúc')).toContainText('Bảng trắng');
});

test('TC-2-67 mistakes are shown next to the field', async ({ page }) => {
  const dialog = await openNewDevice(page);
  let saves = 0;
  page.on('request', (request) => (saves += request.method() === 'POST' ? 1 : 0));
  await dialog.getByRole('button', { name: 'Thêm thiết bị' }).click();
  const type = dialog.getByLabel('Loại thiết bị');
  const code = dialog.getByLabel('Mã tài sản');
  const name = dialog.getByLabel('Tên thiết bị');
  await expect(type).toHaveAccessibleDescription('Chọn loại thiết bị.');
  await expect(type).toBeFocused();
  await expect(code).toHaveAccessibleDescription('Nhập mã tài sản.');
  await expect(name).toHaveAccessibleDescription('Nhập tên thiết bị.');
  expect(saves).toBe(0);
  await checkFit(page); // TC-2-69

  await type.selectOption('Webcam');
  await code.fill('tb-001');
  await name.fill('Webcam thử');
  await dialog.getByRole('button', { name: 'Thêm thiết bị' }).click();
  await expect(code).toHaveAccessibleDescription('Mã này đã được dùng. Nhập mã khác.');
  await expect(code).toBeFocused();
  await expect(name).toHaveValue('Webcam thử');
});

test('TC-2-68 only administrators manage equipment', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.getByRole('link', { name: 'Phòng', exact: true }).waitFor();
  await expect(adminEntries(page)).toHaveCount(0);
  await page.goto('/equipment');
  await expect(heading(page, 'Bạn không có quyền xem trang này')).toBeVisible();
});

test('TC-2-69 the equipment list fits the screen and is easy to tap', async ({ page }) => {
  await signIn(page, ADMIN.email);
  const viaManage = adminEntries(page).filter({ hasText: 'Quản lý' });
  if (await viaManage.isVisible()) await viaManage.click();
  await page.getByRole('link', { name: 'Thiết bị' }).click();
  await expect(heading(page, 'Thiết bị')).toBeVisible();
  await page.getByRole('list').waitFor();
  await checkFit(page);
});

test('TC-2-70 the list and the form can be loaded again after a failure', async ({ page }) => {
  await signIn(page, ADMIN.email);
  const fail = (path: string) =>
    page.route(path, (route) => route.fulfill({ status: 500, body: 'oops' }));
  await fail('**/api/v1/equipment?*');
  await page.goto('/equipment');
  await expect(page.getByRole('alert')).toContainText('Hệ thống gặp lỗi');
  await page.unroute('**/api/v1/equipment?*');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await page.getByRole('list').waitFor();

  await fail('**/api/v1/equipment-types');
  await page.getByRole('button', { name: 'Thêm thiết bị' }).click();
  const dialog = page.getByRole('dialog', { name: 'Thêm thiết bị' });
  await expect(dialog.getByRole('alert')).toContainText('Hệ thống gặp lỗi');
  await page.unroute('**/api/v1/equipment-types');
  await dialog.getByRole('button', { name: 'Thử lại' }).click();
  await expect(dialog.getByLabel('Loại thiết bị')).toBeVisible();
});
