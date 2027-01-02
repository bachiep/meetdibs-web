import { expect, test, type Page } from '@playwright/test';
import { checkFit, heading, inCompany, ORGANIZER, signIn } from './helpers';
import { at, book, dayAfter, freeMonday, idOf, isPhone, read, today } from './meetings';

/** Only attends meetings. */
const GUEST = 'nv11@meetdibs.test';
const DAY = dayAfter(today(), 2);
const cards = (page: Page) =>
  page
    .getByRole('main')
    .getByRole('listitem')
    .filter({
      has: page.getByRole('link'),
    });
/** The large one: the only card that leads on to booking in words. */
const large = (page: Page) =>
  cards(page).filter({ has: page.getByRole('link', { name: 'Xem phòng' }) });

type Busy = [from: string, to: string][];
const room = (n: number, name: string, busy: Busy = [], capacity = 6) => ({
  id: `00000000-0000-7000-8000-00000000000${n}`,
  name,
  status: 'ACTIVE',
  capacity,
  location: 'Tầng 1',
  description: null,
  equipment: [],
  busy: busy.map(([from, to]) => ({ startAt: at(DAY, from), endAt: at(DAY, to), meeting: null })),
});
/** Answers like the API does: the rooms that are free, in the order given. */
async function answer(page: Page, rooms: ReturnType<typeof room>[]) {
  await page.route('**/rooms/schedule?*', (route) => route.fulfill({ json: { rooms } }));
  await page.route('**/rooms/availability?*', (route) => {
    const query = new URL(route.request().url()).searchParams;
    const [from, to] = [query.get('startAt')!, query.get('endAt')!];
    const free = rooms
      .filter(
        ({ busy, status }) =>
          status === 'ACTIVE' && busy.every((one) => one.endAt <= from || one.startAt >= to),
      )
      .map((one) => ({ ...one, builtIn: [], toBring: [] }));
    return route.fulfill({ json: { rooms: free, noneBecause: free.length ? null : 'BUSY' } });
  });
}
const need = (time: string, more = '') => `?date=${DAY}&time=${time}&minutes=60&people=4${more}`;

test('booking guidance stays visible without pushing desktop results down', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.goto(`/book?date=${DAY}&time=10:30&minutes=60&people=4`);
  const hint = page.getByText(/Cột .*cao.*phòng trống/);
  await expect(hint).toBeVisible();
  const start = page.getByRole('combobox', { name: 'Bắt đầu' });
  await expect(start).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Kéo dài' })).toBeVisible();
  if (!isPhone()) {
    const top = (await hint.boundingBox())!;
    expect(top.y + top.height).toBeLessThanOrEqual((await start.boundingBox())!.y);
  } else {
    const action = large(page).getByRole('link', { name: /^Đặt / });
    await expect(action).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const button = (await action.boundingBox())!;
    const menu = page
      .getByRole('navigation')
      .filter({ has: page.getByRole('link', { name: 'Đặt phòng' }) });
    expect(button.y + button.height).toBeLessThanOrEqual((await menu.first().boundingBox())!.y);
  }
  await checkFit(page);
});

test('TC-2-124 AC-US26-01 the first room is large, once, and counted', async ({
  page,
  browser,
}) => {
  await signIn(page, ORGANIZER.email);
  const day = freeMonday(1);
  const query = `date=${day}&time=10:30&minutes=60&people=4`;
  await page.goto(`/book?${query}`);
  await expect(large(page)).toHaveCount(1);
  const { rooms } = await read<{ rooms: { name: string }[] }>(
    page,
    `/rooms/availability?startAt=${at(day, '10:30')}&endAt=${at(day, '11:30')}&attendees=4`,
  );
  await expect(large(page)).toContainText('Vừa nhất');
  await expect(page.getByRole('link', { name: rooms[0]!.name, exact: true })).toHaveCount(1);
  await expect(large(page).getByRole('link').first()).toHaveText(rooms[0]!.name);
  await expect(page.getByRole('heading', { name: `${rooms.length} phòng trống` })).toBeVisible();
  await expect(page.getByRole('main').getByRole('list').first().locator('> li')).toHaveCount(
    rooms.length,
  );
  await checkFit(page);

  // Nothing to scroll for: the name and how it stands are in sight, above the menu of a phone.
  if (isPhone()) {
    const box = (await large(page)
      .getByText(/^Trống/)
      .first()
      .boundingBox())!;
    expect(box.y + box.height).toBeLessThan(740 - 76);
  }

  const guest = await browser.newPage();
  await signIn(guest, GUEST);
  await guest.goto(`/book?${query}`);
  await expect(guest.getByRole('link', { name: 'Xem phòng' })).toBeVisible();
  await expect(guest.getByRole('link', { name: /^Đặt \d/ })).toHaveCount(0);
  await guest.close();
});

