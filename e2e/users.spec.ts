import { expect, test, type Page } from '@playwright/test';
import {
  actionsOn,
  actOnPerson,
  ADMIN,
  adminEntries,
  checkFit,
  heading,
  inCompany,
  openRoles,
  ORGANIZER,
  PASSWORD,
  setRoles,
  signIn,
} from './helpers';

test('TC-1-17 the page number survives a reload', async ({ page }) => {
  await signIn(page, ADMIN.email, '/users');
  await page.getByRole('link', { name: 'Trang sau' }).click();
  await expect(page).toHaveURL(await inCompany(page, '/users?page=2'));
  await page.reload();
  await expect(page.getByText('Trang 2/2')).toBeVisible();
  await expect(page.getByRole('row', { name: /Thao tác với/ })).toHaveCount(10);
});

test('TC-1-18 a failed list can be loaded again', async ({ page }) => {
  await page.route('**/api/v1/users?*', (route) => route.fulfill({ status: 500, body: 'oops' }));
  await signIn(page, ADMIN.email, '/users');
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
  await expect(actionsOn(page, ORGANIZER.name)).toBeFocused();
  await other.reload();
  await expect(adminEntries(other).first()).toBeVisible();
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
    await expect(adminEntries(page)).toHaveCount(0);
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
  await page.goto('/users');
  await page.getByLabel('Email').waitFor(); // Tab does nothing before the form is there
  await tabTo(page, 'Email');
  await page.keyboard.type(ADMIN.email);
  await page.keyboard.press('Tab');
  await page.keyboard.type(PASSWORD);
  await page.keyboard.press('Enter');
  await expect(heading(page, 'Người dùng')).toBeVisible();
  await page.getByRole('table').waitFor();

  const button = `Thao tác với ${ORGANIZER.name}`;
  const openDialog = async () => {
    await page.keyboard.press('Enter');
    await tabTo(page, 'Đổi vai trò');
    await page.keyboard.press('Enter');
  };
  await tabTo(page, button);
  await openDialog();
  const dialog = page.getByRole('dialog');
  await tabTo(page, 'Người tham dự');
  await page.keyboard.press('Space');
  await expect(dialog.getByLabel('Người tham dự')).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toHaveCount(0); // removed, not only hidden
  await expect(page.getByRole('button', { name: button })).toBeFocused();

  await openDialog();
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
  await signIn(page, ADMIN.email, '/users');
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

test('TC-6-22 AC-US19-01, 02 finds people by name, email and status', async ({ page }) => {
  await signIn(page, ADMIN.email, '/users?page=2');
  await page.getByLabel('Tìm người').fill('minh anh');
  await expect(page).toHaveURL(/\/users\?q=minh\+anh$/); // from the first page again
  await expect(actionsOn(page, ORGANIZER.name)).toBeVisible();
  await expect(page.getByText('1 người')).toBeVisible();

  await page.getByLabel('Trạng thái').selectOption('Ngừng dùng');
  await expect(page.getByText('Không tìm thấy ai khớp.')).toBeVisible();
  await checkFit(page);
  await page.getByRole('link', { name: 'Xóa bộ lọc' }).click();
  await expect(page.getByText(/^\d\d người$/)).toBeVisible();
  await expect(page.getByLabel('Tìm người')).toHaveValue('');

  await page.getByLabel('Trạng thái').selectOption('Bị khóa');
  await page.reload();
  await expect(page.getByLabel('Trạng thái')).toHaveValue('LOCKED');
  await expect(actionsOn(page, 'La Quốc Việt')).toBeVisible();
  await expect(page.getByText('1 người')).toBeVisible();
});

test('AC-US19-05 changes the name and the department of somebody', async ({ page }) => {
  await signIn(page, ADMIN.email);
  const name = 'Cao Phương Thảo';
  const save = async (from: string, to: string, department: string) => {
    const dialog = await actOnPerson(page, from, 'Sửa');
    await expect(dialog.getByLabel('Email')).toHaveAttribute('readonly');
    await dialog.getByLabel('Họ tên').fill('  ');
    await dialog.getByRole('button', { name: 'Lưu' }).click();
    await expect(dialog.getByText('Nhập họ tên.')).toBeVisible();
    await checkFit(page);
    await dialog.getByLabel('Họ tên').fill(to);
    await dialog.getByLabel('Phòng ban').selectOption(department);
    await dialog.getByRole('button', { name: 'Lưu' }).click();
    await expect(page.getByRole('status')).toHaveText(`Đã lưu ${to}.`);
  };
  await save(name, 'Cao Phương Thảo Mới', 'Nhân sự');
  await page.goto('/users?q=nv20');
  const row = page.getByRole('row', { name: /Cao Phương Thảo Mới/ });
  await expect(row.getByText('Nhân sự')).toBeVisible();
  await save('Cao Phương Thảo Mới', name, 'Chưa có');
});

test('AC-US19-04 shows the meetings before somebody is locked out', async ({ page, browser }) => {
  const person = { email: 'nv10@meetdibs.test', name: 'Hồ Nhật Nam' };
  const theirs = await browser.newPage();
  await signIn(theirs, person.email);
  await signIn(page, ADMIN.email);
  const set = async (status: string) => {
    const dialog = await actOnPerson(page, person.name, 'Khóa hoặc ngừng dùng');
    await dialog.getByLabel(status).check();
    return dialog;
  };
  await page.route('**/users/*/upcoming-bookings', (route) =>
    route.fulfill({
      json: {
        total: 1,
        items: [
          {
            meetingId: '00000000-0000-7000-8000-000000000001',
            title: 'Họp giao ban',
            organizerName: person.name,
            roomName: 'Hoa Mai',
            startAt: '2027-03-01T02:00:00.000Z',
            endAt: '2027-03-01T03:00:00.000Z',
            attendees: 4,
          },
        ],
      },
    }),
  );
  const dialog = await set('Bị khóa');
  await expect(dialog.getByRole('alert')).toContainText('1 cuộc họp sắp tới');
  await expect(dialog.getByText('Họp giao ban')).toBeVisible();
  await checkFit(page);
  try {
    await dialog.getByRole('button', { name: 'Lưu' }).click();
    await expect(page.getByRole('status')).toHaveText(`${person.name}: bị khóa.`);
    await theirs.reload();
    await expect(theirs.getByText(/Bạn đang bị khóa/)).toBeVisible();
  } finally {
    const again = await set('Đang hoạt động');
    await again.getByRole('button', { name: 'Lưu' }).click();
    await expect(page.getByRole('status')).toHaveText(`${person.name}: đang hoạt động.`);
    await theirs.close();
  }
});

test('BR-30 nobody can lock themselves or the owner out', async ({ page }) => {
  await signIn(page, ADMIN.email, `/users?q=${ADMIN.email}`);
  await actionsOn(page, ADMIN.name).click();
  await expect(page.getByRole('button', { name: 'Sửa', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Khóa hoặc ngừng dùng' })).toHaveCount(0);
});

test('people change their own name', async ({ page }) => {
  await signIn(page, 'nv19@meetdibs.test', '/account');
  const rename = async (to: string) => {
    await page.getByRole('button', { name: 'Đổi họ tên' }).click();
    const dialog = page.getByRole('dialog', { name: 'Đổi họ tên' });
    await dialog.getByLabel('Họ tên').fill(to);
    await checkFit(page);
    await dialog.getByRole('button', { name: 'Lưu' }).click();
    await expect(dialog).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('definition').filter({ hasText: to })).toBeVisible();
  };
  await rename('Lương Đình Thắng Lợi');
  await rename('Lương Đình Thắng');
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
