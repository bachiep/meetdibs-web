import { expect, test, type Page } from '@playwright/test';
import { asPage, checkFit, fillSignIn, heading, IN_BOTH, signIn } from './helpers';
import { at, book, dayAfter, freeMonday, idOf, read } from './meetings';

const GUEST = { email: 'nv11@meetdibs.test', name: 'Ngô Bảo Ngọc' };
const LINH = 'Đặng Khánh Linh';
/** Organizes nothing in the other files, which expect to find some weeks empty. */
const HOST = 'nv08@meetdibs.test';
const day = (offset: number) => dayAfter(freeMonday(1), offset);

const search = (page: Page) => page.getByLabel('Mời đồng nghiệp');
const pick = async (page: Page, text: string, name: string) => {
  await search(page).fill(text);
  await page.getByRole('button', { name: new RegExp(`^Mời ${name},`) }).click();
};
const guests = (page: Page) => page.getByRole('region', { name: /^Người được mời/ });
const rowOf = (page: Page, name: string) =>
  guests(page).getByRole('listitem').filter({ hasText: name });

const write = (page: Page, method: 'post' | 'put', path: string, data: object) =>
  page.request[method]('/api/v1' + path, { headers: asPage(page), data });
const personId = async (page: Page, name: string) => {
  const path = `/users/search?q=${encodeURIComponent(name)}`;
  const { items } = await read<{ items: { id: string }[] }>(page, path);
  return items[0]!.id;
};
async function invite(page: Page, meeting: string, ...names: string[]) {
  const inviteeIds = await Promise.all(names.map((name) => personId(page, name)));
  const answer = await write(page, 'post', `/meetings/${meeting}/participants`, { inviteeIds });
  expect(answer.ok(), await answer.text()).toBe(true);
}
async function cancel(page: Page, meeting: string) {
  const { items } = await read<{ items: { id: string }[] }>(page, '/cancel-reasons');
  await write(page, 'post', `/meetings/${meeting}/cancel`, { reasonId: items[0]!.id, note: null });
}

test('AC-US04-01, 04, 11 invites colleagues while booking', async ({ page }) => {
  await signIn(page, HOST);
  const taken = await book(page, 'Bận trước', at(day(2), '18:00'), at(day(2), '19:00'), {
    room: 'Hoa Mai',
  });
  await invite(page, taken, LINH);
  const room = await idOf(page, '/rooms?pageSize=100', 'Hoa Lan');
  await page.goto(`/book/${room}?date=${day(2)}&time=18:00&minutes=60&people=2`);
  await page.getByLabel('Nội dung họp').fill('Họp có khách');

  await search(page).fill('d');
  await expect(page.getByText('Gõ ít nhất 2 chữ.')).toBeVisible();
  await search(page).fill('zzzz');
  await expect(page.getByText('Không tìm thấy ai khớp.')).toBeVisible();
  await search(page).press('Enter'); // looks for people, does not book
  await pick(page, 'khanh linh', LINH);
  await pick(page, GUEST.email, GUEST.name);
  await expect(page.getByLabel('Số người', { exact: true })).toHaveValue('3');
  await checkFit(page);
  await page.getByRole('button', { name: `Bỏ ${GUEST.name}` }).click();
  await pick(page, 'ngoc', GUEST.name);

  await page.getByRole('button', { name: 'Đặt 18:00' }).click();
  await expect(heading(page, 'Hoa Lan là của bạn')).toBeVisible();
  await expect(page.getByText(`${LINH}, ${GUEST.name}`)).toBeVisible();
  await expect(page.getByRole('alert')).toContainText(`${LINH} đang có cuộc họp khác`);
  await checkFit(page);

  const { items } = await read<{ items: { id: string }[] }>(
    page,
    `/meetings?from=${day(2)}&to=${day(2)}`,
  );
  for (const { id } of items) await cancel(page, id);
});

