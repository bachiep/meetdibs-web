import { expect, test, type Page } from '@playwright/test';
import { ADMIN, asPage, checkFit, heading, inCompany, ORGANIZER, signIn } from './helpers';

const HOUR = 3_600_000;
const vietnam = (moment: number) => new Date(moment + 7 * HOUR).toISOString();
const dayFromNow = (days: number) => vietnam(Date.now() + days * 24 * HOUR).slice(0, 10);

interface Search {
  date: string;
  time: string;
  length?: string;
  people: string;
}
async function search(page: Page, { date, time, length = '1 giờ', people }: Search) {
  await page.getByLabel('Ngày', { exact: true }).fill(date);
  await page.getByLabel('Bắt đầu').selectOption(time);
  await page.getByLabel('Kéo dài').selectOption(length);
  await page.getByLabel('Số người').fill(people);
  await page.getByLabel('Số người').press('Enter');
}
const room = (page: Page, name: string) => page.getByRole('link', { name, exact: true });

/** The start of the next meeting of a sample room. Only administrators can ask for it. */
async function nextMeeting(page: Page, name: string) {
  const list = await page.request.get('/api/v1/rooms?pageSize=100', { headers: asPage(page) });
  const { items } = (await list.json()) as { items: { id: string; name: string }[] };
  const { id } = items.find((item) => item.name === name)!;
  const answer = await page.request.get(`/api/v1/rooms/${id}/upcoming-bookings`, {
    headers: asPage(page),
  });
  const upcoming = (await answer.json()) as { items: { startAt: string }[] };
  // Not the first: that one may be over before the search is sent.
  const start = vietnam(Date.parse(upcoming.items[1]!.startAt));
  return { date: start.slice(0, 10), time: start.slice(11, 16) };
}

test('TC-2-76 finds free rooms and keeps them after looking at one', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/rooms');
  await expect(page).toHaveURL(await inCompany(page, '/book'));
  await expect(heading(page, 'Đặt phòng')).toBeVisible();
  await search(page, { date: dayFromNow(80), time: '10:00', people: '9' });
  const [year, month, day] = dayFromNow(80).split('-');
  // While rooms are loading there is a second status, after this one.
  await expect(page.getByRole('status').first()).toContainText(
    `${day}/${month}/${year}, 10:00–11:00`,
  );
  // The least spare seats first; Hoa Mai has 8 seats and Phượng Vỹ is under maintenance.
  await expect(page.getByRole('listitem').first()).toContainText('Hoa Cúc');
  await expect(room(page, 'Hoa Mai')).toHaveCount(0);
  await expect(card(page, 'Phượng Vỹ')).toContainText('Đang bảo trì');

  await room(page, 'Hoa Cúc').click();
  await expect(heading(page, 'Hoa Cúc')).toBeVisible();
  await page.goBack();
  await expect(room(page, 'Hoa Cúc')).toBeVisible();
  await expect(page.getByLabel('Số người')).toHaveValue('9');
  await expect(page.getByLabel('Ngày', { exact: true })).toHaveValue(dayFromNow(80));
});

test('TC-2-77 leaves out a room that is taken', async ({ page }) => {
  await signIn(page, ADMIN.email);
  const meeting = await nextMeeting(page, 'Hoa Lan');
  await page.goto('/rooms/find');
  await search(page, { ...meeting, length: '15 phút', people: '5' });
  await expect(page.getByRole('listitem').first()).toBeVisible();
  await expect(card(page, 'Hoa Lan')).toContainText('Bận');
});

test('TC-2-78 says why there is no room', async ({ page }) => {
  await signIn(page, ADMIN.email);
  const meeting = await nextMeeting(page, 'Hội Trường Lớn');
  await page.goto('/rooms/find');
  await search(page, { ...meeting, people: '1000' });
  await expect(page.getByRole('status')).toContainText('Không có phòng nào đủ 1000 chỗ');
  await search(page, { ...meeting, length: '15 phút', people: '60' });
  await expect(page.getByRole('status')).toContainText('đều đã có người đặt');
});

