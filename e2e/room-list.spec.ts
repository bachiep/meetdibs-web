import { expect, test, type Page } from '@playwright/test';
import { ADMIN, checkFit, heading, inCompany, signIn } from './helpers';
import { at, today } from './meetings';

const LONG = 'Phòng họp có tên rất dài '.repeat(5).slice(0, 100);
type Status = 'ACTIVE' | 'MAINTENANCE' | 'INACTIVE';
type Busy = [from: string, to: string][];
const room = (n: number, name: string, busy: Busy = [], status: Status = 'ACTIVE') => ({
  id: `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`,
  name,
  status,
  capacity: 6,
  location: 'Tầng 2' as string | null,
  description: null,
  equipment: [{ type: 'Webcam', count: 1 }],
  busy: busy.map(([from, to]) => ({
    startAt: at(today(), from),
    endAt: at(today(), to),
    meeting: null,
  })),
});
type Sample = ReturnType<typeof room>;

/** Answers a page at a time, as the API does, at 10:15. */
async function openWith(page: Page, rooms: Sample[], path = '/rooms') {
  await signIn(page, ADMIN.email);
  await page.route(/\/api\/v1\/rooms\?/, (route) => {
    const query = new URL(route.request().url()).searchParams;
    const [number, size] = [Number(query.get('page')), Number(query.get('pageSize'))];
    const items = rooms
      .slice((number - 1) * size, number * size)
      .map((one) => ({ ...one, busy: undefined }));
    return route.fulfill({ json: { items, total: rooms.length } });
  });
  // The schedule leaves out the rooms that are not in use any more.
  const inUse = rooms.filter(({ status }) => status !== 'INACTIVE');
  await page.route('**/api/v1/rooms/schedule?*', (route) =>
    route.fulfill({ json: { rooms: inUse } }),
  );
  await page.clock.setFixedTime(new Date(at(today(), '10:15')));
  await page.goto(path);
}
const row = (page: Page, name: string) =>
  page
    .getByRole('main')
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name, exact: true }) });
const numbers = (page: Page) => page.getByRole('group', { name: 'Số liệu hôm nay' });
const overviewWidths = (project: string) => (project === 'phone' ? [360, 390] : [768, 1366]);

test('R3 overview offers management links when the sidebar is absent', async ({ page }, info) => {
  await openWith(page, [], '/manage');
  const extra = page.getByRole('navigation', { name: 'Quản lý' });
  const main = page.getByRole('navigation', { name: 'Chính' });
  for (const width of overviewWidths(info.project.name)) {
    await page.setViewportSize({ width, height: 844 });
    const menu = width <= 760 ? extra : main;
    for (const name of ['Phòng', 'Thiết bị', 'Nội quy', 'Người dùng']) {
      await expect(menu.getByRole('link', { name, exact: true })).toBeVisible();
    }
    if (width > 760) await expect(extra).toBeHidden();
  }
});

test('TC-2-144 AC-KT12-03 overview counts each open room once and keeps meeting titles private', async ({
  page,
}) => {
  const rooms = [
    room(1, 'Cam', [
      ['10:00', '11:30'],
      ['16:00', '18:15'],
    ]),
    room(2, 'Đào'),
    room(3, 'Sen', [['10:00', '11:00']], 'MAINTENANCE'),
    room(4, 'Đã đóng', [], 'INACTIVE'),
  ];
  Object.assign(rooms[0]!.busy[0]!, { meeting: { id: rooms[0]!.id, title: 'Kế hoạch nội bộ' } });
  await openWith(page, rooms, '/manage');
  await expect(numbers(page)).toContainText('1 phòng đang có lịch');
  await expect(numbers(page)).toContainText('1 phòng đang trống');
  await expect(numbers(page)).toContainText('1 đang bảo trì');
  await expect(numbers(page)).toContainText('3 lượt đặt hôm nay');
  const board = page.getByRole('region', { name: 'Hôm nay, theo phòng' });
  await expect(board.getByRole('link')).toHaveCount(3);
  await expect(board.getByRole('img', { name: 'Bận 10:00–11:30, Bận 16:00–18:15' })).toBeVisible();
  await expect(board.getByText('Đã đóng')).toHaveCount(0);
  await expect(board).not.toContainText('Kế hoạch nội bộ');
  await expect(board.getByRole('link', { name: /Cam/ })).toHaveAttribute(
    'href',
    await inCompany(page, '/rooms/' + rooms[0]!.id),
  );
});