test('AC-US04-02, 09 the organizer sees answers, takes back and asks again', async ({ page }) => {
  await signIn(page, HOST);
  const id = await book(page, 'Họp mời thêm', at(day(3), '18:00'), at(day(3), '19:00'));
  try {
    await page.goto(`/meetings/${id}`);
    await expect(guests(page)).toContainText('Chưa mời ai.');
    await guests(page).getByRole('button', { name: 'Mời thêm' }).click();
    const dialog = page.getByRole('dialog', { name: 'Mời thêm người' });
    await pick(page, 'ngọc', GUEST.name);
    await checkFit(page);
    await dialog.getByRole('button', { name: 'Mời', exact: true }).click();
    await expect(rowOf(page, GUEST.name)).toContainText('Chưa trả lời');
    await checkFit(page);

    await page.getByRole('button', { name: `Bỏ mời ${GUEST.name}` }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Giữ lại' }).click();
    await expect(rowOf(page, GUEST.name)).toBeVisible();
    await page.getByRole('button', { name: `Bỏ mời ${GUEST.name}` }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Bỏ mời' }).click();
    await expect(guests(page)).toContainText('Chưa mời ai.');
  } finally {
    await cancel(page, id);
  }
});

/** A meeting that `names` are invited to, as its organizer sees it. */
async function hostMeeting(page: Page, title: string, date: string, ...names: string[]) {
  const host = await page.context().browser()!.newPage();
  await signIn(host, HOST);
  const id = await book(host, title, at(date, '18:00'), at(date, '19:00'));
  await invite(host, id, ...names);
  await host.goto(`/meetings/${id}`);
  await expect(heading(host, title)).toBeVisible();
  const end = async () => {
    await cancel(host, id);
    await host.close();
  };
  return { host, id, link: new URL(host.url()).pathname, end };
}
const mine = (page: Page) => page.getByRole('region', { name: 'Trả lời lời mời' });

test('TC-6-28 AC-US04-02, 08 only the button answers', async ({ page }) => {
  const { host, link, end } = await hostMeeting(page, 'Họp chờ trả lời', day(4), IN_BOTH.name);
  try {
    // Works in two companies, and the link in the email says which one it is about.
    await page.goto(link);
    await fillSignIn(page, IN_BOTH.email);
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page).toHaveURL(link);
    await page.reload();
    await expect(mine(page)).toContainText('Bạn có dự cuộc họp này không?');
    await expect(page.getByRole('button', { name: /^Bỏ mời/ })).toHaveCount(0);
    await checkFit(page);

    await mine(page).getByRole('button', { name: 'Đồng ý' }).click();
    await expect(mine(page)).toContainText('Bạn đã đồng ý dự.');
    await host.reload();
    await expect(rowOf(host, IN_BOTH.name)).toContainText('Đồng ý');
    await mine(page).getByRole('button', { name: 'Đổi sang từ chối' }).click();
    await expect(mine(page)).toContainText('Bạn đã từ chối.');
    await host.reload();
    await expect(rowOf(host, IN_BOTH.name)).toContainText('Từ chối');
  } finally {
    await end();
  }
});

test('TC-6-40 AC-KT12-02 the first page counts what waits for an answer', async ({ page }) => {
  await signIn(page, GUEST.email);
  const { id, end } = await hostMeeting(page, 'Họp cần đếm', day(6), GUEST.name);
  try {
    const { items } = await read<{ items: unknown[] }>(page, '/meetings/unanswered');
    const waiting = page.getByRole('region', { name: /lời mời họp chưa trả lời/ });
    await page.goto('/');
    await expect(waiting).toContainText(`${items.length} lời mời họp chưa trả lời`);
    await checkFit(page);
    await waiting.getByRole('link').first().click();
    await expect(mine(page)).toContainText('Bạn có dự cuộc họp này không?');
    await page.goto(`/meetings/${id}`);
    await mine(page).getByRole('button', { name: 'Đồng ý' }).click();
    await expect(mine(page)).toContainText('Bạn đã đồng ý dự.');
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Lịch hôm nay' })).toBeVisible();
    const left = items.length - 1;
    if (left === 0) await expect(waiting).toHaveCount(0);
    else await expect(waiting).toContainText(`${left} lời mời họp chưa trả lời`);
  } finally {
    await end();
  }
});

test('AC-US04-05 a seat that is gone is said where the answer was given', async ({ page }) => {
  await signIn(page, GUEST.email);
  const { id, end } = await hostMeeting(page, 'Phòng sắp đủ', day(5), GUEST.name);
  try {
    await page.goto(`/meetings/${id}`);
    const message = 'Phòng chỉ có 4 chỗ.';
    await page.route(`**/meetings/${id}/response`, (route) =>
      route.fulfill({
        status: 409,
        json: { code: 'CAPACITY_EXCEEDED', message, details: {}, requestId: 'x' },
      }),
    );
    await mine(page).getByRole('button', { name: 'Đồng ý' }).click();
    await expect(mine(page).getByRole('alert')).toHaveText(message);
    await expect(mine(page)).toContainText('Bạn có dự cuộc họp này không?');
  } finally {
    await end();
  }
});
