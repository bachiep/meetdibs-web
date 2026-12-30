import { expect, test, type Page } from '@playwright/test';
import { encode } from 'uqr';
import {
  ADMIN,
  asPage,
  checkFit,
  fillSignIn,
  heading,
  inCompany,
  myCompanies,
  signIn,
} from './helpers';
import { at, book, dayAfter, freeMonday, idOf, minutesFromNow, read, sample } from './meetings';

/**
 * Whether a room is given depends on the clock of the server, so the tests of the API cover that.
 * Here the server answers for real where the hour does not matter, and is played where it does.
 */
const BINH = 'nv06@meetdibs.test';
const GUEST = 'nv11@meetdibs.test';
const main = (page: Page) => page.getByRole('main');
const button = (page: Page, name: string) => main(page).getByRole('button', { name, exact: true });
const link = (page: Page, name: string) => main(page).getByRole('link', { name, exact: true });
const roomId = (page: Page, name: string) => idOf(page, '/rooms?pageSize=100', name);
const timeOf = (moment: string) =>
  new Date(Date.parse(moment) + 7 * 3_600_000).toISOString().slice(11, 16);

/** The page behind the code, opened afresh as a camera would. */
async function scan(page: Page, room: string, code = 'ma-o-cua') {
  await page.goto('about:blank');
  await page.goto(`${room}/check-in#${code}`);
}
const checkInCall = '**/api/v1/rooms/*/check-in';
async function answer(page: Page, status: number, json: object) {
  await page.unroute(checkInCall);
  await page.route(checkInCall, (route) => route.fulfill({ status, json }));
}
const refuse = (page: Page, reason: string, more: object = {}) =>
  answer(page, 409, {
    code: 'INVALID_STATE',
    message: 'Không nhận phòng được.',
    details: { reason, ...more },
    requestId: 'e2e',
  });
/** A meeting as its own page gets it. */
const whole = (more: object = {}) => ({
  ...sample('Họp giao ban', minutesFromNow(-5), minutesFromNow(55)),
  description: null,
  meetingUrl: null,
  expectedAttendees: 2,
  version: 1,
  cancelReason: null,
  cancelNote: null,
  equipment: [],
  ...more,
});

test('TC-5-28 AC-US11-07 the code of a room is printed, and changed after a question', async ({
  page,
}) => {
  await signIn(page, ADMIN.email);
  await expect(page).toHaveURL(/\/c\//);
  const id = await roomId(page, 'Hoa Lan');
  const company = (await myCompanies(page.request))[0]!.id;
  const codeOf = async () =>
    (await read<{ code: string }>(page, `/rooms/${id}/check-in-code`)).code;
  /** The picture is exactly the one of the address the camera must open. */
  const expectPicture = async (code: string) => {
    const address = `${new URL(page.url()).origin}/c/${company}/rooms/${id}/check-in#${code}`;
    const { data } = encode(address, { ecc: 'M', border: 4 });
    const dark = data.flat().filter(Boolean).length;
    const path = page.getByRole('img', { name: 'Mã QR nhận phòng Hoa Lan' }).locator('path').last();
    await expect
      .poll(async () => {
        const drawn = (await path.getAttribute('d')) ?? '';
        const cells = [...drawn.matchAll(/M(\d+) (\d+)h1/g)];
        return cells.length === dark && cells.every(([, x, y]) => data[Number(y)]![Number(x)]);
      })
      .toBe(true);
  };

  await page.goto(`/rooms/${id}`);
  await link(page, 'Mã nhận phòng').click();
  await expect(heading(page, 'Mã nhận phòng Hoa Lan')).toBeFocused();
  const before = await codeOf();
  await expectPicture(before);
  await checkFit(page);

  // On paper there is the sheet and nothing else.
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('article', { name: 'Tờ in của Hoa Lan' })).toBeVisible();
  await expect(button(page, 'In mã')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });

  await button(page, 'Đổi mã').click();
  const box = page.getByRole('dialog', { name: 'Đổi mã của Hoa Lan?' });
  await expect(box).toContainText('in lại');
  await checkFit(page);
  await box.getByRole('button', { name: 'Giữ mã cũ' }).click();
  await expect(box).toHaveCount(0);
  expect(await codeOf()).toBe(before);

  await button(page, 'Đổi mã').click();
  await box.getByRole('button', { name: 'Đổi mã' }).click();
  await expect(main(page).getByRole('status')).toContainText('In lại và thay tờ đang dán');
  const after = await codeOf();
  expect(after).not.toBe(before);
  await expectPicture(after);
});

