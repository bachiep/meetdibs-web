import { expect, test, type Page } from '@playwright/test';
import { checkFit, menuLink, ORGANIZER, signIn } from './helpers';
import { at, dayAfter, isPhone, sample, today } from './meetings';

const main = (page: Page) => page.getByRole('main');
/** Monday of the week shown when the page opens. */
const monday = dayAfter(today(), -((new Date(today()).getUTCDay() + 6) % 7));
const cell = (page: Page, title: string) =>
  main(page).getByRole('list').getByRole('button', { name: title });
const side = (page: Page) => page.getByRole('complementary', { name: 'Chi tiết cuộc họp' });

type Sample = ReturnType<typeof sample>;
/** Answers with these meetings, each in the state it has at that moment. */
async function openWith(page: Page, meetings: Sample[], time = '08:00') {
  await page.route('**/api/v1/meetings?*', (route) => route.fulfill({ json: { items: meetings } }));
  for (const meeting of meetings) {
    await page.route(`**/api/v1/meetings/${meeting.id}`, (route) =>
      route.fulfill({
        json: {
          description: null,
          equipment: [],
          meetingUrl: 'https://meet.example.com/abc',
          version: 1,
          expectedAttendees: 4,
          ...meeting,
        },
      }),
    );
  }
  await page.clock.install({ time: new Date(at(today(), time)) });
  await page.goto('/my-meetings');
}
const two = () => [
  sample('Đã xong', at(today(), '06:00'), at(today(), '07:00'), { state: 'ENDED' }),
  sample('Kế tiếp', at(today(), '09:00'), at(today(), '10:00')),
  sample('Buổi chiều', at(today(), '15:00'), at(today(), '16:30')),
];

test('TC-3-92 AC-KT12-01 the next meeting is open beside the week', async ({ page }) => {
  test.skip(isPhone(), 'a wide screen');
  await page.setViewportSize({ width: 1366, height: 800 });
  await signIn(page, ORGANIZER.email);
  await openWith(page, two());
  await expect(side(page).getByRole('heading')).toHaveText('Kế tiếp');
  await expect(cell(page, 'Kế tiếp')).toHaveAttribute('aria-pressed', 'true');

  await cell(page, 'Buổi chiều').click();
  await expect(side(page).getByRole('heading')).toHaveText('Buổi chiều');
  await expect(side(page).getByRole('heading')).toHaveAttribute('aria-live', 'polite');
  await expect(side(page)).toContainText('15:00–16:30');
  await expect(cell(page, 'Buổi chiều')).toBeFocused();
  await expect(cell(page, 'Kế tiếp')).toHaveAttribute('aria-pressed', 'false');

  await cell(page, 'Đã xong').focus();
  await page.keyboard.press('Enter');
  await expect(side(page).getByRole('heading')).toHaveText('Đã xong');
  await expect(cell(page, 'Đã xong')).toBeFocused();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await checkFit(page);
});

test('TC-3-93 a narrower week opens a box', async ({ page }) => {
  test.skip(isPhone(), 'a wide screen');
  await page.setViewportSize({ width: 1000, height: 800 });
  await signIn(page, ORGANIZER.email);
  await openWith(page, two());
  await expect(cell(page, 'Kế tiếp')).toBeVisible();
  await expect(side(page)).toHaveCount(0);
  await cell(page, 'Kế tiếp').click();
  await expect(page.getByRole('dialog', { name: 'Kế tiếp' })).toContainText('09:00–10:00');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(cell(page, 'Kế tiếp')).toBeFocused();
  await checkFit(page);
});

test('TC-3-94 AC-KT12-04 the day of another year stays on one line', async ({ page }) => {
  test.skip(isPhone(), 'a wide screen');
  await signIn(page, ORGANIZER.email);
  const day = '2026-12-31';
  await page.route('**/api/v1/meetings?*', (route) =>
    route.fulfill({ json: { items: [sample('Cuối năm', at(day, '09:00'), at(day, '10:00'))] } }),
  );
  await page.clock.setFixedTime(new Date(at(day, '08:00')));
  for (const width of [901, 1180, 1366]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/my-meetings?week=2026-12-28');
    await expect(page.getByText('28/12 – 03/01/2027')).toBeVisible();
    const friday = main(page).getByRole('heading', { name: 'Thứ Sáu' }).getByText('01/01');
    const thursday = main(page).getByRole('heading', { name: 'Thứ Năm' }).getByText('31/12');
    const [one, other] = [(await friday.boundingBox())!, (await thursday.boundingBox())!];
    expect(one.height).toBe(other.height);
    expect(one.y).toBe(other.y);
    expect(await friday.evaluate((e) => (e as HTMLElement).innerText.trim())).toMatch(/^01\/01/);
    await checkFit(page);
  }
});

