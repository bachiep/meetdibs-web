import { expect, test } from 'vitest';
import { safeReturnPath } from '../src/shared/return-path';

test('keeps a path inside MeetDibs, with its query', () => {
  expect(safeReturnPath('/users?page=2')).toBe('/users?page=2');
});

test.each([
  null,
  '',
  '//evil.test',
  '/\\evil.test',
  '/\t/evil.test',
  '/.//evil.test',
  'https://evil.test',
  'javascript:alert(1)',
  '/login',
  '/login?next=/users',
  'users',
])('goes to the home page instead of %j', (value) => {
  expect(safeReturnPath(value)).toBe('/');
});