test('TC-5-28 AC-US11-07 only administrators see the code', async ({ page }) => {
  await signIn(page, BINH);
  const id = await roomId(page, 'Hoa Lan');
  await page.goto(`/rooms/${id}`);
  await expect(heading(page, 'Hoa Lan')).toBeVisible();
  await expect(link(page, 'Mã nhận phòng')).toHaveCount(0);
  const answered = await page.request.get(`/api/v1/rooms/${id}/check-in-code`, {
    headers: asPage(page),
  });
  expect(answered.status()).toBe(403);
});

test('TC-5-29 AC-US27-01 AC-US27-09 opening the code is the check-in', async ({ page }) => {
  await signIn(page, BINH);
  const room = await inCompany(page, `/rooms/${await roomId(page, 'Hoa Lan')}`);
  const meeting = whole({ state: 'CHECKED_IN' });
  for (const [already, title] of [
    [false, 'Đã nhận phòng'],
    [true, 'Phòng đã được nhận'],
  ] as const) {
    await answer(page, 200, { meeting, already });
    const sent = page.waitForRequest(checkInCall);
    await scan(page, room);
    expect((await sent).postDataJSON()).toEqual({ code: 'ma-o-cua' });
    await expect(heading(page, title)).toBeFocused();
    await expect(main(page)).toContainText(`đến ${timeOf(meeting.endAt)}`);
    await checkFit(page);
  }
  await link(page, 'Về Hôm nay').click();
  await expect(heading(page, 'Hôm nay')).toBeVisible();
});

test('TC-5-30 AC-US27-04 signing in leads back to the check-in, and the code is not sent along', async ({
  page,
  browser,
}) => {
  await signIn(page, BINH);
  const room = await inCompany(page, `/rooms/${await roomId(page, 'Hoa Lan')}`);
  const fresh = await browser.newPage();
  const addresses: string[] = [];
  fresh.on('request', (request) => addresses.push(request.url().split('#')[0]!));
  await answer(fresh, 200, { meeting: whole({ state: 'CHECKED_IN' }), already: false });
  await fresh.goto(`${room}/check-in#ma-rat-bi-mat`);
  await expect(fresh).toHaveURL(/\/login\?/);
  await fillSignIn(fresh, BINH);
  const sent = fresh.waitForRequest(checkInCall);
  await fresh.getByRole('button', { name: 'Đăng nhập' }).click();
  expect((await sent).postDataJSON()).toEqual({ code: 'ma-rat-bi-mat' });
  await expect(heading(fresh, 'Đã nhận phòng')).toBeVisible();
  expect(addresses.filter((address) => address.includes('ma-rat-bi-mat'))).toEqual([]);
  await fresh.close();
});

