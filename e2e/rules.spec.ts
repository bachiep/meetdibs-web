import { expect, test, type Page } from '@playwright/test';
import { ADMIN, asPage, checkFit, heading, ORGANIZER, signIn } from './helpers';

const RULES = '/api/v1/house-rules';
const TYPES = '/api/v1/equipment-types';

async function send(page: Page, method: 'PUT' | 'PATCH', path: string, data: object) {
  const headers = asPage(page);
  const response = await page.request.fetch(path, { method, data, headers });
  expect(response.ok()).toBe(true);
}

/** Opens a room as somebody who is not an administrator. */
async function openRoom(page: Page, name: string) {
  const response = await page.request.get('/api/v1/rooms?pageSize=100', { headers: asPage(page) });
  const { items } = (await response.json()) as { items: { id: string; name: string }[] };
  await page.goto(`/rooms/${items.find((room) => room.name === name)!.id}`);
  await expect(heading(page, name)).toBeVisible();
  await page.getByText('Xem nội quy và hướng dẫn').click();
}

test('AC-US14-09 AC-US10-04 TC-2-118 a guide is written once and shown in every room with that device', async ({
  page,
  browser,
}) => {
  await signIn(page, ADMIN.email);
  const list = await page.request.get(TYPES, { headers: asPage(page) });
  const { items } = (await list.json()) as {
    items: { id: string; name: string; guide: string | null }[];
  };
  const projector = items.find(({ name }) => name === 'Máy chiếu')!;
  try {
    await page.goto('/rules');
    await expect(page.getByRole('listitem').filter({ hasText: 'Bảng trắng' })).toContainText(
      'Chưa có hướng dẫn.',
    );
    await checkFit(page);
    await page.getByRole('button', { name: 'Sửa hướng dẫn Máy chiếu' }).click();
    const dialog = page.getByRole('dialog', { name: 'Hướng dẫn: Máy chiếu' });
    await dialog.getByRole('textbox').fill('Cắm dây HDMI.\nChọn <b>đậm</b> trên điều khiển.');
    await checkFit(page);
    await dialog.getByRole('button', { name: 'Lưu' }).click();
    await expect(page.getByRole('status')).toHaveText('Đã lưu hướng dẫn Máy chiếu.');

    const other = await browser.newPage();
    await signIn(other, ORGANIZER.email);
    await openRoom(other, 'Hoa Cúc');
    await expect(other.getByRole('heading', { name: 'Hướng dẫn dùng thiết bị' })).toBeVisible();
    await expect(other.getByText('Cắm dây HDMI.')).toHaveText(
      'Cắm dây HDMI.\nChọn <b>đậm</b> trên điều khiển.',
      { useInnerText: true },
    );
    await checkFit(other);

    await send(page, 'PATCH', `${TYPES}/${projector.id}`, { guide: null });
    await other.reload();
    await other.getByText('Xem nội quy và hướng dẫn').click();
    await expect(other.getByRole('heading', { name: 'Nội quy phòng họp' })).toBeVisible();
    await expect(other.getByRole('listitem').first()).toBeVisible();
    await expect(other.getByRole('heading', { name: 'Hướng dẫn dùng thiết bị' })).toHaveCount(0);
    await other.close();
  } finally {
    await send(page, 'PATCH', `${TYPES}/${projector.id}`, { guide: projector.guide });
  }
});

test('AC-US10-05 TC-2-119 administrators change the house rules, everyone reads them', async ({
  page,
  browser,
}) => {
  await signIn(page, ADMIN.email);
  const response = await page.request.get(RULES, { headers: asPage(page) });
  const { content } = (await response.json()) as { content: string };
  try {
    await page.goto('/rules');
    await page.getByRole('button', { name: 'Sửa nội quy' }).click();
    const dialog = page.getByRole('dialog', { name: 'Sửa nội quy' });
    const field = dialog.getByRole('textbox');
    await field.fill('  ');
    await dialog.getByRole('button', { name: 'Lưu' }).click();
    await expect(field).toHaveAccessibleDescription('Nhập ít nhất một điều.');
    await expect(field).toBeFocused();
    await field.fill('Đến đúng giờ.\n\nTắt đèn khi về.');
    await dialog.getByRole('button', { name: 'Lưu' }).click();
    await expect(page.getByRole('status')).toHaveText('Đã lưu nội quy.');

    const other = await browser.newPage();
    await signIn(other, ORGANIZER.email);
    await openRoom(other, 'Hoa Sen');
    const rules = other.getByRole('list').filter({ hasText: 'Đến đúng giờ.' });
    await expect(rules.getByRole('listitem')).toHaveText(['Đến đúng giờ.', 'Tắt đèn khi về.']);
    await other.goto('/rules');
    await expect(heading(other, 'Bạn không có quyền xem trang này')).toBeVisible();
    await other.close();
  } finally {
    await send(page, 'PUT', RULES, { content });
  }
});
