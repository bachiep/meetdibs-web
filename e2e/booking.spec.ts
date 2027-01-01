import { expect, test, type Page } from '@playwright/test';
import { checkFit, inCompany, ORGANIZER, signIn } from './helpers';

const day = (offset: number) =>
  new Date(Date.now() + (offset * 24 + 7) * 3600000).toISOString().slice(0, 10);
const sample = {
  id: '00000000-0000-7000-8000-000000000001',
  name: 'Mộc',
  status: 'ACTIVE',
  capacity: 6,
  location: 'Tầng 1',
  description: null,
  equipment: [],
};
const room = { ...sample, builtIn: [], toBring: [] };
const busy = (startAt: string, endAt: string) => ({
  startAt: new Date(startAt + '+07:00').toISOString(),
  endAt: new Date(endAt + '+07:00').toISOString(),
  meeting: null,
});
const people = (page: Page) => page.getByLabel('Số người', { exact: true });

test('TC-2-102 TC-2-106 keeps valid parts of old links and defaults the rest', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.clock.setFixedTime(new Date(day(0) + 'T09:00:00+07:00'));
  await page.goto('/book?people=abc&minutes=50&date=2020-01-01&time=10:15');
  await expect(page.getByLabel('Bắt đầu', { exact: true })).toHaveValue('10:15');
  await expect(people(page)).toHaveValue('2');
  await expect(page.getByLabel('Kéo dài')).toHaveValue('60');
  await expect(page.getByLabel('Ngày', { exact: true })).toHaveValue(day(0));
  await page.clock.setFixedTime(new Date(day(0) + 'T14:03:00+07:00'));
  await page.goto('/rooms');
  await expect(page).toHaveURL(await inCompany(page, '/book'));
  await expect(page.getByLabel('Bắt đầu', { exact: true })).toHaveValue('14:15');
  await page.goto('/rooms/find?people=5');
  await expect(page).toHaveURL(await inCompany(page, '/book?people=5'));
  await expect(people(page)).toHaveValue('5');
});

test('TC-2-97 TC-2-103 discards stale rankings immediately and ignores late responses', async ({
  page,
}) => {
  await signIn(page, ORGANIZER.email);
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/rooms/availability?*', async (route) => {
    const count = new URL(route.request().url()).searchParams.get('attendees');
    if (count === '4') await wait;
    const rooms = Number(count) > 6 ? [] : [{ ...room, name: 'Nhóm ' + count }];
    await route.fulfill({ json: { rooms, noneBecause: rooms.length ? null : 'TOO_SMALL' } });
  });
  await page.goto('/book?date=' + day(2));
  await expect(page.getByText('Vừa nhất')).toHaveCount(1);
  const pending = page.waitForRequest(/availability.*attendees=4/);
  await people(page).fill('4');
  await pending;
  await expect(page.getByText('Vừa nhất')).toHaveCount(0);
  await people(page).fill('6');
  await expect(page.getByRole('link', { name: 'Nhóm 6' })).toBeVisible();
  const late = page.waitForResponse(/availability.*attendees=4/);
  release();
  await late;
  await expect(page.getByRole('link', { name: 'Nhóm 6' })).toBeVisible();
  await people(page).fill('15');
  await expect(page.getByText('Vừa nhất')).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('15 chỗ');
  await people(page).fill('0');
  await expect(people(page)).toHaveAccessibleDescription('Nhập từ 1 đến 1000.');
  await expect(page.getByText('Vừa nhất')).toHaveCount(0);
});

test('TC-2-104 changes duration without dragging and reads the following day', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const date = day(60);
  await page.route('**/rooms/schedule?*', (route) =>
    route.fulfill({
      json: {
        rooms: [
          {
            ...sample,
            busy: route.request().url().endsWith(day(61))
              ? [busy(day(61) + 'T00:30', day(61) + 'T01:00')]
              : [],
          },
        ],
      },
    }),
  );
  await page.route('**/rooms/availability?*', (route) =>
    route.fulfill({ json: { rooms: [], noneBecause: 'BUSY' } }),
  );
  await page.goto('/book?date=' + date + '&time=23:00');
  for (const [length, end] of [
    ['15', '23:15'],
    ['45', '23:45'],
    ['480', '07:00 hôm sau'],
    ['150', '01:30 hôm sau'],
  ] as const) {
    await page.getByLabel('Kéo dài').selectOption(length);
    await expect(page.getByText('23:00 – ' + end, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole('listitem').filter({ hasText: 'Mộc' })).toContainText('Bận');
  await checkFit(page);
});

test('TC-2-105 offers the next free time or a different day', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const date = day(2);
  await page.route('**/rooms/schedule?*', (route) =>
    route.fulfill({
      json: {
        rooms: [
          {
            ...sample,
            busy: [
              busy(date + 'T14:00', date + 'T17:00'),
              busy(date + 'T18:00', day(3) + 'T01:00'),
            ],
          },
        ],
      },
    }),
  );
  await page.route('**/rooms/availability?*', (route) => {
    const free =
      new URL(route.request().url()).searchParams.get('startAt') === date + 'T10:00:00.000Z';
    return route.fulfill({
      json: { rooms: free ? [room] : [], noneBecause: free ? null : 'BUSY' },
    });
  });
  await page.goto('/book?date=' + date + '&time=14:00');
  await page.getByRole('button', { name: /17:00 thì Mộc trống/ }).click();
  await expect(page.getByLabel('Bắt đầu', { exact: true })).toHaveValue('17:00');
  await expect(page.getByText('Vừa nhất')).toBeVisible();
  await page.getByLabel('Bắt đầu', { exact: true }).selectOption('18:00');
  await expect(page.getByText(/đổi ngày/i)).toBeVisible();
});