test('TC-2-79 explains a wrong time next to the field', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/rooms/find');
  await page.getByText('Vừa nhất').waitFor();
  let sent = 0;
  page.on('request', (request) => (sent += request.url().includes('/availability') ? 1 : 0));
  await search(page, { date: '', time: '10:00', people: '0' });
  await expect(page.getByLabel('Ngày', { exact: true })).toHaveAccessibleDescription('Chọn ngày.');
  await expect(page.getByLabel('Số người')).toHaveAccessibleDescription('Nhập từ 1 đến 1000.');
  expect(sent).toBe(0);

  await search(page, { date: dayFromNow(-1), time: '10:00', people: '5' });
  await expect(page.getByLabel('Bắt đầu')).toHaveAccessibleDescription(/đã qua/);
  await search(page, { date: dayFromNow(91), time: '10:00', people: '5' });
  await expect(page.getByLabel('Ngày', { exact: true })).toHaveAccessibleDescription(/90 ngày/);
});

test('TC-2-80 a failed search can be sent again', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/rooms/find');
  await page.route('**/availability?*', (route) => route.fulfill({ status: 500, body: 'oops' }));
  await search(page, { date: dayFromNow(80), time: '10:00', people: '9' });
  await expect(page.getByRole('alert')).toContainText('Hệ thống gặp lỗi');
  await page.unroute('**/availability?*');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(room(page, 'Hoa Cúc')).toBeVisible();
});

test('TC-2-81 the search fits the screen and is easy to tap', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/rooms/find');
  await search(page, { date: '', time: '10:00', people: '' });
  await checkFit(page);
  await search(page, { date: dayFromNow(80), time: '10:00', people: '9' });
  await room(page, 'Hoa Cúc').waitFor();
  await checkFit(page);
});

test('TC-2-82 goes to the wrong field and drops the message once it is changed', async ({
  page,
}) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/rooms/find');
  await search(page, { date: '', time: '10:00', people: '' });
  await expect(page.getByLabel('Ngày', { exact: true })).toBeFocused();
  await search(page, { date: dayFromNow(80), time: '10:00', people: '0' });
  await expect(page.getByLabel('Số người')).toBeFocused();

  await search(page, { date: dayFromNow(-1), time: '10:00', people: '5' });
  await expect(page.getByLabel('Bắt đầu')).toBeFocused();
  await page.getByLabel('Ngày', { exact: true }).fill(dayFromNow(80));
  await expect(page.getByLabel('Bắt đầu')).toHaveAccessibleDescription('');

  await search(page, { date: dayFromNow(91), time: '10:00', people: '5' });
  await expect(page.getByLabel('Ngày', { exact: true })).toBeFocused();
  await page.getByLabel('Ngày', { exact: true }).fill(dayFromNow(80));
  await expect(page.getByLabel('Ngày', { exact: true })).toHaveAccessibleDescription('');

  await search(page, { date: dayFromNow(80), time: '10:00', people: '1000' });
  await expect(page.getByRole('status')).toContainText('Thử ít người hơn');
});

const card = (page: Page, name: string) =>
  page.getByRole('listitem').filter({ has: room(page, name) });
async function need(page: Page, type: string, count: string) {
  const add = page.getByRole('button', { name: 'Thêm ' + type, exact: true });
  const field = page.getByLabel(type, { exact: true });
  await add.or(field).waitFor();
  if (await add.isVisible()) await add.click();
  await page.getByLabel(type, { exact: true }).selectOption(count);
}
const openNeeds = (page: Page) => equipmentButton(page).click();

test('TC-2-85 finds rooms by equipment, says why, and keeps the choice', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/rooms/find');
  await openNeeds(page);
  await need(page, 'Máy chiếu', '1');
  await search(page, { date: dayFromNow(80), time: '10:00', people: '5' });
  await expect(card(page, 'Hoa Cúc')).toContainText('10 chỗ, có sẵn máy chiếu');
  await expect(card(page, 'Hoa Lan')).toContainText('6 chỗ, mang tới 1 máy chiếu');

  await room(page, 'Hoa Cúc').click();
  await expect(heading(page, 'Hoa Cúc')).toBeVisible();
  await page.goBack();
  await openNeeds(page);
  await expect(page.getByLabel('Máy chiếu', { exact: true })).toHaveValue('1');
  await expect(card(page, 'Hoa Cúc')).toContainText('có sẵn máy chiếu');

  await need(page, 'Máy chiếu', 'Không cần');

  await expect(card(page, 'Hoa Cúc')).not.toContainText('có sẵn');
});