test('TC-2-147 AC-US17-01 overview fits long names on every screen', async ({ page }, info) => {
  await openWith(page, [room(1, 'A'.repeat(100)), room(2, LONG, [], 'MAINTENANCE')], '/manage');
  for (const theme of ['light', 'dark']) {
    await page.evaluate((t) => localStorage.setItem('theme', t), theme);
    await page.reload();
    await expect(numbers(page)).toBeVisible();
    for (const width of overviewWidths(info.project.name)) {
      await page.setViewportSize({ width, height: 844 });
      await checkFit(page);
    }
  }
});

for (const booked of [false, true]) {
  test(`R3 overview aligns room details and time labels ${booked ? 'with bookings' : 'without bookings'}`, async ({
    page,
  }, info) => {
    const large = 'Hội Trường Lớn';
    const small = 'Hội Trường Nhỏ';
    await openWith(
      page,
      [
        { ...room(1, large, booked ? [['07:00', '09:00']] : []), capacity: 1000 },
        room(2, small),
        room(3, LONG, [], 'MAINTENANCE'),
      ],
      '/manage',
    );
    const board = page.getByRole('region', { name: 'Hôm nay, theo phòng' });
    const tracks = board.getByRole('img');
    await expect(tracks).toHaveCount(3);
    await expect(board.getByRole('img', { name: 'Bảo trì' })).toBeVisible();
    await expect(
      board.getByRole('img', { name: booked ? 'Bận 07:00–09:00' : 'Trống' }).first(),
    ).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const hours = booked
      ? ['00:00', '06:00', '12:00', '18:00', '24:00']
      : ['08:00', '10:30', '13:00', '15:30', '18:00'];
    for (const width of overviewWidths(info.project.name)) {
      await page.setViewportSize({ width, height: 844 });
      const axis = (await tracks.first().boundingBox())!;
      for (const name of [large, small, LONG]) {
        const lane = board.getByRole('link', { name: new RegExp(name.trim()) });
        const label = lane.getByText(name.trim(), { exact: true });
        await expect(label).toBeVisible();
        const track = (await lane.getByRole('img').boundingBox())!;
        expect(track.x).toBeCloseTo(axis.x, 0);
        expect(track.width).toBeCloseTo(axis.width, 0);
        if (width > 760) {
          const roomName = (await label.boundingBox())!;
          const capacity = (await lane
            .getByText(name === large ? '1000 chỗ' : '6 chỗ')
            .boundingBox())!;
          expect(capacity.y).toBeGreaterThanOrEqual(roomName.y + roomName.height);
          expect(capacity.x + capacity.width).toBeLessThanOrEqual(track.x);
        }
      }
      for (const [index, hour] of hours.entries()) {
        if (width <= 760 && index % 2 === 1) continue;
        const tick = await board.getByText(hour, { exact: true }).evaluate((label) => {
          const range = document.createRange();
          range.selectNodeContents(label);
          const { left, right } = range.getBoundingClientRect();
          return { left, right };
        });
        const position =
          index === 0 ? tick.left : index === 4 ? tick.right : (tick.left + tick.right) / 2;
        expect(Math.abs(position - (axis.x + (axis.width * index) / 4))).toBeLessThan(1);
      }
    }
  });
}

