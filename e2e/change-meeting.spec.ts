import { expect, test, type Browser, type Page } from '@playwright/test';
import { ADMIN, asPage, checkFit, heading, menuLink, signIn } from './helpers';
import { at, book, dayAfter, freeMonday, idOf, isPhone, read } from './meetings';

/** Arranges meetings in no other test. */
const BINH = 'nv05@meetdibs.test';
const main = (page: Page) => page.getByRole('main');
const button = (page: Page, name: string | RegExp) =>
  main(page).getByRole('button', { name, exact: typeof name === 'string' });
const link = (page: Page, name: string) => main(page).getByRole('link', { name, exact: true });
const MOVE = 'Đổi giờ, phòng';

interface Meeting {
  title: string;
  startAt: string;
  version: number;
  state: string;
  room: { name: string };
}
const saved = (page: Page, id: string) => read<Meeting>(page, `/meetings/${id}`);

/** A day of its own for each test. */
const day = (offset: number) => dayAfter(freeMonday(1), offset);

async function openMeeting(page: Page, id: string, title: string) {
  await page.goto(`/meetings/${id}`);
  await expect(heading(page, title)).toBeVisible();
}
async function asAdmin(browser: Browser, id: string, change: (admin: Page) => Promise<void>) {
  const admin = await browser.newPage();
  await signIn(admin, ADMIN.email, `/meetings/${id}`);
  await change(admin);
  await admin.close();
}
const patch = async (page: Page, id: string, data: object) => {
  const { version } = await saved(page, id);
  const answer = await page.request.patch(`/api/v1/meetings/${id}`, {
    headers: asPage(page),
    data: { version, ...data },
  });
  expect(answer.ok(), await answer.text()).toBe(true);
};

test('TC-4-27 AC-US02-01 a meeting moves to another hour and room', async ({ page }) => {
  await signIn(page, BINH);
  const date = day(0);
  const id = await book(page, 'M1', at(date, '09:00'), at(date, '10:00'), {
    room: 'Hoa Mai',
    device: 'Webcam',
  });
  await openMeeting(page, id, 'M1');
  await link(page, MOVE).click();
  await expect(heading(page, MOVE)).toBeFocused();
  await expect(main(page)).toContainText('Đang đổi: M1');
  await checkFit(page);
  // Its own booking is no reason to call the room taken.
  const mine = main(page)
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name: 'Hoa Mai', exact: true }) });
  await expect(mine).toContainText('Trống');

  await page.getByLabel('Bắt đầu', { exact: true }).selectOption('11:00');
  await expect(page).toHaveURL(new RegExp(`time=11%3A00.*meeting=${id}`));
  await main(page).getByRole('link', { name: 'Hoa Cúc', exact: true }).click();
  await expect(heading(page, 'Hoa Cúc')).toBeVisible();
  await expect(main(page)).toContainText('Đang đổi: M1');
  await expect(page.getByLabel('Nội dung họp')).toHaveCount(0);
  await checkFit(page);
  await button(page, 'Đổi sang 11:00 – 12:00').click();
  await expect(heading(page, 'M1')).toBeVisible();
  await expect(main(page)).toContainText('Đã lưu thay đổi');
  await expect(main(page)).toContainText('11:00–12:00');
  await expect(main(page)).toContainText('Hoa Cúc');
  await expect(main(page)).toContainText(/Webcam.*, mã WC-/);
  // What was looked for while moving is not what the next booking starts from.
  await menuLink(page, 'Đặt phòng').click();
  await expect(heading(page, 'Đặt phòng')).toBeVisible();
  await expect(main(page)).not.toContainText('Đang đổi');
  await expect(page).not.toHaveURL(/meeting=/);
});