test('TC-5-31 AC-US27-02 AC-US27-03 AC-US27-07 each refusal says why and where to go', async ({
  page,
}) => {
  await signIn(page, BINH);
  const id = await roomId(page, 'Hoa Lan');
  const room = await inCompany(page, `/rooms/${id}`);

  // For real: a code that is not the one of the room, and a page without any.
  for (const code of ['ma-cu', '']) {
    await scan(page, room, code);
    await expect(heading(page, 'Mã này không còn dùng được')).toBeVisible();
    await expect(main(page)).toContainText('Báo quản trị viên');
    await expect(link(page, 'Về Hôm nay')).toBeVisible();
  }
  // A room of another company looks like none at all.
  await scan(page, await inCompany(page, '/rooms/00000000-0000-7000-8000-00000000dead'));
  await expect(heading(page, 'Chưa nhận được phòng')).toBeVisible();
  await expect(main(page)).toContainText('Không tìm thấy phòng');

  const meetingId = crypto.randomUUID();
  const cases = [
    [
      'NOT_IN_MEETING',
      {},
      'Bạn không có cuộc họp ở phòng này lúc này',
      'Chỉ người trong cuộc họp',
      'Lịch của tôi',
    ],
    [
      'TOO_EARLY',
      { meetingId, opensAt: at('2027-01-04', '13:50') },
      'Chưa tới giờ nhận phòng',
      'từ 13:50',
      'Lịch của tôi',
    ],
    [
      'WRONG_ROOM',
      { meetingId, room: 'Hoa Mai', startAt: at('2027-01-04', '14:00') },
      'Nhầm phòng rồi',
      'Đây là Hoa Lan. Cuộc họp của bạn ở Hoa Mai, lúc 14:00',
      'Xem cuộc họp',
    ],
    [
      'TOO_LATE',
      { meetingId, deadline: at('2027-01-04', '14:15') },
      'Đã quá hạn nhận phòng',
      'Hạn là 14:15',
      'Lịch của tôi',
    ],
  ] as const;
  for (const [reason, details, title, words, next] of cases) {
    await refuse(page, reason, details);
    await scan(page, room);
    await expect(heading(page, title)).toBeFocused();
    await expect(main(page)).toContainText(words);
    await expect(link(page, next)).toBeVisible();
    await checkFit(page);
  }
  // Half a minute later the room has been given back.
  await refuse(page, 'RELEASED', {
    meetingId,
    releasedAt: at('2027-01-04', '14:15'),
    isFree: false,
  });
  await button(page, 'Kiểm tra lại').click();
  await expect(heading(page, 'Phòng đã được trả lại')).toBeVisible();
  await expect(main(page)).toContainText('đã có người khác đặt');
  await expect(link(page, 'Tìm phòng khác')).toBeVisible();

  const [first, second] = [crypto.randomUUID(), crypto.randomUUID()];
  await refuse(page, 'CHOOSE_MEETING', {
    meetings: [
      {
        id: first,
        title: 'Họp A',
        startAt: at('2027-01-04', '13:00'),
        endAt: at('2027-01-04', '14:00'),
      },
      {
        id: second,
        title: 'Họp B',
        startAt: at('2027-01-04', '14:00'),
        endAt: at('2027-01-04', '15:00'),
      },
    ],
  });
  await scan(page, room);
  await expect(heading(page, 'Bạn nhận phòng cho cuộc họp nào?')).toBeVisible();
  await checkFit(page);
  await answer(page, 200, { meeting: whole({ state: 'CHECKED_IN' }), already: false });
  const sent = page.waitForRequest(checkInCall);
  await button(page, 'Họp B, 14:00–15:00').click();
  expect((await sent).postDataJSON()).toEqual({ code: 'ma-o-cua', meetingId: second });
  await expect(heading(page, 'Đã nhận phòng')).toBeVisible();
});

test('TC-5-32 AC-US27-10 a room that was given back is booked again from now', async ({ page }) => {
  await signIn(page, BINH);
  const id = await roomId(page, 'Hoa Lan');
  const room = await inCompany(page, `/rooms/${id}`);
  const date = dayAfter(freeMonday(2), 1);
  const lost = await book(page, 'Bị nhả', at(date, '09:00'), at(date, '10:00'));
  // The page lives on that day; to the server it is a booking like any other.
  await page.clock.setFixedTime(new Date(at(date, '14:22')));
  const meeting = { ...(await read<object>(page, `/meetings/${lost}`)), state: 'NO_SHOW' };
  await page.route(`**/api/v1/meetings/${lost}`, (route) =>
    route.fulfill({ json: { ...meeting, startAt: at(date, '14:00'), endAt: at(date, '15:00') } }),
  );
  await refuse(page, 'RELEASED', { meetingId: lost, releasedAt: at(date, '14:15'), isFree: true });
  await scan(page, room);
  await expect(heading(page, 'Phòng đã được trả lại')).toBeVisible();
  await expect(main(page)).toContainText('lúc 14:15. Phòng vẫn còn trống');
  await checkFit(page);
  await expect(link(page, 'Đặt lại phòng này')).toHaveAttribute('href', /time=14%3A15&minutes=45/);
  await link(page, 'Đặt lại phòng này').click();
  await expect(heading(page, 'Hoa Lan')).toBeVisible();
  await page.getByLabel('Nội dung họp').fill('Họp tiếp');
  await button(page, 'Đặt 14:15 – 15:00').click();
  await expect(heading(page, 'Hoa Lan là của bạn')).toBeVisible();
});

test('TC-5-32 AC-US27-10 who only attends is not offered a booking', async ({ page }) => {
  await signIn(page, GUEST);
  const room = await inCompany(page, `/rooms/${await roomId(page, 'Hoa Lan')}`);
  await refuse(page, 'RELEASED', {
    meetingId: crypto.randomUUID(),
    releasedAt: at('2027-01-04', '14:15'),
    isFree: true,
  });
  await scan(page, room);
  await expect(heading(page, 'Phòng đã được trả lại')).toBeVisible();
  await expect(link(page, 'Đặt lại phòng này')).toHaveCount(0);
});

