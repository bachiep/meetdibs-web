import { expect, it, vi } from 'vitest';
import { invite } from '../src/features/invitations/invitations-api';

it('keeps accepted and rate-limited results in input order', async () => {
  const items = [
    { email: 'one@example.test', result: 'RATE_LIMITED' },
    { email: 'two@example.test', result: 'INVITED' },
  ];
  vi.stubGlobal('fetch', () => Promise.resolve(Response.json({ items })));
  try {
    expect(
      await invite('company', {
        emails: items.map((item) => item.email),
        roles: ['ORGANIZER'],
        departmentId: null,
      }),
    ).toEqual({ items });
  } finally {
    vi.unstubAllGlobals();
  }
});