test('TC-4-28 AC-US02-02 the old hour stays when the new one is just gone', async ({
  page,
  browser,
}) => {
  await signIn(page, BINH);
  const date = day(1);
  const id = await book(page, 'M1', at(date, '09:00'), at(date, '10:00'), { room: 'Hoa Mai' });
  const room = await idOf(page, '/rooms?pageSize=100', 'Hoa Mai');
  await page.goto(`/book/${room}?date=${date}&time=14:00&minutes=60&people=2&meeting=${id}`);
  const save = button(page, 'Đổi sang 14:00 – 15:00');
  await expect(save).toBeEnabled();
  await asAdmin(browser, id, async (admin) => {
    await book(admin, 'Nhanh hơn', at(date, '14:00'), at(date, '15:00'), { room: 'Hoa Mai' });
  });
  await save.click();
  await expect(main(page).getByRole('alert')).toContainText('Hoa Mai vừa có người đặt');
  await expect(main(page).getByRole('alert')).toContainText(/vẫn giữ cho bạn: .*09:00–10:00/);
  expect((await saved(page, id)).startAt).toBe(at(date, '09:00'));
  await link(page, 'Giữ như cũ').click();
  await expect(main(page)).toContainText('09:00–10:00');
});

test('TC-4-28 AC-US02-03 what was typed stays next to what somebody else changed', async ({
  page,
  browser,
}) => {
  await signIn(page, BINH);
  const date = day(2);
  const id = await book(page, 'M1', at(date, '09:00'), at(date, '10:00'), { room: 'Hoa Mai' });
  await openMeeting(page, id, 'M1');
  await button(page, 'Sửa nội dung').click();
  const box = page.getByRole('dialog', { name: 'Sửa nội dung' });
  await box.getByLabel('Nội dung họp').fill('Tên của Bình');
  await checkFit(page);
  await asAdmin(browser, id, (admin) =>
    patch(admin, id, { title: 'Tên của An', description: 'An thêm' }),
  );
  await box.getByRole('button', { name: 'Lưu' }).click();
  await expect(box.getByRole('alert')).toContainText('Nội dung họp mới: Tên của An');
  await expect(box.getByRole('alert')).toContainText('Mô tả mới: An thêm');
  await expect(box.getByLabel('Nội dung họp')).toHaveValue('Tên của Bình');
  expect((await saved(page, id)).title).toBe('Tên của An');
  await box.getByRole('button', { name: 'Lưu' }).click();
  await expect(heading(page, 'Tên của Bình')).toBeVisible();
  // Only what Bình typed was replaced.
  await expect(main(page)).toContainText('An thêm');

  // The same while looking for another hour.
  await link(page, MOVE).click();
  await main(page).getByRole('link', { name: 'Hoa Mai', exact: true }).click();
  await expect(heading(page, 'Hoa Mai')).toBeVisible();
  await page.getByLabel('Bắt đầu', { exact: true }).selectOption('15:00');
  const save = button(page, 'Đổi sang 15:00 – 16:00');
  await expect(save).toBeEnabled();
  await asAdmin(browser, id, (admin) =>
    patch(admin, id, { startAt: at(date, '11:00'), endAt: at(date, '12:00') }),
  );
  await save.click();
  await expect(main(page).getByRole('alert')).toContainText('Cuộc họp vừa được người khác sửa');
  await expect(main(page).getByRole('alert')).toContainText('11:00–12:00');
  await save.click();
  await expect(main(page)).toContainText('15:00–16:00');
});

test('TC-4-29 AC-US09-01 AC-US09-02 cancelling needs a reason', async ({ page }) => {
  await signIn(page, BINH);
  const date = day(3);
  const id = await book(page, 'Sẽ bị hủy', at(date, '09:00'), at(date, '10:00'), {
    room: 'Hoa Mai',
  });
  await openMeeting(page, id, 'Sẽ bị hủy');
  await button(page, 'Hủy cuộc họp').click();
  const box = page.getByRole('dialog', { name: 'Hủy cuộc họp này?' });
  const confirm = box.getByRole('button', { name: 'Hủy cuộc họp' });
  await expect(box.getByRole('radio').first()).toBeVisible();
  await expect(confirm).toBeDisabled();
  await checkFit(page);
  await box.getByRole('button', { name: 'Không hủy' }).click();
  await expect(box).toHaveCount(0);
  expect((await saved(page, id)).state).toBe('UPCOMING');

  await button(page, 'Hủy cuộc họp').click();
  await box.getByRole('radio').first().check();
  await confirm.click();
  await expect(box).toHaveCount(0);
  await expect(main(page)).toContainText('Đã hủy');
  await expect(main(page).getByRole('button')).toHaveCount(0);
  await page.goto('/my-meetings?week=' + date);
  await expect(main(page).getByRole('listitem').filter({ hasText: 'Sẽ bị hủy' })).toContainText(
    'Đã hủy',
  );
});