test('TC-5-33 AC-US27-05 giving the room back is asked first', async ({ page }) => {
  await signIn(page, BINH);
  let meeting = whole({ state: 'CHECKED_IN' });
  await page.route('**/api/v1/meetings?*', (route) =>
    route.fulfill({ json: { items: [meeting] } }),
  );
  await page.route('**/api/v1/meetings/*', (route) => route.fulfill({ json: meeting }));
  let sent = 0;
  let isLost = true;
  await page.route('**/api/v1/meetings/*/check-out', async (route) => {
    sent++;
    if (isLost) return route.abort();
    meeting = { ...meeting, state: 'ENDED' };
    await route.fulfill({ json: meeting });
  });
  await page.goto('/');
  await button(page, 'Trả phòng').click();
  const box = page.getByRole('dialog', { name: 'Trả Hoa Lan?' });
  await checkFit(page);
  await box.getByRole('button', { name: 'Giữ phòng' }).click();
  await expect(box).toHaveCount(0);
  expect(sent).toBe(0);

  await button(page, 'Trả phòng').click();
  await box.getByRole('button', { name: 'Trả phòng' }).click();
  await expect(box.getByRole('alert')).toContainText('Chưa biết đã trả được chưa');
  isLost = false;
  await box.getByRole('button', { name: 'Trả phòng' }).click();
  await expect(box).toHaveCount(0);
  await expect(button(page, 'Trả phòng')).toHaveCount(0);
  expect(sent).toBe(2);
  await page.goto(`/meetings/${meeting.id}`);
  await expect(main(page)).toContainText('Đã kết thúc');
  await expect(button(page, 'Trả phòng')).toHaveCount(0);
});

test('TC-5-33 AC-US27-01 the button to check in explains the scan and sends nothing', async ({
  page,
}) => {
  await signIn(page, BINH);
  let meeting: object = whole();
  await page.route('**/api/v1/meetings/*', (route) => route.fulfill({ json: meeting }));
  let sent = 0;
  await page.route(checkInCall, (route) => {
    sent++;
    return route.abort();
  });
  const open = async (next: object) => {
    meeting = next;
    await page.goto('/meetings/00000000-0000-7000-8000-000000000009');
    await expect(heading(page, 'Họp giao ban')).toBeVisible();
  };
  await open(whole());
  await button(page, 'Nhận phòng').click();
  const box = page.getByRole('dialog', { name: 'Quét mã ở cửa phòng' });
  await expect(box).toContainText('mở máy ảnh');
  await checkFit(page);
  await box.getByRole('button', { name: 'Đã hiểu' }).click();
  await expect(box).toHaveCount(0);
  expect(sent).toBe(0);

  // Before it opens, after the deadline, or without a part in it, there is no button.
  const from = (minutes: number) =>
    whole(sample('Họp giao ban', minutesFromNow(minutes), minutesFromNow(minutes + 60)));
  for (const next of [from(11), from(-16), whole({ myResponse: 'DECLINED' })]) {
    await open(next);
    await expect(button(page, 'Nhận phòng')).toHaveCount(0);
  }
  await open(from(9));
  await expect(button(page, 'Nhận phòng')).toBeVisible();
});

test('TC-5-34 AC-US17-01 AC-US17-03 without an answer nothing is claimed', async ({ page }) => {
  await signIn(page, BINH);
  const id = await roomId(page, 'Hoa Lan');
  const room = await inCompany(page, `/rooms/${id}`);
  const meeting = whole({ room: { id, name: 'Hoa Lan', location: 'Tầng 3' } });
  await page.route('**/api/v1/meetings?*', (route) =>
    route.fulfill({ json: { items: [meeting] } }),
  );
  await page.route(checkInCall, (route) => route.abort());
  await scan(page, room);
  await expect(heading(page, 'Chưa ghi nhận được')).toBeVisible();
  await expect(main(page)).toContainText(`đến ${timeOf(meeting.checkIn.deadline)}`);
  await expect(heading(page, 'Đã nhận phòng')).toHaveCount(0);
  await checkFit(page);
  await answer(page, 200, { meeting: { ...meeting, state: 'CHECKED_IN' }, already: false });
  await button(page, 'Thử lại').click();
  await expect(heading(page, 'Đã nhận phòng')).toBeVisible();
});