test('TC-2-124 one way starts in the form, the other at the top of the page', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.goto(`/book?date=${freeMonday(1)}&time=10:30&minutes=60&people=4`);
  await page.getByRole('link', { name: /^Đặt \d/ }).click();
  const title = page.getByLabel('Nội dung họp');
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport({ ratio: 1 });
  await page.goBack();
  await page.getByRole('link', { name: 'Xem phòng' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
});

test('TC-2-126 the large room stays while dragging, and changes on release', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await answer(page, [room(1, 'Mộc', [['11:00', '14:00']]), room(2, 'An')]);
  await page.goto('/book' + need('10:00'));
  await expect(large(page)).toContainText('Mộc');
  await expect(large(page)).toContainText('Có người dùng ngay lúc 11:00');
  await expect(page.getByText('Vừa nhất')).toHaveCount(1);
  const height = (await large(page).boundingBox())!.height;

  const rail = (await page.locator('[data-mode=start]').locator('..').boundingBox())!;
  const y = rail.y + rail.height / 2;
  await page.mouse.move(rail.x + (rail.width * 3.5) / 12, y);
  await page.mouse.down();
  await page.mouse.move(rail.x + (rail.width * 4.5) / 12, y);
  await expect(large(page)).toContainText('Mộc');
  await expect(large(page)).toContainText('Bận tới 14:00');
  await expect(page.getByText('Vừa nhất')).toHaveCount(0);
  await expect(large(page).getByText('Có người dùng ngay')).toHaveCount(0);
  await expect(large(page).getByText(/^Đủ 4 người/)).toBeHidden();
  expect(Math.abs((await large(page).boundingBox())!.height - height)).toBeLessThan(2);

  await page.mouse.up();
  await expect(large(page)).toContainText('An');
  await expect(large(page)).toContainText('Vừa nhất');
  await expect(page.getByRole('heading', { name: 'Đang bận giờ này' })).toBeVisible();
  await expect(cards(page).last()).toContainText('Mộc');
});

test('TC-2-127 no large room on the timeline, nor while a meeting moves', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const day = dayAfter(freeMonday(2), 2);
  await page.goto(`/book?date=${day}&time=15:00&minutes=60&people=2`);
  await expect(large(page)).toHaveCount(1);
  // Availability can arrive before the day schedule adds occupied and maintenance rooms.
  const { rooms } = await read<{ rooms: { capacity: number; status: string }[] }>(
    page,
    `/rooms/schedule?date=${day}`,
  );
  const all = rooms.filter((room) => room.status === 'MAINTENANCE' || room.capacity >= 2).length;
  await expect(cards(page)).toHaveCount(all);
  await page.getByRole('button', { name: 'Dòng thời gian' }).click();
  await expect(large(page)).toHaveCount(0);
  await expect(cards(page)).toHaveCount(all);

  const id = await book(page, 'Sắp đổi giờ', at(day, '15:00'), at(day, '16:00'));
  await page.goto(`/book?date=${day}&time=15:00&minutes=60&people=2&meeting=${id}`);
  await expect(page.getByText('Đang đổi: Sắp đổi giờ')).toBeVisible();
  await expect(page.getByText('Vừa nhất')).toHaveCount(1);
  await expect(large(page)).toHaveCount(0);
  await expect(cards(page)).toHaveCount(all);
});

test('TC-2-128 AC-KT12-03 a card shows when the room is taken, not by what', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await answer(page, [room(1, 'An'), room(2, 'Hoa Sen', [['09:30', '11:30']])]);
  await page.goto('/book' + need('12:00'));
  const card = cards(page).filter({ hasText: 'Hoa Sen' });
  const day = card.getByRole('img', { name: 'Bận 09:30–11:30', exact: true });
  await expect(day).toBeVisible();
  const line = (await day.boundingBox())!;
  /** On a scale from 07:00 to 19:00. */
  const hours = async (part: string) => {
    const box = (await day.locator(part).boundingBox())!;
    const hour = (x: number) => 7 + ((x - line.x) / line.width) * 12;
    return [hour(box.x), hour(box.x + box.width)];
  };
  const [from, to] = await hours('span');
  expect(from).toBeCloseTo(9.5, 1);
  expect(to).toBeCloseTo(11.5, 1);
  const [start, end] = await hours('b');
  expect(start).toBeCloseTo(12, 1);
  expect(end).toBeCloseTo(13, 1);
});

