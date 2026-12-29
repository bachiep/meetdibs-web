import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { hueOf, RoomPicture } from '../src/shared/ui/room-picture';

const draw = (capacity: number, seated = 0) =>
  renderToStaticMarkup(
    <RoomPicture hue={25} capacity={capacity} equipment={['Máy chiếu']} lit seated={seated} />,
  );
const count = (html: string, name: string) => html.split(`data-${name}`).length - 1;

test.each([
  [1, 1, 1],
  [2, 2, 2],
  [4, 4, 4],
  [6, 6, 5],
  [16, 16, 5],
  [17, 17, 5],
  [60, 60, 5],
  [1000, 60, 5],
])('TC-2-90, TC-2-99 a room for %i shows %i seats, %i taken by 5', (capacity, seats, taken) => {
  const html = draw(capacity, 5);
  expect(count(html, 'seat')).toBe(seats);
  expect(count(html, 'seat="taken"')).toBe(taken);
  expect(count(html, 'person')).toBe(taken);
  expect(html).not.toContain('NaN');
  expect(html).toContain('aria-hidden="true"');
});

test('TC-2-90 everything stays inside the picture', () => {
  for (let capacity = 1; capacity <= 60; capacity++) {
    const html = draw(capacity, capacity);
    const [x, y, width, height] = /viewBox="([^"]+)"/.exec(html)![1]!.split(' ').map(Number) as [
      number,
      number,
      number,
      number,
    ];
    for (const [, points] of html.matchAll(/points="([^"]+)"/g)) {
      for (const point of points!.split(' ')) {
        const [px, py] = point.split(',').map(Number) as [number, number];
        expect(px, `${capacity} seats`).toBeGreaterThanOrEqual(x);
        expect(px, `${capacity} seats`).toBeLessThanOrEqual(x + width);
        expect(py, `${capacity} seats`).toBeGreaterThanOrEqual(y);
        expect(py, `${capacity} seats`).toBeLessThanOrEqual(y + height);
      }
    }
  }
});

test('TC-2-99 shows only the equipment the room has', () => {
  const html = renderToStaticMarkup(
    <RoomPicture hue={0} capacity={6} equipment={['Webcam', 'Bảng trắng']} lit={false} />,
  );
  expect([...html.matchAll(/data-device="([^"]+)"/g)].map(([, name]) => name).sort()).toEqual([
    'Bảng trắng',
    'Webcam',
  ]);
});

test('TC-2-99 a room keeps its colour, and rooms next to each other differ', () => {
  const ids = Array.from(
    { length: 12 },
    (_, i) => `01900000-0000-7000-8000-0000000000${String(i).padStart(2, '0')}`,
  );
  for (const id of ids) {
    expect(hueOf(id)).toBe(hueOf(id));
    expect(hueOf(id)).toBeGreaterThanOrEqual(0);
    expect(hueOf(id)).toBeLessThan(360);
  }
  ids.slice(1).forEach((id, i) => {
    const apart = Math.abs(hueOf(id) - hueOf(ids[i]!));
    expect(Math.min(apart, 360 - apart), id).toBeGreaterThanOrEqual(30);
  });
});
