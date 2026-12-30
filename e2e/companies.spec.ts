import { expect, test, type Page } from '@playwright/test';
import {
  checkFit,
  fillSignIn,
  heading,
  IN_BOTH,
  inCompany,
  menuLink,
  myCompanies,
  ORGANIZER,
  signIn,
} from './helpers';

const FIRST = 'Sao Mai';
const SECOND = 'Bến Xanh';
/** Only the first company has it. */
const ROOM_OF_FIRST = 'Hoa Cúc';
const ROOM_OF_SECOND = 'Sóng Biển';

const switcher = (page: Page) => page.getByRole('button', { name: /Đổi công ty/ });
const room = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const addressOf = async (page: Page, name: string) =>
  `/c/${(await myCompanies(page.request)).find((company) => company.name === name)!.id}`;

/** Signs in somebody who has to choose a company first. */
async function signInToChoose(page: Page, path = '/login') {
  await page.goto(path);
  await fillSignIn(page, IN_BOTH.email);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(heading(page, 'Chọn công ty')).toBeVisible();
}
const choose = (page: Page, name: string) =>
  page.getByRole('link', { name: new RegExp(name) }).click();

/** From the first page to the list of rooms. */
const toRooms = (page: Page) => menuLink(page, 'Đặt phòng').click();

async function switchTo(page: Page, name: string) {
  await switcher(page).click();
  await page
    .getByRole('dialog', { name: 'Đổi công ty' })
    .getByRole('link', { name: new RegExp(name) })
    .click();
}

/** Answers as the API does once somebody was locked in that company (TC-N1-14 checks the API). */
async function lock(page: Page, companyId: string) {
  await page.route('**/api/v1/**', async (route) => {
    if (/\/(me\/companies|auth\/login)$/.test(route.request().url())) {
      const response = await route.fetch();
      if (!response.ok()) return route.fulfill({ response }); // not signed in
      const { items } = (await response.json()) as { items: { id: string }[] };
      const json = {
        items: items.map((one) =>
          one.id === companyId ? { ...one, unavailable: 'PERSON_LOCKED' } : one,
        ),
      };
      return route.fulfill({ response, json });
    }
    if (route.request().headers()['company-id'] !== companyId) return route.fallback();
    return route.fulfill({
      status: 403,
      json: {
        code: 'COMPANY_UNAVAILABLE',
        message: 'Bạn đang bị khóa ở công ty này.',
        details: { reason: 'PERSON_LOCKED' },
        requestId: 'test',
      },
    });
  });
}

test('TC-N1-09 two tabs stay in two companies', async ({ page, context }) => {
  await signInToChoose(page);
  await checkFit(page);
  await choose(page, FIRST);
  await toRooms(page);
  await expect(switcher(page)).toHaveAccessibleName(`Đang ở ${FIRST}. Đổi công ty`);
  await expect(room(page, ROOM_OF_FIRST)).toBeVisible();

  const second = await context.newPage();
  await second.goto('/');
  await expect(switcher(second)).toContainText(FIRST); // the last one used on this device
  await switchTo(second, SECOND);
  await expect(room(second, ROOM_OF_SECOND)).toBeVisible();

  for (const [tab, name, own] of [
    [page, FIRST, ROOM_OF_FIRST],
    [second, SECOND, ROOM_OF_SECOND],
  ] as const) {
    await tab.reload();
    await expect(switcher(tab)).toContainText(name);
    await expect(room(tab, own)).toBeVisible();
  }
  // The first tab goes home to its own company, not to the last one used.
  await page.goto((await addressOf(page, FIRST)) + '/khong-co');
  await page.getByRole('link', { name: 'Về trang đầu' }).click();
  await expect(switcher(page)).toContainText(FIRST);
});

test('TC-N1-15 locked in one company, the other still opens', async ({ page }) => {
  await signInToChoose(page);
  const first = await addressOf(page, FIRST);
  await choose(page, FIRST);
  await toRooms(page);
  await expect(room(page, ROOM_OF_FIRST)).toBeVisible();

  // Locked while the page is open: the next request says so.
  await lock(page, first.slice(3));
  await page.getByRole('link', { name: 'Tài khoản' }).click();
  await expect(heading(page, 'Không mở được công ty này')).toBeVisible();
  await expect(page.getByText(`Bạn đang bị khóa ở ${FIRST}.`)).toBeVisible();
  await expect(room(page, ROOM_OF_FIRST)).toHaveCount(0);
  await checkFit(page);
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL('/login');

  await fillSignIn(page, IN_BOTH.email);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(heading(page, 'Chọn công ty')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: FIRST })).toContainText(
    'Bạn đang bị khóa ở công ty này',
  );
  await expect(page.getByRole('listitem').getByRole('link')).toContainText([SECOND]);
  await choose(page, SECOND);
  await toRooms(page);
  await expect(room(page, ROOM_OF_SECOND)).toBeVisible();
});