test('TC-2-145 AC-US14-02 AC-US18-05 overview separates empty, failed and actionable sources', async ({
  page,
}) => {
  const fixing = room(1, 'Sen', [], 'MAINTENANCE');
  let state: 'full' | 'empty' | 'failed' = 'full';
  await page.route('**/api/v1/rooms/*/upcoming-bookings', (route) =>
    route.fulfill({ json: { items: [], total: state === 'empty' ? 0 : 2 } }),
  );
  await page.route('**/api/v1/invitations?*', (route) =>
    route.fulfill({
      json: { items: [], total: state === 'empty' ? 0 : 1, quota: { used: 1, max: 30 } },
    }),
  );
  await page.route('**/api/v1/equipment?*', (route) => {
    if (state === 'failed') return route.abort();
    const filtered = new URL(route.request().url()).searchParams.get('status') === 'MAINTENANCE';
    return route.fulfill({
      json: { items: [], total: !filtered ? 200 : state === 'empty' ? 0 : 105, byType: [] },
    });
  });
  await openWith(page, [fixing], '/manage');
  const tasks = page.getByRole('region', { name: 'Cần xử lý' });
  await expect(tasks.getByRole('link', { name: /Sen.*2 cuộc họp/ })).toHaveAttribute(
    'href',
    await inCompany(page, '/rooms/' + fixing.id),
  );
  await expect(tasks.getByRole('link', { name: /1 lời mời chưa nhận/ })).toHaveAttribute(
    'href',
    await inCompany(page, '/users/invitations'),
  );
  await expect(tasks.getByRole('link', { name: /105 thiết bị đang bảo trì/ })).toHaveAttribute(
    'href',
    await inCompany(page, '/equipment'),
  );
  state = 'empty';
  await page.reload();
  await expect(tasks).toContainText('Không có việc cần xử lý.');
  state = 'failed';
  await page.reload();
  await expect(tasks).toContainText('Chưa tải được thiết bị');
  await expect(tasks).toContainText('1 lời mời chưa nhận');
  await expect(tasks).not.toContainText('0 thiết bị');
  await expect(numbers(page)).toContainText('1 đang bảo trì');
  state = 'full';
  await tasks.getByRole('button', { name: 'Thử lại' }).click();
  await expect(tasks).toContainText('105 thiết bị đang bảo trì');
  await page.route('**/api/v1/rooms/schedule?*', (route) => route.abort());
  await page.reload();
  await expect(tasks).toContainText('Chưa tải được lịch phòng');
  await expect(tasks).toContainText('1 lời mời chưa nhận');
  await expect(numbers(page)).toHaveCount(0);
});

test('TC-2-131 AC-US10-02 the numbers of now add up, and a closed room stands apart', async ({
  page,
}) => {
  const rooms = [
    room(1, 'An', [['13:00', '14:00']]),
    room(2, 'Bình'),
    room(3, 'Cam', [
      ['10:00', '11:30'],
      ['15:00', '16:00'],
    ]),
    room(4, 'Phượng Vỹ', [['10:00', '11:00']], 'MAINTENANCE'),
    room(5, 'Phòng Cũ', [], 'INACTIVE'),
  ];
  await openWith(page, rooms);
  await expect(numbers(page)).toContainText('2 đang trống');
  await expect(numbers(page)).toContainText('1 đang có lịch');
  await expect(numbers(page)).toContainText('1 bảo trì');
  await expect(numbers(page)).toContainText('4 lượt đặt hôm nay');
  await expect(row(page, 'An')).toContainText('Trống tới 13:00');
  await expect(row(page, 'Bình')).toContainText('Trống tới hết ngày');
  await expect(row(page, 'Cam')).toContainText('Bận tới 11:30');
  await expect(
    row(page, 'Cam').getByRole('img', { name: 'Bận 10:00–11:30, Bận 15:00–16:00' }),
  ).toBeVisible();
  await expect(row(page, 'Phượng Vỹ')).toContainText('Đang bảo trì');
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([
    'Tầng 2',
    'Đã ngừng dùng',
  ]);
  await expect(page.getByRole('list', { name: 'Đã ngừng dùng' })).toContainText('Phòng Cũ');
  await expect(page.getByRole('list', { name: 'Đã ngừng dùng' }).getByRole('img')).toHaveCount(0);
  await checkFit(page);
});

