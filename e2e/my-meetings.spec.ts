import { expect, test, type Page } from '@playwright/test';
import {
  ADMIN,
  asPage,
  checkFit,
  fillSignIn,
  heading,
  IN_BOTH,
  inCompany,
  menuLink,
  ORGANIZER,
  signIn,
} from './helpers';

/** Only attends meetings. */
const GUEST = 'nv11@meetdibs.test';
const isPhone = () => test.info().project.name === 'phone';
const main = (page: Page) => page.getByRole('main');

const dayAfter = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
const today = () => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
/** From week 1 on, a Monday after every day that `book-room.spec.ts` books in the same project. */
function freeMonday(week: number) {
  const day = dayAfter(today(), (isPhone() ? 39 : 69) + 7 * week);
  return dayAfter(day, -((new Date(day).getUTCDay() + 6) % 7));
}
const at = (date: string, time: string) => new Date(`${date}T${time}:00+07:00`).toISOString();
const short = (date: string) => {
  const [year, month, day] = date.split('-');
  return `${day}/${month}` + (year === today().slice(0, 4) ? '' : `/${year}`);
};
const dayList = (page: Page, weekday: string, date: string) =>
  main(page).getByRole('list', { name: `${weekday} ${short(date)}` });

async function read<T>(page: Page, path: string): Promise<T> {
  const answer = await page.request.get('/api/v1' + path, { headers: asPage(page) });
  expect(answer.ok()).toBe(true);
  return (await answer.json()) as T;
}
async function idOf(page: Page, path: string, name: string) {
  const { items } = await read<{ items: { id: string; name: string }[] }>(page, path);
  return items.find((item) => item.name === name)!.id;
}

/** Books straight through the API, and gives back the id. */
async function book(
  page: Page,
  title: string,
  startAt: string,
  endAt: string,
  more: { room?: string; meetingUrl?: string; device?: string } = {},
) {
  const { room = 'Hoa Lan', device, meetingUrl } = more;
  const answer = await page.request.post('/api/v1/meetings', {
    headers: asPage(page),
    data: {
      requestKey: crypto.randomUUID(),
      roomId: await idOf(page, '/rooms?pageSize=100', room),
      title,
      startAt,
      endAt,
      expectedAttendees: 2,
      ...(meetingUrl && { meetingUrl }),
      ...(device && {
        equipment: [{ typeId: await idOf(page, '/equipment-types', device), count: 1 }],
      }),
    },
  });
  expect(answer.ok(), await answer.text()).toBe(true);
  return ((await answer.json()) as { id: string }).id;
}

/** What the list of meetings answers, whatever days are asked for. */
async function answerMeetings(page: Page, items: object[]) {
  await page.route('**/api/v1/meetings?*', (route) => route.fulfill({ json: { items } }));
}
const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
const sample = (title: string, startAt: string, endAt: string, more: object = {}) => ({
  id: crypto.randomUUID(),
  title,
  startAt,
  endAt,
  state: 'UPCOMING',
  room: { id: '00000000-0000-7000-8000-000000000001', name: 'Hoa Lan', location: 'Tầng 3' },
  organizer: { id: '00000000-0000-7000-8000-000000000002', fullName: 'Lê Văn Chi' },
  myResponse: 'ACCEPTED',
  ...more,
});

/** Opens a meeting from the list of days, or from the box in the week. */
async function openFrom(page: Page, weekday: string, date: string, title: string) {
  const day = dayList(page, weekday, date);
  if (isPhone()) await day.getByRole('link', { name: title }).click();
  else {
    await day.getByRole('button', { name: title }).click();
    await page.getByRole('dialog').getByRole('link', { name: 'Mở trang cuộc họp' }).click();
  }
  await expect(heading(page, title)).toBeFocused();
}

test('TC-3-66 TC-3-76 everyone starts on today, and only some can book', async ({
  page,
  browser,
}) => {
  for (const email of [ORGANIZER.email, ADMIN.email]) {
    const own = await browser.newPage();
    await signIn(own, email, '/');
    await expect(own).toHaveURL(await inCompany(own, '/'));
    await expect(heading(own, 'Hôm nay')).toBeFocused();
    await expect(menuLink(own, 'Hôm nay')).toHaveAttribute('aria-current', 'page');
    await expect(main(own).getByRole('link', { name: 'Đặt phòng' })).toHaveCount(1);
    await own.close();
  }

  await signIn(page, GUEST, '/');
  const button = main(page).getByRole('link', { name: 'Đặt phòng', exact: true });
  const later = sample('Họp giao ban', minutesFromNow(60), minutesFromNow(90));
  for (const items of [[later], []]) {
    await page.unrouteAll();
    await answerMeetings(page, items);
    await page.goto('/');
    await expect(
      items.length
        ? main(page).getByRole('heading', { name: 'Họp giao ban' })
        : page.getByText('Hôm nay bạn không có cuộc họp'),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: /^Xem cả \d+ phòng$/ })).toBeVisible();
    await expect(button).toHaveCount(0);
    await menuLink(page, 'Lịch của tôi').click();
    await expect(heading(page, 'Lịch của tôi')).toBeFocused();
    await expect(
      page.getByText('Họp giao ban').or(page.getByText('chưa có cuộc họp')).first(),
    ).toBeVisible();
    await expect(button).toHaveCount(0);
  }
});

