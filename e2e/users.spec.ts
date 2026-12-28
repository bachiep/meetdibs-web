import { expect, test, type Page } from '@playwright/test';
import { ADMIN, heading, openRoles, ORGANIZER, PASSWORD, setRoles, signIn } from './helpers';

test('TC-1-17 the page number survives a reload', async ({ page }) => {
  await signIn(page, ADMIN.email);
  await page.getByRole('link', { name: 'Trang sau' }).click();
  await expect(page).toHaveURL('/users?page=2');
  await page.reload();
  await expect(page.getByText('Trang 2/2')).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(10);
});

test('TC-1-18 a failed list can be loaded again', async ({ page }) => {
  await page.route('**/api/v1/users?*', (route) => route.fulfill({ status: 500, body: 'oops' }));
  await signIn(page, ADMIN.email);
  await expect(page.getByRole('alert')).toContainText('Hệ thống gặp lỗi');
  await page.unroute('**/api/v1/users?*');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByText(ORGANIZER.name)).toBeVisible();
});

test('TC-1-19 a new administrator sees the user menu', async ({ page, browser }) => {
  const other = await browser.newPage();
  await signIn(other, ORGANIZER.email);
  await signIn(page, ADMIN.email);
  const dialog = await openRoles(page, ORGANIZER.name);
  await dialog.getByLabel('Quản trị viên').check();
  await dialog.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByRole('status')).toHaveText(`Đã lưu vai trò của ${ORGANIZER.name}.`);
  const button = page.getByRole('button', { name: `Đổi vai trò của ${ORGANIZER.name}` });
  await expect(button).toBeFocused();
  await other.reload();
  await expect(other.getByRole('link', { name: 'Người dùng' })).toBeVisible();
  await other.close();
  await setRoles(page, ORGANIZER.name, ['ORGANIZER']);
});

test('TC-1-20 a person keeps at least one role', async ({ page }) => {
  await signIn(page, ADMIN.email);
  let saves = 0;
  page.on('request', (request) => (saves += request.method() === 'PUT' ? 1 : 0));
  const dialog = await openRoles(page, ORGANIZER.name);
  await dialog.getByLabel('Người đặt lịch').uncheck();
  await dialog.getByRole('button', { name: 'Lưu' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Chọn ít nhất một vai trò.');
  expect(saves).toBe(0);
});

test('TC-1-21 the last administrator stays', async ({ page }) => {
  await signIn(page, ADMIN.email);
  const dialog = await openRoles(page, ADMIN.name);
  await dialog.getByLabel('Người đặt lịch').check();
  await dialog.getByLabel('Quản trị viên').uncheck();
  await dialog.getByRole('button', { name: 'Lưu' }).click();
  await expect(dialog.getByRole('alert')).toHaveText(
    'Phải còn ít nhất một quản trị viên đang hoạt động.',
  );
  await expect(dialog.getByLabel('Quản trị viên')).toBeChecked();
  await expect(dialog.getByLabel('Người đặt lịch')).not.toBeChecked();
});

test('TC-1-22 giving up the role takes effect at once', async ({ page, browser }) => {
  await signIn(page, ADMIN.email);
  await setRoles(page, ORGANIZER.name, ['ADMIN']);
  const second = await browser.newPage();
  await signIn(second, ORGANIZER.email);
  try {
    const dialog = await openRoles(page, ADMIN.name);
    await dialog.getByLabel('Người đặt lịch').check();
    await dialog.getByLabel('Quản trị viên').uncheck();
    await dialog.getByRole('button', { name: 'Lưu' }).click();
    await expect(heading(page, 'Bạn không có quyền xem trang này')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Người dùng' })).toHaveCount(0);
  } finally {
    await setRoles(second, ADMIN.name, ['ADMIN']);
    await setRoles(page, ORGANIZER.name, ['ORGANIZER']);
    await second.close();
  }
});

test('TC-1-23 without a connection, nothing is said to be saved', async ({ page, context }) => {
  await signIn(page, ADMIN.email);
  const dialog = await openRoles(page, ORGANIZER.name);
  await dialog.getByLabel('Người tham dự').check();
  await context.setOffline(true);
  await dialog.getByRole('button', { name: 'Lưu' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Không kết nối được');
  await expect(page.getByRole('status')).toHaveCount(0);
  await context.setOffline(false);
  await dialog.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByRole('status')).toContainText('Đã lưu vai trò');
  await setRoles(page, ORGANIZER.name, ['ORGANIZER']);
});

test('TC-1-24 signing in and changing a role with the keyboard only', async ({ page }) => {
  await page.goto('/login');
  await tabTo(page, 'Email');
  await page.keyboard.type(ADMIN.email);
  await page.keyboard.press('Tab');
  await page.keyboard.type(PASSWORD);
  await page.keyboard.press('Enter');
  await expect(heading(page, 'Người dùng')).toBeVisible();
  await page.getByRole('list').waitFor();

  const button = `Đổi vai trò của ${ORGANIZER.name}`;
  await tabTo(page, button);
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await tabTo(page, 'Người tham dự');
  await page.keyboard.press('Space');
  await expect(dialog.getByLabel('Người tham dự')).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toHaveCount(0); // removed, not only hidden
  await expect(page.getByRole('button', { name: button })).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(dialog.getByLabel('Người tham dự')).not.toBeChecked();
  await tabTo(page, 'Người tham dự');
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('Đã lưu vai trò');
  await setRoles(page, ORGANIZER.name, ['ORGANIZER']);
});

test('TC-1-25 every page fits the screen and is easy to tap', async ({ page }) => {
  await page.goto('/login');
  await checkFit(page);
  await signIn(page, ADMIN.email);
  await expect(page.getByText(ORGANIZER.name)).toBeVisible();
  await checkFit(page);
  await openRoles(page, ORGANIZER.name);
  await checkFit(page);
  for (const path of ['/account', '/khong-co']) {
    await page.goto(path);
    await page.getByRole('heading', { level: 1 }).waitFor();
    await checkFit(page);
  }
});

/** Presses Tab until the named control has a visible focus ring. */
async function tabTo(page: Page, name: string) {
  for (let presses = 0; presses < 40; presses++) {
    const focused = await page.evaluate(() => {
      const element = document.activeElement;
      if (!(element instanceof HTMLElement)) return null;
      const label = element instanceof HTMLInputElement ? element.labels?.[0]?.textContent : null;
      return {
        name: element.getAttribute('aria-label') ?? label ?? element.textContent,
        hasRing: getComputedStyle(element).outlineStyle === 'solid',
      };
    });
    if (focused?.name.trim() === name) {
      expect(focused.hasRing).toBe(true);
      return;
    }
    await page.keyboard.press('Tab');
  }
  throw new Error(`Tab never reached "${name}"`);
}

async function checkFit(page: Page) {
  const { overflow, small } = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    // A checkbox is tapped through its label.
    small: [...document.querySelectorAll('button, a, input:not([type=checkbox]), label:has(input)')]
      .filter((element) => element.getBoundingClientRect().height < 44)
      .map((element) => element.textContent),
  }));
  expect(overflow).toBeLessThanOrEqual(0);
  expect(small).toEqual([]);
}
