import { expect, test, type Browser, type Page } from '@playwright/test';
import { asPage, checkFit, heading, IN_BOTH, myCompanies, ORGANIZER, signIn } from './helpers';

/** Works in one company, and never books in these tests. */
const OTHER = 'nv03@meetdibs.test';
/** Only attends meetings. */
const GUEST = 'nv11@meetdibs.test';

const day = (offset: number) =>
  new Date(Date.now() + (offset * 24 + 7) * 3_600_000).toISOString().slice(0, 10);
/**
 * Beyond the sample meetings. Nothing can be cancelled yet, so these tests need new sample data.
 * Each project has its own days, so both can run on one system. */
const freeDay = (offset: number) => day((test.info().project.name === 'phone' ? 20 : 50) + offset);
const at = (date: string, time: string) => new Date(`${date}T${time}:00+07:00`).toISOString();

interface Sent {
  roomId: string;
  title: string;
  startAt: string;
  endAt: string;
  expectedAttendees: number;
  equipment: { typeId: string; count: number }[];
}
interface Meeting {
  id: string;
  title: string;
  startAt: string;
  expectedAttendees: number;
  room: { name: string };
  equipment: { type: string; assetCode: string }[];
}

async function read<T>(page: Page, path: string): Promise<T> {
  const answer = await page.request.get('/api/v1' + path, { headers: asPage(page) });
  expect(answer.ok()).toBe(true);
  return (await answer.json()) as T;
}
async function idOf(page: Page, path: string, name: string) {
  const { items } = await read<{ items: { id: string; name: string }[] }>(page, path);
  return items.find((item) => item.name === name)!.id;
}
const roomId = (page: Page, name: string) => idOf(page, '/rooms?pageSize=100', name);
const typeId = (page: Page, name: string) => idOf(page, '/equipment-types', name);
const myMeetings = async (page: Page, date: string) =>
  (await read<{ items: Meeting[] }>(page, `/meetings?from=${date}&to=${date}`)).items;

interface Need {
  date: string;
  time: string;
  minutes?: number;
  people?: number;
  equipment?: string;
}
const query = ({ date, time, minutes = 60, people = 2, equipment }: Need) =>
  `?date=${date}&time=${time}&minutes=${minutes}&people=${people}` +
  (equipment ? `&equipment=${equipment}` : '');

async function openRoom(page: Page, name: string, need: Need) {
  await page.goto(`/book/${await roomId(page, name)}${query(need)}`);
  await expect(heading(page, name)).toBeVisible();
}
const title = (page: Page) => page.getByLabel('Nội dung họp');
const book = (page: Page, range: string) => page.getByRole('button', { name: `Đặt ${range}` });
const booked = (page: Page, room: string) => heading(page, `${room} là của bạn`);
const people = (page: Page) => page.getByLabel('Số người', { exact: true });
const others = (page: Page) => page.getByRole('link', { name: /^Chuyển sang / });

/** Takes a room as somebody else, straight through the API. */
async function takeAsOther(browser: Browser, name: string, date: string, from: string, to: string) {
  const other = await browser.newPage();
  await signIn(other, OTHER);
  const answer = await other.request.post('/api/v1/meetings', {
    headers: asPage(other),
    data: {
      requestKey: crypto.randomUUID(),
      roomId: await roomId(other, name),
      title: 'Bí mật của người khác',
      startAt: at(date, from),
      endAt: at(date, to),
      expectedAttendees: 2,
    },
  });
  expect(answer.ok()).toBe(true);
  await other.close();
}