test('TC-N1-18 switching shows nothing of the company before', async ({ page, context }) => {
  await signInToChoose(page);
  await choose(page, FIRST);
  await toRooms(page);
  await expect(room(page, ROOM_OF_FIRST)).toBeVisible();
  await switcher(page).click();
  await checkFit(page);
  const target = page.getByRole('dialog').getByRole('link', { name: new RegExp(SECOND) });
  await target.waitFor();
  await context.setOffline(true);
  await target.click();
  await expect(switcher(page)).toContainText(SECOND);
  await expect(page.getByRole('alert')).toContainText('Không kết nối được');
  await expect(room(page, ROOM_OF_FIRST)).toHaveCount(0);

  await context.setOffline(false);
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(room(page, ROOM_OF_SECOND)).toBeVisible();
  await expect(room(page, ROOM_OF_FIRST)).toHaveCount(0);
});

test('TC-N1-18 an answer that comes after switching is thrown away', async ({ page }) => {
  await signInToChoose(page);
  await choose(page, FIRST);
  await toRooms(page);
  await expect(room(page, ROOM_OF_FIRST)).toBeVisible();
  const first = (await addressOf(page, FIRST)).slice(3);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let answered = 0;
  await page.route('**/rooms/availability?*', async (route) => {
    if (route.request().headers()['company-id'] !== first) return route.fallback();
    const response = await route.fetch();
    await held;
    await route.fulfill({ response }).catch(() => undefined);
    answered++;
  });
  await page.getByRole('button', { name: 'Thêm một người' }).click();
  await switchTo(page, SECOND);
  await expect(room(page, ROOM_OF_SECOND)).toBeVisible();
  release();
  await expect.poll(() => answered).toBeGreaterThan(0);
  await expect(room(page, ROOM_OF_FIRST)).toHaveCount(0);
  await expect(room(page, ROOM_OF_SECOND)).toBeVisible();
});

test('an old link opens in the only company, or in the one chosen', async ({ page, browser }) => {
  await signIn(page, ORGANIZER.email, '/rooms/find?people=5');
  await expect(page).toHaveURL(await inCompany(page, '/book?people=5'));
  await expect(switcher(page)).toHaveCount(0); // nothing to switch to
  await expect(page.getByText(FIRST, { exact: true }).filter({ visible: true })).toHaveCount(1);

  const other = await browser.newPage();
  await signInToChoose(other, '/book?people=5');
  await choose(other, SECOND);
  await expect(other).toHaveURL((await addressOf(other, SECOND)) + '/book?people=5');
  await other.close();
});

test('the account page lists the companies and opens another one', async ({ page }) => {
  await signInToChoose(page);
  await choose(page, FIRST);
  await page.getByRole('link', { name: 'Tài khoản' }).click();
  await expect(heading(page, 'Tài khoản')).toBeVisible();
  await expect(page.getByText('Người đặt lịch')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: FIRST })).toContainText('Đang mở');
  await checkFit(page);
  await choose(page, SECOND);
  await expect(page).toHaveURL((await addressOf(page, SECOND)) + '/book');
  await page.getByRole('link', { name: 'Tài khoản' }).click();
  await expect(page.getByText('Người tham dự')).toBeVisible(); // another role here
});

test('a company somebody does not belong to is not found', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  for (const id of ['00000000-0000-7000-8000-000000000000', 'abc', 'công-ty']) {
    await page.goto(`/c/${id}/book`);
    await expect(heading(page, 'Không tìm thấy công ty')).toBeVisible();
  }
  await checkFit(page);
  await choose(page, FIRST);
  await expect(room(page, ROOM_OF_FIRST)).toBeVisible();
});

test('somebody without a company is told what to do', async ({ page }) => {
  await page.route('**/api/v1/me/companies', (route) => route.fulfill({ json: { items: [] } }));
  await page.goto('/');
  await expect(heading(page, 'Bạn chưa thuộc công ty nào')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Đăng xuất' })).toBeVisible();
  await checkFit(page);
});

test('the keyboard opens the list of companies and comes back', async ({ page }) => {
  await signInToChoose(page);
  await choose(page, FIRST);
  await toRooms(page);
  await expect(room(page, ROOM_OF_FIRST)).toBeVisible();
  await switcher(page).focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Đổi công ty' });
  await expect(dialog.getByRole('link', { name: new RegExp(SECOND) })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(switcher(page)).toBeFocused();
});
