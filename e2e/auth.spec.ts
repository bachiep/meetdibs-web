import { expect, test } from '@playwright/test';
import {
  ADMIN,
  adminEntries,
  asPage,
  fillSignIn,
  heading,
  inCompany,
  ORGANIZER,
  PASSWORD,
  signIn,
} from './helpers';

test('TC-1-07 an administrator lands on finding a room', async ({ page }) => {
  await signIn(page, ADMIN.email);
  await expect(page).toHaveURL(await inCompany(page, '/book'));
  await expect(heading(page, 'Đặt phòng')).toBeVisible();
});

test('TC-1-08 an organizer lands on finding a room, without the user menu', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await expect(page).toHaveURL(await inCompany(page, '/book'));
  await expect(page.getByRole('link', { name: 'Đặt phòng' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(adminEntries(page)).toHaveCount(0);
});

test('TC-1-09 a wrong password keeps the email and returns to the password', async ({ page }) => {
  await page.goto('/login');
  await fillSignIn(page, ORGANIZER.email, 'wrong password');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.getByRole('alert')).toHaveText('Email hoặc mật khẩu không đúng.');
  await expect(page.getByLabel('Email')).toHaveValue(ORGANIZER.email);
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toBeFocused();
});

test('TC-1-10 after too many wrong passwords, says how long to wait', async ({ page }) => {
  // A new address each time, because the count lasts 15 minutes.
  const email = `khong-co-${Date.now()}@example.test`;
  await page.goto('/login');
  for (let attempt = 1; attempt <= 6; attempt++) {
    await fillSignIn(page, email, 'wrong password');
    const answered = page.waitForResponse('**/auth/login');
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await answered;
    await expect(page.getByLabel('Mật khẩu', { exact: true })).toHaveValue('');
  }
  await expect(page.getByRole('alert')).toHaveText(/Thử lại sau 1[45] phút/);
});

test('TC-1-11 two quick clicks send one request', async ({ page }) => {
  let requests = 0;
  page.on('request', (request) => (requests += request.url().endsWith('/auth/login') ? 1 : 0));
  await page.goto('/login');
  await fillSignIn(page, ORGANIZER.email);
  await page
    .getByRole('button', { name: 'Đăng nhập' })
    .evaluate((button: HTMLButtonElement) => (button.click(), button.click()));
  await expect(page).toHaveURL(await inCompany(page, '/book'));
  expect(requests).toBe(1);
});

test('TC-1-12 signing in returns to the page that was asked for', async ({ page }) => {
  await signIn(page, ADMIN.email, '/users?page=2');
  await expect(page).toHaveURL(await inCompany(page, '/users?page=2'));
  await expect(page.getByText('Trang 2/2')).toBeVisible();
});

test('TC-1-02 a return path to another site is ignored', async ({ page }) => {
  await signIn(page, ORGANIZER.email, '/login?next=//evil.test');
  await expect(page).toHaveURL(await inCompany(page, '/book'));
});

test('TC-1-13 after signing out, Back shows nothing of the old session', async ({ page }) => {
  await signIn(page, ADMIN.email, '/users');
  await expect(page.getByText(ORGANIZER.name)).toBeVisible();
  await page.getByRole('link', { name: 'Tài khoản' }).click();
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(page).toHaveURL('/login');
  await page.goBack();
  await expect(heading(page, 'Đăng nhập')).toBeVisible();
  await expect(page.getByText(ORGANIZER.name)).toHaveCount(0);
});

test('TC-1-14 signing out everywhere ends the other browser too', async ({ page, browser }) => {
  await signIn(page, ADMIN.email);
  const other = await browser.newPage();
  await signIn(other, ADMIN.email);
  await other.getByRole('link', { name: 'Tài khoản' }).click();
  await other.getByRole('button', { name: 'Đăng xuất mọi thiết bị' }).click();
  await expect(heading(other, 'Đăng nhập')).toBeVisible();
  await other.close();

  const accountPath = new URL(page.url()).pathname.replace(/\/book$/, '/account');
  await page.getByRole('link', { name: 'Tài khoản' }).click();
  await expect(page).toHaveURL('/login?next=' + encodeURIComponent(accountPath));
  await fillSignIn(page, ADMIN.email);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(await inCompany(page, '/account'));
});

test('TC-1-15 an organizer cannot open the user list', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/users');
  await expect(heading(page, 'Bạn không có quyền xem trang này')).toBeVisible();
  await expect(page).toHaveURL(await inCompany(page, '/users'));
  const answer = await page.request.get('/api/v1/users', { headers: asPage(page) });
  expect(answer.status()).toBe(403);
  expect(await answer.text()).not.toContain(ADMIN.name);
});

test('TC-1-16 an unknown address has a way back', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/khong-co');
  await expect(heading(page, 'Không tìm thấy trang')).toBeVisible();
  await page.getByRole('link', { name: 'Về trang đầu' }).click();
  await expect(page).toHaveURL(await inCompany(page, '/book'));
});

test('a server that cannot be reached is not mistaken for being signed out', async ({ page }) => {
  await page.route('**/me/companies', (route) => route.abort());
  await page.goto('/account');
  await expect(page.getByRole('alert')).toContainText('Không kết nối được');
  await page.unroute('**/me/companies');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(heading(page, 'Đăng nhập')).toBeVisible();
});

test('nothing on the page is blocked by the security policy', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) errors.push(message.text());
  });
  await signIn(page, ADMIN.email, '/users');
  await expect(page.getByText(ORGANIZER.name)).toBeVisible();
  // Fails when the file is missing or refused.
  const fonts = await page.evaluate(
    async () => (await document.fonts.load('16px "Be Vietnam Pro"', 'Đặng')).length,
  );
  expect(fonts).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('the password can be shown', async ({ page }) => {
  await page.goto('/login');
  await fillSignIn(page, ORGANIZER.email, PASSWORD);
  await page.getByRole('button', { name: 'Hiện mật khẩu' }).click();
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toHaveAttribute('type', 'text');
});