test('TC-3-76 a link to a meeting opens it after signing in', async ({ page, browser }) => {
  const own = await browser.newPage();
  await signIn(own, ORGANIZER.email);
  const day = freeMonday(0);
  const id = await book(own, 'Họp từ link', at(day, '09:00'), at(day, '10:00'));
  await own.close();
  await signIn(page, ORGANIZER.email, `/meetings/${id}`);
  await expect(page).toHaveURL(await inCompany(page, `/meetings/${id}`));
  await expect(heading(page, 'Họp từ link')).toBeVisible();
});

test('TC-3-77 today shows the next meeting, how far away it is, or that there is none', async ({
  page,
}) => {
  await signIn(page, ORGANIZER.email);
  const over = sample('Đã xong', minutesFromNow(-90), minutesFromNow(-60), { state: 'ENDED' });
  const declined = sample('Không dự', minutesFromNow(5), minutesFromNow(30), {
    myResponse: 'DECLINED',
  });
  const soon = sample('Họp kế hoạch', minutesFromNow(10), minutesFromNow(70));
  const running = sample('Họp kế hoạch', minutesFromNow(-5), minutesFromNow(55), {
    state: 'AWAITING_CHECK_IN',
  });
  const show = async (items: object[]) => {
    await page.unrouteAll();
    await answerMeetings(page, items);
    await page.goto('/');
  };

  await show([over, declined, soon]);
  const next = main(page).getByRole('region', { name: 'Họp kế hoạch' });
  await expect(next).toContainText('Còn 10 phút');
  await expect(next).toContainText('Hoa Lan, Tầng 3');
  await expect(next.getByRole('link', { name: 'Xem cuộc họp' })).toHaveAttribute(
    'href',
    await inCompany(page, `/meetings/${soon.id}`),
  );
  await expect(main(page).getByRole('list', { name: 'Lịch hôm nay' })).toContainText('Đã từ chối');
  await checkFit(page);

  await show([over, running]);
  await expect(next).toContainText('Đã tới giờ');

  for (const [items, words] of [
    [[over], 'Hôm nay bạn đã họp xong'],
    [[], 'Hôm nay bạn không có cuộc họp'],
  ] as const) {
    await show([...items]);
    const none = main(page).getByRole('region', { name: words });
    await expect(none.getByRole('link', { name: 'Đặt phòng', exact: true })).toBeVisible();
    await checkFit(page);
  }
});

test('TC-3-78 looking at today keeps what was being looked for', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await menuLink(page, 'Đặt phòng').click();
  const people = page.getByLabel('Số người', { exact: true });
  await people.fill('15');
  await expect(page).toHaveURL(/people=15/);
  await menuLink(page, 'Hôm nay').click();
  await expect(heading(page, 'Hôm nay')).toBeVisible();
  await expect(page.getByText(/từ 2 người/)).toBeVisible();
  await menuLink(page, 'Đặt phòng').click();
  await expect(people).toHaveValue('15');
  await expect(main(page).getByRole('status')).toContainText(/, từ 15 người/);
  // One hour, not the half hour that today looks for.
  await main(page).getByRole('listitem').getByRole('link').first().click();
  await expect(page).toHaveURL(/minutes=60&people=15/);
});

test('TC-3-79 the rooms free now are the same ones on the booking page', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const all = page.getByRole('link', { name: /^Xem cả \d+ phòng$/ });
  const count = /\d+/.exec(await all.innerText())![0];
  const cards = main(page).getByRole('list', { name: 'Trống ngay bây giờ' });
  const name = await cards.getByRole('link').first().innerText();
  await checkFit(page);
  await all.click();
  await expect(page.getByRole('heading', { name: `${count} phòng trống` })).toBeVisible();
  await expect(page).toHaveURL(/minutes=30&people=2$/);
  const asked = new URL(page.url()).search;
  await page.goBack();
  await cards.getByRole('link', { name, exact: true }).click();
  await expect(heading(page, name)).toBeVisible();
  expect(new URL(page.url()).search).toBe(asked);
});

