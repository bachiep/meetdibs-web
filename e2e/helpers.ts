import { expect, type Page } from '@playwright/test';

/** Shared password of the sample accounts, public in the API repository (src/seed/seed.ts). */
export const PASSWORD = 'meetdibs sample data';
export const ADMIN = { email: 'admin@meetdibs.test', name: 'Quản Trị Mẫu' };
export const ORGANIZER = { email: 'nv01@meetdibs.test', name: 'Nguyễn Minh Anh' };

export async function fillSignIn(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
}

export async function signIn(page: Page, email: string, path = '/login') {
  await page.goto(path);
  await fillSignIn(page, email);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

export const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });

/** What only administrators have in the menu; on a phone their pages share the entry "Quản lý". */
export const adminEntries = (page: Page) =>
  page
    .getByRole('navigation', { name: 'Chính' })
    .getByRole('link', { name: /^(Thiết bị|Người dùng|Quản lý)$/ });

/** Sets roles straight through the API, to prepare a test or to put things back. */
export async function setRoles(page: Page, name: string, roles: string[]) {
  const list = await page.request.get('/api/v1/users?pageSize=100');
  const { items } = (await list.json()) as { items: { id: string; fullName: string }[] };
  const user = items.find((item) => item.fullName === name);
  if (!user) throw new Error(`No sample account named ${name}`);
  const response = await page.request.put(`/api/v1/users/${user.id}/roles`, {
    data: { roles },
    headers: { Origin: new URL(page.url()).origin },
  });
  expect(response.ok()).toBe(true);
}

/** Opens the role dialog, going through the pages until the person is found. */
export async function openRoles(page: Page, name: string) {
  const button = page.getByRole('button', { name: `Đổi vai trò của ${name}` });
  for (let number = 1; number <= 3; number++) {
    await page.goto(`/users?page=${number}`);
    await page.getByRole('table').waitFor();
    if (await button.isVisible()) break;
  }
  await button.click();
  return page.getByRole('dialog', { name: `Vai trò của ${name}` });
}

/** Opens the menu of a device in the list and picks one of its actions. */
export async function actOnDevice(page: Page, name: string, action: string) {
  await page.getByRole('button', { name: `Thao tác với ${name}`, exact: true }).click();
  await page.getByRole('button', { name: action, exact: true }).click();
}

/** No sideways scrolling, and everything that can be tapped is at least 44 px high. */
export async function checkFit(page: Page) {
  // Something on its way in measures a hair less than it is, so let it arrive first.
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((one) => one.effect?.getComputedTiming().endTime !== Infinity)
        .map((one) => one.finished),
    ),
  );
  const { overflow, small } = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    // A checkbox or radio is tapped through its label.
    small: [
      ...document.querySelectorAll(
        'button, a, select, textarea, input:not([type=checkbox], [type=radio]), label:has(input)',
      ),
    ]
      // The menu entries meant for the other screen size are not shown at all.
      .filter((element) => element.checkVisibility())
      .filter((element) => element.getBoundingClientRect().height < 44)
      .map((element) => element.textContent),
  }));
  expect(overflow).toBeLessThanOrEqual(0);
  expect(small).toEqual([]);
}