test('TC-2-129 AC-US08-08 the light of a room follows what is asked, and the room stays', async ({
  page,
}) => {
  await signIn(page, ORGANIZER.email);
  const day = dayAfter(freeMonday(2), 5);
  await book(page, 'Đã đặt trước', at(day, '13:00'), at(day, '14:00'), { room: 'Hoa Mai' });
  const id = await idOf(page, '/rooms?pageSize=100', 'Hoa Mai');
  await page.goto(`/book/${id}?date=${day}&time=10:00&minutes=60&people=8`);
  const submit = page.locator('button[type=submit]');
  // People only sit down in a room with its light on.
  const people = page.getByRole('main').locator('[data-person]');
  await expect(page.getByText('Phòng trống giờ này')).toBeVisible();
  await expect(people).toHaveCount(8);
  await expect(submit).toBeEnabled();

  await page.getByLabel('Bắt đầu', { exact: true }).selectOption('13:30');
  await expect(page.getByRole('alert')).toContainText('Đã đặt 13:00–14:00');
  await expect(page.getByText('Phòng trống giờ này')).toHaveCount(0);
  await expect(people).toHaveCount(0);
  await expect(submit).toBeDisabled();
  await checkFit(page);

  await page.getByLabel('Bắt đầu', { exact: true }).selectOption('10:00');
  await expect(submit).toBeEnabled();
  await page.getByRole('button', { name: 'Thêm một người' }).click();
  await expect(page.getByRole('alert')).toContainText('Hoa Mai chỉ có 8 chỗ');
  await expect(submit).toBeDisabled();
  await expect(heading(page, 'Hoa Mai')).toBeVisible();
});

test('TC-2-137 AC-US07-01 AC-US17-01 the timed booking action clears the bottom navigation', async ({
  page,
}) => {
  const phone = isPhone();
  await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1366, height: 820 });
  await signIn(page, ORGANIZER.email);
  await page.goto('/book' + need('10:30'));
  const action = large(page).getByRole('link', { name: /^Đặt / });
  await expect(action).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const box = (await action.boundingBox())!;
  const limit = phone
    ? (await page
        .getByRole('navigation')
        .filter({ has: page.getByRole('link', { name: 'Đặt phòng' }) })
        .first()
        .boundingBox())!.y
    : 820;
  expect(box.y + box.height).toBeLessThanOrEqual(limit);
  await expect(action).toHaveText('Đặt 10:30 – 11:30');
  await expect(action).toBeInViewport({ ratio: 1 });
});

test('TC-2-140 AC-KT12-03 compact unavailable rooms keep their links and privacy', async ({
  page,
}) => {
  await signIn(page, ORGANIZER.email);
  const rooms = [
    room(1, 'Mộc'),
    ...['An', 'Lan', 'Sen'].map((name, i) => room(i + 2, name, [['10:00', '12:00']])),
    { ...room(5, 'Mai'), status: 'MAINTENANCE' },
  ];
  await answer(page, rooms);
  await page.goto('/book' + need('10:30'));
  const roomPath = await inCompany(page, '/book/');
  for (const r of rooms.slice(1)) {
    const row = cards(page).filter({ has: page.getByRole('link', { name: r.name, exact: true }) });
    await expect(row).toContainText('6 chỗ');
    await expect(row).toContainText(r.name === 'Mai' ? 'Đang bảo trì' : 'Bận tới 12:00');
    await expect(row.getByRole('link')).toHaveAttribute(
      'href',
      roomPath + r.id + '?' + new URLSearchParams(need('10:30')).toString(),
    );
    await expect(row.getByRole('img')).toHaveCount(0);
    expect((await row.boundingBox())!.height).toBeLessThan(100);
  }
});

test('TC-2-147 AC-US17-01 long room names fit the booking page across themes and widths', async ({
  page,
}) => {
  await signIn(page, ORGANIZER.email);
  const name = 'A'.repeat(100);
  await answer(page, [
    room(1, name),
    room(2, 'B'.repeat(100)),
    room(3, 'C'.repeat(100), [['10:00', '12:00']]),
  ]);
  for (const theme of ['light', 'dark']) {
    await page.evaluate((t) => localStorage.setItem('theme', t), theme);
    await page.goto('/book' + need('10:30'));
    await expect(page.locator('html')).toHaveCSS('color-scheme', theme);
    await expect(large(page)).toContainText(name);
    for (const width of isPhone() ? [360, 390] : [768, 1366]) {
      await page.setViewportSize({ width, height: 844 });
      await checkFit(page);
    }
  }
});