test('TC-3-95 AC-KT12-01 short meetings can all be hit, and none hides another', async ({
  page,
}) => {
  test.skip(isPhone(), 'a wide screen');
  await page.setViewportSize({ width: 1366, height: 900 });
  await signIn(page, ORGANIZER.email);
  const long = 'Rà soát tiến độ triển khai hệ thống đặt phòng cho toàn bộ chi nhánh';
  const meetings = [
    sample('Đứng họp', at(today(), '09:00'), at(today(), '09:15')),
    sample(long, at(today(), '09:15'), at(today(), '10:00')),
    sample('Nửa giờ', at(today(), '14:00'), at(today(), '14:30')),
  ];
  await openWith(page, meetings);
  const boxes = [];
  for (const { title } of meetings) {
    await cell(page, title).click();
    await expect(side(page).getByRole('heading')).toHaveText(title);
    const box = (await cell(page, title).boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(24);
    boxes.push(box);
  }
  const [first, second] = boxes as [(typeof boxes)[0], (typeof boxes)[0]];
  expect(first.x + first.width).toBeLessThanOrEqual(second.x + 1);
  await expect(cell(page, long)).toHaveAttribute('title', new RegExp(`^${long}, 09:15–10:00`));
});

test('TC-3-96 AC-KT12-01 a week with nothing, and one with only a cancelled meeting', async ({
  page,
}) => {
  if (!isPhone()) await page.setViewportSize({ width: 1366, height: 800 });
  await signIn(page, ORGANIZER.email);
  const cancelled = sample('Bỏ rồi', at(today(), '09:00'), at(today(), '10:00'), {
    state: 'CANCELLED',
  });
  await openWith(page, [cancelled]);
  await expect(main(page).getByRole('listitem').filter({ hasText: 'Bỏ rồi' })).toContainText(
    'Đã hủy',
  );
  if (!isPhone()) await expect(side(page)).toContainText('Chọn một cuộc họp');
  await page.route('**/api/v1/meetings?*', (route) => route.fulfill({ json: { items: [] } }));
  await page.getByRole('button', { name: 'Tuần sau' }).click();
  await expect(page.getByText('Tuần này chưa có cuộc họp')).toBeVisible();
  await expect(main(page).getByRole('link', { name: 'Đặt phòng' }).last()).toBeVisible();
  await expect(side(page)).toHaveCount(0);
  await checkFit(page);
});

test('TC-3-97 AC-KT12-01 a meeting that is cancelled while it is open', async ({ page }) => {
  test.skip(isPhone(), 'a wide screen');
  await page.setViewportSize({ width: 1366, height: 800 });
  await signIn(page, ORGANIZER.email);
  const meetings = two();
  await openWith(page, meetings);
  await expect(side(page)).toContainText('Sắp diễn ra');
  await expect(side(page).getByRole('link', { name: /Vào họp online/ })).toBeVisible();
  const people = side(page).locator('[data-person]');
  await expect(people).toHaveCount(4);

  Object.assign(meetings[1]!, { state: 'CANCELLED' });
  await page.clock.runFor(61_000);
  await expect(side(page).getByRole('heading')).toHaveText('Kế tiếp');
  await expect(side(page)).toContainText('Đã hủy');
  await expect(people).toHaveCount(0);
  await expect(side(page).getByRole('link')).toHaveText(['Mở trang cuộc họp']);
  await expect(side(page).getByRole('button')).toHaveCount(0);
});

test('TC-3-93 on a phone the list opens at today', async ({ page }) => {
  test.skip(!isPhone(), 'a list of days');
  test.skip(today() === monday, 'nothing comes before today');
  await signIn(page, ORGANIZER.email);
  const before = Array.from({ length: 9 }, (_, i) =>
    sample(`Đầu tuần ${i}`, at(monday, `0${i}:00`), at(monday, `0${i}:30`), { state: 'ENDED' }),
  );
  const [, next] = two();
  await openWith(page, [...before, next!]);
  await expect(page.getByRole('link', { name: /Kế tiếp/ })).toBeInViewport({ ratio: 1 });
  await expect(page.getByText('Hôm nay', { exact: true }).last()).toBeInViewport();
  await page.getByRole('link', { name: /Kế tiếp/ }).click();
  await page.goBack();
  await expect(page.getByRole('link', { name: /Kế tiếp/ })).toBeInViewport({ ratio: 1 });
});

test('TC-3-101 keeps the heading and invitations visible when today is the first day listed', async ({
  page,
}) => {
  test.skip(!isPhone(), 'a list of days');
  await signIn(page, ORGANIZER.email);
  const meetings = two().map((m) => ({ ...m, myResponse: 'PENDING' }));
  await page.route('**/meetings/unanswered', (route) =>
    route.fulfill({ json: { items: meetings.slice(1) } }),
  );
  await openWith(page, meetings);
  await expect(invitations(page)).toBeVisible();
  await expect(page.getByText('Buổi chiều').last()).toBeAttached();
  await expect(main(page).getByRole('heading', { name: 'Lịch của tôi' })).toBeInViewport({
    ratio: 1,
  });
});

test('TC-3-100 AC-KT12-01 closing details restores the next meeting and keyboard focus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 820 });
  await signIn(page, ORGANIZER.email);
  await openWith(page, two());
  await cell(page, 'Buổi chiều').click();
  await side(page).getByRole('button', { name: 'Đóng chi tiết' }).press('Enter');
  await expect(cell(page, 'Buổi chiều')).toBeFocused();
  await expect(side(page).getByRole('heading')).toHaveText('Kế tiếp');
  await expect(cell(page, 'Kế tiếp')).toHaveAttribute('aria-pressed', 'true');
});

