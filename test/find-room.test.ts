import { expect, test } from 'vitest';
import { reasonText } from '../src/features/find-room/find-room-api';

const projector = (count: number) => ({ type: 'Máy chiếu', count });
const webcam = (count: number) => ({ type: 'Webcam', count });

test('TC-2-56 AC-US26-03 says why a room fits', () => {
  expect(reasonText({ capacity: 6, builtIn: [projector(1)], toBring: [] })).toBe(
    '6 chỗ, có sẵn máy chiếu',
  );
  expect(reasonText({ capacity: 6, builtIn: [], toBring: [projector(1)] })).toBe(
    '6 chỗ, mang tới 1 máy chiếu',
  );
});

test('TC-2-56 AC-US26-03 names every device, and only the seats when none was asked for', () => {
  expect(
    reasonText({ capacity: 10, builtIn: [projector(2)], toBring: [projector(1), webcam(2)] }),
  ).toBe('10 chỗ, có sẵn 2 máy chiếu, mang tới 1 máy chiếu và 2 webcam');
  expect(reasonText({ capacity: 6, builtIn: [], toBring: [] })).toBe('6 chỗ');
});