test('moves the interval by mouse and keyboard, fetching only on release', async ({
  page,
}, info) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/book?date=' + day(5) + '&time=10:00');
  await page.getByText('Vừa nhất').waitFor();
  const phone = info.project.name === 'phone';
  const knob = page.getByRole('button', { name: phone ? /Dời cả khoảng/ : /Chỉnh giờ cuối/ });
  await expect(page.locator('button[data-mode]:visible')).toHaveCount(phone ? 1 : 2);
  const field = page.getByLabel(phone ? 'Bắt đầu' : 'Kéo dài', { exact: true });
  await knob.press('ArrowRight');
  await expect(field).toHaveValue(phone ? '10:15' : '75');
  await page.getByText('Vừa nhất').waitFor();
  const rect = await knob.boundingBox();
  const rail = await knob.locator('..').boundingBox();
  const x = rect!.x + rect!.width / 2,
    y = rect!.y + rect!.height / 2;
  let sent = 0;
  page.on('request', (r) => {
    if (r.url().includes('availability?')) sent++;
  });
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + rail!.width / 12, y, { steps: 4 });
  await expect(field).toHaveValue(phone ? '11:15' : '135');
  expect(sent).toBe(0);
  await page.mouse.up();
  await page.getByText('Vừa nhất').waitFor();
  expect(sent).toBe(1);
});

test('invalid filters stay empty during drag', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/book?date=' + day(2) + '&time=10:00');
  await page.getByText('Vừa nhất').waitFor();
  await people(page).fill('0');
  await page.locator('button[data-mode]:visible').first().hover();
  await page.mouse.down();
  await expect(page.getByRole('listitem')).toHaveCount(0);
  await page.mouse.up();
});
test('an obsolete device in a shared address can be removed', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/book?equipment=' + sample.id + ':1');
  await page.getByRole('button', { name: 'Thiết bị (1)' }).click();
  await page.getByRole('button', { name: 'Bỏ thiết bị không còn trong danh mục' }).click();
  await expect(page).not.toHaveURL(/equipment=/);
  await expect(page.getByText('Vừa nhất')).toBeVisible();
});
test('a timeline click after midnight changes both day and time', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/book?date=' + day(2) + '&time=23:00&minutes=150');
  await page.getByRole('button', { name: 'Dòng thời gian' }).click();
  const line = page.getByRole('button', { name: /Chọn giờ cho/ }).first();
  await line.waitFor();
  const rect = await line.boundingBox();
  await line.click({ position: { x: rect!.width * 0.548, y: 18 } });
  await expect(page.getByLabel('Ngày', { exact: true })).toHaveValue(day(3));
  await expect(page.getByLabel('Bắt đầu', { exact: true })).toHaveValue('01:00');
});

test('drag changes lights but keeps the room order until release', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const date = day(4);
  const other = { ...room, id: '00000000-0000-7000-8000-000000000002', name: 'An' };
  await page.route('**/rooms/schedule?*', (route) =>
    route.fulfill({
      json: {
        rooms: [
          { ...other, busy: [] },
          { ...room, busy: [busy(date + 'T11:00', date + 'T14:00')] },
        ],
      },
    }),
  );
  await page.route('**/rooms/availability?*', (route) =>
    route.fulfill({ json: { rooms: [room, other], noneBecause: null } }),
  );
  await page.goto('/book?date=' + date + '&time=10:00');
  const first = page.getByRole('listitem').first();
  await expect(first).toContainText('Trống tới 11:00');
  const rail = await page.locator('[data-mode=start]').locator('..').boundingBox();
  const y = rail!.y + rail!.height / 2;
  await page.mouse.move(rail!.x + (rail!.width * 3.5) / 12, y);
  await page.mouse.down();
  await page.mouse.move(rail!.x + (rail!.width * 4.5) / 12, y);
  await expect(first).toContainText('Mộc');
  await expect(first).toContainText('Bận');
  await page.mouse.up();
});

test('a handle dragged past 19:00 stays under the pointer until release', async ({
  page,
}, info) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/book?date=' + day(5) + '&time=17:00');
  await page.getByText('Vừa nhất').waitFor();
  const phone = info.project.name === 'phone';
  const knob = page.getByRole('button', { name: phone ? /Dời cả khoảng/ : /Chỉnh giờ cuối/ });
  const center = async () => {
    const box = await knob.boundingBox();
    return { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 };
  };
  const rail = await knob.locator('..').boundingBox();
  const edge = rail!.x + rail!.width;
  const from = await center();
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(edge + rail!.width / 48, from.y, { steps: 6 });
  await expect(page.getByText(/^\d\d:\d\d – 19:[1-5]\d$|^\d\d:\d\d – 20:\d\d$/)).toBeVisible();
  expect(Math.abs((await center()).x - edge)).toBeLessThan(2);
  await page.mouse.up();
  // Only now does the scale widen to the whole day.
  await expect.poll(async () => (await center()).x).toBeLessThan(edge - 20);
});