test('TC-2-132 every room is on one page, also from an old link', async ({ page }) => {
  const rooms = Array.from({ length: 145 }, (_, i) => room(i, `Phòng ${i}`));
  await openWith(page, rooms, '/rooms?page=2');
  await expect(heading(page, 'Phòng họp')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Tầng 2' }).getByRole('listitem')).toHaveCount(145);
  await expect(page.getByRole('link', { name: /^Trang / })).toHaveCount(0);
});

test('TC-2-133 AC-US17-03 without the schedule the rooms can still be opened', async ({ page }) => {
  const rooms = [room(1, 'An'), room(2, 'Cam', [['10:00', '11:30']])];
  await openWith(page, rooms);
  await page.route('**/api/v1/rooms/schedule?*', (route) =>
    route.fulfill({ status: 500, body: 'oops' }),
  );
  await page.reload();
  await expect(page.getByText('Chưa tải được lịch hôm nay.')).toBeVisible();
  await expect(numbers(page)).toHaveCount(0);
  await expect(row(page, 'Cam')).not.toContainText(/Trống|Bận/);
  await expect(row(page, 'An').getByRole('link')).toHaveAttribute(
    'href',
    await inCompany(page, `/rooms/${rooms[0]!.id}`),
  );
  await page.route('**/api/v1/rooms/schedule?*', (route) => route.fulfill({ json: { rooms } }));
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(numbers(page)).toContainText('1 đang có lịch');
  await expect(row(page, 'Cam')).toContainText('Bận tới 11:30');
});

test('TC-2-134 AC-US14-06 the kinds of devices show what the API counted', async ({ page }) => {
  await signIn(page, ADMIN.email);
  const answer = page.waitForResponse('**/api/v1/equipment?*');
  await page.goto('/equipment');
  const { byType } = (await (await answer).json()) as {
    byType: { typeId: string; count: number }[];
  };
  const kinds = page.getByRole('group', { name: 'Lọc theo loại' }).getByRole('button');
  await kinds.first().waitFor();
  const shown = (await kinds.allTextContents()).slice(1);
  const counts = shown.map((text) => Number(/(\d+) thiết bị/.exec(text)![1]));
  const byNumber = (a: number, b: number) => a - b;
  expect(counts.filter(Boolean).sort(byNumber)).toEqual(
    byType.map(({ count }) => count).sort(byNumber),
  );
});

const device = (page: Page, name: string) => page.getByRole('listitem').filter({ hasText: name });

test('TC-2-135 only a device that cannot be used stands out', async ({ page }) => {
  await signIn(page, ADMIN.email);
  const states: Status[] = ['ACTIVE', 'MAINTENANCE', 'INACTIVE'];
  await page.route('**/api/v1/equipment?*', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { items: { status: Status; name: string }[] };
    body.items = body.items.slice(0, 3);
    for (const [i, one] of body.items.entries()) {
      one.status = states[i]!;
      one.name = `Máy ${i}`;
    }
    await route.fulfill({ response, json: body });
  });
  await page.goto('/equipment');
  const words = ['Đang hoạt động', 'Đang bảo trì', 'Đã ngừng dùng'];
  for (const [i, text] of words.entries()) {
    await expect(device(page, `Máy ${i}`)).toContainText(text);
    const { width } = (await device(page, `Máy ${i}`).getByText(text).boundingBox())!;
    expect(width > 2).toBe(i > 0);
  }
});

test('TC-2-136 TC-2-147 AC-US17-01 the pages of rooms and devices fit every screen', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'phone', 'it sets the sizes itself');
  test.setTimeout(60_000);
  const rooms = [room(1, LONG, [['10:00', '11:30']]), room(2, 'An')];
  await openWith(page, rooms);
  await page.route('**/api/v1/rooms/availability?*', (route) =>
    route.fulfill({
      json: {
        rooms: rooms.map((one) => ({ ...one, builtIn: [], toBring: [] })),
        noneBecause: null,
      },
    }),
  );
  await page.route(`**/api/v1/rooms/${rooms[0]!.id}`, (route) => route.fulfill({ json: rooms[0] }));
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => localStorage.setItem('theme', value), theme);
    for (const width of [360, 390, 768, 1366]) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of [
        '/book',
        `/book/${rooms[0]!.id}`,
        '/rooms',
        `/rooms/${rooms[0]!.id}`,
        '/equipment',
      ]) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
        await expect(page.getByRole('status', { name: 'Đang tải' })).toHaveCount(0);
        await checkFit(page);
      }
    }
  }
});