test('TC-3-67 TC-3-74 books the room with what it lacks and says what to fetch', async ({
  page,
}) => {
  await signIn(page, ORGANIZER.email);
  const date = freeDay(0);
  const need = { date, time: '11:00', people: 6 };
  await page.goto('/book' + query({ ...need, equipment: `${await typeId(page, 'Máy chiếu')}:1` }));
  await page.getByRole('link', { name: 'Hoa Sen', exact: true }).click();
  await expect(heading(page, 'Hoa Sen')).toBeVisible();
  await expect(people(page)).toHaveValue('6');
  await expect(page.getByText('Lấy thêm 1 máy chiếu')).toBeVisible();
  await checkFit(page);
  await title(page).fill('  Họp nhóm  ');
  await book(page, '11:00 – 12:00').click();

  await expect(booked(page, 'Hoa Sen')).toBeFocused();
  await expect(page.getByText('Họp nhóm')).toBeVisible();
  await expect(page.getByText('từ 10:50 đến 11:15')).toBeVisible();
  await expect(page.getByText(/Máy chiếu.*MC-\d{3}/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Hướng dẫn dùng thiết bị' })).toBeVisible();
  await checkFit(page);

  const [meeting] = await myMeetings(page, date);
  const saved = await read<Meeting>(page, `/meetings/${meeting!.id}`);
  expect(saved).toMatchObject({
    title: 'Họp nhóm',
    expectedAttendees: 6,
    room: { name: 'Hoa Sen' },
    equipment: [{ type: 'Máy chiếu' }],
  });
});

test('TC-3-68 brings only what the room does not have', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const projector = await typeId(page, 'Máy chiếu');
  const sent: Sent[] = [];
  await page.route('**/api/v1/meetings', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    sent.push(route.request().postDataJSON() as Sent);
    return route.fulfill({
      status: 409,
      json: { code: 'BOOKING_LIMIT_REACHED', message: 'Tối đa 30.', details: {}, requestId: 'x' },
    });
  });
  await openRoom(page, 'Hoa Cúc', { date: freeDay(1), time: '10:00', equipment: projector + ':1' });
  await expect(page.getByText('Có sẵn máy chiếu')).toBeVisible();
  await title(page).fill('Họp');
  await book(page, '10:00 – 11:00').click();
  await expect(page.getByRole('alert')).toContainText('Tối đa 30.');
  await page.getByRole('button', { name: 'Tăng Máy chiếu' }).click();
  await expect(page.getByText('Lấy thêm 1 máy chiếu, phòng có sẵn 1')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await book(page, '10:00 – 11:00').click();
  await expect.poll(() => sent.length).toBe(2);
  expect(sent.map((one) => one.equipment)).toEqual([[], [{ typeId: projector, count: 1 }]]);
});

test('TC-3-64 TC-3-69 TC-3-70 keeps room and text when it no longer fits, then moves both', async ({
  page,
}) => {
  await signIn(page, ORGANIZER.email);
  const date = freeDay(2);
  await openRoom(page, 'Hoa Sen', { date, time: '10:00', people: 6 });
  await title(page).fill('Lập kế hoạch');
  await page.getByLabel(/Link họp online/).fill('https://meet.example.test/abc');
  await page.getByRole('button', { name: 'Thêm một người' }).click();
  await expect(page.getByRole('alert')).toContainText('Hoa Sen chỉ có 6 chỗ');
  await expect(page.getByRole('button', { name: 'Phòng chỉ có 6 chỗ' })).toBeDisabled();
  await expect(others(page).first()).toBeVisible();
  expect(await others(page).count()).toBeLessThanOrEqual(3);
  await checkFit(page);

  await page.getByRole('button', { name: 'Bớt một người' }).click();
  await expect(book(page, '10:00 – 11:00')).toBeEnabled();
  await page.getByRole('button', { name: 'Thêm Máy chiếu' }).click();
  await page.getByLabel('Máy chiếu', { exact: true }).selectOption('4');
  await expect(page.getByRole('alert')).toContainText('Chỉ còn 3 máy chiếu');
  await expect(page.getByRole('button', { name: 'Không đủ thiết bị' })).toBeDisabled();
  await expect(title(page)).toHaveValue('Lập kế hoạch');

  await others(page).first().click();
  await expect(heading(page, 'Hoa Sen')).toHaveCount(0);
  await expect(title(page)).toHaveValue('Lập kế hoạch');
  await expect(people(page)).toHaveValue('6');
  await expect(page.getByLabel('Máy chiếu', { exact: true })).toHaveValue('4');
  await book(page, '10:00 – 11:00').click();
  await expect(page.getByRole('heading', { level: 1, name: /là của bạn/ })).toBeVisible();
  const [meeting] = await myMeetings(page, date);
  const saved = await read<Meeting & { meetingUrl: string }>(page, `/meetings/${meeting!.id}`);
  expect(saved).toMatchObject({
    title: 'Lập kế hoạch',
    startAt: at(date, '10:00'),
    expectedAttendees: 6,
    meetingUrl: 'https://meet.example.test/abc',
  });
  expect(saved.equipment).toHaveLength(3); // the room has the fourth
});

test('TC-3-51 TC-3-71 the room is taken at the moment of booking', async ({ page, browser }) => {
  await signIn(page, ORGANIZER.email);
  const date = freeDay(3);
  await openRoom(page, 'Hoa Sen', { date, time: '14:00' });
  await expect(page.getByText('Chưa có ai đặt ngày này.')).toBeVisible();
  await title(page).fill('Trao đổi');
  await takeAsOther(browser, 'Hoa Sen', date, '14:30', '15:30');
  await book(page, '14:00 – 15:00').click();

  await expect(page.getByRole('alert')).toContainText('Hoa Sen vừa có người đặt');
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('list', { name: 'Đã có người đặt' })).toContainText('14:30–15:30');
  await expect(page.getByText('Bí mật của người khác')).toHaveCount(0);
  await expect(title(page)).toHaveValue('Trao đổi');
  await expect(others(page)).toHaveCount(3);
  await checkFit(page);
  await others(page).first().click();
  await book(page, '14:00 – 15:00').click();
  await expect(page.getByRole('heading', { level: 1, name: /là của bạn/ })).toBeVisible();
  expect(await myMeetings(page, date)).toHaveLength(1);
});