test('TC-4-30 AC-US02-04 AC-US02-05 only what is still possible is offered', async ({ page }) => {
  await signIn(page, BINH);
  const date = day(4);
  const id = await book(page, 'M1', at(date, '09:00'), at(date, '10:00'), { room: 'Hoa Mai' });
  const real = await saved(page, id);
  const show = async (more: object) => {
    await page.unrouteAll();
    await page.route(`**/api/v1/meetings/${id}`, (route) =>
      route.fulfill({ json: { ...real, ...more } }),
    );
    await openMeeting(page, id, 'M1');
  };
  const offered = async () => [
    await link(page, MOVE).count(),
    await button(page, 'Sửa nội dung').count(),
    await button(page, 'Hủy cuộc họp').count(),
  ];
  await show({});
  expect(await offered()).toEqual([1, 1, 1]);
  await show({ state: 'AWAITING_CHECK_IN' });
  expect(await offered()).toEqual([0, 1, 1]);
  for (const state of ['CHECKED_IN', 'IN_PROGRESS']) {
    await show({ state });
    expect(await offered()).toEqual([0, 1, 0]);
  }
  for (const state of ['CANCELLED', 'NO_SHOW', 'ENDED']) {
    await show({ state });
    expect(await offered()).toEqual([0, 0, 0]);
  }
  const other = { id: '00000000-0000-7000-8000-000000000002', fullName: 'Lê Văn Chi' };
  await show({ organizer: other, myResponse: 'ACCEPTED' });
  expect(await offered()).toEqual([0, 0, 0]);

  // An address kept from before does not lead anywhere either.
  await show({ state: 'CANCELLED' });
  await page.goto(`/book?meeting=${id}`);
  await expect(heading(page, 'Không đổi giờ, phòng được nữa')).toBeVisible();
  await checkFit(page);
});

test('TC-4-31 AC-US17-01 AC-US17-03 a lost answer is said, and nothing happens twice', async ({
  page,
}) => {
  await signIn(page, BINH);
  const date = dayAfter(day(4), isPhone() ? 1 : 2);
  const id = await book(page, 'M1', at(date, '09:00'), at(date, '10:00'), { room: 'Hoa Mai' });
  /** The request arrives, its answer does not. */
  const loseAnswer = async (path: string) => {
    let isLost = false;
    await page.route(`**/api/v1/meetings/${id}${path}`, async (route) => {
      if (isLost || route.request().method() === 'GET') return route.fallback();
      isLost = true;
      await route.fetch();
      await route.abort();
    });
  };
  const room = await idOf(page, '/rooms?pageSize=100', 'Hoa Mai');
  await page.goto(`/book/${room}?date=${date}&time=14:00&minutes=60&people=2&meeting=${id}`);
  await loseAnswer('');
  await button(page, 'Đổi sang 14:00 – 15:00').click();
  await expect(main(page).getByRole('alert')).toContainText('Chưa biết đã đổi được chưa');
  await checkFit(page);
  await button(page, 'Kiểm tra lại').click();
  await expect(main(page)).toContainText('Đã lưu thay đổi');
  expect((await saved(page, id)).version).toBe(2);

  await button(page, 'Hủy cuộc họp').click();
  const box = page.getByRole('dialog');
  await box.getByRole('radio').last().check();
  await loseAnswer('/cancel');
  await box.getByRole('button', { name: 'Hủy cuộc họp' }).click();
  await expect(box.getByRole('alert')).toContainText('Chưa biết đã hủy được chưa');
  await checkFit(page);
  await box.getByRole('button', { name: 'Hủy cuộc họp' }).click();
  await expect(main(page)).toContainText('Đã hủy');
  expect((await saved(page, id)).version).toBe(3);
});
