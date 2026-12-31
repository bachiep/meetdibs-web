import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { lookOf, looks, skyAt } from '../src/shared/ui/room-look';
import { hueOf, RoomPicture } from '../src/shared/ui/room-picture';

const ALL = ['Màn hình TV', 'Máy chiếu', 'Loa hội nghị', 'Webcam', 'Bảng trắng'];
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

/** One colour for each set of furniture. */
const HUES = looks.map((_, i) => i * (360 / looks.length));

test.each(HUES)('TC-2-90, TC-2-121 with colour %i everything stays inside the picture', (hue) => {
  for (let capacity = 1; capacity <= 60; capacity++) {
    const html = renderToStaticMarkup(
      <RoomPicture hue={hue} capacity={capacity} equipment={ALL} lit seated={capacity} />,
    );
    expect(count(html, 'seat='), `${capacity} seats`).toBe(capacity);
    const [x, y, width, height] = /viewBox="([^"]+)"/.exec(html)![1]!.split(' ').map(Number) as [
      number,
      number,
      number,
      number,
    ];
    // Polygons, and the paths that hold many faces at once.
    const corners = [
      ...[...html.matchAll(/points="([^"]+)"/g)].flatMap(([, points]) => points!.split(' ')),
      ...[...html.matchAll(/ d="((?:M[-\d.,L]+Z)+)"/g)].flatMap(
        ([, path]) => path!.match(/-?[\d.]+,-?[\d.]+/g) ?? [],
      ),
    ];
    expect(corners.length).toBeGreaterThan(100);
    // The four outermost points speak for all of them.
    const across = corners.map((corner) => Number(corner.split(',')[0]));
    const down = corners.map((corner) => Number(corner.split(',')[1]));
    expect(Math.min(...across), `${capacity} seats`).toBeGreaterThanOrEqual(x);
    expect(Math.max(...across), `${capacity} seats`).toBeLessThanOrEqual(x + width);
    expect(Math.min(...down), `${capacity} seats`).toBeGreaterThanOrEqual(y);
    expect(Math.max(...down), `${capacity} seats`).toBeLessThanOrEqual(y + height);
  }
});

test.each(HUES)('TC-2-121 with colour %i shows only the equipment the room has', (hue) => {
  for (const equipment of [[], ['Màn hình TV'], ['Bảng trắng', 'Máy chiếu'], ['Tivi lạ']]) {
    const html = renderToStaticMarkup(
      <RoomPicture hue={hue} capacity={8} equipment={equipment} lit />,
    );
    // A projector is drawn twice: on the table, and what it shows on the wall.
    const drawn = new Set([...html.matchAll(/data-device="([^"]+)"/g)].map(([, name]) => name));
    expect([...drawn].sort()).toEqual(equipment.filter((type) => ALL.includes(type)).sort());
  }
});

test.each(HUES)('TC-2-123 with colour %i a room is light enough for a long list', (hue) => {
  const html = renderToStaticMarkup(
    <RoomPicture hue={hue} capacity={8} equipment={['Máy chiếu', 'Loa hội nghị']} lit />,
  );
  expect(html.match(/<[a-z]/gi)!.length).toBeLessThanOrEqual(140);
});

test('TC-2-120 a room keeps its furniture, and rooms next to each other differ', () => {
  expect(draw(8)).toBe(draw(8));
  expect(new Set(Array.from({ length: 360 }, (_, hue) => lookOf(hue))).size).toBe(6);
  const ids = Array.from(
    { length: 12 },
    (_, i) => `01900000-0000-7000-8000-0000000000${String(i).padStart(2, '0')}`,
  );
  ids.slice(1).forEach((id, i) => {
    expect(lookOf(hueOf(id)), id).not.toBe(lookOf(hueOf(ids[i]!)));
  });
});

test.each([
  ['05:59', 'night'],
  ['06:00', 'dusk'],
  ['07:29', 'dusk'],
  ['07:30', 'day'],
  ['16:29', 'day'],
  ['16:30', 'dusk'],
  ['18:14', 'dusk'],
  ['18:15', 'night'],
])('TC-2-122 at %s the windows show %s', (time, sky) => {
  expect(skyAt(time)).toBe(sky);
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