const invitations = (page: Page) => page.getByRole('region', { name: 'Chờ bạn trả lời' });
async function invited(page: Page) {
  await signIn(page, ORGANIZER.email);
  const meetings = two()
    .slice(1)
    .map((m) => ({ ...m, myResponse: 'PENDING' }));
  await page.route('**/meetings/unanswered', (route) =>
    route.fulfill({ json: { items: meetings.filter((m) => m.myResponse === 'PENDING') } }),
  );
  await openWith(page, meetings);
  await expect(invitations(page)).toBeVisible();
  return meetings;
}
test('TC-3-101 AC-KT12-02 AC-US04-02 calendar and today share answers', async ({ page }) => {
  const meetings = await invited(page);
  await page.route('**/meetings/*/response', async (route) => {
    const m = meetings.find((one) =>
      route
        .request()
        .url()
        .endsWith('/' + one.id + '/response'),
    )!;
    const payload = route.request().postDataJSON() as { response: string };
    m.myResponse = payload.response;
    await route.fulfill({
      json: {
        ...m,
        description: null,
        equipment: [],
        version: 2,
        expectedAttendees: 2,
        meetingUrl: null,
      },
    });
  });
  const panel = invitations(page);
  await panel.getByRole('button', { name: 'Đồng ý' }).first().click();
  await expect(panel).not.toContainText('Kế tiếp');
  await panel.getByRole('button', { name: 'Từ chối' }).click();
  await expect(panel).toHaveCount(0);
  expect(meetings.map((m) => m.myResponse)).toEqual(['ACCEPTED', 'DECLINED']);
  await expect(main(page).getByRole('listitem').filter({ hasText: 'Buổi chiều' })).toContainText(
    'Đã từ chối',
  );
  const next = page.waitForResponse('**/meetings/unanswered');
  await menuLink(page, 'Hôm nay').click();
  await next;
  await expect(page.getByRole('heading', { name: /lời mời họp chưa trả lời/ })).toHaveCount(0);
});
test('TC-3-102 AC-US04-05 AC-US17-03 a failed answer stays beside its invitation', async ({
  page,
}) => {
  const [first] = await invited(page);
  const path = '**/meetings/' + first!.id + '/response';
  const panel = invitations(page);
  const invite = panel.getByRole('listitem').filter({ hasText: 'Kế tiếp' });
  await page.route(path, (r) =>
    r.fulfill({
      status: 409,
      json: {
        code: 'CAPACITY_EXCEEDED',
        message: 'Phòng chỉ có 4 chỗ.',
        details: {},
        requestId: 'x',
      },
    }),
  );
  await invite.getByRole('button', { name: 'Đồng ý' }).click();
  await expect(invite.getByRole('alert')).toContainText('Phòng chỉ có 4 chỗ.');
  await page.route(path, (r) => r.abort());
  await invite.getByRole('button', { name: 'Đồng ý' }).click();
  await expect(invite.getByRole('alert')).toContainText('Không kết nối được');
  await expect(panel.getByRole('listitem')).toHaveCount(2);
  await checkFit(page);
});

test('TC-2-147 AC-US17-01 long invitations stay distinct on the calendar', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const meetings = two()
    .slice(1)
    .map((m) => ({
      ...m,
      myResponse: 'PENDING',
      organizer: { ...m.organizer, fullName: 'N'.repeat(100) },
      room: { ...m.room, name: 'P'.repeat(100) },
    }));
  await page.route('**/meetings/unanswered', (r) => r.fulfill({ json: { items: meetings } }));
  await openWith(page, meetings);
  for (const theme of ['light', 'dark']) {
    await page.evaluate((t) => localStorage.setItem('theme', t), theme);
    await page.reload();
    const entries = invitations(page).getByRole('listitem');
    await expect(entries).toHaveCount(2);
    for (const width of isPhone() ? [360, 390] : [768, 1366]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(entries).toHaveCount(2);
      await checkFit(page);
      // The list remounts when moving from above the calendar to the sidebar.
      await expect
        .poll(() =>
          entries.evaluateAll((rows) => {
            if (rows.length !== 2) return false;
            const [first, last] = rows.map((row) => row.getBoundingClientRect());
            return first!.height > 0 && last!.height > 0 && last!.top >= first!.bottom - 1;
          }),
        )
        .toBe(true);
    }
  }
});