test('TC-3-56 TC-3-63 TC-3-81 a week from Monday, with every hour that is needed', async ({
  page,
}) => {
  await signIn(page, ORGANIZER.email);
  const monday = freeMonday(1);
  const [saturday, sunday] = [dayAfter(monday, 5), dayAfter(monday, 6)];
  const nextMonday = dayAfter(monday, 7);
  await page.goto('/my-meetings?week=' + monday);
  await expect(page.getByText('Tuần này chưa có cuộc họp')).toBeVisible();
  await expect(main(page).getByRole('link', { name: 'Đặt phòng' }).last()).toBeVisible();
  await checkFit(page);

  const friday = dayAfter(monday, 4);
  await book(page, 'Họp tối', at(friday, '20:00'), at(friday, '21:30'));
  const id = await book(page, 'Họp đêm', at(saturday, '22:00'), at(sunday, '01:00'));
  await book(page, 'Trực đêm', at(sunday, '22:00'), at(nextMonday, '01:00'));
  // Any day of the week opens that week.
  await page.goto('/my-meetings?week=' + sunday);
  await expect(page.getByText(`${short(monday)} – ${short(sunday)}`)).toBeVisible();
  await expect(dayList(page, 'Thứ Sáu', friday)).toContainText('Họp tối');
  await expect(dayList(page, 'Thứ Bảy', saturday)).toContainText('Họp đêm');
  await expect(dayList(page, 'Chủ Nhật', sunday)).toContainText('Họp đêm');
  await expect(dayList(page, 'Chủ Nhật', sunday)).toContainText('Trực đêm');
  await checkFit(page);
  if (!isPhone()) {
    await expect(main(page).getByRole('list')).toHaveCount(7);
    await expect(page.getByText('08:00', { exact: true })).toBeInViewport();
    const evening = dayList(page, 'Thứ Sáu', friday).getByRole('button');
    await evening.scrollIntoViewIfNeeded();
    await evening.click();
    const box = page.getByRole('dialog', { name: 'Họp tối' });
    await expect(box).toContainText('20:00–21:30');
    await page.keyboard.press('Escape');
    await expect(evening).toBeFocused();
  }

  await page.getByRole('button', { name: 'Tuần sau' }).click();
  await expect(dayList(page, 'Thứ Hai', nextMonday)).toContainText('Trực đêm');
  await expect(page.getByText('Họp đêm')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tuần sau' })).toBeFocused();
  await page.getByRole('button', { name: 'Tuần trước' }).click();
  await openFrom(page, 'Thứ Bảy', saturday, 'Họp đêm');
  await expect(page).toHaveURL(await inCompany(page, `/meetings/${id}`));
  await expect(main(page)).toContainText('22:00');
  await expect(main(page)).toContainText('01:00');
});

test('TC-3-56 a declined meeting is faded and says so', async ({ page }) => {
  await signIn(page, GUEST);
  await answerMeetings(page, [
    sample('Không dự', at(today(), '09:00'), at(today(), '10:00'), { myResponse: 'DECLINED' }),
    sample('Bị hủy', at(today(), '11:00'), at(today(), '12:00'), { state: 'CANCELLED' }),
  ]);
  await menuLink(page, 'Lịch của tôi').click();
  const items = main(page).getByRole('listitem');
  await expect(items.filter({ hasText: 'Không dự' })).toContainText('Đã từ chối');
  await expect(items.filter({ hasText: 'Bị hủy' })).toContainText('Đã hủy');
});

test('TC-3-80 on a phone the week is a list of days', async ({ page }) => {
  test.skip(!isPhone(), 'a wide screen shows the week as columns');
  await signIn(page, ORGANIZER.email);
  const monday = freeMonday(3);
  const days = [
    ['Thứ Hai', monday, 'Họp một'],
    ['Thứ Tư', dayAfter(monday, 2), 'Họp hai'],
    ['Thứ Sáu', dayAfter(monday, 4), 'Họp ba'],
  ] as const;
  for (const [, date, title] of days) {
    await book(page, title, at(date, '09:00'), at(date, '09:30'));
  }
  await page.goto('/my-meetings?week=' + monday);
  for (const [weekday, date, title] of days) {
    const day = dayList(page, weekday, date);
    await expect(day).toContainText('Sắp diễn ra');
    await checkFit(page);
    await openFrom(page, weekday, date, title);
    await page.goBack();
  }
  await expect(main(page).getByRole('list')).toHaveCount(3);
});

test('TC-3-09 TC-3-65 the meeting page joins online and says what to fetch', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const day = freeMonday(3);
  const id = await book(page, 'Họp từ xa', at(day, '14:00'), at(day, '15:00'), {
    meetingUrl: 'https://meet.google.com/abc-defg-hij',
    device: 'Webcam',
  });
  await page.goto(`/meetings/${id}`);
  await expect(heading(page, 'Họp từ xa')).toBeFocused();
  await expect(main(page)).toContainText('14:00–15:00');
  await expect(main(page)).toContainText('Bạn tự lấy');
  await expect(main(page)).toContainText(/Webcam.*, mã WC-\d{3}/);
  await expect(page.getByRole('heading', { name: 'Hướng dẫn dùng thiết bị' })).toBeVisible();
  // Nothing that does not work yet.
  await expect(page.getByRole('button', { name: /Hủy|Sửa|Nhận phòng/ })).toHaveCount(0);
  await checkFit(page);

  const join = page.getByRole('link', { name: 'Vào họp online (meet.google.com)' });
  await page
    .context()
    .route('https://meet.google.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<title>Họp</title>' }),
    );
  const [opened] = await Promise.all([page.waitForEvent('popup'), join.click()]);
  await opened.waitForLoadState();
  expect(await opened.evaluate(() => window.opener === null)).toBe(true);
});