test('TC-3-59 says so when the room is taken while the form is being filled in', async ({
  page,
  browser,
}) => {
  await page.clock.install();
  await signIn(page, ORGANIZER.email);
  const date = freeDay(4);
  await openRoom(page, 'Hoa Lan', { date, time: '14:00' });
  await expect(page.getByText('Chưa có ai đặt ngày này.')).toBeVisible();
  await title(page).fill('Đang gõ dở');
  await takeAsOther(browser, 'Hoa Lan', date, '14:00', '15:00');
  await page.clock.runFor(61_000);
  await expect(page.getByRole('alert')).toContainText('Hoa Lan vừa có người đặt');
  await expect(heading(page, 'Hoa Lan')).toBeVisible();
  await expect(title(page)).toHaveValue('Đang gõ dở');
});

for (const isCreated of [true, false]) {
  test(`TC-3-52 TC-3-72 no answer, and the meeting was ${isCreated ? '' : 'not '}made: checking again leaves one`, async ({
    page,
  }) => {
    await signIn(page, ORGANIZER.email);
    const date = freeDay(isCreated ? 5 : 6);
    await openRoom(page, 'Hoa Mai', { date, time: '09:00' });
    await title(page).fill('Mất mạng');
    let tries = 0;
    await page.route('**/api/v1/meetings', async (route) => {
      if (route.request().method() !== 'POST' || ++tries > 1) return route.fallback();
      if (isCreated) await route.fetch();
      return route.abort();
    });
    await book(page, '09:00 – 10:00').click();
    await expect(page.getByRole('alert')).toContainText('Chưa biết đã đặt được chưa');
    await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'Kiểm tra lại' }).click();
    await expect(booked(page, 'Hoa Mai')).toBeVisible();
    expect(await myMeetings(page, date)).toHaveLength(1);
  });
}

