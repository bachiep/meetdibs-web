import { expect, test, type Page } from '@playwright/test';
import { checkFit, fillSignIn, heading, PASSWORD, signIn } from './helpers';

/** Used by no other test, because its password changes here. */
const PERSON = 'nv09@meetdibs.test';
const NEW_PASSWORD = 'bon con meo di hop sang nay';
const newPassword = (page: Page) => page.getByLabel('Mật khẩu mới', { exact: true });
const lastRequest = (page: Page) => {
  const sent: unknown[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST') sent.push(request.postDataJSON());
  });
  return sent;
};

test('AC-KT02-03 a forgotten password gets the same answer for any email', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('link', { name: 'Quên mật khẩu' }).click();
  await expect(heading(page, 'Quên mật khẩu')).toBeVisible();
  await page.getByRole('button', { name: 'Gửi liên kết' }).click();
  await expect(page.getByText('Nhập email.')).toBeVisible();
  await checkFit(page);
  await page.getByLabel('Email').fill('khong-co@example.test');
  await page.getByRole('button', { name: 'Gửi liên kết' }).click();
  await expect(page.getByRole('status')).toContainText('Nếu khong-co@example.test có tài khoản');
  await checkFit(page);
});

test('TC-6-15 AC-KT02-05 opening the link does nothing until the button', async ({ page }) => {
  const sent = lastRequest(page);
  for (let time = 0; time < 3; time++) {
    await page.goto('/reset-password#a-token');
    await expect(heading(page, 'Đặt mật khẩu mới')).toBeVisible();
    await page.reload();
  }
  expect(sent).toEqual([]);

  await newPassword(page).fill('ngắn quá');
  await page.getByRole('button', { name: 'Lưu mật khẩu' }).click();
  await expect(page.getByText('Cần ít nhất 15 ký tự')).toBeVisible();
  expect(sent).toEqual([]);
  await checkFit(page);

  // No mail arrives here; that the API does its part is tested there.
  await page.route('**/auth/reset-password', (route) => route.fulfill({ status: 204 }));
  await newPassword(page).fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Lưu mật khẩu' }).click();
  await expect(heading(page, 'Đã đổi mật khẩu')).toBeVisible();
  expect(sent).toEqual([{ token: 'a-token', password: NEW_PASSWORD }]);
  await page.getByRole('link', { name: 'Đăng nhập' }).click();
  await expect(heading(page, 'Đăng nhập')).toBeVisible();
});

test('AC-KT02-02 a link that no longer works offers a new one', async ({ page }) => {
  await page.goto('/reset-password#not-a-real-token');
  await newPassword(page).fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Lưu mật khẩu' }).click();
  await expect(heading(page, 'Liên kết không dùng được')).toBeVisible();
  await page.getByRole('link', { name: 'Xin liên kết mới' }).click();
  await expect(heading(page, 'Quên mật khẩu')).toBeVisible();
});

test('AC-KT02-08 changes the password and signs out the other browser', async ({
  page,
  browser,
}) => {
  await signIn(page, PERSON);
  const other = await browser.newPage();
  await signIn(other, PERSON);
  await page.getByRole('link', { name: 'Tài khoản' }).click();
  const dialog = page.getByRole('dialog', { name: 'Đổi mật khẩu' });
  const change = async (from: string, to: string) => {
    await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
    await dialog.getByLabel('Mật khẩu hiện tại').fill(from);
    await newPassword(page).fill(to);
    await dialog.getByRole('button', { name: 'Lưu' }).click();
  };

  await change('not my password', NEW_PASSWORD);
  await expect(dialog.getByText('Mật khẩu hiện tại không đúng.')).toBeVisible();
  await checkFit(page);
  await dialog.getByRole('button', { name: 'Đóng' }).click();
  await change(PASSWORD, 'passwordpassword');
  await expect(dialog.getByText('Mật khẩu này dễ đoán')).toBeVisible();
  await dialog.getByRole('button', { name: 'Đóng' }).click();

  await change(PASSWORD, NEW_PASSWORD);
  await expect(page.getByRole('status')).toContainText('Đã đổi mật khẩu');
  try {
    await other.reload();
    await expect(heading(other, 'Đăng nhập')).toBeVisible();
    await fillSignIn(other, PERSON, NEW_PASSWORD);
    await other.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(other).toHaveURL(/\/c\//);
  } finally {
    await change(NEW_PASSWORD, PASSWORD);
    await expect(page.getByRole('status')).toContainText('Đã đổi mật khẩu');
    await other.close();
  }
});
