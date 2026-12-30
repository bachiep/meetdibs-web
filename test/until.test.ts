import { expect, test } from 'vitest';
import { untilText } from '../src/features/today/until';

const MINUTE = 60_000;

test('says how long it takes until a meeting', () => {
  expect(untilText(10 * MINUTE)).toBe('Còn 10 phút');
  expect(untilText(9 * MINUTE + 1)).toBe('Còn 10 phút');
  expect(untilText(60 * MINUTE)).toBe('Còn 1 giờ');
  expect(untilText(125 * MINUTE)).toBe('Còn 2 giờ 5 phút');
  expect(untilText(0)).toBe('Đã tới giờ');
  expect(untilText(-5 * MINUTE)).toBe('Đã tới giờ');
});
