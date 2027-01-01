import { expect, test, type Page } from '@playwright/test';
import { ADMIN, asPage, checkFit, fillSignIn, heading, ORGANIZER, signIn } from './helpers';

const PAGE = '/users/invitations';
const LINK = '/invitation#a-token';
const emails = (page: Page) => page.getByLabel(/^Email người được mời/);
const rowOf = (page: Page, email: string) => page.getByRole('row', { name: email });
const act = async (page: Page, email: string, action: string) => {
  await page.getByRole('button', { name: `Thao tác với lời mời ${email}`, exact: true }).click();
  await page.getByRole('button', { name: action, exact: true }).click();
};

/** No mail arrives here, so there is no real link; that the API does its part is tested there. */
async function answer(page: Page, view: object) {
  const json = {
    company: 'Sao Mai',
    email: null,
    hasAccount: false,
    mustConsent: true,
    ...view,
  };
  await page.route('**/api/v1/auth/invitation', (route) => route.fulfill({ json }));
}
/** The sample company has one place left; a test that failed before may have kept it. */
async function withdrawAll(page: Page) {
  const headers = asPage(page);
  const list = await page.request.get('/api/v1/invitations?pageSize=100', { headers });
  const { items } = (await list.json()) as { items: { id: string }[] };
  for (const { id } of items) {
    await page.request.delete(`/api/v1/invitations/${id}`, { headers });
  }
}
const sentTo = (page: Page, path: string) => {
  const sent: unknown[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith(path)) sent.push(request.postDataJSON());
  });
  return sent;
};

test('AC-US18-01, 02, 05, 06 invites several people and says what became of each', async ({
  page,
}) => {
  const now = Date.now();
  const [first, second] = [`moi-${now}@example.test`, `hai-${now}@example.test`];
  await signIn(page, ADMIN.email, '/users');
  await withdrawAll(page);
  await page.getByRole('link', { name: 'Mời nhân viên' }).click();
  await expect(heading(page, 'Mời nhân viên')).toBeVisible();
  await page.getByRole('button', { name: 'Gửi lời mời' }).click();
  await expect(page.getByText('Nhập ít nhất một email.')).toBeVisible();

  await emails(page).fill(
    `Người Mới <${first}>; ${second}\nkhong phai email\n${ORGANIZER.email.toUpperCase()}`,
  );
  await page.getByLabel('Phòng ban').selectOption('Kỹ thuật');
  await page.getByRole('button', { name: 'Mời 4 người' }).click();
  await expect(page.getByRole('status')).toHaveText('Đã mời 1 người.');
  const refused = page.getByRole('list', { name: 'Chưa mời được' });
  await expect(refused.getByRole('listitem')).toHaveText([
    `${second}: công ty đã hết chỗ`,
    'khong phai email: không phải địa chỉ email',
    `${ORGANIZER.email}: đã là nhân viên`,
  ]);
  await expect(emails(page)).toHaveValue(`${second}\nkhong phai email\n${ORGANIZER.email}`);
  await expect(rowOf(page, first)).toContainText('Người đặt lịch, Kỹ thuật');
  await checkFit(page);

  await emails(page).fill(first.toUpperCase());
  await page.getByRole('button', { name: 'Gửi lời mời' }).click();
  await expect(refused).toContainText('đang có lời mời còn hạn');

  await act(page, first, 'Gửi lại');
  await expect(page.getByRole('status')).toContainText(`Đang gửi lại cho ${first}`);
  await expect(page.getByText('Đã dùng 30/30 chỗ')).toBeVisible();
  await act(page, first, 'Thu hồi');
  await expect(rowOf(page, first)).toHaveCount(0);
  await expect(page.getByText('Đã dùng 29/30 chỗ')).toBeVisible();
});

test('US-18 at most 50 people at once, with a role', async ({ page }) => {
  await signIn(page, ADMIN.email, PAGE);
  const sent = sentTo(page, '/invitations');
  await emails(page).fill(Array.from({ length: 51 }, (_, n) => `n${n}@example.test`).join('\n'));
  await page.getByRole('button', { name: 'Mời 51 người' }).click();
  await expect(page.getByText('Mỗi lần mời tối đa 50 người. Đang có 51.')).toBeVisible();
  await emails(page).fill('n1@example.test');
  await page.getByLabel('Người đặt lịch').uncheck();
  await page.getByRole('button', { name: 'Gửi lời mời' }).click();
  await expect(page.getByRole('alert')).toHaveText('Chọn ít nhất một vai trò.');
  expect(sent).toEqual([]);
});

