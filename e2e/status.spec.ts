import { expect, test, type Page } from '@playwright/test';
import { actOnDevice, ADMIN, asPage, checkFit, heading, ORGANIZER, signIn } from './helpers';

interface Named {
  id: string;
  name: string;
}

const detail = (page: Page, text: string) => page.getByRole('definition').filter({ hasText: text });
const row = (page: Page, text: string) => page.getByRole('listitem').filter({ hasText: text });

async function newRoom(page: Page): Promise<Named> {
  const response = await page.request.post('/api/v1/rooms', {
    data: { name: `Phòng trạng thái ${Date.now()}-${Math.random()}`, capacity: 4 },
    headers: asPage(page),
  });
  return (await response.json()) as Named;
}

async function openRoomStatus(page: Page, name: string) {
  await page.goto('/rooms');
  await page.getByRole('link', { name }).click();
  await page.getByRole('button', { name: 'Đổi trạng thái' }).click();
  return page.getByRole('dialog', { name: `Trạng thái của ${name}` });
}

test('TC-2-71 shows the meetings before a room is closed', async ({ page }) => {
  await signIn(page, ADMIN.email);
  const dialog = await openRoomStatus(page, 'Hoa Lan');
  await expect(dialog.getByLabel('Đang hoạt động')).toBeChecked();
  await dialog.getByLabel('Đang bảo trì').check();
  await expect(dialog.getByRole('alert')).toContainText('vẫn giữ nguyên');
  await expect(dialog.getByRole('listitem').first()).toContainText(/\d\d\/\d\d\/\d{4}, \d\d:\d\d–/);
  await expect(dialog.getByRole('button', { name: 'Lưu' })).toBeVisible();
  await checkFit(page); // TC-2-75

  await dialog.getByLabel('Đã ngừng dùng').check();
  await expect(dialog.getByRole('alert')).toContainText('chưa ngừng dùng được');
  await expect(dialog.getByRole('button', { name: 'Lưu' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Đóng' }).click();
  await expect(dialog).toBeHidden();
  await expect(detail(page, 'Đang hoạt động')).toBeVisible();
});

test('TC-2-72 a room without meetings changes at once', async ({ page }) => {
  await signIn(page, ADMIN.email);
  const { id } = await newRoom(page);
  await page.goto(`/rooms/${id}`);
  for (const status of ['Đang bảo trì', 'Đã ngừng dùng', 'Đang hoạt động']) {
    await page.getByRole('button', { name: 'Đổi trạng thái' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(status).check();
    await dialog.getByRole('button', { name: 'Lưu' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('status')).toHaveText('Đã đổi trạng thái.');
    await expect(detail(page, status)).toBeVisible();
  }
});

test('TC-2-72 a meeting booked meanwhile is shown when saving is refused', async ({ page }) => {
  await signIn(page, ADMIN.email);
  await page.route('**/upcoming-bookings', (route) =>
    route.fulfill({ json: { total: 0, items: [] } }),
  );
  const dialog = await openRoomStatus(page, 'Hoa Sen');
  await dialog.getByLabel('Đã ngừng dùng').check();
  await dialog.getByRole('button', { name: 'Lưu' }).waitFor();
  await page.unroute('**/upcoming-bookings');
  await dialog.getByRole('button', { name: 'Lưu' }).click();
  await expect(dialog.getByRole('alert')).toContainText('chưa ngừng dùng được');
  await expect(dialog.getByRole('listitem').first()).toBeVisible();
});

test('TC-2-73 warns before a room becomes too small for its meetings', async ({ page }, info) => {
  // Each project has its own room, so that both can run at the same time.
  const [name, capacity] =
    info.project.name === 'phone' ? (['Bạch Đàn', 16] as const) : (['Tre Xanh', 8] as const);
  await signIn(page, ADMIN.email);
  await page.goto('/rooms');
  await page.getByRole('link', { name }).click();
  await heading(page, name).waitFor();
  const id = new URL(page.url()).pathname.split('/').pop()!;
  const reset = async () => {
    const response = await page.request.patch(`/api/v1/rooms/${id}`, {
      data: { capacity },
      headers: asPage(page),
    });
    expect(response.ok()).toBe(true);
  };
  await reset(); // an interrupted run may have left it small
  await page.goto(`/rooms/${id}/edit`);
  const seats = page.getByLabel('Sức chứa');
  let saves = 0;
  page.on('request', (request) => (saves += request.method() === 'PATCH' ? 1 : 0));
  try {
    await seats.fill('2');
    await page.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('nhiều người hơn 2 chỗ');
    expect(saves).toBe(0);
    await checkFit(page);
    await page.getByRole('button', { name: 'Vẫn lưu' }).click();
    await expect(heading(page, name)).toBeVisible();
    await expect(detail(page, '2 người')).toBeVisible();
    expect(saves).toBe(1);
  } finally {
    await reset();
  }
});

test('TC-2-74 moves a device and changes its status', async ({ page }) => {
  await signIn(page, ADMIN.email);
  const list = await page.request.get('/api/v1/equipment-types', { headers: asPage(page) });
  const { items } = (await list.json()) as { items: Named[] };
  const code = `A-${9e12 - Date.now()}`;
  const added = await page.request.post('/api/v1/equipment', {
    data: {
      typeId: items.find(({ name }) => name === 'Bảng trắng')!.id,
      assetCode: code,
      name: code,
    },
    headers: asPage(page),
  });
  expect(added.ok()).toBe(true);
  await page.goto('/equipment');
  const device = row(page, code);

  for (const [place, shown] of [
    ['Hoa Đào', 'gắn ở Hoa Đào'],
    ['Di động, không gắn phòng', 'di động'],
  ] as const) {
    await actOnDevice(page, code, 'Đổi nơi đặt');
    const dialog = page.getByRole('dialog', { name: `Nơi đặt của ${code}` });
    await dialog.getByLabel('Nơi đặt').selectOption(place);
    await dialog.getByRole('button', { name: 'Lưu' }).click();
    await expect(device).toContainText(shown);
  }
  await actOnDevice(page, code, 'Đổi trạng thái');
  const dialog = page.getByRole('dialog', { name: `Trạng thái của ${code}` });
  await dialog.getByLabel('Đang bảo trì').check();
  await dialog.getByRole('button', { name: 'Lưu' }).click();
  await expect(device).toContainText('Đang bảo trì');
});

test('TC-2-74 a booked device stays where it is', async ({ page }) => {
  await signIn(page, ADMIN.email);
  const list = await page.request.get('/api/v1/equipment?pageSize=100', { headers: asPage(page) });
  const { items } = (await list.json()) as { items: (Named & { room: Named | null })[] };
  let booked: Named | undefined;
  for (const device of items.filter(({ room }) => room === null)) {
    const answer = await page.request.get(`/api/v1/equipment/${device.id}/upcoming-bookings`, {
      headers: asPage(page),
    });
    if (((await answer.json()) as { total: number }).total > 0) booked ??= device;
    if (booked) break;
  }
  const button = page.getByRole('button', { name: `Thao tác với ${booked!.name}`, exact: true });
  for (let number = 1; number <= 5; number++) {
    await page.goto(`/equipment?page=${number}`);
    await page.getByRole('list').waitFor();
    if (await button.isVisible()) break;
  }
  await actOnDevice(page, booked!.name, 'Đổi nơi đặt');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('alert')).toContainText('chưa đổi nơi đặt được');
  await expect(dialog.getByRole('listitem').first()).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Lưu' })).toHaveCount(0);
  await checkFit(page);
});

test('TC-2-71 only administrators can change the status', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await page.goto('/rooms');
  await page.getByRole('link', { name: 'Hoa Lan' }).click();
  await heading(page, 'Hoa Lan').waitFor();
  await expect(page.getByRole('button', { name: 'Đổi trạng thái' })).toHaveCount(0);
});
