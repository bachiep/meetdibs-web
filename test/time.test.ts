import { expect, test } from 'vitest';
import { formatRange } from '../src/shared/time';

test('writes the day once, in Vietnam time', () => {
  expect(formatRange('2026-12-29T02:00:00.000Z', '2026-12-29T03:30:00.000Z')).toBe(
    '29/12/2026, 09:00–10:30',
  );
});

test('writes both days when a meeting goes past midnight', () => {
  expect(formatRange('2026-12-29T15:00:00.000Z', '2026-12-29T18:00:00.000Z')).toBe(
    '29/12/2026, 22:00 – 30/12/2026, 01:00',
  );
});