test('a meeting of other people is not found', async ({ page, browser }) => {
  const own = await browser.newPage();
  await signIn(own, ORGANIZER.email);
  const day = freeMonday(2);
  const id = await book(own, 'Bí mật', at(day, '09:00'), at(day, '10:00'));
  await own.close();
  await signIn(page, GUEST);
  for (const address of [id, 'khong-phai-ma']) {
    await page.goto(`/meetings/${address}`);
    await expect(heading(page, 'Không tìm thấy cuộc họp')).toBeVisible();
  }
  await expect(page.getByText('Bí mật')).toHaveCount(0);
  await checkFit(page);
});

test('TC-3-70 after booking, the calendar opens on the week of the meeting', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const day = dayAfter(freeMonday(2), 1);
  const room = await idOf(page, '/rooms?pageSize=100', 'Hoa Lan');
  await page.goto(`/book/${room}?date=${day}&time=15:00&minutes=45&people=3`);
  await page.getByLabel('Nội dung họp').fill('Họp mới');
  await page.getByRole('button', { name: 'Đặt 15:00 – 15:45' }).click();
  await page.getByRole('link', { name: 'Xem lịch của tôi' }).click();
  await openFrom(page, 'Thứ Ba', day, 'Họp mới');
  await expect(main(page)).toContainText('15:00–15:45');
  await expect(main(page)).toContainText('3 người');
  await checkFit(page);
});

test('TC-3-57 the calendar uses Vietnam time on a device set to New York', async ({ browser }) => {
  const page = await browser.newPage({ timezoneId: 'America/New_York' });
  await signIn(page, ORGANIZER.email);
  const day = dayAfter(freeMonday(2), 3);
  await book(page, 'Họp sớm', at(day, '08:00'), at(day, '09:00'));
  await page.goto('/my-meetings?week=' + day);
  await expect(dayList(page, 'Thứ Năm', day)).toContainText('08:00');
  await openFrom(page, 'Thứ Năm', day, 'Họp sớm');
  await expect(main(page)).toContainText('08:00–09:00');
  await checkFit(page);
  await page.close();
});

test('TC-N1-29 the calendar of one company is gone in the other', async ({ page, context }) => {
  await page.goto('/');
  await fillSignIn(page, IN_BOTH.email);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await page.getByRole('link', { name: /Sao Mai/ }).click();
  await expect(heading(page, 'Hôm nay')).toBeVisible();
  await answerMeetings(page, [sample('M1 của Sao Mai', minutesFromNow(60), minutesFromNow(120))]);
  await menuLink(page, 'Lịch của tôi').click();
  await expect(page.getByText('M1 của Sao Mai').first()).toBeVisible();
  await page.getByRole('button', { name: /Đổi công ty/ }).click();
  const other = page.getByRole('dialog').getByRole('link', { name: /Bến Xanh/ });
  await other.waitFor();
  await page.unrouteAll();
  await context.setOffline(true);
  await other.click();
  await expect(page.getByRole('alert')).toContainText('Không kết nối được');
  await expect(page.getByText('M1 của Sao Mai')).toHaveCount(0);
});

test('TC-3-82 the new pages fit every screen, light and dark, with readable words', async ({
  page,
}) => {
  test.skip(isPhone(), 'it sets the sizes itself');
  test.setTimeout(60_000);
  await signIn(page, ORGANIZER.email);
  // Its other meetings are long: one of half an hour is allowed to be lower than 44 px here.
  const day = dayAfter(freeMonday(1), 3);
  const id = await book(page, 'Xem cỡ màn hình', at(day, '09:00'), at(day, '10:30'));
  const room = await idOf(page, '/rooms?pageSize=100', 'Hoa Cúc');
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => localStorage.setItem('theme', value), theme);
    for (const width of [360, 390, 768, 1366]) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of [
        '/',
        '/book',
        '/my-meetings?week=' + day,
        `/book/${room}`,
        `/meetings/${id}`,
      ]) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
        await expect(page.getByRole('status', { name: 'Đang tải' })).toHaveCount(0);
        await checkFit(page);
      }
    }
  }
});