test('TC-3-72 changed after the answer was lost: shows the meeting that was made', async ({
  page,
}) => {
  await signIn(page, ORGANIZER.email);
  const date = freeDay(7);
  await openRoom(page, 'Hoa Mai', { date, time: '09:00' });
  await title(page).fill('Bản đầu');
  await page.route(
    '**/api/v1/meetings',
    async (route) => {
      await route.fetch();
      await route.abort();
    },
    { times: 1 },
  );
  await book(page, '09:00 – 10:00').click();
  await expect(page.getByRole('alert')).toContainText('Chưa biết đã đặt được chưa');
  await title(page).fill('Bản sửa');
  await page.getByRole('button', { name: 'Kiểm tra lại' }).click();
  await expect(booked(page, 'Hoa Mai')).toBeVisible();
  await expect(page.getByText('Bản đầu')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('sửa sau đó chưa được lưu');
  expect(await myMeetings(page, date)).toHaveLength(1);
});

test('TC-3-53 warns about another meeting of mine at that time, and still books', async ({
  page,
}) => {
  await signIn(page, ORGANIZER.email);
  const date = freeDay(8);
  await openRoom(page, 'Hoa Đào', { date, time: '10:00' });
  await title(page).fill('Cuộc thứ nhất');
  await book(page, '10:00 – 11:00').click();
  await expect(booked(page, 'Hoa Đào')).toBeVisible();

  await openRoom(page, 'Trúc Vàng', { date, time: '10:30' });
  await expect(page.getByRole('alert')).toContainText('Cuộc thứ nhất');
  await title(page).fill('Cuộc thứ hai');
  await book(page, '10:30 – 11:30').click();
  await expect(booked(page, 'Trúc Vàng')).toBeVisible();
});

test('TC-3-54 a wrong link and an empty title are said next to the field', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await openRoom(page, 'Hoa Cúc', { date: freeDay(9), time: '10:00' });
  let sent = 0;
  page.on('request', (request) => (sent += request.method() === 'POST' ? 1 : 0));
  await book(page, '10:00 – 11:00').click();
  await expect(title(page)).toBeFocused();
  await expect(title(page)).toHaveAccessibleDescription('Nhập nội dung họp.');
  await title(page).fill('Họp');
  await expect(title(page)).toHaveAccessibleDescription('');
  const link = page.getByLabel(/Link họp online/);
  await link.fill('http://meet.example.test');
  await book(page, '10:00 – 11:00').click();
  await expect(link).toBeFocused();
  await expect(link).toHaveAccessibleDescription(/https:\/\//);
  await checkFit(page);
  expect(sent).toBe(0);
});

test('TC-3-73 a time that passed while filling in is refused, not changed', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const date = freeDay(10);
  await page.clock.setFixedTime(new Date(`${date}T10:14:00+07:00`));
  await openRoom(page, 'Hoa Cúc', { date, time: '10:15' });
  await title(page).fill('Họp gấp');
  let sent = 0;
  page.on('request', (request) => (sent += request.method() === 'POST' ? 1 : 0));
  await page.clock.setFixedTime(new Date(`${date}T10:31:00+07:00`));
  await book(page, '10:15 – 11:15').click();
  const start = page.getByLabel('Bắt đầu', { exact: true });
  await expect(start).toBeFocused();
  await expect(start).toHaveAccessibleDescription('Giờ này đã qua.');
  await expect(start).toHaveValue('10:15');
  await expect(title(page)).toHaveValue('Họp gấp');
  expect(sent).toBe(0);
});

test('TC-3-75 everyone sees when the room is taken; who only attends is told why there is no form', async ({
  page,
  browser,
}) => {
  const date = freeDay(11);
  await takeAsOther(browser, 'Hoa Mai', date, '09:00', '10:00');
  await signIn(page, ORGANIZER.email);
  await openRoom(page, 'Hoa Mai', { date, time: '09:00' });
  const taken = (tab: Page) => tab.getByRole('list', { name: 'Đã có người đặt' });
  await expect(taken(page)).toContainText('09:00–10:00');
  await expect(page.getByRole('button', { name: 'Giờ này đã có người đặt' })).toBeDisabled();

  const guest = await browser.newPage();
  await signIn(guest, GUEST);
  await openRoom(guest, 'Hoa Mai', { date, time: '11:00' });
  await expect(taken(guest)).toContainText('09:00–10:00');
  await expect(guest.getByText('Bạn chỉ xem được lịch phòng')).toBeVisible();
  await expect(title(guest)).toHaveCount(0);
  await expect(guest.getByRole('button', { name: /^Đặt \d/ })).toHaveCount(0);
  await checkFit(guest);
  await guest.close();
});

