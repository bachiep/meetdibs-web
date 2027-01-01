import { expect, test, type Locator, type Page } from '@playwright/test';
import { ADMIN, checkFit, signIn } from './helpers';

const LONG = 'W'.repeat(100);

/** Shows real answers with every `field` replaced by the longest name allowed, without a space. */
async function lengthen(page: Page, path: string, field: string) {
  await page.route(path, async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as Record<string, unknown>;
    const items = (body.items ?? body.rooms) as Record<string, unknown>[] | undefined;
    for (const item of items ?? [body]) item[field] = LONG;
    await route.fulfill({ response, json: body });
  });
}
/** Nothing sticks out of the dialog, which scrolls on its own. */
async function checkDialog(dialog: Locator) {
  const extra = await dialog.evaluate((element) => element.scrollWidth - element.clientWidth);
  expect(extra).toBeLessThanOrEqual(0);
}

test('TC-2-93 long names of rooms stay inside the screen', async ({ page }) => {
  await signIn(page, ADMIN.email);
  await lengthen(page, '**/api/v1/rooms?*', 'name');
  await page.goto('/rooms');
  const room = page.getByRole('link', { name: LONG }).first();
  await room.waitFor();
  await checkFit(page);
  const path = (await room.getAttribute('href'))!.replace(/^\/c\/[^/]+/, '');

  await lengthen(page, `**/api/v1${path}`, 'name');
  await room.click();
  await page.getByRole('heading', { name: LONG }).waitFor();
  await checkFit(page);
  await page.getByRole('button', { name: 'Đổi trạng thái' }).click();
  await checkDialog(page.getByRole('dialog'));
});

test('TC-2-93 long names of devices stay inside the screen', async ({ page }) => {
  await signIn(page, ADMIN.email);
  await lengthen(page, '**/api/v1/equipment?*', 'name');
  await page.goto('/equipment');
  await page.getByText(LONG).first().waitFor();
  await checkFit(page);
  await page
    .getByRole('button', { name: `Thao tác với ${LONG}` })
    .first()
    .click();
  await checkFit(page);
  await page.getByRole('button', { name: 'Sửa', exact: true }).click();
  await checkDialog(page.getByRole('dialog'));
});

test('TC-2-93 long names of people stay inside the screen', async ({ page }) => {
  await signIn(page, ADMIN.email);
  await lengthen(page, '**/api/v1/users?*', 'fullName');
  await page.goto('/users');
  await page.getByText(LONG).first().waitFor();
  await checkFit(page);
  await page
    .getByRole('button', { name: `Thao tác với ${LONG}` })
    .first()
    .click();
  await page.getByRole('button', { name: 'Đổi vai trò', exact: true }).first().click();
  await checkDialog(page.getByRole('dialog'));
});