test('TC-N2-15 AC-KT02-01, 05, 07 a new person agrees, then gets an account', async ({
  page,
  context,
}) => {
  await answer(page, { email: 'moi@example.test' });
  const sent = sentTo(page, '/auth/accept-invitation');
  await page.goto(LINK);
  await expect(heading(page, 'Vào Sao Mai')).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveValue('moi@example.test');
  await expect(page.getByLabel('Tôi đã đọc và đồng ý')).not.toBeChecked();
  await checkFit(page);

  const join = page.getByRole('button', { name: 'Tạo tài khoản' });
  await join.click();
  await expect(page.getByText('Nhập họ tên.')).toBeVisible();
  await expect(page.getByText('Cần ít nhất 15 ký tự')).toBeVisible();
  await page.getByLabel('Họ tên').fill('Người Mới');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('bon con meo di hop sang nay');
  await join.click();
  await expect(page.getByRole('alert')).toHaveText('Bạn cần đồng ý để dùng MeetDibs.');
  expect(sent).toEqual([]);

  const opening = context.waitForEvent('page');
  await page.getByRole('link', { name: 'Đọc thông báo dữ liệu cá nhân' }).click();
  const notice = await opening;
  await expect(heading(notice, 'Thông báo dữ liệu cá nhân')).toBeVisible();
  await checkFit(notice);
  await notice.close();

  // Nobody is really signed in by this, so the page has to hear the same when it asks again.
  for (const path of ['**/auth/accept-invitation', '**/me/companies']) {
    await page.route(path, (route) => route.fulfill({ json: { items: [] } }));
  }
  await page.getByLabel('Tôi đã đọc và đồng ý').check();
  await join.click();
  await expect(heading(page, 'Bạn chưa thuộc công ty nào')).toBeVisible();
  expect(sent).toEqual([
    {
      token: 'a-token',
      fullName: 'Người Mới',
      password: 'bon con meo di hop sang nay',
      privacyVersion: '2027-01-01',
    },
  ]);
});

test('TC-N2-24 AC-US18-08 somebody with an account signs in and accepts', async ({ page }) => {
  await answer(page, { company: 'Bến Xanh', hasAccount: true });
  const sent = sentTo(page, '/me/accept-invitation');
  await page.goto(LINK);
  await expect(page.getByLabel(/Mật khẩu/)).toHaveCount(0);
  await page.getByRole('link', { name: 'Đăng nhập' }).click();
  await fillSignIn(page, ORGANIZER.email);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(heading(page, 'Vào Bến Xanh')).toBeVisible();
  await checkFit(page);

  const accept = page.getByRole('button', { name: 'Nhận lời mời' });
  await accept.click();
  await expect(page.getByRole('alert')).toHaveText('Bạn cần đồng ý để dùng MeetDibs.');
  await page.getByLabel('Tôi đã đọc và đồng ý').check();
  // The token is not real, so the real API answers.
  await accept.click();
  await expect(page.getByRole('alert')).toContainText('Lời mời đã hết hạn');
  expect(sent).toEqual([{ token: 'a-token', privacyVersion: '2027-01-01' }]);
});

test('AC-US18-09 an invitation for somebody else offers to sign out', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await answer(page, { email: 'moi@example.test' });
  await page.goto(LINK);
  await expect(heading(page, 'Lời mời dành cho người khác')).toBeVisible();
  await checkFit(page);
  await page.getByRole('button', { name: 'Đăng xuất để nhận' }).click();
  await expect(page.getByLabel('Email')).toHaveValue('moi@example.test');
});

test('AC-KT02-02 a link that no longer works says whom to ask', async ({ page }) => {
  for (const path of ['/invitation', '/invitation#not-a-real-token']) {
    await page.goto('/login');
    await page.goto(path);
    await expect(heading(page, 'Lời mời không dùng được')).toBeVisible();
    await expect(page.getByText('nhờ quản trị viên của công ty gửi lại')).toBeVisible();
  }
  await checkFit(page);
});