test('TC-2-86 says that equipment is what is missing', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/rooms/find');
  await openNeeds(page);
  await need(page, 'Webcam', '10');
  await search(page, { date: dayFromNow(80), time: '10:00', people: '5' });
  await expect(page.getByRole('status')).toContainText('không đủ thiết bị');
  await expect(page.getByRole('status')).toContainText('Thử bớt thiết bị');
});

test('TC-2-87 the list of equipment fits the screen and can be loaded again', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.route('**/equipment-types', (route) => route.fulfill({ status: 500, body: 'oops' }));
  await page.goto('/rooms/find');
  await openNeeds(page);
  await expect(page.getByRole('alert')).toContainText('Hệ thống gặp lỗi');
  await page.unroute('**/equipment-types');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await need(page, 'Máy chiếu', '2');
  await need(page, 'Webcam', '1');
  await expect(page.getByLabel('Máy chiếu', { exact: true })).toHaveValue('2');
  await expect(page.getByLabel('Webcam', { exact: true })).toHaveValue('1');
  await checkFit(page);
});

test('TC-2-92 marks the room that fits best, and only that one', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/rooms/find');
  await search(page, { date: dayFromNow(80), time: '10:00', people: '5' });
  const cards = page.getByRole('listitem');
  await expect(cards.first()).toContainText('Vừa nhất');
  await expect(page.getByText('Vừa nhất')).toHaveCount(1);
  expect(await cards.count()).toBeGreaterThan(1);
  // The list shows the room layout without guests.
  await expect(cards.first().locator('[data-seat="taken"]')).toHaveCount(0);
  await expect(cards.last().locator('[data-seat="taken"]')).toHaveCount(0);
});

const equipmentButton = (page: Page) => page.getByRole('button', { name: /^Thiết bị/ });
test('TC-2-138 AC-US07-01 equipment counts kinds and preserves quantities after back', async ({
  page,
}) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/book?date=' + dayFromNow(80) + '&time=10:00&minutes=60&people=4');
  const button = equipmentButton(page);
  await expect(button).toHaveText('Thiết bị');
  await button.click();
  await need(page, 'Webcam', '2');
  await need(page, 'Máy chiếu', '1');
  await button.click();
  await expect(button).toHaveText('Thiết bị (2)');
  await expect(page.getByRole('group', { name: 'Thiết bị cần dùng' })).toBeHidden();
  const link = page.getByRole('link', { name: 'Xem phòng' });
  await expect(link).toHaveAttribute('href', /equipment=.*%3A2.*equipment=.*%3A1/);
  await link.click();
  await expect(page).toHaveURL(/\/book\//);
  await page.goBack();
  await expect(button).toHaveText('Thiết bị (2)');
  await button.click();
  await expect(page.getByLabel('Webcam', { exact: true })).toHaveValue('2');
  await expect(page.getByLabel('Máy chiếu', { exact: true })).toHaveValue('1');
  await need(page, 'Máy chiếu', 'Không cần');
  await need(page, 'Webcam', 'Không cần');
  await expect(button).toHaveText('Thiết bị');
});
test('TC-2-139 AC-US17-01 keyboard disclosure restores focus after an equipment retry', async ({
  page,
}) => {
  await signIn(page, ORGANIZER.email);
  await page.route('**/equipment-types', (r) => r.fulfill({ status: 500, body: 'oops' }));
  await page.goto('/book');
  const button = equipmentButton(page);
  await expect(button).toBeVisible();
  expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await button.press('Enter');
  const group = page.getByRole('group', { name: 'Thiết bị cần dùng' });
  await expect(group.getByRole('alert')).toBeVisible();
  await page.unroute('**/equipment-types');
  await group.getByRole('button', { name: 'Thử lại' }).press('Enter');
  await group.getByRole('button', { name: 'Thêm Webcam' }).press('Escape');
  await expect(group).toBeHidden();
  await expect(button).toBeFocused();
});