test('TC-3-55 AC-KT12-05 a free hour on the timeline leads to that room at that hour', async ({
  page,
  browser,
}) => {
  const date = freeDay(11);
  await takeAsOther(browser, 'Hoa Mai', date, '13:00', '14:00');
  await signIn(page, ORGANIZER.email);
  await page.goto('/book' + query({ date, time: '09:00', people: 2 }));
  await page.getByRole('button', { name: 'Dòng thời gian' }).click();
  const line = page.getByRole('button', { name: /Chọn giờ cho.*Hoa Mai/ });
  await line.waitFor();
  const { width } = (await line.boundingBox())!;
  // The line runs from 07:00 to 19:00.
  const clickAt = (hour: number) =>
    line.click({ position: { x: (width * (hour + 0.05 - 7)) / 12, y: 18 } });

  await clickAt(13);
  await expect(page.getByLabel('Bắt đầu', { exact: true })).toHaveValue('13:00');
  await expect(page.getByRole('listitem').filter({ hasText: 'Hoa Mai' })).toContainText('Bận');

  await clickAt(16);
  await expect(page.getByLabel('Bắt đầu', { exact: true })).toHaveValue('16:00');
  await page.getByRole('link', { name: 'Hoa Mai', exact: true }).click();
  await expect(heading(page, 'Hoa Mai')).toBeVisible();
  await expect(book(page, '16:00 – 17:00')).toBeEnabled();
});

test('TC-3-72 checking again still works when the time has just passed', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const date = freeDay(18);
  await page.clock.setFixedTime(new Date(`${date}T10:29:00+07:00`));
  await openRoom(page, 'Hoa Mai', { date, time: '10:15' });
  await title(page).fill('Vừa kịp');
  await page.route(
    '**/api/v1/meetings',
    async (route) => {
      await route.fetch();
      await route.abort();
    },
    { times: 1 },
  );
  await book(page, '10:15 – 11:15').click();
  await expect(page.getByRole('alert')).toContainText('Chưa biết đã đặt được chưa');
  await page.clock.setFixedTime(new Date(`${date}T10:31:00+07:00`));
  await page.getByRole('button', { name: 'Kiểm tra lại' }).click();
  await expect(booked(page, 'Hoa Mai')).toBeVisible();
  expect(await myMeetings(page, date)).toHaveLength(1);
});

test('TC-3-67 never books without the equipment that was asked for', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const need = { date: freeDay(19), time: '10:00' };
  const projector = await typeId(page, 'Máy chiếu');
  await page.route('**/api/v1/equipment-types', (route) => route.abort());
  await openRoom(page, 'Hoa Sen', { ...need, equipment: `${projector}:1` });
  await expect(page.getByRole('alert')).toContainText('Không kết nối được');
  await expect(book(page, '10:00 – 11:00')).toBeDisabled();
  await page.unroute('**/api/v1/equipment-types');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(book(page, '10:00 – 11:00')).toBeEnabled();

  const gone = '00000000-0000-7000-8000-000000000000';
  await openRoom(page, 'Hoa Sen', { ...need, equipment: `${gone}:1` });
  await expect(page.getByRole('button', { name: 'Không đủ thiết bị' })).toBeDisabled();
  await page.getByRole('button', { name: 'Bỏ thiết bị không còn trong danh mục' }).click();
  await expect(book(page, '10:00 – 11:00')).toBeEnabled();
});

test('TC-3-83 reading the rules loses nothing and asks nothing', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const date = freeDay(12);
  await openRoom(page, 'Hoa Cúc', { date, time: '10:00' });
  await title(page).fill('Đọc nội quy');
  const rules = page.getByText('Xem nội quy và hướng dẫn');
  await rules.click();
  await expect(page.getByRole('heading', { name: 'Nội quy phòng họp' })).toBeVisible();
  await checkFit(page);
  await rules.click();
  await expect(page.getByRole('heading', { name: 'Nội quy phòng họp' })).toBeHidden();
  await expect(title(page)).toHaveValue('Đọc nội quy');
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await book(page, '10:00 – 11:00').click();
  await expect(booked(page, 'Hoa Cúc')).toBeVisible();
});

test('TC-2-106 the old room address and the way back keep what was asked', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const id = await roomId(page, 'Hoa Sen');
  const need = query({ date: freeDay(13), time: '10:00', people: 5 });
  await page.goto(`/rooms/${id}${need}`);
  await expect(page).toHaveURL(new RegExp(`/c/[^/]+/book/${id}\\?`));
  await expect(people(page)).toHaveValue('5');
  await page.getByRole('button', { name: 'Bớt một người' }).click();
  await page.getByRole('link', { name: 'Tất cả phòng' }).click();
  await expect(heading(page, 'Đặt phòng')).toBeVisible();
  await expect(people(page)).toHaveValue('4');
});

test('a meeting past midnight looks at the next day too', async ({ page, browser }) => {
  await signIn(page, ORGANIZER.email);
  const date = freeDay(14);
  await takeAsOther(browser, 'Hoa Sen', freeDay(15), '00:30', '01:30');
  await openRoom(page, 'Hoa Sen', { date, time: '23:00', minutes: 150 });
  await expect(page.getByRole('button', { name: 'Giờ này đã có người đặt' })).toBeDisabled();
  await page.getByLabel('Kéo dài').selectOption('90');
  await title(page).fill('Họp khuya');
  await book(page, '23:00 – 00:30 hôm sau').click();
  await expect(booked(page, 'Hoa Sen')).toBeVisible();
});

test('TC-N1-28 books in the company of the tab, not the one opened last', async ({
  page,
  context,
}) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(IN_BOTH.email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('meetdibs sample data');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await page.getByRole('link', { name: /Sao Mai/ }).click();
  await expect(heading(page, 'Hôm nay')).toBeVisible();
  const first = new URL(page.url()).pathname.split('/').slice(0, 3).join('/');
  const date = freeDay(16);
  const id = await roomId(page, 'Hoa Lan');
  await page.goto(`${first}/book/${id}${query({ date, time: '15:00' })}`);
  await title(page).fill('Ở công ty thứ nhất');

  const second = await context.newPage();
  const home = (await myCompanies(page.request)).find(({ name }) => name === 'Bến Xanh')!.id;
  await second.goto(`/c/${home}/book`);
  await expect(second.getByRole('link', { name: 'Sóng Biển' })).toBeVisible();

  await book(page, '15:00 – 16:00').click();
  await expect(booked(page, 'Hoa Lan')).toBeVisible();
  expect((await myMeetings(page, date)).map((meeting) => meeting.title)).toEqual([
    'Ở công ty thứ nhất',
  ]);
  expect(await myMeetings(second, date)).toEqual([]);
});

test.describe('on a device in New York', () => {
  test.use({ timezoneId: 'America/New_York' });

  test('TC-3-57 TC-3-65 every time is Vietnam time, and the webcam to fetch comes with its guide', async ({
    page,
  }) => {
    await signIn(page, ORGANIZER.email);
    const date = freeDay(17);
    const webcam = `${await typeId(page, 'Webcam')}:1`;
    await openRoom(page, 'Hoa Lan', { date, time: '09:00', equipment: webcam });
    await expect(page.getByLabel('Ngày', { exact: true })).toHaveValue(date);
    await title(page).fill('Họp từ xa');
    await book(page, '09:00 – 10:00').click();
    await expect(booked(page, 'Hoa Lan')).toBeVisible();
    const [year, month, dayOfMonth] = date.split('-');
    await expect(page.getByText(`${dayOfMonth}/${month}/${year}, 09:00–10:00`)).toBeVisible();
    await expect(page.getByText('từ 08:50 đến 09:15')).toBeVisible();
    await expect(page.getByText(/Webcam.*mã \S+-\d{3}/)).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'Webcam' })).toBeVisible();
    await checkFit(page);
    expect((await myMeetings(page, date))[0]!.startAt).toBe(at(date, '09:00'));
  });
});
